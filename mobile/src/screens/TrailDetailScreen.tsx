import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
} from 'react-native';
import { Text } from '../components/Text';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { Colors, Shadow } from '../theme/colors';
import { apiService } from '../api/apiService';
import { Trail, PricingCalculation, CulturalContextResponse, HealthSupportResponse, NearbyPlaceItem, NearbyPlacesResponse, PassDetail } from '../types';
import { useLanguage } from '../context/LanguageContext';
import { fmt, Language, TranslationKeys } from '../i18n/translations';
import { HAZARDS_EN } from '../i18n/contentEn';
import { formatDistance } from '../utils/location';
import { LegStats, PillButton } from '../components/ui';
import { splitLegs } from '../utils/legs';
import { curatorBio, formatIDR, nextDays, stopText, trailImage, trailText } from '../utils/format';

type IconName = React.ComponentProps<typeof Ionicons>['name'];
type Tab = 'route' | 'around' | 'safety';

// Off-peak window on the backend is 05:00–08:30.
const TIME_SLOTS = [
  { time: '06:30', offPeak: true },
  { time: '08:00', offPeak: true },
  { time: '10:00', offPeak: false },
  { time: '15:00', offPeak: false },
];

export const TrailDetailScreen: React.FC<{ route: any; navigation: any }> = ({ route, navigation }) => {
  const { trailId } = route.params;
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();
  const days = useMemo(() => nextDays(5, language), [language]);

  const [trail, setTrail] = useState<Trail | null>(null);
  const [pricing, setPricing] = useState<PricingCalculation | null>(null);
  const [culture, setCulture] = useState<CulturalContextResponse | null>(null);
  const [health, setHealth] = useState<HealthSupportResponse | null>(null);
  const [places, setPlaces] = useState<NearbyPlacesResponse | null>(null);
  const [partnerLoading, setPartnerLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('route');
  const [visitDate, setVisitDate] = useState(days[0].iso);
  const [visitTime, setVisitTime] = useState(TIME_SLOTS[0].time);
  const [pricingLoading, setPricingLoading] = useState(false);

  const [sheet, setSheet] = useState<'closed' | 'summary' | 'success'>('closed');
  const [buying, setBuying] = useState(false);
  const [buyError, setBuyError] = useState<string | null>(null);
  const [newPass, setNewPass] = useState<PassDetail | null>(null);

  // Partner data is optional — the page works without it.
  const loadPartners = useCallback(() => {
    setPartnerLoading(true);
    Promise.all([
      apiService.getTrailCulturalContext(trailId).then(setCulture).catch(() => setCulture(null)),
      apiService.getTrailHealthSupport(trailId).then(setHealth).catch(() => setHealth(null)),
      apiService.getTrailNearbyPlaces(trailId).then(setPlaces).catch(() => setPlaces(null)),
    ]).finally(() => setPartnerLoading(false));
  }, [trailId]);

  useEffect(() => {
    setLoadError(null);
    apiService
      .getTrailDetail(trailId)
      .then(setTrail)
      .catch((err) => setLoadError(err?.message || t.detail.loadError));
    loadPartners();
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
      setSheet('success');
    } catch (err: any) {
      setBuyError(err?.message || t.common.error);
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
        <ImageBackground source={{ uri: trailImage(trail.id, 'hero') }} style={styles.hero}>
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
              setBuyError(null);
              setSheet('summary');
            }}
            t={t}
          />

          {(health?.hazard_alerts?.length ?? 0) > 0 && (
            <TouchableOpacity style={styles.hazardBanner} onPress={() => setTab('safety')} activeOpacity={0.85}>
              <Ionicons name="warning" size={18} color={Colors.danger} />
              <Text style={styles.hazardBannerText}>
                {fmt(t.detail.hazardBanner, { n: health!.hazard_alerts.length })}
              </Text>
              <Text style={styles.hazardBannerLink}>{t.detail.hazardSee}</Text>
              <Ionicons name="chevron-forward" size={14} color={Colors.danger} />
            </TouchableOpacity>
          )}

          {/* Curator */}
          <View style={styles.curator}>
            <Image source={{ uri: trail.curator.avatar_url }} style={styles.curatorImg} />
            <View style={{ flex: 1 }}>
              <Text style={styles.curatorBy}>{t.detail.curatedBy}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text style={styles.curatorName} numberOfLines={1}>{trail.curator.name}</Text>
                <Ionicons name="checkmark-circle" size={15} color={Colors.teal} />
              </View>
              <Text style={styles.curatorBio} numberOfLines={2}>{curatorBio(trail.curator, language)}</Text>
            </View>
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
            />
          )}

          {tab === 'safety' && (
            <SafetyTab
              health={health}
              pricing={pricing}
              loading={partnerLoading}
              onRetry={loadPartners}
              t={t}
              lang={language}
            />
          )}
        </View>
      </ScrollView>

      {/* Bottom bar */}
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

      {/* Booking sheet */}
      <Modal visible={sheet !== 'closed'} transparent animationType="slide" onRequestClose={() => setSheet('closed')}>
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
                    return (
                      <TouchableOpacity
                        key={d.iso}
                        onPress={() => setVisitDate(d.iso)}
                        style={[styles.day, active && styles.optActive]}
                      >
                        <Text style={[styles.dayWeek, active && styles.optTextActive]}>{d.weekday}</Text>
                        <Text style={[styles.dayNum, active && styles.optTextActive]}>{d.day}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <Text style={styles.fieldLabel}>{t.checkout.time}</Text>
                <View style={styles.timeRow}>
                  {TIME_SLOTS.map((slot) => {
                    const active = slot.time === visitTime;
                    return (
                      <TouchableOpacity
                        key={slot.time}
                        onPress={() => setVisitTime(slot.time)}
                        style={[styles.time, active && styles.optActive]}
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


const AroundTab: React.FC<{
  culture: CulturalContextResponse | null;
  places: NearbyPlaceItem[];
  rainy: boolean;
  loading: boolean;
  onRetry: () => void;
  t: TranslationKeys;
}> = ({ culture, places, rainy, loading, onRetry, t }) => {
  if (loading) return <Loading />;
  const events = culture?.events ?? [];
  const stories = culture?.stories ?? [];
  const offline = !culture || culture.source === 'fallback';
  // When rain is expected, indoor places go first (stable sort keeps distance order).
  const ordered = rainy ? [...places].sort((a, b) => Number(a.outdoor) - Number(b.outdoor)) : places;

  return (
    <View style={{ gap: 12 }}>
      {ordered.length > 0 && (
        <>
          <Text style={styles.groupTitle}>{t.detail.placesTitle}</Text>
          <Text style={styles.hint}>{rainy ? t.detail.placesRainSub : t.detail.placesSub}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 20 }} style={{ marginRight: -20 }}>
            {ordered.map((pl) => (
              <PlaceCard key={pl.id} place={pl} rainy={rainy} t={t} />
            ))}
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
          {events.length > 0 && <Text style={styles.groupTitle}>{t.detail.eventsTitle}</Text>}
          {events.map((ev) => (
            <ListRow
              key={ev.id}
              icon="calendar"
              tint={Colors.sunPale}
              color={Colors.amber}
              title={ev.name}
              sub={[ev.start_date, ev.setting].filter(Boolean).join(' · ')}
            />
          ))}
          {stories.length > 0 && <Text style={styles.groupTitle}>{t.detail.storiesTitle}</Text>}
          {stories.map((st) => (
            <ListRow key={st.id} icon="book" tint={Colors.tealPale} color={Colors.teal} title={st.title} sub={st.summary || undefined} />
          ))}
        </>
      )}
    </View>
  );
};

const SafetyTab: React.FC<{
  health: HealthSupportResponse | null;
  pricing: PricingCalculation | null;
  loading: boolean;
  onRetry: () => void;
  t: TranslationKeys;
  lang: Language;
}> = ({ health, pricing, loading, onRetry, t, lang }) => {
  const offline = !health || health.source === 'fallback';
  const hazards = health?.hazard_alerts ?? [];
  const showHazard = hazards.length > 0 || !!pricing?.hazard_active;
  // Kel 2 only covers Bandung, so far-away results (e.g. for Jakarta trails) are hidden.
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
      ) : offline ? (
        <EmptyState
          icon="cloud-offline-outline"
          title={t.detail.offlineTitle}
          text={t.detail.partnerOffline}
          onRetry={onRetry}
          retryLabel={t.common.retry}
        />
      ) : (
        <>
          {showHazard ? (
            hazards.length > 0 ? (
              <>
                <Text style={styles.groupTitle}>{t.detail.hazardTitle}</Text>
                {hazards.map((hz, i) => {
                  const en = lang === 'en' && hz.id ? HAZARDS_EN[hz.id] : undefined;
                  const level = (hz.severity || 'medium').toLowerCase();
                  return (
                    <View key={hz.id || i} style={styles.hazardCard}>
                      <View style={styles.hazardHead}>
                        <View style={[styles.rowIcon, { backgroundColor: '#fff' }]}>
                          <Ionicons name="warning" size={18} color={Colors.danger} />
                        </View>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.hazardTitle}>{en?.title ?? hz.title}</Text>
                          <View style={styles.hazardTags}>
                            <View style={[styles.sevPill, level === 'high' && { backgroundColor: Colors.danger }]}>
                              <Text style={[styles.sevText, level === 'high' && { color: '#fff' }]}>
                                {t.detail.severity[level] ?? hz.severity}
                              </Text>
                            </View>
                            {hz.is_demo && (
                              <View style={styles.demoPill}>
                                <Text style={styles.demoPillText}>{t.detail.demoTag}</Text>
                              </View>
                            )}
                          </View>
                        </View>
                      </View>
                      {(en?.description ?? hz.description) ? (
                        <Text style={styles.hazardDesc}>{en?.description ?? hz.description}</Text>
                      ) : null}
                      {hz.is_demo && <Text style={styles.demoNote}>{t.detail.demoNote}</Text>}
                    </View>
                  );
                })}
              </>
            ) : (
              <ListRow icon="warning" tint={Colors.dangerPale} color={Colors.danger} title={t.detail.hazard} />
            )
          ) : (
            <ListRow icon="shield-checkmark" tint={Colors.tealPale} color={Colors.teal} title={t.detail.noHazard} />
          )}

          {/* Only shown when Kel 2 actually returns pharmacies near this route */}
          {pharmacies.length > 0 && (
            <>
              <Text style={styles.groupTitle}>{t.detail.pharmaciesTitle}</Text>
              {pharmacies.map((ph, i) => (
                <TouchableOpacity
                  key={`${ph.name}-${i}`}
                  style={styles.listRow}
                  activeOpacity={0.85}
                  onPress={() => openPharmacy(ph)}
                  accessibilityRole="link"
                  accessibilityLabel={`${ph.name}, ${t.detail.openMaps}`}
                >
                  <View style={[styles.rowIcon, { backgroundColor: Colors.primaryPale }]}>
                    <Ionicons name="medkit" size={17} color={Colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{ph.name}</Text>
                    {ph.address ? <Text style={styles.rowSub} numberOfLines={1}>{ph.address}</Text> : null}
                    <Text style={styles.rowMaps}>
                      {[
                        ph.distance_m != null ? formatDistance(ph.distance_m) : null,
                        ph.stock?.p3k ? t.detail.stockP3k : null,
                        ph.stock?.obat_umum ? t.detail.stockMeds : null,
                        t.detail.openMaps,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                  <Ionicons name="navigate-circle" size={26} color={Colors.teal} />
                </TouchableOpacity>
              ))}
            </>
          )}
        </>
      )}
    </View>
  );
};

/* ---------- Small pieces ---------- */

function placeHours(pl: NearbyPlaceItem, t: TranslationKeys) {
  if (pl.closed_today) return t.detail.placeClosed;
  if (!pl.opens || !pl.closes) return null;
  if (pl.opens === '00:00' && pl.closes >= '23:59') return t.detail.placeAllDay;
  return fmt(t.detail.placeHours, { o: pl.opens.replace(':', '.'), c: pl.closes.replace(':', '.') });
}

const PlaceCard = ({ place, rainy, t }: { place: NearbyPlaceItem; rainy: boolean; t: TranslationKeys }) => {
  const hours = placeHours(place, t);
  const category = place.category ? t.detail.placeCategory[place.category] ?? place.category : null;
  return (
    <TouchableOpacity
      style={styles.placeCard}
      activeOpacity={0.9}
      onPress={() => openInMaps(`${place.name}, Bandung`)}
      accessibilityRole="link"
      accessibilityLabel={`${place.name}, ${t.detail.openMaps}`}
    >
      <View>
        {place.photo_url ? (
          <Image source={{ uri: place.photo_url }} style={styles.placeImg} />
        ) : (
          <View style={[styles.placeImg, { backgroundColor: Colors.mint }]} />
        )}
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

// Search by name + address so Maps opens the actual place; fall back to coordinates.
function openPharmacy(ph: { name: string; address?: string | null; lat?: number | null; lon?: number | null }) {
  const query = ph.address ? `${ph.name}, ${ph.address}` : ph.lat != null && ph.lon != null ? `${ph.lat},${ph.lon}` : ph.name;
  openInMaps(query);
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

const ListRow = ({ icon, tint, color, title, sub }: { icon: IconName; tint: string; color: string; title: string; sub?: string }) => (
  <View style={styles.listRow}>
    <View style={[styles.rowIcon, { backgroundColor: tint }]}>
      <Ionicons name={icon} size={17} color={color} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={styles.rowTitle}>{title}</Text>
      {sub ? <Text style={styles.rowSub} numberOfLines={2}>{sub}</Text> : null}
    </View>
  </View>
);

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

  hazardBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 14,
    backgroundColor: Colors.dangerPale,
  },
  hazardBannerText: { flex: 1, fontSize: 13, fontWeight: '700', color: Colors.danger },
  hazardBannerLink: { fontSize: 12, fontWeight: '700', color: Colors.danger },
  hazardCard: { padding: 14, borderRadius: 18, backgroundColor: Colors.dangerPale, gap: 10 },
  hazardHead: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  hazardTitle: { fontSize: 14, lineHeight: 19, fontWeight: '700', color: Colors.ink },
  hazardTags: { flexDirection: 'row', gap: 6, marginTop: 6 },
  sevPill: { paddingHorizontal: 8, height: 22, borderRadius: 11, justifyContent: 'center', backgroundColor: '#F6C9BD' },
  sevText: { fontSize: 11, fontWeight: '700', color: Colors.danger },
  demoPill: { paddingHorizontal: 8, height: 22, borderRadius: 11, justifyContent: 'center', backgroundColor: Colors.lemon },
  demoPillText: { fontSize: 11, fontWeight: '700', color: Colors.ink },
  hazardDesc: { fontSize: 13, lineHeight: 19, color: Colors.inkSoft },
  demoNote: { fontSize: 11, color: Colors.muted, fontStyle: 'italic' },
  rowMaps: { fontSize: 12, color: Colors.teal, fontWeight: '600', marginTop: 2 },
  groupTitle: { fontSize: 15, fontWeight: '700', color: Colors.ink, marginTop: 6 },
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
