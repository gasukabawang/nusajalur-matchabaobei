import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  View,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  ScrollView,
  Image,
  ImageBackground,
} from 'react-native';
import { Text, TextInput } from '../components/Text';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Colors, Shadow, TAB_BAR_SPACE } from '../theme/colors';
import { apiService } from '../api/apiService';
import { PassDetail, Trail } from '../types';
import { fmt } from '../i18n/translations';
import { ProgressBar } from '../components/ui';
import { Coords, formatDistance, getCurrentCoords } from '../utils/location';
import { formatIDR, trailImage, trailText } from '../utils/format';

type City = 'all' | 'Bandung' | 'Jakarta';

const THEMES = ['heritage', 'kuliner', 'alam', 'arsitektur', 'sejarah'];

// Icons, not photos: a map for all cities, a flower for Bandung (the "City of Flowers"),
// skyscrapers for Jakarta.
const CITIES: { id: City; icon: React.ComponentProps<typeof Ionicons>['name']; tint: string; color: string }[] = [
  { id: 'all', icon: 'map', tint: Colors.mint, color: Colors.primary },
  { id: 'Bandung', icon: 'flower', tint: Colors.sunPale, color: Colors.amber },
  { id: 'Jakarta', icon: 'business', tint: Colors.primaryPale, color: Colors.primary },
];

export const HomeScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { user, logout } = useAuth();
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();

  const [trails, setTrails] = useState<Trail[]>([]);
  const [city, setCity] = useState<City>('all');
  const [theme, setTheme] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [coords, setCoords] = useState<Coords | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [activePass, setActivePass] = useState<PassDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAuthError = async (err: any) => {
    if (err?.code === 'INVALID_TOKEN' || err?.code === 'USER_NOT_FOUND' || err?.status === 401) {
      await logout();
      return true;
    }
    return false;
  };

  const loadTrails = useCallback(async () => {
    try {
      setError(null);
      const res = await apiService.getTrails({
        city: city === 'all' ? undefined : city,
        theme: theme ?? undefined,
        lat: coords?.lat,
        lon: coords?.lon,
      });
      setTrails(res.trails);
    } catch (err: any) {
      if (!(await handleAuthError(err))) setError(err?.message || t.home.loadError);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [city, theme, coords]);

  useEffect(() => {
    loadTrails();
  }, [loadTrails]);

  // The "continue" card reflects the latest check-ins, so refresh it whenever the tab regains focus.
  useFocusEffect(
    useCallback(() => {
      apiService
        .getMyTrips()
        .then((res) => {
          const next = res.passes.find((p) => p.status === 'ACTIVE' && p.checked_in_count < p.total_waypoints);
          setActivePass(next ?? null);
        })
        .catch(() => setActivePass(null));
    }, []),
  );

  const toggleNearby = async () => {
    if (coords) {
      setCoords(null);
      return;
    }
    setGpsLoading(true);
    setGpsError(null);
    const res = await getCurrentCoords();
    setGpsLoading(false);
    if (res.ok) setCoords(res.coords);
    else setGpsError(t.checkin.gps[res.reason]);
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return trails;
    return trails.filter((tr) => {
      const { title, description } = trailText(tr, language);
      return `${title} ${description} ${tr.city} ${tr.title}`.toLowerCase().includes(q);
    });
  }, [trails, query, language]);

  const firstName = user?.full_name?.split(' ')[0] || '';

  const header = (
    <View>
      {/* Hero */}
      <ImageBackground
        source={{ uri: trailImage(city === 'Jakarta' ? 'trail-jkt-kotatua-sundakelapa' : 'trail-braga-heritage', 'hero') }}
        style={[styles.hero, { paddingTop: insets.top + 14 }]}
      >
        <LinearGradient
          colors={['rgba(0,35,43,0.55)', 'rgba(0,35,43,0.2)', Colors.background]}
          locations={[0, 0.6, 1]}
          style={StyleSheet.absoluteFill}
        />
        <View style={styles.topRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.hello}>{fmt(t.home.hello, { name: firstName })}</Text>
            <Text style={styles.headline}>{t.home.headline}</Text>
          </View>
          <TouchableOpacity
            style={styles.avatar}
            onPress={() => navigation.navigate('ProfileTab')}
            accessibilityRole="button"
            accessibilityLabel={t.tabs.profile}
          >
            <Text style={styles.avatarText}>{(firstName[0] || 'N').toUpperCase()}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.search}>
          <Ionicons name="search" size={18} color={Colors.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder={t.home.search}
            placeholderTextColor={Colors.muted}
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
          />
          {query ? (
            <TouchableOpacity onPress={() => setQuery('')} hitSlop={10}>
              <Ionicons name="close-circle" size={18} color={Colors.muted} />
            </TouchableOpacity>
          ) : null}
        </View>
      </ImageBackground>

      <View style={styles.inner}>
        {/* Continue the active pass, otherwise offer nearby sorting */}
        {activePass ? (
          <TouchableOpacity
            style={styles.continueCard}
            activeOpacity={0.9}
            onPress={() => navigation.navigate('Checkin', { passId: activePass.id, trailId: activePass.trail_id })}
          >
            <Image source={{ uri: trailImage(activePass.trail_id) }} style={styles.continueImg} />
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={styles.continueLabel}>{t.home.continueTitle}</Text>
              <Text style={styles.continueTitle} numberOfLines={2}>
                {trailText({ id: activePass.trail_id, title: activePass.trail_title }, language).title}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ flex: 1 }}>
                  <ProgressBar pct={activePass.completion_percentage} color={Colors.lemon} track="rgba(255,255,255,0.25)" />
                </View>
                <Text style={styles.continueMeta}>
                  {fmt(t.passes.progress, { a: activePass.checked_in_count, b: activePass.total_waypoints })}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        ) : null}

        {coords ? (
          <View style={styles.nearbyOn}>
            <Ionicons name="navigate" size={15} color={Colors.teal} />
            <Text style={styles.nearbyOnText}>{t.home.nearbyOn}</Text>
            <TouchableOpacity onPress={() => setCoords(null)} hitSlop={8}>
              <Text style={styles.nearbyOff}>{t.home.turnOff}</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.nearbyCard}>
            <View style={{ flex: 1 }}>
              <Text style={styles.nearbyTitle}>{t.home.nearbyTitle}</Text>
              <Text style={styles.nearbySub}>{gpsError || t.home.nearbySub}</Text>
              <TouchableOpacity
                style={styles.nearbyBtn}
                onPress={toggleNearby}
                disabled={gpsLoading}
                accessibilityRole="button"
                accessibilityLabel="GPS"
              >
                {gpsLoading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="location" size={14} color="#fff" />
                    <Text style={styles.nearbyBtnText}>{t.home.nearbyCta}</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
            <View style={styles.nearbyArt}>
              <View style={styles.nearbyRing2} />
              <View style={styles.nearbyRing1} />
              <View style={styles.nearbyPin}>
                <Ionicons name="location" size={22} color="#fff" />
              </View>
            </View>
          </View>
        )}

        {/* Cities */}
        <Text style={styles.sectionTitle}>{t.home.cityTitle}</Text>
        <View style={styles.cities}>
          {CITIES.map((c) => {
            const active = city === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                style={styles.city}
                onPress={() => setCity(c.id)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
              >
                <View style={[styles.cityRing, active && styles.cityRingOn]}>
                  <View style={[styles.cityIcon, { backgroundColor: active ? Colors.primary : c.tint }]}>
                    <Ionicons name={c.icon} size={26} color={active ? '#fff' : c.color} />
                  </View>
                </View>
                <Text style={[styles.cityText, active && styles.cityTextOn]}>{c.id === 'all' ? t.home.cityAll : c.id}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Themes */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipsScroll}>
          {[null, ...THEMES].map((th) => {
            const active = theme === th;
            return (
              <TouchableOpacity
                key={th ?? 'all'}
                onPress={() => setTheme(th === theme ? null : th)}
                style={[styles.chip, active && styles.chipOn]}
                activeOpacity={0.85}
              >
                <Text style={[styles.chipText, active && styles.chipTextOn]}>
                  {th ? t.home.themes[th] : t.home.themeAll}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <View style={styles.sectionRow}>
          <Text style={[styles.sectionTitle, { marginTop: 0, marginBottom: 0 }]}>{t.home.section}</Text>
          {!loading && <Text style={styles.sectionAside}>{fmt(t.home.count, { n: visible.length })}</Text>}
        </View>
      </View>
    </View>
  );

  const renderCard = ({ item }: { item: Trail }) => {
    const { title } = trailText(item, language);
    const near = item.distance_from_user_km;
    return (
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => navigation.navigate('TrailDetail', { trailId: item.id })}
        style={styles.card}
      >
        <View>
          <Image source={{ uri: trailImage(item.id) }} style={styles.cardImg} />
          <View style={styles.themeTag}>
            <Text style={styles.themeTagText}>{t.home.themes[item.theme] ?? item.theme}</Text>
          </View>
        </View>
        <View style={styles.cardBody}>
          <Text style={styles.cardTitle} numberOfLines={2}>{title}</Text>
          <View style={styles.metaRow}>
            <Meta icon="location-outline" text={near != null ? fmt(t.home.fromYou, { d: formatDistance(near * 1000) }) : item.city} />
            <Meta icon="time-outline" text={`${item.est_duration_min} ${t.common.min}`} />
            <Meta icon="walk-outline" text={`${item.distance_km} km`} />
          </View>
          <View style={styles.cardFoot}>
            <Text style={styles.price}>{item.price_idr === 0 ? t.home.free : formatIDR(item.price_idr)}</Text>
            <View style={styles.goBtn}>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </View>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        data={loading || error ? [] : visible}
        keyExtractor={(item) => item.id}
        renderItem={renderCard}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              loadTrails();
            }}
            tintColor={Colors.primary}
          />
        }
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
          ) : error ? (
            <View style={styles.empty}>
              <Ionicons name="cloud-offline-outline" size={40} color={Colors.muted} />
              <Text style={styles.emptyTitle}>{t.home.loadError}</Text>
              <Text style={styles.emptySub}>{error}</Text>
              <TouchableOpacity
                style={styles.retry}
                onPress={() => {
                  setLoading(true);
                  loadTrails();
                }}
              >
                <Text style={styles.retryText}>{t.common.retry}</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.empty}>
              <Ionicons name="map-outline" size={40} color={Colors.muted} />
              <Text style={styles.emptyTitle}>{t.home.empty}</Text>
              <Text style={styles.emptySub}>{t.home.emptySub}</Text>
            </View>
          )
        }
      />
    </View>
  );
};

const Meta = ({ icon, text }: { icon: any; text: string }) => (
  <View style={styles.meta}>
    <Ionicons name={icon} size={13} color={Colors.muted} />
    <Text style={styles.metaText}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  list: { paddingBottom: TAB_BAR_SPACE, gap: 14 },

  hero: { paddingHorizontal: 20, paddingBottom: 22 },
  topRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  hello: { fontSize: 30, lineHeight: 36, fontWeight: '800', color: '#fff', letterSpacing: -0.8 },
  headline: { fontSize: 16, lineHeight: 22, fontWeight: '500', color: 'rgba(255,255,255,0.92)', marginTop: 4 },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.lemon,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  avatarText: { color: Colors.ink, fontSize: 17, fontWeight: '800' },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 50,
    marginTop: 70,
    paddingHorizontal: 16,
    borderRadius: 25,
    backgroundColor: Colors.surface,
    ...Shadow.card,
  },
  searchInput: { flex: 1, height: '100%', fontSize: 15, color: Colors.ink },

  inner: { paddingHorizontal: 20 },

  continueCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    marginBottom: 12,
    borderRadius: 22,
    backgroundColor: Colors.primary,
  },
  continueImg: { width: 72, height: 72, borderRadius: 16 },
  continueLabel: { fontSize: 12, fontWeight: '700', color: Colors.lemon },
  continueTitle: { fontSize: 15, lineHeight: 20, fontWeight: '700', color: '#fff' },
  continueMeta: { fontSize: 12, color: 'rgba(255,255,255,0.85)', fontWeight: '600' },

  nearbyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 18,
    borderRadius: 22,
    backgroundColor: Colors.mint,
    overflow: 'hidden',
  },
  nearbyTitle: { fontSize: 17, fontWeight: '800', color: Colors.ink },
  nearbySub: { fontSize: 13, lineHeight: 18, color: Colors.inkSoft, marginTop: 4, maxWidth: 210 },
  nearbyBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 36,
    minWidth: 120,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 18,
    backgroundColor: Colors.primary,
    marginTop: 12,
  },
  nearbyBtnText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  nearbyArt: { width: 84, height: 84, alignItems: 'center', justifyContent: 'center' },
  nearbyRing2: { position: 'absolute', width: 84, height: 84, borderRadius: 42, backgroundColor: 'rgba(255,255,255,0.35)' },
  nearbyRing1: { position: 'absolute', width: 60, height: 60, borderRadius: 30, backgroundColor: 'rgba(255,255,255,0.55)' },
  nearbyPin: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
  nearbyOn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: 14,
    backgroundColor: Colors.tealPale,
  },
  nearbyOnText: { flex: 1, fontSize: 13, color: Colors.primary, fontWeight: '600' },
  nearbyOff: { fontSize: 13, color: Colors.teal, fontWeight: '700' },

  sectionTitle: { fontSize: 18, fontWeight: '800', color: Colors.ink, marginTop: 24, marginBottom: 14, letterSpacing: -0.3 },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginTop: 24, marginBottom: 2 },
  sectionAside: { fontSize: 13, color: Colors.muted, fontWeight: '600' },

  cities: { flexDirection: 'row', gap: 18 },
  city: { alignItems: 'center', gap: 6 },
  cityRing: { padding: 3, borderRadius: 38, borderWidth: 2, borderColor: 'transparent' },
  cityRingOn: { borderColor: Colors.teal },
  cityIcon: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  cityText: { fontSize: 13, fontWeight: '600', color: Colors.inkSoft },
  cityTextOn: { color: Colors.primary, fontWeight: '700' },

  chipsScroll: { marginTop: 18, marginHorizontal: -20 },
  chips: { gap: 8, paddingHorizontal: 20 },
  chip: { height: 36, paddingHorizontal: 16, borderRadius: 18, justifyContent: 'center', backgroundColor: Colors.surfaceAlt },
  chipOn: { backgroundColor: Colors.primary },
  chipText: { fontSize: 13, fontWeight: '600', color: Colors.inkSoft },
  chipTextOn: { color: Colors.onDark },

  card: {
    marginHorizontal: 20,
    borderRadius: 22,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  cardImg: { width: '100%', height: 170, backgroundColor: Colors.mint },
  themeTag: {
    position: 'absolute',
    top: 12,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: Colors.lemon,
  },
  themeTagText: { fontSize: 12, fontWeight: '700', color: Colors.ink },
  cardBody: { padding: 14 },
  cardTitle: { fontSize: 16, lineHeight: 21, fontWeight: '700', color: Colors.ink },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { color: Colors.muted, fontSize: 12, fontWeight: '500' },
  cardFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  price: { fontSize: 16, fontWeight: '800', color: Colors.primary },
  goBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },

  empty: { alignItems: 'center', paddingTop: 40, gap: 8, paddingHorizontal: 40 },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: Colors.ink },
  emptySub: { fontSize: 14, color: Colors.muted, textAlign: 'center', lineHeight: 20 },
  retry: { marginTop: 8, paddingHorizontal: 24, height: 44, borderRadius: 22, backgroundColor: Colors.primary, justifyContent: 'center' },
  retryText: { color: '#fff', fontWeight: '700' },
});
