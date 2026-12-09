import React, { useEffect, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Text, TextInput } from '../components/Text';
import { Chip, IconCircle, LinkChip, PillButton } from '../components/ui';
import { useLanguage } from '../context/LanguageContext';
import { apiService } from '../api/apiService';
import { NewTrailPayload, Trail } from '../types';
import { Colors, Shadow } from '../theme/colors';
import { fmt } from '../i18n/translations';
import { formatIDR } from '../utils/format';
import { errorText } from '../utils/errors';
import { getCurrentCoords } from '../utils/location';

const THEMES = ['heritage', 'kuliner', 'arsitektur', 'sejarah', 'alam'];

type StopForm = {
  name: string;
  description: string;
  lat: string;
  lon: string;
  story_text: string;
  umkm_name: string;
  promo_teaser: string;
  voucher_desc: string;
  // Kept from the saved trail when editing.
  radius?: number;
  category?: string;
};

const emptyStop = (): StopForm => ({
  name: '',
  description: '',
  lat: '',
  lon: '',
  story_text: '',
  umkm_name: '',
  promo_teaser: '',
  voucher_desc: '',
});

// Demo trail for presentations. Coordinates are checked against OpenStreetMap; the partner
// businesses are generic demo names, so no real shop appears to be offering these promos.
const DEMO = {
  title: 'Jejak Kuliner & Arsitektur Pecinan Cibadak',
  theme: 'kuliner',
  description:
    'Jalan kaki santai dari kelenteng tua di Jalan Kelenteng ke koridor kuliner Cibadak, berakhir di pabrik kopi legendaris Banceuy.',
  district_code: '32.73.06',
  distance_km: '2.0',
  est_duration_min: '50',
  est_kcal: '120',
  price_idr: '18000',
  stops: [
    {
      name: 'Vihara Satya Budhi (Kelenteng Xie Tian Gong)',
      description: 'Kelenteng di Jalan Kelenteng, Andir, pusat ibadah komunitas Tionghoa Bandung.',
      lat: '-6.917977',
      lon: '107.593139',
      story_text:
        'Kelenteng ini berdiri sejak 1885 dan termasuk yang tertua di Bandung. Ornamen naga dan warna merah-emasnya menandai perjalanan panjang warga Tionghoa di kota ini.',
      umkm_name: 'Warung Ronde Jahe Kelenteng (mitra demo)',
      promo_teaser: 'Diskon 15% ronde jahe',
      voucher_desc: 'Diskon 15% untuk semangkuk ronde jahe hangat.',
    },
    {
      name: 'Koridor Kuliner Jalan Cibadak',
      description: 'Jalan dagang lama yang kini ramai dengan kuliner malam.',
      lat: '-6.921733',
      lon: '107.601247',
      story_text:
        'Sejak masa kolonial, Cibadak menjadi kawasan dagang warga Tionghoa. Kini deretan tenda kulinernya membuat jalan ini hidup hingga larut malam.',
      umkm_name: 'Kedai Bola Obi Cibadak (mitra demo)',
      promo_teaser: 'Gratis teh manis',
      voucher_desc: 'Gratis satu gelas teh manis untuk pembelian satu porsi bola obi.',
    },
    {
      name: 'Pabrik Kopi Aroma Banceuy',
      description: 'Pabrik kopi keluarga di Jalan Banceuy yang masih menyangrai kopi secara tradisional.',
      lat: '-6.917477',
      lon: '107.606235',
      story_text:
        'Berdiri sejak 1930, pabrik kopi ini masih menyangrai biji kopi dengan tungku kayu dan menyimpannya bertahun-tahun sebelum dijual.',
      umkm_name: 'Kios Kopi Banceuy (mitra demo)',
      promo_teaser: 'Potongan Rp5.000 kopi bubuk',
      voucher_desc: 'Potongan Rp5.000 untuk pembelian kopi bubuk 250 gram.',
    },
  ] as StopForm[],
};

const toNum = (s: string) => Number(s.replace(',', '.'));

/** Create a trail, or edit one when opened with `{ trailId }`. */
export const CuratorNewTrailScreen: React.FC<{ navigation: any; route?: any }> = ({ navigation, route }) => {
  const { t, language } = useLanguage();
  const c = t.curator;
  const insets = useSafeAreaInsets();
  const editId: string | undefined = route?.params?.trailId;
  const [loadingEdit, setLoadingEdit] = useState(!!editId);
  const [stopsLocked, setStopsLocked] = useState(false);

  const [title, setTitle] = useState('');
  const [theme, setTheme] = useState('heritage');
  const [description, setDescription] = useState('');
  const [district, setDistrict] = useState('');
  const [distance, setDistance] = useState('');
  const [duration, setDuration] = useState('');
  const [kcal, setKcal] = useState('');
  const [price, setPrice] = useState('18000');
  const [stops, setStops] = useState<StopForm[]>([emptyStop(), emptyStop(), emptyStop()]);
  const [locating, setLocating] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [published, setPublished] = useState<Trail | null>(null);

  useEffect(() => {
    if (!editId) return;
    apiService
      .getCuratorTrail(editId)
      .then((tr) => {
        setTitle(tr.title);
        setTheme(tr.theme);
        setDescription(tr.description);
        setDistrict(tr.district_code ?? '');
        setDistance(String(tr.distance_km));
        setDuration(String(tr.est_duration_min));
        setKcal(String(tr.est_kcal));
        setPrice(String(tr.price_idr));
        setStops(
          tr.waypoints.map((w) => ({
            name: w.name,
            description: w.description,
            lat: String(w.lat),
            lon: String(w.lon),
            story_text: w.story_text,
            umkm_name: w.umkm_name,
            promo_teaser: w.promo_teaser,
            voucher_desc: w.voucher_desc,
            radius: w.radius_m,
            category: w.category,
          })),
        );
        setStopsLocked(tr.stops_locked);
      })
      .catch((err) => setError(errorText(err, t, language, t.common.error)))
      .finally(() => setLoadingEdit(false));
  }, [editId]);

  const fillDemo = () => {
    setTitle(DEMO.title);
    setTheme(DEMO.theme);
    setDescription(DEMO.description);
    setDistrict(DEMO.district_code);
    setDistance(DEMO.distance_km);
    setDuration(DEMO.est_duration_min);
    setKcal(DEMO.est_kcal);
    setPrice(DEMO.price_idr);
    setStops(DEMO.stops.map((s) => ({ ...s })));
    setError(null);
    Haptics.selectionAsync().catch(() => {});
  };

  const setStop = (i: number, key: keyof StopForm, value: string) =>
    setStops((prev) => prev.map((s, j) => (j === i ? { ...s, [key]: value } : s)));

  const fillMyLocation = async (i: number) => {
    setLocating(i);
    const res = await getCurrentCoords();
    setLocating(null);
    if (res.ok) {
      setStop(i, 'lat', res.coords.lat.toFixed(6));
      setStop(i, 'lon', res.coords.lon.toFixed(6));
    } else {
      setError(t.checkin.gps[res.reason]);
    }
  };

  // Mirrors the backend: ticket = base price + Rp5,000 per stop (−20% in the morning),
  // then split 70% UMKM, 15% curator, 15% platform. Shown at the regular (non-morning) price.
  const priceNum = Math.round(toNum(price)) || 0;
  const ticket = priceNum + stops.length * 5000;
  const umkmPart = Math.floor(ticket * 0.7);
  const curatorPart = Math.floor(ticket * 0.15);
  const platformPart = ticket - umkmPart - curatorPart;

  const validate = (): NewTrailPayload | null => {
    const missing: string[] = [];
    if (title.trim().length < 5) missing.push(c.trailTitle);
    if (description.trim().length < 20) missing.push(c.description);
    stops.forEach((s, i) => {
      const empty = (['name', 'description', 'lat', 'lon', 'story_text', 'umkm_name', 'promo_teaser', 'voucher_desc'] as const).some(
        (k) => !s[k].trim(),
      );
      if (empty) missing.push(fmt(c.stopN, { n: i + 1 }));
    });
    if (missing.length) {
      setError(fmt(c.missing, { fields: missing.join(', ') }));
      return null;
    }
    const nums = [toNum(distance), toNum(duration), toNum(kcal), priceNum, ...stops.flatMap((s) => [toNum(s.lat), toNum(s.lon)])];
    if (nums.some((n) => !Number.isFinite(n) || n === 0)) {
      setError(c.badNumber);
      return null;
    }
    if (priceNum < 15000 || priceNum > 25000) {
      setError(c.badPrice);
      return null;
    }
    return {
      title: title.trim(),
      theme,
      description: description.trim(),
      district_code: district.trim() || undefined,
      distance_km: toNum(distance),
      est_duration_min: Math.round(toNum(duration)),
      est_kcal: Math.round(toNum(kcal)),
      price_idr: priceNum,
      waypoints: stops.map((s) => ({
        name: s.name.trim(),
        category: s.category ?? (theme === 'kuliner' ? 'kuliner' : theme === 'alam' ? 'alam' : 'heritage'),
        description: s.description.trim(),
        lat: toNum(s.lat),
        lon: toNum(s.lon),
        radius_m: s.radius ?? 50,
        story_text: s.story_text.trim(),
        umkm_name: s.umkm_name.trim(),
        promo_teaser: s.promo_teaser.trim(),
        voucher_desc: s.voucher_desc.trim(),
      })),
    };
  };

  const publish = async () => {
    setError(null);
    const payload = validate();
    if (!payload) return;
    setSaving(true);
    try {
      const trail = editId
        ? await apiService.updateCuratorTrail(editId, payload)
        : await apiService.createCuratorTrail(payload);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setPublished(trail);
    } catch (err) {
      setError(errorText(err, t, language, t.common.error));
    } finally {
      setSaving(false);
    }
  };

  if (published) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <View style={styles.doneIcon}>
          <Ionicons name="sparkles" size={30} color="#fff" />
        </View>
        <Text style={styles.doneTitle}>{editId ? c.saved : c.published}</Text>
        <Text style={styles.doneSub}>{fmt(editId ? c.savedSub : c.publishedSub, { title: published.title })}</Text>
        <PillButton
          label={c.viewTrail}
          icon="arrow-forward"
          onPress={() => navigation.replace('TrailDetail', { trailId: published.id })}
          style={{ alignSelf: 'stretch', marginTop: 8 }}
        />
        <PillButton label={c.back} variant="soft" onPress={() => navigation.goBack()} style={{ alignSelf: 'stretch' }} />
      </View>
    );
  }

  if (loadingEdit) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <IconCircle icon="arrow-back" onPress={() => navigation.goBack()} />
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>{editId ? c.editTitle : c.formTitle}</Text>
          <Text style={styles.headerSub} numberOfLines={2}>{editId ? c.editSub : c.formSub}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: Math.max(insets.bottom, 20) + 24 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {!editId && <LinkChip label={c.fillDemo} icon="sparkles-outline" onPress={fillDemo} />}

        {/* Trail */}
        <Text style={styles.section}>{c.sectionTrail}</Text>
        <View style={styles.card}>
          <Field label={c.trailTitle} value={title} onChange={setTitle} />
          <Text style={styles.label}>{c.theme}</Text>
          <View style={styles.themes}>
            {THEMES.map((th) => (
              <Chip key={th} label={t.home.themes[th] ?? th} active={theme === th} onPress={() => setTheme(th)} />
            ))}
          </View>
          <Field label={c.description} value={description} onChange={setDescription} multiline />
          <Field label={c.district} value={district} onChange={setDistrict} placeholder="32.73.06" />
          <View style={styles.row}>
            <Field label={c.distance} value={distance} onChange={setDistance} numeric style={{ flex: 1 }} />
            <Field label={c.duration} value={duration} onChange={setDuration} numeric style={{ flex: 1 }} />
            <Field label={c.kcal} value={kcal} onChange={setKcal} numeric style={{ flex: 1 }} />
          </View>
          <Field label={c.price} value={price} onChange={setPrice} numeric />
          <View style={styles.split}>
            <Text style={styles.splitTitle}>{fmt(c.split, { price: formatIDR(ticket), n: stops.length })}</Text>
            <SplitLine label={c.splitUmkm} value={formatIDR(umkmPart)} />
            <SplitLine label={c.splitCurator} value={formatIDR(curatorPart)} strong />
            <SplitLine label={c.splitPlatform} value={formatIDR(platformPart)} />
          </View>
        </View>

        {/* Stops */}
        <Text style={styles.section}>{c.sectionStops}</Text>
        {stopsLocked && (
          <View style={styles.lockNote}>
            <Ionicons name="lock-closed" size={15} color={Colors.primary} />
            <Text style={styles.lockNoteText}>{c.stopsLockedNote}</Text>
          </View>
        )}
        {stops.map((s, i) => (
          <View key={i} style={styles.card}>
            <View style={styles.stopHead}>
              <View style={styles.stopNum}>
                <Text style={styles.stopNumText}>{i + 1}</Text>
              </View>
              <Text style={styles.stopTitle}>{fmt(c.stopN, { n: i + 1 })}</Text>
              {stops.length > 3 && !stopsLocked && (
                <TouchableOpacity onPress={() => setStops((prev) => prev.filter((_, j) => j !== i))} hitSlop={8}>
                  <Text style={styles.remove}>{c.removeStop}</Text>
                </TouchableOpacity>
              )}
            </View>
            <Field label={c.stopName} value={s.name} onChange={(v) => setStop(i, 'name', v)} />
            <Field label={c.stopDesc} value={s.description} onChange={(v) => setStop(i, 'description', v)} multiline />
            <View style={styles.row}>
              <Field label={c.lat} value={s.lat} onChange={(v) => setStop(i, 'lat', v)} numeric signed editable={!stopsLocked} style={{ flex: 1 }} />
              <Field label={c.lon} value={s.lon} onChange={(v) => setStop(i, 'lon', v)} numeric signed editable={!stopsLocked} style={{ flex: 1 }} />
            </View>
            {!stopsLocked && (
              <LinkChip
                label={locating === i ? t.checkin.locating : c.useMyLocation}
                icon="locate-outline"
                onPress={() => fillMyLocation(i)}
                style={{ marginBottom: 14 }}
              />
            )}
            <Field label={c.story} value={s.story_text} onChange={(v) => setStop(i, 'story_text', v)} multiline />
            <Field label={c.umkm} value={s.umkm_name} onChange={(v) => setStop(i, 'umkm_name', v)} />
            <Field label={c.promo} value={s.promo_teaser} onChange={(v) => setStop(i, 'promo_teaser', v)} />
            <Field label={c.voucherDesc} value={s.voucher_desc} onChange={(v) => setStop(i, 'voucher_desc', v)} multiline last />
          </View>
        ))}
        {stops.length < 10 && !stopsLocked && (
          <PillButton label={c.addStop} icon="add" variant="soft" onPress={() => setStops((prev) => [...prev, emptyStop()])} />
        )}

        {error && (
          <View style={styles.error}>
            <Ionicons name="alert-circle" size={16} color={Colors.danger} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}
        <PillButton
          label={editId ? (saving ? c.saving : c.save) : saving ? c.publishing : c.publish}
          icon={editId ? 'checkmark' : 'cloud-upload-outline'}
          onPress={publish}
          loading={saving}
          style={{ marginTop: 18 }}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const Field = ({
  label,
  value,
  onChange,
  multiline,
  numeric,
  signed,
  placeholder,
  last,
  editable = true,
  style,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  multiline?: boolean;
  numeric?: boolean;
  signed?: boolean;
  placeholder?: string;
  last?: boolean;
  editable?: boolean;
  style?: any;
}) => (
  <View style={[{ marginBottom: last ? 0 : 14 }, style]}>
    <Text style={styles.label} numberOfLines={1}>{label}</Text>
    <View style={[styles.inputWrap, multiline && styles.inputWrapMulti, !editable && styles.inputLocked]}>
      <TextInput
        editable={editable}
        style={[styles.input, multiline && styles.inputMulti, !editable && { color: Colors.muted }]}
        value={value}
        onChangeText={onChange}
        multiline={multiline}
        placeholder={placeholder}
        placeholderTextColor={Colors.muted}
        // Coordinates are negative in Bandung, so those fields need a keyboard with a minus sign.
        keyboardType={numeric ? (signed ? 'numbers-and-punctuation' : 'decimal-pad') : 'default'}
      />
    </View>
  </View>
);

const SplitLine = ({ label, value, strong }: { label: string; value: string; strong?: boolean }) => (
  <View style={styles.splitLine}>
    <Text style={[styles.splitLabel, strong && { color: Colors.teal, fontWeight: '700' }]}>{label}</Text>
    <Text style={[styles.splitValue, strong && { color: Colors.teal }]}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingBottom: 8 },
  headerTitle: { letterSpacing: -0.3, fontSize: 24, fontWeight: '700', color: Colors.ink },
  headerSub: { fontSize: 13, color: Colors.muted, fontWeight: '600' },
  scroll: { padding: 20 },

  section: { letterSpacing: -0.3, fontSize: 19, fontWeight: '700', color: Colors.ink, marginTop: 22, marginBottom: 12 },
  card: { padding: 16, marginBottom: 12, borderRadius: 22, backgroundColor: Colors.surface, ...Shadow.card },
  row: { flexDirection: 'row', gap: 10 },

  label: { fontSize: 13, fontWeight: '600', color: Colors.inkSoft, marginBottom: 8 },
  inputWrap: {
    height: 50,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
  },
  inputWrapMulti: { height: undefined, minHeight: 84, paddingVertical: 10, justifyContent: 'flex-start' },
  input: { fontSize: 15, color: Colors.ink },
  inputMulti: { minHeight: 64, textAlignVertical: 'top' },
  inputLocked: { backgroundColor: Colors.surfaceAlt },
  lockNote: { flexDirection: 'row', gap: 8, padding: 12, marginBottom: 12, borderRadius: 14, backgroundColor: Colors.primaryPale },
  lockNoteText: { flex: 1, fontSize: 12.5, lineHeight: 18, color: Colors.primary, fontWeight: '600' },
  themes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },

  split: { padding: 14, borderRadius: 16, backgroundColor: Colors.mintPale, gap: 6 },
  splitTitle: { fontSize: 13, fontWeight: '700', color: Colors.ink, marginBottom: 2 },
  splitLine: { flexDirection: 'row', justifyContent: 'space-between' },
  splitLabel: { fontSize: 13, color: Colors.inkSoft },
  splitValue: { fontSize: 13, fontWeight: '700', color: Colors.ink },

  stopHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  stopNum: { width: 28, height: 28, borderRadius: 14, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  stopNumText: { fontSize: 13, fontWeight: '800', color: '#fff' },
  stopTitle: { flex: 1, fontSize: 16, fontWeight: '700', color: Colors.ink },
  remove: { fontSize: 13, fontWeight: '700', color: Colors.danger },

  error: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginTop: 16,
    padding: 12,
    borderRadius: 14,
    backgroundColor: Colors.dangerPale,
  },
  errorText: { flex: 1, fontSize: 13, lineHeight: 19, color: Colors.danger, fontWeight: '600' },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 28, backgroundColor: Colors.background },
  doneIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
  doneTitle: { fontSize: 24, fontWeight: '700', color: Colors.ink, letterSpacing: -0.3 },
  doneSub: { fontSize: 14, lineHeight: 21, color: Colors.inkSoft, textAlign: 'center' },
});
