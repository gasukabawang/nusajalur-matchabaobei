import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Modal,
} from 'react-native';
import { Text } from '../components/Text';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Colors, Fonts, Shadow } from '../theme/colors';
import { apiService } from '../api/apiService';
import { PassDetail, CheckinResult, Trail, Waypoint, WaypointProgress } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { fmt } from '../i18n/translations';
import { IconCircle, LegStats, LinkChip, PillButton, ProgressBar, Segmented } from '../components/ui';
import { passDay, passState } from '../utils/pass';
import { usePartnerData } from '../hooks/usePartnerData';
import { openDirectionsTo, openRouteInMaps } from '../utils/maps';
import { AroundTab, SafetyTab } from './TrailDetailScreen';
import { splitLegs } from '../utils/legs';
import { errorText } from '../utils/errors';
import { Coords, LocationFailure, distanceMeters, formatDistance, watchCoords } from '../utils/location';
import { formatDate, stopText, trailText } from '../utils/format';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';

export const CheckinScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
  const { passId } = route.params;
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();

  const [pass, setPass] = useState<PassDetail | null>(null);
  const [trail, setTrail] = useState<Trail | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [gps, setGps] = useState<Coords | null>(null);
  const [gpsError, setGpsError] = useState<LocationFailure | null>(null);
  const [demo, setDemo] = useState(false);
  const stopWatching = useRef<() => void>(() => {});

  const [verifying, setVerifying] = useState(false);
  const [checkinError, setCheckinError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckinResult | null>(null);
  // A stop's unlocked content, shown right after check-in or when a done stop is tapped again.
  const [opened, setOpened] = useState<Unlocked | null>(null);
  const [copied, setCopied] = useState(false);
  // While walking, nearby places and safety info sit right here, so there's no need to go back to Explore.
  const [view, setView] = useState<'checkin' | 'around' | 'safety'>('checkin');
  const partners = usePartnerData(trail);

  const loadPass = useCallback(async () => {
    const trips = await apiService.getMyTrips();
    const p = trips.passes.find((x) => x.id === passId);
    if (!p) throw new Error(t.common.error);
    setPass(p);
    return p;
  }, [passId]);

  useEffect(() => {
    (async () => {
      try {
        const p = await loadPass();
        const tr = await apiService.getTrailDetail(route.params.trailId ?? p.trail_id);
        setTrail(tr);
        const firstOpen = p.waypoints_progress.find((w) => !w.is_checked_in) ?? p.waypoints_progress[0];
        setSelectedId(firstOpen?.waypoint_id ?? null);
      } catch (err: any) {
        setLoadError(errorText(err, t, language, t.common.error));
      }
    })();
  }, [passId]);

  const startGps = useCallback(async () => {
    stopWatching.current();
    setGpsError(null);
    stopWatching.current = await watchCoords(
      (c) => {
        setGps(c);
        setGpsError(null);
      },
      setGpsError,
    );
  }, []);

  useEffect(() => {
    if (demo) {
      stopWatching.current();
      return;
    }
    startGps();
    return () => stopWatching.current();
  }, [demo, startGps]);

  const progressFor = (id: string | null) => pass?.waypoints_progress.find((w) => w.waypoint_id === id);
  const waypointFor = (id: string | null): Waypoint | undefined => trail?.waypoints?.find((w) => w.id === id);

  const selected = progressFor(selectedId);
  const selectedWp = waypointFor(selectedId);
  // Demo mode drops you ~5 m from the selected stop so any trail can be tried from anywhere.
  const position: Coords | null = demo && selectedWp ? { lat: selectedWp.lat + 0.00004, lon: selectedWp.lon } : gps;
  const distance = position && selectedWp ? distanceMeters(position, selectedWp) : null;
  const radius = selectedWp?.radius_m ?? 50;
  const inRange = distance !== null && distance <= radius;

  const checkIn = async () => {
    if (!selected || !position) return;
    setVerifying(true);
    setCheckinError(null);
    try {
      const res = await apiService.verifyCheckin(passId, {
        waypoint_id: selected.waypoint_id,
        user_lat: position.lat,
        user_lon: position.lon,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setResult(res);
      const wp = waypointFor(res.waypoint_id);
      setCopied(false);
      setOpened({
        fresh: true,
        waypointId: res.waypoint_id,
        name: res.waypoint_name,
        story: res.story_text,
        umkm: res.umkm_name,
        code: res.voucher_code,
        desc: res.voucher_desc || wp?.promo_teaser || '',
      });
      await loadPass();
    } catch (err: any) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      setCheckinError(errorText(err, t, language, t.checkin.failed));
    } finally {
      setVerifying(false);
    }
  };

  const openStop = (wp: WaypointProgress) => {
    const coord = waypointFor(wp.waypoint_id);
    setCopied(false);
    setOpened({
      fresh: false,
      waypointId: wp.waypoint_id,
      name: wp.waypoint_name,
      story: wp.story_text ?? '',
      umkm: wp.umkm_name ?? coord?.umkm_name ?? '',
      code: wp.voucher_code ?? '',
      desc: coord?.promo_teaser ?? '',
    });
  };

  const copyCode = async (code: string) => {
    await Clipboard.setStringAsync(code);
    Haptics.selectionAsync().catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const closeSheet = () => {
    if (opened?.fresh) goNext();
    else setOpened(null);
  };

  const goNext = () => {
    setOpened(null);
    setResult(null);
    const next = pass?.waypoints_progress.find((w) => !w.is_checked_in);
    if (next) setSelectedId(next.waypoint_id);
  };

  if (!pass || !trail) {
    return (
      <View style={styles.center}>
        {loadError ? (
          <>
            <Text style={styles.centerText}>{loadError}</Text>
            <PillButton label={t.common.close} variant="soft" onPress={() => navigation.goBack()} />
          </>
        ) : (
          <ActivityIndicator color={Colors.primary} />
        )}
      </View>
    );
  }

  const allDone = pass.checked_in_count >= pass.total_waypoints;
  const legs = splitLegs(trail.waypoints ?? [], trail);
  const firstId = [...pass.waypoints_progress].sort((a, b) => a.sequence - b.sequence)[0]?.waypoint_id;
  const legView = (id: string) => (
    <LegStats
      leg={legs[id]}
      first={id === firstId}
      startLabel={t.detail.legStart}
      stepsUnit={t.common.stepsUnit}
      kcalUnit={t.common.kcalUnit}
    />
  );
  // Check-in only works on the pass's visit date; outside it the card explains why instead.
  const state = passState(pass);
  const dayLabel = formatDate(`${passDay(pass)}T00:00:00`, language);
  const dateNote =
    state === 'expired' ? fmt(t.checkin.expiredNote, { date: dayLabel })
    : state === 'upcoming' ? fmt(t.checkin.notYet, { date: dayLabel })
    : null;
  const ringColor = selected?.is_checked_in ? Colors.teal : distance === null ? Colors.border : inRange ? Colors.teal : Colors.sun;

  let statusText: string;
  if (selected?.is_checked_in) statusText = t.checkin.doneStop;
  else if (!demo && gpsError) statusText = t.checkin.gps[gpsError];
  else if (distance === null) statusText = t.checkin.locating;
  else if (inRange) statusText = t.checkin.inRange;
  else statusText = fmt(t.checkin.away, { d: formatDistance(distance - radius) });

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <IconCircle icon="arrow-back" onPress={() => navigation.goBack()} />
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>{t.checkin.title}</Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {trailText(trail, language).title}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.progressRow}>
          <Text style={styles.progressText}>
            {allDone ? t.checkin.allDone : fmt(t.checkin.progress, { a: pass.checked_in_count, b: pass.total_waypoints })}
          </Text>
        </View>
        <ProgressBar pct={pass.completion_percentage} />

        <View style={styles.viewSwitch}>
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: 'checkin', label: t.checkin.title },
              { value: 'around', label: t.detail.tabAround },
              { value: 'safety', label: t.detail.tabSafety },
            ]}
          />
        </View>

        {view === 'around' && (
          <AroundTab
            culture={partners.culture}
            places={partners.places?.places ?? []}
            rainy={false}
            loading={partners.loading}
            onRetry={partners.reload}
            t={t}
            lang={language}
          />
        )}
        {view === 'safety' && <SafetyTab health={partners.health} loading={partners.loading} t={t} />}

        {view === 'checkin' && (
        <>
        {/* Location card */}
        <View style={styles.radarCard}>
          <View style={[styles.ringOuter, { borderColor: ringColor + '40' }]}>
            <View style={[styles.ringInner, { backgroundColor: ringColor + '1F', borderColor: ringColor }]}>
              {selected?.is_checked_in ? (
                <Ionicons name="checkmark" size={44} color={Colors.teal} />
              ) : distance === null ? (
                !demo && gpsError ? (
                  <Ionicons name="location-outline" size={40} color={Colors.muted} />
                ) : (
                  <ActivityIndicator color={Colors.primary} />
                )
              ) : (
                <>
                  <Text style={[styles.distanceVal, { color: inRange ? Colors.teal : Colors.ink }]}>
                    {formatDistance(distance)}
                  </Text>
                  <Ionicons name="navigate" size={16} color={inRange ? Colors.teal : Colors.sun} />
                </>
              )}
            </View>
          </View>

          <Text style={styles.stopName}>{selected?.waypoint_name}</Text>
          <Text style={[styles.status, !demo && gpsError && !selected?.is_checked_in ? { color: Colors.danger } : null]}>
            {statusText}
          </Text>
          {!demo && gps?.accuracy ? (
            <Text style={styles.accuracy}>{fmt(t.checkin.accuracy, { m: Math.round(gps.accuracy) })}</Text>
          ) : null}
          {demo && (
            <View style={styles.demoTag}>
              <Ionicons name="flask-outline" size={13} color={Colors.sun} />
              <Text style={styles.demoTagText}>{t.checkin.demoOn}</Text>
            </View>
          )}

          {dateNote && !selected?.is_checked_in && (
            <View style={styles.dateNote}>
              <Ionicons name="calendar-outline" size={16} color={state === 'expired' ? Colors.danger : Colors.amber} />
              <Text style={styles.dateNoteText}>{dateNote}</Text>
            </View>
          )}
          {!dateNote && !selected?.is_checked_in && (
            <PillButton
              label={verifying ? t.checkin.verifying : t.checkin.button}
              icon="location"
              onPress={checkIn}
              loading={verifying}
              disabled={!position}
              style={{ alignSelf: 'stretch', marginTop: 18 }}
            />
          )}
          {!selected?.is_checked_in && selectedWp && (
            <LinkChip
              label={t.checkin.directions}
              icon="navigate-outline"
              onPress={() => openDirectionsTo(selectedWp)}
              style={{ alignSelf: 'center', marginTop: 14 }}
            />
          )}
          {checkinError && <Text style={styles.checkinError}>{checkinError}</Text>}

          <View style={styles.links}>
            {!demo && gpsError && (
              <TouchableOpacity onPress={startGps}>
                <Text style={styles.link}>{t.common.retry}</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity onPress={() => setDemo(!demo)}>
              <Text style={styles.link}>{demo ? t.checkin.useReal : t.checkin.useDemo}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Stops */}
        <View style={styles.listHead}>
          <Text style={styles.listTitle}>{t.checkin.stops}</Text>
          {(trail.waypoints?.length ?? 0) > 1 && (
            <LinkChip label="Google Maps" icon="map-outline" onPress={() => openRouteInMaps(trail.waypoints ?? [])} />
          )}
        </View>
        {pass.waypoints_progress.map((wp) => {
          const isSel = wp.waypoint_id === selectedId;
          const coord = waypointFor(wp.waypoint_id);
          const d = !wp.is_checked_in && position && coord ? distanceMeters(position, coord) : null;
          if (wp.is_checked_in) {
            return (
              <TouchableOpacity
                key={wp.waypoint_id}
                style={[styles.stop, styles.stopDone]}
                onPress={() => openStop(wp)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={`${wp.waypoint_name}, ${t.checkin.viewVoucher}`}
              >
                <View style={styles.stopHead}>
                  <View style={[styles.stopDot, { backgroundColor: Colors.teal }]}>
                    <Ionicons name="checkmark" size={16} color="#fff" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stopTitle} numberOfLines={2}>{wp.waypoint_name}</Text>
                    <Text style={styles.stopDoneText}>{t.checkin.checkedIn}</Text>
                  </View>
                  {wp.voucher_code ? (
                    <View style={styles.viewChip}>
                      <Ionicons name="ticket" size={13} color={Colors.amber} />
                      <Text style={styles.viewChipText}>{t.checkin.viewVoucher}</Text>
                    </View>
                  ) : (
                    <Ionicons name="chevron-forward" size={18} color={Colors.muted} />
                  )}
                </View>
                <View style={styles.stopLegs}>{legView(wp.waypoint_id)}</View>
              </TouchableOpacity>
            );
          }
          return (
            <TouchableOpacity
              key={wp.waypoint_id}
              style={[styles.stop, isSel && styles.stopActive]}
              onPress={() => {
                setSelectedId(wp.waypoint_id);
                setCheckinError(null);
              }}
              activeOpacity={0.85}
            >
              <View style={styles.stopHead}>
                <View style={[styles.stopDot, isSel && { backgroundColor: Colors.primary }]}>
                  <Text style={[styles.stopNum, isSel && { color: '#fff' }]}>{wp.sequence}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.stopTitle} numberOfLines={2}>{wp.waypoint_name}</Text>
                  <Text style={styles.stopMeta}>{d !== null ? fmt(t.home.fromYou, { d: formatDistance(d) }) : t.checkin.unlockHint}</Text>
                </View>
                <Ionicons name="lock-closed-outline" size={16} color={Colors.muted} />
              </View>
              <View style={styles.stopLegs}>{legView(wp.waypoint_id)}</View>
            </TouchableOpacity>
          );
        })}
        </>
        )}
      </ScrollView>

      {/* Unlocked stop: story + voucher */}
      <Modal visible={!!opened} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={closeSheet}>
        <View style={styles.overlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={closeSheet} />
          {opened && (
            <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) + 8 }]}>
              <View style={styles.handle} />
              <View style={styles.successRow}>
                <View style={styles.successIcon}>
                  <Ionicons name={opened.fresh ? 'sparkles' : 'checkmark'} size={24} color="#fff" />
                </View>
                <View style={{ flex: 1 }}>
                  {opened.fresh && <Text style={styles.sheetTitle}>{t.checkin.successTitle}</Text>}
                  <Text style={opened.fresh ? styles.sheetSub : styles.sheetTitleSm}>{opened.name}</Text>
                </View>
                {!opened.fresh && (
                  <TouchableOpacity onPress={closeSheet} hitSlop={10} accessibilityLabel={t.common.close}>
                    <Ionicons name="close" size={24} color={Colors.muted} />
                  </TouchableOpacity>
                )}
              </View>

              <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
                {opened.code ? (
                  <VoucherTicket
                    umkm={opened.umkm}
                    desc={stopText(opened.waypointId, language, { voucher: opened.desc }).voucher}
                    code={opened.code}
                    copied={copied}
                    onCopy={() => copyCode(opened.code)}
                  />
                ) : null}

                {opened.story ? (
                  <>
                    <Text style={styles.storyLabel}>{t.checkin.story}</Text>
                    <Text style={styles.story}>{stopText(opened.waypointId, language, { story: opened.story }).story}</Text>
                  </>
                ) : null}
              </ScrollView>

              {opened.fresh && (
                <PillButton
                  label={allDone ? t.checkin.finish : t.checkin.next}
                  icon={allDone ? undefined : 'arrow-forward'}
                  onPress={goNext}
                  style={{ marginTop: 16 }}
                />
              )}
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
};

type Unlocked = {
  fresh: boolean;
  waypointId: string;
  name: string;
  story: string;
  umkm: string;
  code: string;
  desc: string;
};

// Ticket colours, picked per code so neighbouring coupons differ.
const TICKET_THEMES: { strip: string; from: string; to: string; ink: string }[] = [
  { strip: '#0E6973', from: '#118C8C', to: '#0A9396', ink: '#fff' },
  { strip: '#BF820F', from: '#EE9B00', to: '#F2BB16', ink: '#fff' },
  { strip: '#005F73', from: '#0A9396', to: '#5FB8A8', ink: '#fff' },
];

function hashOf(text: string) {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

/** Pulls the headline benefit ("15%", "Rp5rb", "2+1", "GRATIS") out of the coupon text. */
function couponHeadline(desc: string, lang: string): { big: string; small: string } {
  const en = lang === 'en';
  const pct = desc.match(/(\d{1,2})\s?%/);
  if (pct) return { big: `${pct[1]}%`, small: en ? 'OFF' : 'DISKON' };
  const rp = desc.match(/Rp\s?([\d.,]+)/i);
  if (rp) {
    const n = parseInt(rp[1].replace(/[.,]/g, ''), 10);
    if (n > 0) return { big: n >= 1000 ? `${Math.round(n / 1000)}rb` : `${n}`, small: en ? 'RUPIAH OFF' : 'POTONGAN' };
  }
  const bxgy = desc.match(/(?:beli|buy)\s+(\d+).*?(?:gratis|get|free)\s+(\d+)/i);
  if (bxgy) return { big: `${bxgy[1]}+${bxgy[2]}`, small: en ? 'BONUS' : 'BONUS' };
  return { big: en ? 'FREE' : 'GRATIS', small: en ? 'TREAT' : 'BONUS' };
}

/** Decorative barcode drawn from the code itself, so each coupon looks distinct. */
const Barcode = ({ code, color }: { code: string; color: string }) => {
  const bars: number[] = [];
  for (let i = 0; i < code.length; i++) {
    const c = code.charCodeAt(i);
    bars.push((c % 3) + 1, ((c >> 2) % 2) + 1, ((c >> 3) % 3) + 1);
  }
  return (
    <View style={styles.barcode}>
      {bars.map((w, i) => (
        <View key={i} style={{ width: w * 1.2, height: '100%', marginRight: 1.6, backgroundColor: i % 2 ? 'transparent' : color }} />
      ))}
    </View>
  );
};

const VoucherTicket = ({
  umkm,
  desc,
  code,
  copied,
  onCopy,
}: {
  umkm: string;
  desc: string;
  code: string;
  copied: boolean;
  onCopy: () => void;
}) => {
  const { t, language } = useLanguage();
  const [height, setHeight] = useState(0);
  const theme = TICKET_THEMES[hashOf(code) % TICKET_THEMES.length];
  const head = couponHeadline(desc, language);

  return (
    <View>
      <View style={styles.ticket} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
        {/* Side strip with vertical label */}
        <View style={[styles.ticketStrip, { backgroundColor: theme.strip }]}>
          {height > 0 && (
            <View style={[styles.stripLabelWrap, { width: height, left: (STRIP_W - height) / 2, top: (height - STRIP_W) / 2 }]}>
              <Text style={styles.stripLabel}>{t.checkin.couponTag}</Text>
            </View>
          )}
        </View>

        <LinearGradient colors={[theme.from, theme.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.ticketBody}>
          <View style={styles.ticketTopRow}>
            <View>
              <Text style={styles.ticketBig}>{head.big}</Text>
              <Text style={styles.ticketSmall}>{head.small}</Text>
            </View>
          </View>
          <View style={styles.ticketShop}>
            <Ionicons name="storefront" size={12} color="#fff" />
            <Text style={styles.ticketShopText} numberOfLines={2}>{umkm}</Text>
          </View>
          {desc ? <Text style={styles.ticketDesc}>{desc}</Text> : null}

          <View style={styles.ticketBottom}>
            <View style={{ flex: 1 }}>
              <Barcode code={code} color={theme.strip} />
              <Text style={styles.codeText} selectable>{code}</Text>
            </View>
            <TouchableOpacity
              style={[styles.copyBtn, copied && styles.copyBtnDone]}
              onPress={onCopy}
              accessibilityRole="button"
              accessibilityLabel={t.checkin.copy}
            >
              <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={14} color={copied ? '#fff' : theme.strip} />
              <Text style={[styles.copyText, { color: copied ? '#fff' : theme.strip }]}>{copied ? t.checkin.copied : t.checkin.copy}</Text>
            </TouchableOpacity>
          </View>
        </LinearGradient>

        {/* Punched notches */}
        <View style={[styles.notch, { left: -11 }]} />
        <View style={[styles.notch, { right: -11 }]} />
      </View>
      <Text style={styles.voucherNote}>{t.checkin.voucherNote}</Text>
    </View>
  );
};

const STRIP_W = 44;

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32, backgroundColor: Colors.background },
  centerText: { color: Colors.inkSoft, textAlign: 'center' },

  header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, paddingBottom: 8 },
  headerTitle: { letterSpacing: -0.3, fontSize: 24, fontWeight: '700', color: Colors.ink },
  headerSub: { fontSize: 13, color: Colors.muted, fontWeight: '600' },

  scroll: { padding: 20, paddingBottom: 40 },
  progressRow: { marginBottom: 8 },
  progressText: { fontSize: 14, fontWeight: '700', color: Colors.inkSoft },
  viewSwitch: { marginTop: 18, marginBottom: 18 },

  radarCard: {
    padding: 22,
    borderRadius: 32,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    ...Shadow.card,
  },
  ringOuter: { width: 184, height: 184, borderRadius: 92, borderWidth: 14, alignItems: 'center', justifyContent: 'center' },
  ringInner: {
    width: 136,
    height: 136,
    borderRadius: 68,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  distanceVal: { fontSize: 28, fontWeight: '800' },
  stopName: { letterSpacing: -0.3, fontSize: 22, fontWeight: '700', color: Colors.ink, textAlign: 'center', marginTop: 18 },
  status: { fontSize: 15, color: Colors.inkSoft, textAlign: 'center', marginTop: 6, lineHeight: 21, fontWeight: '600' },
  accuracy: { fontSize: 12, color: Colors.muted, marginTop: 4 },
  demoTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: Colors.sunPale,
  },
  demoTagText: { fontSize: 12, fontWeight: '700', color: Colors.sun },
  dateNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    alignSelf: 'stretch',
    gap: 8,
    marginTop: 18,
    padding: 12,
    borderRadius: 14,
    backgroundColor: Colors.sunPale,
  },
  dateNoteText: { flex: 1, fontSize: 13, lineHeight: 19, color: Colors.inkSoft, fontWeight: '600' },
  checkinError: { marginTop: 12, fontSize: 13, color: Colors.danger, fontWeight: '600', textAlign: 'center' },
  links: { flexDirection: 'row', gap: 20, marginTop: 14 },
  link: { fontSize: 13, fontWeight: '700', color: Colors.primary, textDecorationLine: 'underline' },

  listHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28, marginBottom: 12 },
  listTitle: { letterSpacing: -0.3, fontSize: 21, fontWeight: '700', color: Colors.ink },
  stop: {
    padding: 14,
    borderRadius: 20,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: 'transparent',
    marginBottom: 10,
  },
  stopActive: { borderColor: Colors.primary },
  stopHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  stopLegs: { marginLeft: 48 },
  stopDot: { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.primaryPale, alignItems: 'center', justifyContent: 'center' },
  stopNum: { fontSize: 14, fontWeight: '800', color: Colors.primary },
  stopTitle: { fontSize: 15, fontWeight: '700', color: Colors.ink },
  stopMeta: { fontSize: 12, color: Colors.muted, marginTop: 2, fontWeight: '600' },
  stopVoucher: { fontSize: 12, color: Colors.sun, marginTop: 2, fontWeight: '800', letterSpacing: 0.5 },

  overlay: { flex: 1, backgroundColor: Colors.overlay, justifyContent: 'flex-end' },
  sheet: { backgroundColor: Colors.background, borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24 },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: Colors.border, marginBottom: 16 },
  successRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginBottom: 16 },
  successIcon: { width: 52, height: 52, borderRadius: 26, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
  sheetTitle: { letterSpacing: -0.3, fontSize: 24, fontWeight: '700', color: Colors.ink },
  sheetSub: { fontSize: 14, color: Colors.inkSoft, fontWeight: '600' },
  storyLabel: { fontSize: 12, fontWeight: '700', color: Colors.muted, letterSpacing: 0.6, textTransform: 'uppercase' },
  story: { fontSize: 15, lineHeight: 23, color: Colors.inkSoft, marginTop: 6 },
  sheetTitleSm: { fontSize: 19, fontWeight: '800', color: Colors.ink, letterSpacing: -0.3 },

  ticket: {
    flexDirection: 'row',
    borderRadius: 18,
    overflow: 'visible',
    ...Shadow.card,
  },
  ticketStrip: {
    width: STRIP_W,
    borderTopLeftRadius: 18,
    borderBottomLeftRadius: 18,
    overflow: 'hidden',
  },
  stripLabelWrap: {
    position: 'absolute',
    height: STRIP_W,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '-90deg' }],
  },
  stripLabel: { fontSize: 15, fontWeight: '800', color: '#fff', letterSpacing: 4 },
  ticketBody: {
    flex: 1,
    paddingVertical: 16,
    paddingLeft: 20,
    paddingRight: 18,
    borderTopRightRadius: 18,
    borderBottomRightRadius: 18,
  },
  ticketTopRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  ticketBig: { fontSize: 40, lineHeight: 44, fontWeight: '800', color: '#fff', letterSpacing: -1 },
  ticketSmall: { fontSize: 11, fontWeight: '800', color: 'rgba(255,255,255,0.85)', letterSpacing: 2 },
  ticketShop: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 },
  ticketShopText: { flexShrink: 1, fontSize: 14, fontWeight: '800', color: '#fff' },
  ticketDesc: { fontSize: 13, lineHeight: 19, color: '#fff', marginTop: 4, opacity: 0.92 },
  ticketBottom: { flexDirection: 'row', alignItems: 'flex-end', gap: 12, marginTop: 14 },
  barcode: {
    flexDirection: 'row',
    height: 30,
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 4,
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  notch: {
    position: 'absolute',
    top: '50%',
    marginTop: -11,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.background,
  },
  codeText: { fontSize: 13, fontWeight: '800', color: '#fff', letterSpacing: 1.5, marginTop: 6 },
  copyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: '#fff',
  },
  copyBtnDone: { backgroundColor: Colors.primary },
  copyText: { fontSize: 13, fontWeight: '800' },
  voucherNote: { fontSize: 12, color: Colors.muted, marginTop: 10, marginBottom: 20, textAlign: 'center' },

  stopDone: { backgroundColor: Colors.mintPale },
  stopDoneText: { fontSize: 12, color: Colors.teal, marginTop: 2, fontWeight: '600' },
  viewChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 30,
    paddingHorizontal: 10,
    borderRadius: 15,
    backgroundColor: Colors.sunPale,
  },
  viewChipText: { fontSize: 12, fontWeight: '700', color: Colors.amber },
});
