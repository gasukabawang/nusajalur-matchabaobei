import React, { useEffect, useMemo, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
  ImageBackground,
  Linking,
  Modal,
  useWindowDimensions,
} from 'react-native';
import { Text } from '../components/Text';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Colors, Shadow } from '../theme/colors';
import { apiService } from '../api/apiService';
import { storyBodyDirect } from '../api/partners';
import { usePartnerData } from '../hooks/usePartnerData';
import { openDirectionsTo, openRouteInMaps } from '../utils/maps';
import { wikiImages } from '../api/wikiImages';
import {
  Trail,
  PricingCalculation,
  CulturalContextResponse,
  CulturalEventItem,
  CulturalStoryItem,
  HealthSupportResponse,
  NearbyPlaceItem,
  PassDetail,
  PharmacySupportItem,
} from '../types';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { fmt, Language, TranslationKeys } from '../i18n/translations';
import { formatDistance } from '../utils/location';
import { Avatar, LegStats, LinkChip, PillButton } from '../components/ui';
import { splitLegs } from '../utils/legs';
import { errorText } from '../utils/errors';
import { curatorBio, formatDate, formatIDR, nextDays, stopText, trailImage, trailText } from '../utils/format';
import { remoteImage } from '../utils/image';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Tab = 'route' | 'around' | 'safety';

// Off-peak window on the backend is 05:00–08:30.
const pad2 = (n: number) => String(n).padStart(2, '0');
const nowHHMM = () => {
  const d = new Date();
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
};

const TIME_SLOTS = [
  { time: '06:30', offPeak: true },
  { time: '08:00', offPeak: true },
  { time: '10:00', offPeak: false },
  { time: '15:00', offPeak: false },
];

export const TrailDetailScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
  const { trailId } = route.params;
  const { t, language } = useLanguage();
  const { user } = useAuth();
  // Curators preview trails as walkers see them, but don't book.
  const curatorMode = !!user?.curator_id;
  const insets = useSafeAreaInsets();
  const days = useMemo(() => nextDays(5, language), [language]);

  const [trail, setTrail] = useState<Trail | null>(null);
  const [pricing, setPricing] = useState<PricingCalculation | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('route');
  // Today's slots that have already started can't be booked; if none is left, booking starts tomorrow.
  const slotPassed = (iso: string, time: string) => iso === days[0].iso && time <= nowHHMM();
  const firstOpenSlot = (iso: string) => TIME_SLOTS.find((s) => !slotPassed(iso, s.time))?.time;
  const todayFull = !firstOpenSlot(days[0].iso);
  const [visitDate, setVisitDate] = useState(() => (firstOpenSlot(days[0].iso) ? days[0].iso : days[1].iso));
  const [visitTime, setVisitTime] = useState(() => firstOpenSlot(visitDate) ?? TIME_SLOTS[0].time);
  const pickDate = (iso: string) => {
    setVisitDate(iso);
    if (slotPassed(iso, visitTime)) setVisitTime(firstOpenSlot(iso) ?? TIME_SLOTS[0].time);
  };

  const [pricingLoading, setPricingLoading] = useState(false);

  const [sheet, setSheet] = useState<'closed' | 'summary' | 'success'>('closed');
  const [buying, setBuying] = useState(false);
  const [buyError, setBuyError] = useState<string | null>(null);
  const [newPass, setNewPass] = useState<PassDetail | null>(null);
  // Stories and the full list of places open once the user holds a pass for this trail.
  const [ownsPass, setOwnsPass] = useState(false);
  useEffect(() => {
    if (curatorMode) return;
    apiService
      .getMyTrips()
      .then((h) => setOwnsPass(h.passes.some((p) => p.trail_id === trailId && p.status !== 'EXPIRED')))
      .catch(() => {});
  }, [trailId]);
  const locked = !curatorMode && !ownsPass;

  // The clock keeps moving while the page is open: re-check the choice whenever the schedule sheet opens.
  useEffect(() => {
    if (sheet !== 'summary') return;
    if (todayFull && visitDate === days[0].iso) pickDate(days[1].iso);
    else if (slotPassed(visitDate, visitTime)) setVisitTime(firstOpenSlot(visitDate) ?? TIME_SLOTS[0].time);
  }, [sheet]);

  const { culture, health, places, loading: partnerLoading, reload: loadPartners } = usePartnerData(trail);

  useEffect(() => {
    setLoadError(null);
    apiService
      .getTrailDetail(trailId)
      .then(setTrail)
      .catch((err) => setLoadError(errorText(err, t, language, t.detail.loadError)));
  }, [trailId]);

  useEffect(() => {
    setPricingLoading(true);
    apiService
      .getTrailPricing(trailId, visitTime, visitDate)
      .then(setPricing)
      .catch(() => setPricing(null))
      .finally(() => setPricingLoading(false));
  }, [trailId, visitTime, visitDate]);

  const book = async () => {
    setBuying(true);
    setBuyError(null);
    try {
      const pass = await apiService.purchasePass({ trail_id: trailId, visit_date: visitDate, visit_time: visitTime });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setNewPass(pass);
      setOwnsPass(true);
      setSheet('success');
    } catch (err: any) {
      setBuyError(errorText(err, t, language, t.common.error));
    } finally {
      setBuying(false);
    }
  };

  if (!trail) {
    return (
      <View style={styles.center}>
        {loadError ? (
          <>
            <Ionicons name="cloud-offline-outline" size={40} color={Colors.muted} />
            <Text style={styles.centerText}>{loadError}</Text>
            <PillButton label={t.common.close} variant="soft" onPress={() => navigation.goBack()} />
          </>
        ) : (
          <ActivityIndicator color={Colors.primary} />
        )}
      </View>
    );
  }

  const { title, description } = trailText(trail, language);
  const waypoints = trail.waypoints ?? [];
  const radius = waypoints[0]?.radius_m ?? 50;
  const legs = splitLegs(waypoints, trail);
  const selectedSlot = TIME_SLOTS.find((s) => s.time === visitTime);
  // Cheapest slot is off-peak: base price minus the 20% morning discount.
  const fromPrice = Math.round(trail.price_idr * 0.8);

  const rainRisk = pricing?.rain_risk ?? null;
  const rain = rainRisk && rainRisk.level !== 'unknown' ? rainRisk : null;
  const event = pricing?.event_demand && pricing.event_demand.multiplier > 1 ? pricing.event_demand : null;

  return (
    <View style={styles.container}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 130 }}>
        {/* Hero */}
        <ImageBackground source={remoteImage(trailImage(trail.id, 'hero'))} style={styles.hero}>
          <LinearGradient
            colors={['rgba(0,35,43,0.5)', 'rgba(0,35,43,0)', 'rgba(0,35,43,0.75)']}
            locations={[0, 0.35, 1]}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.heroBar, { paddingTop: insets.top + 8 }]}>
            <TouchableOpacity
              style={styles.roundBtn}
              onPress={() => navigation.goBack()}
              accessibilityRole="button"
              accessibilityLabel="Back"
            >
              <Ionicons name="chevron-back" size={22} color={Colors.ink} />
            </TouchableOpacity>
          </View>
          <View style={styles.heroBottom}>
            <View style={styles.themeChip}>
              <Text style={styles.themeChipText}>{t.home.themes[trail.theme] ?? trail.theme}</Text>
            </View>
            <Text style={styles.title}>{title}</Text>
            <View style={styles.placeRow}>
              <Ionicons name="location-outline" size={15} color="rgba(255,255,255,0.9)" />
              <Text style={styles.placeText}>
                {trail.city} · {waypoints.length} {t.common.stops}
              </Text>
            </View>
          </View>
        </ImageBackground>

        <View style={styles.body}>
          <Text style={styles.desc}>{description}</Text>

          {/* Quick facts */}
          <View style={styles.facts}>
            <Fact icon="walk" tint={Colors.tealPale} color={Colors.teal} value={`${trail.distance_km} km`} label={t.detail.distance} />
            <Fact icon="time" tint={Colors.sunPale} color={Colors.amber} value={`${trail.est_duration_min} ${t.common.min}`} label={t.detail.duration} />
            <Fact icon="flame" tint="#FBE7DD" color="#C2582B" value={`${trail.est_kcal}`} label={t.detail.kcal} />
            <Fact icon="footsteps" tint={Colors.primaryPale} color={Colors.primary} value={trail.est_steps.toLocaleString('id-ID')} label={t.detail.steps} />
          </View>

          {/* Weather for the chosen visit (public Open-Meteo forecast) */}
          <WeatherCard
            rain={rain}
            loading={pricingLoading}
            when={(() => {
              // The forecast is per day, so the card names the day, not an hour.
              const d = days.find((x) => x.iso === visitDate);
              if (!d) return '';
              return d.iso === days[0].iso
                ? fmt(t.detail.weatherToday, { day: d.day })
                : fmt(t.detail.weatherSlot, { day: `${d.weekday}, ${d.day}` });
            })()}
            onChange={() => {
              if (curatorMode) return;
              setBuyError(null);
              setSheet('summary');
            }}
            t={t}
          />

          {/* Curator */}
          <View style={styles.curator}>
            <Avatar uri={trail.curator.avatar_url} name={trail.curator.name} size={48} />
            <View style={{ flex: 1 }}>
              <Text style={styles.curatorBy}>{t.detail.curatedBy}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={styles.curatorName} numberOfLines={1}>{trail.curator.name}</Text>
                <Ionicons name="checkmark-circle" size={15} color={Colors.teal} />
              </View>
              <Text style={styles.curatorBio} numberOfLines={2}>{curatorBio(trail.curator, language)}</Text>
            </View>
          </View>

          {/* What the pass unlocks: the route is free to look at, the pass opens it up on site */}
          <View style={styles.perks}>
            <Text style={styles.perksTitle}>{t.detail.perksTitle}</Text>
            <Perk icon="book-outline" text={fmt(t.detail.perksStories, { n: waypoints.length })} />
            <Perk
              icon="ticket-outline"
              text={fmt(t.detail.perksVouchers, { n: waypoints.filter((w) => w.umkm_name).length })}
            />
            <Perk icon="footsteps-outline" text={t.detail.perksTracking} />
            <Perk icon="heart-outline" text={fmt(t.detail.perksCurator, { name: trail.curator.name })} />
          </View>

          {/* Tabs */}
          <View style={styles.tabs}>
            {(
              [
                { key: 'route', label: t.detail.tabRoute },
                { key: 'around', label: t.detail.tabAround },
                { key: 'safety', label: t.detail.tabSafety },
              ] as { key: Tab; label: string }[]
            ).map((it) => {
              const active = tab === it.key;
              return (
                <TouchableOpacity
                  key={it.key}
                  onPress={() => setTab(it.key)}
                  style={[styles.tab, active && styles.tabActive]}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[styles.tabText, active && styles.tabTextActive]}>{it.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {tab === 'route' && (
            <View>
              <Text style={styles.hint}>{fmt(t.detail.stopsHint, { r: radius })}</Text>
              {waypoints.length > 1 && (
                <LinkChip
                  label={t.detail.routeInMaps}
                  icon="map-outline"
                  onPress={() => openRouteInMaps(waypoints)}
                  style={{ marginTop: 12 }}
                />
              )}
              <View style={{ marginTop: 16 }}>
                {waypoints.map((wp, idx) => (
                  <View key={wp.id} style={styles.stop}>
                    <View style={styles.rail}>
                      <View style={styles.railDot} />
                      {idx < waypoints.length - 1 && <View style={styles.railLine} />}
                    </View>
                    <View style={styles.stopCard}>
                      <Text style={styles.stopLabel}>{fmt(t.detail.stopLabel, { n: wp.sequence })}</Text>
                      <Text style={styles.stopName}>{wp.name}</Text>
                      <LegStats
                        leg={legs[wp.id]}
                        first={idx === 0}
                        startLabel={t.detail.legStart}
                        stepsUnit={t.common.stepsUnit}
                        kcalUnit={t.common.kcalUnit}
                      />
                      <Text style={styles.stopDesc}>
                        {stopText(wp.id, language, { description: wp.description }).description}
                      </Text>
                      <LinkChip
                        label={t.detail.stopDirections}
                        icon="navigate-outline"
                        onPress={() => openDirectionsTo(wp)}
                        style={{ marginTop: 10 }}
                      />
                      <View style={styles.voucher}>
                        <Ionicons name="pricetag" size={13} color={Colors.amber} />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.voucherName}>{wp.umkm_name}</Text>
                          <Text style={styles.voucherText}>
                            {stopText(wp.id, language, { promo: wp.promo_teaser }).promo}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          {tab === 'around' && (
            <AroundTab
              culture={culture}
              places={places?.places ?? []}
              rainy={rainRisk?.level === 'medium' || rainRisk?.level === 'high'}
              loading={partnerLoading}
              onRetry={loadPartners}
              t={t}
              lang={language}
              locked={locked}
              onUnlock={() => {
                setBuyError(null);
                setSheet('summary');
              }}
            />
          )}

          {tab === 'safety' && (
            <SafetyTab health={health} loading={partnerLoading} t={t} />
          )}
        </View>
      </ScrollView>

      {/* Bottom bar */}
      {curatorMode ? (
        <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <View style={styles.previewIcon}>
            <Ionicons name="eye-outline" size={20} color={Colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Text style={styles.previewTitle}>{t.curator.previewMode}</Text>
              {trail.curator?.id === user?.curator_id ? (
                <View style={styles.ownTag}>
                  <Text style={styles.ownTagText}>{t.curator.yourTrail}</Text>
                </View>
              ) : null}
              {trail.status === 'ARCHIVED' ? (
                <View style={[styles.ownTag, { backgroundColor: Colors.surfaceAlt }]}>
                  <Text style={[styles.ownTagText, { color: Colors.muted }]}>{t.curator.inactive}</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.previewSub}>{t.curator.previewSub}</Text>
          </View>
        </View>
      ) : trail.status === 'ARCHIVED' ? (
        // Paused by its curator: no new bookings, but ticket holders can still read the page.
        <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <View style={[styles.previewIcon, { backgroundColor: Colors.surfaceAlt }]}>
            <Ionicons name="pause" size={18} color={Colors.muted} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.previewTitle}>{t.curator.unavailable}</Text>
            <Text style={styles.previewSub}>{t.curator.unavailableSub}</Text>
          </View>
        </View>
      ) : (
      <View style={[styles.bottom, { paddingBottom: Math.max(insets.bottom, 14) }]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.fromLabel}>{t.detail.from}</Text>
          <Text style={styles.fromVal} numberOfLines={1} adjustsFontSizeToFit>
            {formatIDR(fromPrice)}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.bookBtn}
          activeOpacity={0.88}
          onPress={() => {
            setBuyError(null);
            setSheet('summary');
          }}
          accessibilityRole="button"
        >
          <Text style={styles.bookText}>{t.detail.book}</Text>
        </TouchableOpacity>
      </View>
      )}

      {/* Booking sheet */}
      <Modal visible={sheet !== 'closed'} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={() => setSheet('closed')}>
        <View style={styles.overlay}>
          <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => !buying && setSheet('closed')} />
          <View style={[styles.modal, { paddingBottom: Math.max(insets.bottom, 20) + 4 }]}>
            <View style={styles.handle} />
            {sheet === 'success' && newPass ? (
              <View style={{ alignItems: 'center', gap: 10 }}>
                <View style={styles.successIcon}>
                  <Ionicons name="checkmark" size={36} color="#fff" />
                </View>
                <Text style={styles.modalTitle}>{t.checkout.successTitle}</Text>
                <Text style={[styles.hint, { textAlign: 'center' }]}>{t.checkout.successSub}</Text>
                <PillButton
                  label={t.checkout.startNow}
                  style={{ alignSelf: 'stretch', marginTop: 8 }}
                  onPress={() => {
                    setSheet('closed');
                    navigation.navigate('Checkin', { passId: newPass.id, trailId: trail.id });
                  }}
                />
                <PillButton
                  label={t.checkout.viewPasses}
                  variant="ghost"
                  style={{ alignSelf: 'stretch' }}
                  onPress={() => {
                    setSheet('closed');
                    navigation.navigate('MainTabs', { screen: 'PassesTab' });
                  }}
                />
              </View>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} bounces={false}>
                <Text style={styles.modalTitle}>{t.checkout.title}</Text>
                <Text style={styles.modalSub} numberOfLines={1}>{title}</Text>

                <Text style={styles.fieldLabel}>{t.checkout.date}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {days.map((d) => {
                    const active = d.iso === visitDate;
                    const full = d.iso === days[0].iso && todayFull;
                    return (
                      <TouchableOpacity
                        key={d.iso}
                        onPress={() => pickDate(d.iso)}
                        disabled={full}
                        style={[styles.day, active && styles.optActive, full && styles.optDisabled]}
                        accessibilityState={{ selected: active, disabled: full }}
                      >
                        <Text style={[styles.dayWeek, active && styles.optTextActive]}>{d.weekday}</Text>
                        <Text style={[styles.dayNum, active && styles.optTextActive]}>{d.day}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                {todayFull && <Text style={styles.slotNote}>{t.checkout.todayFull}</Text>}

                <Text style={styles.fieldLabel}>{t.checkout.time}</Text>
                <View style={styles.timeRow}>
                  {TIME_SLOTS.map((slot) => {
                    const active = slot.time === visitTime;
                    const passed = slotPassed(visitDate, slot.time);
                    return (
                      <TouchableOpacity
                        key={slot.time}
                        onPress={() => setVisitTime(slot.time)}
                        disabled={passed}
                        style={[styles.time, active && styles.optActive, passed && styles.optDisabled]}
                        accessibilityState={{ selected: active, disabled: passed }}
                      >
                        <Text style={[styles.timeText, active && styles.optTextActive]}>{slot.time}</Text>
                        {slot.offPeak && (
                          <View style={styles.saveBadge}>
                            <Text style={styles.saveText}>−20%</Text>
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {!todayFull && visitDate === days[0].iso && TIME_SLOTS.some((s) => slotPassed(visitDate, s.time)) && (
                  <Text style={styles.slotNote}>{t.checkout.pastSlots}</Text>
                )}

                <View style={styles.infoList}>
                  {!selectedSlot?.offPeak && (
                    <InfoLine icon="sunny-outline" color={Colors.amber} text={t.checkout.offPeakNote} />
                  )}
                  <InfoLine
                    icon="rainy-outline"
                    color={rain && rain.probability >= 70 ? Colors.danger : Colors.teal}
                    text={
                      rain
                        ? fmt(t.checkout.rain, { p: rain.probability })
                        : t.checkout.weatherUnknown
                    }
                  />
                  {event && (
                    <InfoLine icon="people-outline" color={Colors.primary} text={fmt(t.checkout.event, { name: event.event_name || '-' })} />
                  )}
                </View>

                {pricing ? (
                  <>
                    <View style={styles.receipt}>
                      <Line label={t.checkout.base} value={formatIDR(pricing.base_trail_price_idr)} />
                      <Line label={fmt(t.checkout.stopsFee, { n: pricing.num_waypoints })} value={formatIDR(pricing.waypoint_subtotal_idr)} />
                      {pricing.discount_amount_idr > 0 && (
                        <Line label={t.checkout.discount} value={`−${formatIDR(pricing.discount_amount_idr)}`} color={Colors.teal} />
                      )}
                      <View style={styles.divider} />
                      <Line label={t.checkout.total} value={formatIDR(pricing.final_price_idr)} bold />
                    </View>

                    <Text style={styles.fieldLabel}>{t.checkout.split}</Text>
                    <View style={styles.splitBar}>
                      <View style={{ flex: 70, backgroundColor: Colors.teal }} />
                      <View style={{ flex: 15, backgroundColor: Colors.primary }} />
                      <View style={{ flex: 15, backgroundColor: Colors.lemon }} />
                    </View>
                    <View style={styles.legend}>
                      <Legend color={Colors.teal} label={`${t.checkout.umkm} 70%`} />
                      <Legend color={Colors.primary} label={`${t.checkout.curator} 15%`} />
                      <Legend color={Colors.lemon} label={`${t.checkout.platform} 15%`} />
                    </View>
                  </>
                ) : (
                  <View style={{ paddingVertical: 24 }}>
                    <ActivityIndicator color={Colors.primary} />
                  </View>
                )}

                {buyError && <Text style={styles.buyError}>{buyError}</Text>}
                <PillButton
                  label={pricing ? `${t.checkout.confirm} · ${formatIDR(pricing.final_price_idr)}` : t.checkout.confirm}
                  onPress={book}
                  loading={buying}
                  disabled={!pricing || pricingLoading}
                  style={{ marginTop: 20 }}
                />
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

/* ---------- Tabs ---------- */


export const AroundTab: React.FC<{
  culture: CulturalContextResponse | null;
  places: NearbyPlaceItem[];
  rainy: boolean;
  loading: boolean;
  onRetry: () => void;
  t: TranslationKeys;
  lang: Language;
  /** Before buying: stories are locked and only a taste of the places is shown. */
  locked?: boolean;
  onUnlock?: () => void;
}> = ({ culture, places, rainy, loading, onRetry, t, lang, locked = false, onUnlock }) => {
  const [openEvent, setOpenEvent] = useState<CulturalEventItem | null>(null);
  const [openStory, setOpenStory] = useState<CulturalStoryItem | null>(null);
  const [photos, setPhotos] = useState<Record<string, string | null>>({});

  // Kel 3 sends no pictures: events get a photo of their venue, stories the photo of their Wikipedia article.
  useEffect(() => {
    if (!culture) return;
    let alive = true;
    const qs = [...culture.events.map((e) => e.location_name || ''), ...culture.stories.map((s) => s.title)];
    wikiImages(qs).then((r) => alive && setPhotos(r));
    return () => {
      alive = false;
    };
  }, [culture]);
  const eventPhoto = (e: CulturalEventItem) => (e.location_name ? photos[e.location_name.trim()] ?? null : null);
  const storyPhoto = (s: CulturalStoryItem) => photos[s.title.trim()] ?? null;

  if (loading) return <Loading />;
  const events = culture?.events ?? [];
  const stories = culture?.stories ?? [];
  const offline = !culture || culture.source === 'fallback';
  // When rain is expected, indoor places go first (stable sort keeps distance order).
  const ordered = rainy ? [...places].sort((a, b) => Number(a.outdoor) - Number(b.outdoor)) : places;
  const PREVIEW = 2;
  const shownPlaces = locked ? ordered.slice(0, PREVIEW) : ordered;
  const hiddenPlaces = ordered.length - shownPlaces.length;

  return (
    <View style={{ gap: 12 }}>
      {ordered.length > 0 && (
        <>
          <Text style={[styles.groupTitle, styles.firstTitle]}>{t.detail.placesTitle}</Text>
          <Text style={styles.hint}>{rainy ? t.detail.placesRainSub : t.detail.placesSub}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardRow} style={{ marginRight: -20 }}>
            {shownPlaces.map((pl) => (
              <PlaceCard key={pl.id} place={pl} rainy={rainy} t={t} />
            ))}
            {hiddenPlaces > 0 && (
              <LockedMoreCard label={fmt(t.detail.lockedMore, { n: hiddenPlaces })} t={t} onPress={onUnlock} />
            )}
          </ScrollView>
        </>
      )}
      {events.length === 0 && stories.length === 0 ? (
        ordered.length > 0 ? null : (
        <EmptyState
          icon={offline ? 'cloud-offline-outline' : 'calendar-clear-outline'}
          title={offline ? t.detail.offlineTitle : t.detail.cultureEmptyTitle}
          text={offline ? t.detail.partnerOffline : culture?.source === 'skipped' ? t.detail.cultureSkipped : t.detail.cultureEmpty}
          onRetry={offline ? onRetry : undefined}
          retryLabel={t.common.retry}
        />
        )
      ) : (
        <>
          {events.length > 0 && <Text style={[styles.groupTitle, ordered.length === 0 && styles.firstTitle]}>{t.detail.eventsTitle}</Text>}
          {events.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardRow} style={{ marginRight: -20 }}>
              {events.map((ev) => (
                <EventCard key={ev.id} event={ev} photo={eventPhoto(ev)} onPress={() => setOpenEvent(ev)} t={t} lang={lang} />
              ))}
            </ScrollView>
          )}
          {stories.length > 0 && <Text style={[styles.groupTitle, ordered.length === 0 && events.length === 0 && styles.firstTitle]}>{t.detail.storiesTitle}</Text>}
          {stories.length > 0 && locked && (
            <View style={styles.lockHintRow}>
              <Ionicons name="lock-closed" size={13} color={Colors.muted} />
              <Text style={[styles.hint, { flex: 1 }]}>{t.detail.storiesLocked}</Text>
            </View>
          )}
          {stories.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardRow} style={{ marginRight: -20 }}>
              {stories.map((st) => (
                <StoryCard
                  key={st.id}
                  story={st}
                  photo={storyPhoto(st)}
                  locked={locked}
                  onPress={() => (locked ? onUnlock?.() : setOpenStory(st))}
                  t={t}
                />
              ))}
            </ScrollView>
          )}
        </>
      )}
      <EventSheet event={openEvent} photo={openEvent ? eventPhoto(openEvent) : null} onClose={() => setOpenEvent(null)} t={t} lang={lang} />
      <StorySheet story={openStory} photo={openStory ? storyPhoto(openStory) : null} onClose={() => setOpenStory(null)} t={t} />
    </View>
  );
};

export const SafetyTab: React.FC<{
  health: HealthSupportResponse | null;
  loading: boolean;
  t: TranslationKeys;
}> = ({ health, loading, t }) => {
  // Kel 2 only covers Bandung, so far-away results are hidden.
  const pharmacies = (health?.pharmacies ?? []).filter((ph) => ph.distance_m == null || ph.distance_m <= 15000);

  return (
    <View style={{ gap: 12 }}>
      {/* Always useful, needs no partner data */}
      <View style={styles.emergency}>
        <View style={[styles.rowIcon, { backgroundColor: 'rgba(255,255,255,0.18)' }]}>
          <Ionicons name="call" size={18} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.emergencyTitle}>{t.detail.emergency}</Text>
          <Text style={styles.emergencySub}>{t.detail.emergencySub}</Text>
        </View>
        <TouchableOpacity style={styles.callBtn} onPress={() => Linking.openURL('tel:112')} accessibilityRole="button">
          <Text style={styles.callText}>{t.detail.call}</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <Loading />
      ) : (
        <>
          {/* Only shown when Kel 2 actually returns pharmacies near this route */}
          {pharmacies.length > 0 && (
            <>
              <Text style={styles.groupTitle}>{t.detail.pharmaciesTitle}</Text>
              <Text style={styles.hint}>{t.detail.pharmaciesSub}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.cardRow} style={{ marginRight: -20 }}>
                {pharmacies.map((ph, i) => (
                  <PharmacyCard key={`${ph.name}-${i}`} pharmacy={ph} t={t} />
                ))}
              </ScrollView>
            </>
          )}
        </>
      )}
    </View>
  );
};

/* ---------- Small pieces ---------- */

const Perk = ({ icon, text }: { icon: IconName; text: string }) => (
  <View style={styles.perkRow}>
    <View style={styles.perkIcon}>
      <Ionicons name={icon} size={16} color={Colors.primary} />
    </View>
    <Text style={styles.perkText}>{text}</Text>
  </View>
);

function placeHours(pl: NearbyPlaceItem, t: TranslationKeys) {
  if (pl.closed_today) return t.detail.placeClosed;
  if (!pl.opens || !pl.closes) return null;
  if (pl.opens === '00:00' && pl.closes >= '23:59') return t.detail.placeAllDay;
  return fmt(t.detail.placeHours, { o: pl.opens.replace(':', '.'), c: pl.closes.replace(':', '.') });
}

const PharmacyCard = ({ pharmacy: ph, t }: { pharmacy: PharmacySupportItem; t: TranslationKeys }) => {
  const stock = [ph.stock?.p3k ? t.detail.stockP3k : null, ph.stock?.obat_umum ? t.detail.stockMeds : null].filter(Boolean).join(' · ');
  return (
    <TouchableOpacity
      style={styles.placeCard}
      activeOpacity={0.9}
      onPress={() => openPlaceInMaps(ph.name, ph.lat, ph.lon, ph.address)}
      accessibilityRole="link"
      accessibilityLabel={`${ph.name}, ${t.detail.openMaps}`}
    >
      <View style={styles.pharmHead}>
        <View style={styles.pharmIcon}>
          <Ionicons name="medkit" size={20} color={Colors.primary} />
        </View>
        {ph.distance_m != null && (
          <View style={styles.pharmDist}>
            <Ionicons name="walk" size={11} color={Colors.primary} />
            <Text style={styles.pharmDistText}>{formatDistance(ph.distance_m)}</Text>
          </View>
        )}
      </View>
      <View style={styles.placeBody}>
        <Text style={styles.placeName} numberOfLines={2}>{ph.name}</Text>
        {ph.address ? <Text style={styles.placeMetaText} numberOfLines={2}>{ph.address}</Text> : null}
        {stock ? <Text style={styles.placeCat}>{stock}</Text> : null}
        <View style={[styles.placeMeta, { marginTop: 4 }]}>
          <Ionicons name="navigate" size={12} color={Colors.teal} />
          <Text style={styles.mapsLink}>{t.detail.openMaps}</Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

/** Icon + gradient shown when no photo was found, picked from what the event or story is about. */
const KIND_ART: { re: RegExp; icon: IconName; colors: [string, string] }[] = [
  { re: /tari|jaipong|ronggeng|merak/i, icon: 'body', colors: ['#BF820F', '#EE9B00'] },
  { re: /tembang|musik|kacapi|kecapi|gamelan|degung|calung|angklung|konser|pantun/i, icon: 'musical-notes', colors: ['#005F73', '#0A9396'] },
  { re: /pasar|kuliner|makan|jajan|food|seblak|cilok|cimol|cireng|lotek|bajigur|timbel|misro|kocok/i, icon: 'restaurant', colors: ['#B5452F', '#EE9B00'] },
  { re: /diskusi|seminar|talk|sejarah|museum/i, icon: 'library', colors: ['#0B2E36', '#005F73'] },
  { re: /dongeng|cerita|legenda|sangkuriang/i, icon: 'book', colors: ['#0A9396', '#BAD9CE'] },
  { re: /pawai|festival|karnaval|parade|malam/i, icon: 'sparkles', colors: ['#005F73', '#F2BB16'] },
];
const artFor = (text: string, fallback: IconName = 'sparkles') =>
  KIND_ART.find((k) => k.re.test(text)) ?? { icon: fallback, colors: ['#005F73', '#0A9396'] as [string, string] };

/** A photo, or a designed placeholder when there is none (never an empty grey box). */
const CardArt = ({ photo, text, fallbackIcon, style }: { photo: string | null; text: string; fallbackIcon?: IconName; style: any }) => {
  if (photo) return <Image source={remoteImage(photo)} style={style} />;
  const art = artFor(text, fallbackIcon);
  return (
    <LinearGradient colors={art.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[style, styles.artBox]}>
      <Ionicons name={art.icon} size={84} color="rgba(255,255,255,0.18)" style={styles.artBig} />
      <Ionicons name={art.icon} size={30} color="#fff" />
    </LinearGradient>
  );
};

const MONTHS: Record<Language, string[]> = {
  id: ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES'],
  en: ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'],
};

/** "Hari ini" / "Besok" for events that are that close, else null. */
function eventSoon(ev: CulturalEventItem, t: TranslationKeys): string | null {
  if (!ev.start_date) return null;
  const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const now = new Date();
  const today = day(now);
  const tomorrow = day(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const end = ev.end_date || ev.start_date;
  if (ev.start_date <= today && end >= today) return t.detail.eventToday;
  if (ev.start_date === tomorrow) return t.detail.eventTomorrow;
  return null;
}

const EventCard = ({ event, photo, onPress, t, lang }: { event: CulturalEventItem; photo: string | null; onPress: () => void; t: TranslationKeys; lang: Language }) => {
  const [y, m, d] = (event.start_date || '').split('-').map(Number);
  const soon = eventSoon(event, t);
  const setting = event.setting ? t.detail.eventSetting[event.setting] : null;
  return (
    <TouchableOpacity style={styles.evCard} activeOpacity={0.9} onPress={onPress} accessibilityRole="button" accessibilityLabel={event.name}>
      <View>
        <CardArt photo={photo} text={`${event.name} ${event.description ?? ''}`} fallbackIcon="calendar" style={styles.evImg} />
        <LinearGradient colors={['transparent', 'rgba(5,32,38,0.55)']} style={styles.evShade} />
        {y && m && d ? (
          <View style={styles.evDate}>
            <Text style={styles.evDay}>{d}</Text>
            <Text style={styles.evMonth}>{MONTHS[lang][m - 1]}</Text>
          </View>
        ) : null}
        {soon && (
          <View style={styles.evSoon}>
            <View style={styles.evSoonDot} />
            <Text style={styles.evSoonText}>{soon}</Text>
          </View>
        )}
        {setting && (
          <View style={styles.evSetting}>
            <Ionicons name={event.setting === 'indoor' ? 'home' : 'sunny'} size={11} color="#fff" />
            <Text style={styles.evSettingText}>{setting}</Text>
          </View>
        )}
      </View>
      <View style={styles.placeBody}>
        <Text style={styles.placeName} numberOfLines={2}>{event.name}</Text>
        {event.location_name ? (
          <View style={styles.placeMeta}>
            <Ionicons name="location" size={12} color={Colors.teal} />
            <Text style={styles.placeMetaText} numberOfLines={1}>{event.location_name}</Text>
          </View>
        ) : null}
        {event.expected_attendance ? (
          <View style={styles.placeMeta}>
            <Ionicons name="people" size={12} color={Colors.amber} />
            <Text style={styles.placeMetaText}>{fmt(t.detail.eventPeople, { n: event.expected_attendance.toLocaleString('id-ID') })}</Text>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
};

const StoryCard = ({
  story,
  photo,
  onPress,
  t,
  locked = false,
}: {
  story: CulturalStoryItem;
  photo: string | null;
  onPress: () => void;
  t: TranslationKeys;
  locked?: boolean;
}) => {
  const type = story.type ? t.detail.storyType[story.type] ?? story.type : null;
  return (
    <TouchableOpacity
      style={styles.stCard}
      activeOpacity={0.9}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={locked ? `${story.title}, ${t.detail.unlockWithPass}` : story.title}
    >
      <View>
        <CardArt photo={photo} text={`${story.type ?? ''} ${story.title}`} fallbackIcon="book" style={styles.stImg} />
        {locked && (
          <View style={styles.lockVeil}>
            <View style={styles.lockBadge}>
              <Ionicons name="lock-closed" size={16} color={Colors.primary} />
            </View>
          </View>
        )}
        {type && (
          <View style={styles.placeTag}>
            <Text style={styles.placeTagText}>{type}</Text>
          </View>
        )}
      </View>
      <View style={styles.placeBody}>
        <Text style={styles.placeName} numberOfLines={2}>{story.title}</Text>
        {locked ? (
          // Redacted lines stand in for the summary until the pass is bought.
          <View style={{ gap: 6, marginVertical: 3 }}>
            <View style={[styles.redact, { width: '92%' }]} />
            <View style={[styles.redact, { width: '64%' }]} />
          </View>
        ) : story.summary ? (
          <Text style={styles.stSummary} numberOfLines={2}>{story.summary}</Text>
        ) : null}
        <View style={[styles.placeMeta, { marginTop: 2 }]}>
          <Ionicons name={locked ? 'lock-closed' : 'book-outline'} size={12} color={locked ? Colors.primary : Colors.teal} />
          <Text style={[styles.placeMetaText, { color: locked ? Colors.primary : Colors.teal, fontWeight: '700' }]}>
            {locked ? t.detail.unlockWithPass : t.detail.storyOpen}
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
};

/** Stand-in card for the places kept for pass holders. */
const LockedMoreCard = ({ label, t, onPress }: { label: string; t: TranslationKeys; onPress?: () => void }) => (
  <TouchableOpacity style={styles.lockedMore} activeOpacity={0.88} onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${t.detail.unlockWithPass}`}>
    <View style={styles.lockedMoreIcon}>
      <Ionicons name="lock-closed" size={20} color={Colors.primary} />
    </View>
    <Text style={styles.lockedMoreTitle}>{label}</Text>
    <Text style={styles.lockedMoreSub}>{t.detail.placesLocked}</Text>
    <View style={styles.lockedMoreCta}>
      <Ionicons name="ticket-outline" size={14} color={Colors.onDark} />
      <Text style={styles.lockedMoreCtaText} numberOfLines={2}>{t.detail.unlockWithPass}</Text>
    </View>
  </TouchableOpacity>
);

function eventWhen(ev: CulturalEventItem, lang: Language) {
  if (!ev.start_date) return null;
  const start = formatDate(ev.start_date, lang);
  return ev.end_date && ev.end_date !== ev.start_date ? `${start} – ${formatDate(ev.end_date, lang)}` : start;
}

const EventSheet = ({ event, photo, onClose, t, lang }: { event: CulturalEventItem | null; photo: string | null; onClose: () => void; t: TranslationKeys; lang: Language }) => {
  const insets = useSafeAreaInsets();
  const when = event ? eventWhen(event, lang) : null;
  const setting = event?.setting ? t.detail.eventSetting[event.setting] : null;
  return (
    <Modal visible={!!event} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
        {event && (
          <View style={[styles.modal, { paddingBottom: Math.max(insets.bottom, 20) + 8 }]}>
            <View style={styles.handle} />
            <View style={styles.evHero}>
              <CardArt photo={photo} text={`${event.name} ${event.description ?? ''}`} fallbackIcon="calendar" style={styles.evHeroImg} />
              <LinearGradient colors={['transparent', 'rgba(5,32,38,0.5)']} style={styles.evShade} />
              {event.start_date ? (
                <View style={[styles.evDate, { width: 58, paddingVertical: 8 }]}>
                  <Text style={[styles.evDay, { fontSize: 24, lineHeight: 26 }]}>{Number(event.start_date.split('-')[2])}</Text>
                  <Text style={styles.evMonth}>{MONTHS[lang][Number(event.start_date.split('-')[1]) - 1]}</Text>
                </View>
              ) : null}
              {eventSoon(event, t) && (
                <View style={[styles.evSoon, { right: 56 }]}>
                  <View style={styles.evSoonDot} />
                  <Text style={styles.evSoonText}>{eventSoon(event, t)}</Text>
                </View>
              )}
              <TouchableOpacity onPress={onClose} hitSlop={10} style={styles.evClose} accessibilityLabel={t.common.close}>
                <Ionicons name="close" size={20} color="#fff" />
              </TouchableOpacity>
            </View>
            <Text style={[styles.eventTitle, { marginTop: 16 }]}>{event.name}</Text>

            <View style={styles.eventFacts}>
              {when && <EventFact icon="calendar-outline" text={when} />}
              {event.location_name && <EventFact icon="location-outline" text={event.location_name} />}
              {setting && <EventFact icon={event.setting === 'indoor' ? 'home-outline' : 'sunny-outline'} text={setting} />}
              {event.expected_attendance ? (
                <EventFact icon="people-outline" text={fmt(t.detail.eventCrowd, { n: event.expected_attendance.toLocaleString('id-ID') })} />
              ) : null}
            </View>

            {event.description ? <Text style={styles.eventDesc}>{event.description}</Text> : null}

            <View style={styles.eventActions}>
              {(event.lat != null || event.location_name) && (
                <PillButton
                  label={t.detail.eventMaps}
                  icon="navigate"
                  onPress={() => openPlaceInMaps(event.location_name || event.name, event.lat, event.lon, 'Bandung')}
                  style={{ flex: 1 }}
                />
              )}
              {event.source_url ? (
                <PillButton label={t.detail.eventSource} variant="soft" onPress={() => Linking.openURL(event.source_url!)} style={{ flex: 1 }} />
              ) : null}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
};

/** Split partner text into paragraphs and drop a trailing "…" cut-off marker's extra spaces. */
const paragraphsOf = (text: string) => {
  const paras = text
    .split(/\n\s*\n|\r\n\s*\r\n/)
    .map((p) => p.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  // One long block reads like a wall of text: regroup it, three sentences per paragraph.
  if (paras.length !== 1 || paras[0].length < 400) return paras;
  const sentences = paras[0].match(/[^.!?…]+[.!?…]+["')\]]*\s*|[^.!?…]+$/g) ?? [paras[0]];
  const out: string[] = [];
  for (let i = 0; i < sentences.length; i += 3) out.push(sentences.slice(i, i + 3).join('').trim());
  return out;
};

/** "Tim Kisah & Kalender Budaya (disusun dari Wikipedia)" -> name + source, shown on separate lines. */
const splitAuthor = (author?: string | null) => {
  if (!author) return { name: null as string | null, source: null as string | null };
  const m = author.match(/^(.*?)\s*\((?:disusun dari|sumber:?|from)\s*(.+)\)\s*$/i);
  return m ? { name: m[1], source: m[2] } : { name: author, source: null };
};

/** A Kel 3 story as a reading sheet: summary shows at once, then the full text from the story endpoint. */
const StorySheet = ({ story, photo, onClose, t }: { story: CulturalStoryItem | null; photo: string | null; onClose: () => void; t: TranslationKeys }) => {
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const [body, setBody] = useState<string | null>(null);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    setBody(null);
    if (!story) return;
    let alive = true;
    setFetching(true);
    storyBodyDirect(story.id)
      .then((b) => alive && setBody(b))
      .finally(() => alive && setFetching(false));
    return () => {
      alive = false;
    };
  }, [story?.id]);

  const text = body || story?.content || story?.summary || '';
  const paras = paragraphsOf(text);
  const minutes = Math.max(1, Math.round(text.split(/\s+/).length / 200));
  const type = story?.type ? t.detail.storyType[story.type] ?? story.type : null;
  const { name: author, source } = splitAuthor(story?.author);
  const hasMap = story?.lat != null && story?.lon != null;

  return (
    <Modal visible={!!story} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
        {story && (
          <View style={styles.storySheet}>
            <View>
            {photo ? <Image source={remoteImage(photo)} style={StyleSheet.absoluteFill} /> : null}
            <LinearGradient
              colors={photo ? ['rgba(0,63,77,0.35)', 'rgba(5,32,38,0.92)'] : [Colors.primary, Colors.teal]}
              start={{ x: 0, y: 0 }}
              end={photo ? { x: 0, y: 1 } : { x: 1, y: 1 }}
              style={[styles.storyHero, photo && { paddingTop: 10, minHeight: 250, justifyContent: 'flex-end' }]}
            >
              <View style={[styles.storyHandle, photo && { position: 'absolute', top: 10, left: '50%', marginLeft: -20 }]} />
              {!photo && <Ionicons name="book" size={120} color="rgba(255,255,255,0.08)" style={styles.storyHeroArt} />}
              <View style={styles.storyHeroTop}>
                <View style={styles.storyChips}>
                  {type && (
                    <View style={[styles.storyChip, styles.storyChipSun]}>
                      <Text style={styles.storyChipSunText}>{type}</Text>
                    </View>
                  )}
                  <View style={styles.storyChip}>
                    <Ionicons name="time-outline" size={13} color="#fff" />
                    <Text style={styles.storyChipText}>{fmt(t.detail.storyRead, { n: minutes })}</Text>
                  </View>
                </View>
                <TouchableOpacity onPress={onClose} hitSlop={10} style={styles.storyClose} accessibilityLabel={t.common.close}>
                  <Ionicons name="close" size={20} color="#fff" />
                </TouchableOpacity>
              </View>
              <Text style={styles.storyTitle}>{story.title}</Text>
              {author && (
                <View style={styles.storyAuthor}>
                  <View style={styles.storyAvatar}>
                    <Ionicons name="person" size={14} color={Colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.storyAuthorName} numberOfLines={1}>{author}</Text>
                    {source && <Text style={styles.storyAuthorSource}>{fmt(t.detail.storySource, { s: source })}</Text>}
                  </View>
                </View>
              )}
            </LinearGradient>
            </View>

            <ScrollView
              style={{ maxHeight: winH * (photo ? 0.42 : 0.5) }}
              contentContainerStyle={styles.storyBody}
              showsVerticalScrollIndicator={false}
            >
              {paras.map((p, i) => (
                <Text key={i} style={i === 0 && paras.length > 1 && p.length < 320 ? styles.storyLead : styles.storyPara}>
                  {p}
                </Text>
              ))}
              {fetching && !body ? (
                <View style={styles.storyLoadingRow}>
                  <ActivityIndicator size="small" color={Colors.teal} />
                  <Text style={styles.storyLoading}>{t.detail.storyLoading}</Text>
                </View>
              ) : null}
            </ScrollView>

            <View style={[styles.storyFooter, { paddingBottom: Math.max(insets.bottom, 16) + 4 }]}>
              {hasMap ? (
                <PillButton
                  label={t.detail.eventMaps}
                  icon="navigate"
                  onPress={() => openPlaceInMaps(story.title, story.lat, story.lon, 'Bandung')}
                  style={{ flex: 1 }}
                />
              ) : (
                <PillButton label={t.common.close} variant="soft" onPress={onClose} style={{ flex: 1 }} />
              )}
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
};

const EventFact = ({ icon, text }: { icon: IconName; text: string }) => (
  <View style={styles.eventFact}>
    <Ionicons name={icon} size={16} color={Colors.primary} />
    <Text style={styles.eventFactText}>{text}</Text>
  </View>
);

const PlaceCard = ({ place, rainy, t }: { place: NearbyPlaceItem; rainy: boolean; t: TranslationKeys }) => {
  const hours = placeHours(place, t);
  const category = place.category ? t.detail.placeCategory[place.category] ?? place.category : null;
  return (
    <TouchableOpacity
      style={styles.placeCard}
      activeOpacity={0.9}
      onPress={() => openPlaceInMaps(place.name, place.lat, place.lon, 'Bandung')}
      accessibilityRole="link"
      accessibilityLabel={`${place.name}, ${t.detail.openMaps}`}
    >
      <View>
        <CardArt
          photo={place.photo_url ?? null}
          text={`${place.category ?? ''} ${place.name}`}
          fallbackIcon={place.outdoor ? 'leaf' : 'storefront'}
          style={styles.placeImg}
        />
        {!place.outdoor && (
          <View style={[styles.placeTag, rainy && { backgroundColor: Colors.lemon }]}>
            <Ionicons name={rainy ? 'umbrella' : 'home'} size={11} color={Colors.ink} />
            <Text style={styles.placeTagText}>{rainy ? t.detail.placeRain : t.detail.placeIndoor}</Text>
          </View>
        )}
      </View>
      <View style={styles.placeBody}>
        <Text style={styles.placeName} numberOfLines={2}>{place.name}</Text>
        {category ? <Text style={styles.placeCat}>{category}</Text> : null}
        {place.distance_m != null && (
          <View style={styles.placeMeta}>
            <Ionicons name="walk" size={12} color={Colors.teal} />
            <Text style={styles.placeMetaText}>{fmt(t.detail.placeFromLast, { d: formatDistance(place.distance_m) })}</Text>
          </View>
        )}
        {hours && (
          <View style={styles.placeMeta}>
            <Ionicons name="time-outline" size={12} color={place.closed_today ? Colors.danger : Colors.inkSoft} />
            <Text style={[styles.placeMetaText, place.closed_today && { color: Colors.danger }]}>{hours}</Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
};

function openInMaps(query: string) {
  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`);
}

/** Searches the name around its exact coordinates, so Maps lands on that very place. */
function openPlaceInMaps(name: string, lat?: number | null, lon?: number | null, area?: string | null) {
  if (lat != null && lon != null) {
    Linking.openURL(`https://www.google.com/maps/search/${encodeURIComponent(name)}/@${lat},${lon},18z`);
  } else {
    openInMaps(area ? `${name}, ${area}` : name);
  }
}

const WEATHER_ICON: Record<string, IconName> = { low: 'sunny', medium: 'partly-sunny', high: 'rainy' };

const WeatherCard = ({
  rain,
  loading,
  when,
  onChange,
  t,
}: {
  rain: { probability: number; level: string } | null;
  loading: boolean;
  when: string;
  onChange: () => void;
  t: TranslationKeys;
}) => {
  const wet = rain?.level === 'high';
  return (
    <LinearGradient
      colors={wet ? ['#0E6973', '#005F73'] : ['#0A9396', '#005F73']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.weather}
    >
      <View style={styles.weatherBlob} />
      <View style={styles.weatherTop}>
        <View style={{ flex: 1 }}>
          <Text style={styles.weatherTitle}>{t.detail.weatherTitle}</Text>
          <View style={styles.slotRow}>
            <Ionicons name="calendar-outline" size={13} color="rgba(255,255,255,0.85)" />
            <Text style={styles.weatherWhen}>{when}</Text>
          </View>
        </View>
        <TouchableOpacity onPress={onChange} hitSlop={8} accessibilityRole="button">
          <Text style={styles.weatherChange}>{t.detail.changeSchedule}</Text>
        </TouchableOpacity>
      </View>

      {loading && !rain ? (
        <ActivityIndicator color="#fff" style={{ paddingVertical: 18 }} />
      ) : rain ? (
        <View style={styles.weatherMain}>
          <Ionicons name={WEATHER_ICON[rain.level] ?? 'cloudy'} size={46} color={rain.level === 'low' ? Colors.lemon : '#fff'} />
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
              <Text style={styles.weatherPct}>{rain.probability}%</Text>
              <Text style={styles.weatherPctLabel}>{t.detail.weatherRain}</Text>
            </View>
            <Text style={styles.weatherDesc}>{t.detail.weatherLevel[rain.level] ?? ''}</Text>
          </View>
        </View>
      ) : (
        <View style={styles.weatherMain}>
          <Ionicons name="cloudy-outline" size={40} color="rgba(255,255,255,0.8)" />
          <Text style={[styles.weatherDesc, { flex: 1 }]}>{t.detail.weatherNone}</Text>
        </View>
      )}

    </LinearGradient>
  );
};

const Fact = ({ icon, tint, color, value, label }: { icon: IconName; tint: string; color: string; value: string; label: string }) => (
  <View style={styles.fact}>
    <View style={[styles.factIcon, { backgroundColor: tint }]}>
      <Ionicons name={icon} size={18} color={color} />
    </View>
    <Text style={styles.factVal} numberOfLines={1}>{value}</Text>
    <Text style={styles.factLabel}>{label}</Text>
  </View>
);

const ListRow = ({
  icon,
  tint,
  color,
  title,
  sub,
  onPress,
}: {
  icon: IconName;
  tint: string;
  color: string;
  title: string;
  sub?: string;
  onPress?: () => void;
}) => {
  const body = (
    <>
      <View style={[styles.rowIcon, { backgroundColor: tint }]}>
        <Ionicons name={icon} size={17} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.rowTitle}>{title}</Text>
        {sub ? <Text style={styles.rowSub} numberOfLines={2}>{sub}</Text> : null}
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={18} color={Colors.muted} /> : null}
    </>
  );
  return onPress ? (
    <TouchableOpacity style={styles.listRow} onPress={onPress} activeOpacity={0.85} accessibilityRole="button">
      {body}
    </TouchableOpacity>
  ) : (
    <View style={styles.listRow}>{body}</View>
  );
};

const EmptyState = ({
  icon,
  title,
  text,
  onRetry,
  retryLabel,
}: {
  icon: IconName;
  title: string;
  text: string;
  onRetry?: () => void;
  retryLabel: string;
}) => (
  <View style={styles.empty}>
    <View style={styles.emptyIcon}>
      <Ionicons name={icon} size={24} color={Colors.teal} />
    </View>
    <Text style={styles.emptyTitle}>{title}</Text>
    <Text style={styles.emptyText}>{text}</Text>
    {onRetry && (
      <TouchableOpacity onPress={onRetry} style={styles.retryBtn} accessibilityRole="button">
        <Text style={styles.retryText}>{retryLabel}</Text>
      </TouchableOpacity>
    )}
  </View>
);

const Loading = () => (
  <View style={{ paddingVertical: 28 }}>
    <ActivityIndicator color={Colors.teal} />
  </View>
);

const InfoLine = ({ icon, color, text, source }: { icon: IconName; color: string; text: string; source?: string }) => (
  <View style={styles.infoLine}>
    <Ionicons name={icon} size={17} color={color} />
    <View style={{ flex: 1 }}>
      <Text style={styles.infoText}>{text}</Text>
      {source ? <Text style={styles.infoSource}>{source}</Text> : null}
    </View>
  </View>
);

const Line = ({ label, value, color, bold }: { label: string; value: string; color?: string; bold?: boolean }) => (
  <View style={styles.line}>
    <Text style={[styles.lineLabel, bold && styles.lineBold, color ? { color } : null]}>{label}</Text>
    <Text style={[styles.lineVal, bold && styles.lineBold, color ? { color } : null]}>{value}</Text>
  </View>
);

const Legend = ({ color, label }: { color: string; label: string }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
    <Text style={styles.legendText}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32, backgroundColor: Colors.background },
  centerText: { color: Colors.inkSoft, textAlign: 'center' },

  hero: { height: 400, justifyContent: 'space-between' },
  heroBar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18 },
  roundBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBottom: { paddingHorizontal: 20, paddingBottom: 44 },
  themeChip: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.lemon,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 10,
  },
  themeChipText: { fontSize: 12, fontWeight: '700', color: Colors.ink },
  title: { fontSize: 26, lineHeight: 32, fontWeight: '800', color: '#fff', letterSpacing: -0.5 },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 8 },
  placeText: { fontSize: 14, color: 'rgba(255,255,255,0.9)', fontWeight: '500' },

  body: {
    marginTop: -24,
    backgroundColor: Colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  desc: { fontSize: 15, lineHeight: 23, color: Colors.inkSoft },

  facts: { flexDirection: 'row', marginTop: 20, gap: 8 },
  fact: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  factIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
  factVal: { fontSize: 14, fontWeight: '700', color: Colors.ink },
  factLabel: { fontSize: 11, color: Colors.muted, marginTop: 2 },

  weather: { marginTop: 14, padding: 16, borderRadius: 22, overflow: 'hidden' },
  weatherBlob: {
    position: 'absolute',
    right: -40,
    top: -50,
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(186,217,206,0.18)',
  },
  weatherTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  weatherTitle: { fontSize: 15, fontWeight: '700', color: '#fff' },
  slotRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 3 },
  weatherWhen: { fontSize: 13, fontWeight: '500', color: 'rgba(255,255,255,0.85)' },
  weatherChange: { fontSize: 13, fontWeight: '700', color: Colors.lemon },
  weatherMain: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 12 },
  weatherPct: { fontSize: 34, fontWeight: '800', color: '#fff', letterSpacing: -1 },
  weatherPctLabel: { fontSize: 14, fontWeight: '600', color: 'rgba(255,255,255,0.85)' },
  weatherDesc: { fontSize: 14, color: '#fff', fontWeight: '500', marginTop: 2 },
  weatherFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 14 },
  freeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 26,
    borderRadius: 13,
    backgroundColor: Colors.lemon,
  },
  freeText: { fontSize: 12, fontWeight: '700', color: Colors.ink },
  weatherSource: { fontSize: 11, color: 'rgba(255,255,255,0.7)' },

  curator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 14,
    padding: 14,
    borderRadius: 18,
    backgroundColor: Colors.mintPale,
  },
  curatorImg: { width: 48, height: 48, borderRadius: 24, backgroundColor: Colors.mint },
  curatorBy: { fontSize: 12, color: Colors.muted },
  curatorName: { fontSize: 15, fontWeight: '700', color: Colors.ink, flexShrink: 1 },
  curatorBio: { fontSize: 13, color: Colors.inkSoft, lineHeight: 18, marginTop: 2 },

  perks: { marginTop: 14, padding: 16, gap: 10, borderRadius: 18, backgroundColor: Colors.surface, ...Shadow.card },
  perksTitle: { fontSize: 15, fontWeight: '700', color: Colors.ink, marginBottom: 2 },
  perkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  perkIcon: { width: 32, height: 32, borderRadius: 16, backgroundColor: Colors.primaryPale, alignItems: 'center', justifyContent: 'center' },
  perkText: { flex: 1, fontSize: 13, lineHeight: 18, color: Colors.inkSoft },

  tabs: { flexDirection: 'row', gap: 8, marginTop: 26, marginBottom: 16 },
  tab: { paddingHorizontal: 18, height: 38, borderRadius: 19, justifyContent: 'center', backgroundColor: Colors.surfaceAlt },
  tabActive: { backgroundColor: Colors.primary },
  tabText: { fontSize: 14, fontWeight: '600', color: Colors.inkSoft },
  tabTextActive: { color: Colors.onDark },

  hint: { fontSize: 13, lineHeight: 19, color: Colors.muted },

  stop: { flexDirection: 'row', gap: 12 },
  rail: { width: 14, alignItems: 'center', paddingTop: 20 },
  railDot: { width: 12, height: 12, borderRadius: 6, backgroundColor: Colors.teal, borderWidth: 3, borderColor: Colors.tealPale },
  railLine: { width: 2, flex: 1, backgroundColor: Colors.mint, marginTop: 4 },
  stopCard: {
    flex: 1,
    marginBottom: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  stopLabel: { fontSize: 12, fontWeight: '700', color: Colors.teal },
  stopName: { fontSize: 15, fontWeight: '700', color: Colors.ink, marginTop: 2 },
  stopDesc: { fontSize: 13, lineHeight: 19, color: Colors.inkSoft, marginTop: 4 },
  voucher: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  voucherName: { fontSize: 13, fontWeight: '700', color: Colors.ink },
  voucherText: { fontSize: 12, lineHeight: 17, color: Colors.amber, marginTop: 1 },

  rowMaps: { fontSize: 12, color: Colors.teal, fontWeight: '600', marginTop: 2 },
  groupTitle: { fontSize: 15, fontWeight: '700', color: Colors.ink, marginTop: 6 },
  firstTitle: { marginTop: 0 },
  placeCard: { width: 216, borderRadius: 20, backgroundColor: Colors.surface, overflow: 'hidden', ...Shadow.card },
  placeImg: { width: '100%', height: 116 },
  placeTag: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 24,
    paddingHorizontal: 9,
    borderRadius: 12,
    backgroundColor: '#fff',
  },
  placeTagText: { fontSize: 11, fontWeight: '700', color: Colors.ink },
  placeBody: { padding: 12, gap: 4 },
  placeName: { fontSize: 14, fontWeight: '700', color: Colors.ink, lineHeight: 19 },
  placeCat: { fontSize: 12, fontWeight: '600', color: Colors.amber },
  mapsLink: { fontSize: 12, fontWeight: '700', color: Colors.teal },
  pharmHead: {
    height: 72,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    backgroundColor: Colors.primaryPale,
  },
  pharmIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  pharmDist: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 24, paddingHorizontal: 9, borderRadius: 12, backgroundColor: '#fff' },
  pharmDistText: { fontSize: 11, fontWeight: '700', color: Colors.primary },
  eventHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  eventTitle: { flex: 1, fontSize: 18, lineHeight: 24, fontWeight: '800', color: Colors.ink, letterSpacing: -0.3 },
  eventFacts: { marginTop: 18, gap: 10 },
  eventFact: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  eventFactText: { flex: 1, fontSize: 14, color: Colors.ink, fontWeight: '500' },
  // paddingBottom leaves room for the cards' shadow, which a horizontal ScrollView would clip.
  cardRow: { gap: 12, paddingRight: 20, paddingBottom: 12 },
  artBox: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  artBig: { position: 'absolute', right: -14, bottom: -16, transform: [{ rotate: '-14deg' }] },
  evCard: { width: 248, borderRadius: 20, backgroundColor: Colors.surface, overflow: 'hidden', ...Shadow.card },
  evImg: { width: '100%', height: 132 },
  evShade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '55%' },
  evDate: {
    position: 'absolute', top: 10, left: 10, width: 48, paddingVertical: 6, borderRadius: 14,
    backgroundColor: '#fff', alignItems: 'center', ...Shadow.card,
  },
  evDay: { fontSize: 20, lineHeight: 22, fontWeight: '800', color: Colors.ink },
  evMonth: { fontSize: 11, fontWeight: '800', color: Colors.sun, letterSpacing: 0.6 },
  evSoon: {
    position: 'absolute', top: 10, right: 10, flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, backgroundColor: Colors.lemon,
  },
  evSoonDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.danger },
  evSoonText: { fontSize: 11, fontWeight: '800', color: Colors.ink },
  evSetting: { position: 'absolute', left: 10, bottom: 8, flexDirection: 'row', alignItems: 'center', gap: 4 },
  evSettingText: { fontSize: 11, fontWeight: '700', color: '#fff' },
  evHero: { borderRadius: 20, overflow: 'hidden' },
  evHeroImg: { width: '100%', height: 180 },
  evClose: {
    position: 'absolute', top: 10, right: 10, width: 34, height: 34, borderRadius: 17,
    backgroundColor: 'rgba(5,32,38,0.45)', alignItems: 'center', justifyContent: 'center',
  },
  lockVeil: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(16,44,52,0.55)', alignItems: 'center', justifyContent: 'center' },
  lockBadge: { width: 38, height: 38, borderRadius: 19, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center' },
  redact: { height: 9, borderRadius: 5, backgroundColor: Colors.border },
  lockHintRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -4 },
  lockedMore: {
    width: 184,
    borderRadius: 20,
    padding: 16,
    backgroundColor: Colors.primaryPale,
    justifyContent: 'center',
    alignItems: 'flex-start',
    gap: 6,
  },
  lockedMoreIcon: { width: 42, height: 42, borderRadius: 21, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  lockedMoreTitle: { fontSize: 16, fontWeight: '800', color: Colors.ink },
  lockedMoreSub: { fontSize: 12, lineHeight: 17, color: Colors.inkSoft },
  lockedMoreCta: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 16,
    backgroundColor: Colors.primary,
  },
  lockedMoreCtaText: { flexShrink: 1, fontSize: 12.5, lineHeight: 16, fontWeight: '700', color: Colors.onDark, textAlign: 'center' },
  stCard: { width: 200, borderRadius: 20, backgroundColor: Colors.surface, overflow: 'hidden', ...Shadow.card },
  stImg: { width: '100%', height: 112 },
  stSummary: { fontSize: 12, lineHeight: 17, color: Colors.inkSoft },
  storySheet: { backgroundColor: Colors.background, borderTopLeftRadius: 28, borderTopRightRadius: 28, overflow: 'hidden' },
  storyHero: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 20, overflow: 'hidden' },
  storyHeroArt: { position: 'absolute', right: -18, bottom: -22, transform: [{ rotate: '-12deg' }] },
  storyHandle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)', marginBottom: 14 },
  storyHeroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  storyChips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', flex: 1 },
  storyChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.16)' },
  storyChipText: { fontSize: 12, fontWeight: '600', color: '#fff' },
  storyChipSun: { backgroundColor: Colors.lemon },
  storyChipSunText: { fontSize: 12, fontWeight: '700', color: Colors.ink },
  storyClose: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  storyTitle: { marginTop: 14, fontSize: 24, lineHeight: 30, fontWeight: '800', color: '#fff', letterSpacing: -0.4 },
  storyAuthor: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  storyAvatar: { width: 30, height: 30, borderRadius: 15, backgroundColor: Colors.mint, alignItems: 'center', justifyContent: 'center' },
  storyAuthorName: { fontSize: 13, fontWeight: '700', color: '#fff' },
  storyAuthorSource: { fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 1 },
  storyBody: { paddingHorizontal: 22, paddingTop: 20, paddingBottom: 12, gap: 14 },
  storyLead: { fontSize: 17, lineHeight: 27, fontWeight: '600', color: Colors.ink },
  storyPara: { fontSize: 15, lineHeight: 25, color: Colors.inkSoft },
  storyLoadingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  storyLoading: { fontSize: 13, color: Colors.muted },
  storyFooter: { flexDirection: 'row', paddingHorizontal: 20, paddingTop: 12, borderTopWidth: 1, borderTopColor: Colors.border, backgroundColor: Colors.background },
  eventDesc: { marginTop: 16, fontSize: 14, lineHeight: 21, color: Colors.inkSoft },
  eventActions: { flexDirection: 'row', gap: 10, marginTop: 20 },
  placeMeta: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  placeMetaText: { fontSize: 12, color: Colors.inkSoft, fontWeight: '500' },
  listRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    padding: 12,
    borderRadius: 16,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  rowIcon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontSize: 14, fontWeight: '700', color: Colors.ink },
  rowSub: { fontSize: 12, color: Colors.muted, marginTop: 2 },

  emergency: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: Colors.primary,
  },
  emergencyTitle: { fontSize: 15, fontWeight: '700', color: '#fff' },
  emergencySub: { fontSize: 12, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  callBtn: { height: 34, paddingHorizontal: 14, borderRadius: 17, backgroundColor: Colors.lemon, justifyContent: 'center' },
  callText: { fontSize: 13, fontWeight: '700', color: Colors.ink },

  empty: {
    alignItems: 'center',
    paddingVertical: 24,
    paddingHorizontal: 20,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: Colors.tealPale,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: Colors.ink },
  emptyText: { fontSize: 13, lineHeight: 19, color: Colors.muted, textAlign: 'center', marginTop: 4 },
  retryBtn: { marginTop: 14, height: 36, paddingHorizontal: 18, borderRadius: 18, backgroundColor: Colors.primaryPale, justifyContent: 'center' },
  retryText: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  sourceText: { fontSize: 11, color: Colors.muted, textAlign: 'center', marginTop: 4 },

  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 20,
    paddingTop: 14,
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  previewIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primaryPale, alignItems: 'center', justifyContent: 'center' },
  previewTitle: { fontSize: 14, fontWeight: '800', color: Colors.ink },
  previewSub: { fontSize: 12, lineHeight: 16, color: Colors.muted, marginTop: 2 },
  ownTag: { paddingHorizontal: 8, height: 20, borderRadius: 10, backgroundColor: Colors.tealPale, justifyContent: 'center' },
  ownTagText: { fontSize: 11, fontWeight: '700', color: Colors.teal },
  fromLabel: { fontSize: 12, color: Colors.muted },
  fromVal: { fontSize: 20, fontWeight: '800', color: Colors.ink, marginTop: 1 },
  bookBtn: { height: 52, paddingHorizontal: 28, borderRadius: 26, backgroundColor: Colors.primary, justifyContent: 'center' },
  bookText: { fontSize: 15, fontWeight: '700', color: Colors.onDark },

  overlay: { flex: 1, backgroundColor: Colors.overlay, justifyContent: 'flex-end' },
  modal: {
    maxHeight: '88%',
    backgroundColor: Colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: Colors.border, marginBottom: 16 },
  modalTitle: { fontSize: 22, fontWeight: '800', color: Colors.ink, letterSpacing: -0.4 },
  modalSub: { fontSize: 14, color: Colors.muted, marginTop: 2 },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: Colors.inkSoft, marginTop: 20, marginBottom: 10 },

  day: {
    width: 64,
    height: 64,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  dayWeek: { fontSize: 13, fontWeight: '700', color: Colors.ink },
  dayNum: { fontSize: 11, color: Colors.muted, marginTop: 2 },
  optActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  optTextActive: { color: Colors.onDark },
  optDisabled: { opacity: 0.35 },
  slotNote: { fontSize: 12, color: Colors.muted, marginTop: 8, lineHeight: 17 },
  timeRow: { flexDirection: 'row', gap: 8 },
  time: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  timeText: { fontSize: 14, fontWeight: '700', color: Colors.ink },
  saveBadge: {
    position: 'absolute',
    top: -8,
    right: -4,
    backgroundColor: Colors.lemon,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 6,
  },
  saveText: { fontSize: 10, fontWeight: '800', color: Colors.ink },

  infoList: { marginTop: 16, gap: 10, padding: 14, borderRadius: 16, backgroundColor: Colors.mintPale },
  infoLine: { flexDirection: 'row', gap: 10 },
  infoText: { fontSize: 13, lineHeight: 18, color: Colors.inkSoft },
  infoSource: { fontSize: 11, color: Colors.muted, marginTop: 1 },

  receipt: { marginTop: 16, padding: 16, borderRadius: 16, backgroundColor: Colors.surface, gap: 10, ...Shadow.card },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  lineLabel: { fontSize: 14, color: Colors.inkSoft, flexShrink: 1 },
  lineVal: { fontSize: 14, color: Colors.ink, fontWeight: '600' },
  lineBold: { fontSize: 16, fontWeight: '800', color: Colors.ink },
  divider: { height: 1, backgroundColor: Colors.border },
  splitBar: { flexDirection: 'row', height: 8, borderRadius: 4, overflow: 'hidden', gap: 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, marginTop: 10 },
  legendText: { fontSize: 12, color: Colors.inkSoft, fontWeight: '600' },
  buyError: { marginTop: 12, color: Colors.danger, fontSize: 13, fontWeight: '600' },
  successIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: Colors.teal, alignItems: 'center', justifyContent: 'center' },
});
