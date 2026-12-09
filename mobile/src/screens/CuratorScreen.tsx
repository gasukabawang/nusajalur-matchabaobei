import React from 'react';
import { ActivityIndicator, Image, RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { Avatar, PillButton } from '../components/ui';
import { useLanguage } from '../context/LanguageContext';
import { useCuratorDashboard } from '../hooks/useCuratorDashboard';
import { CuratorActivity } from '../types';
import { Colors, Shadow, TAB_BAR_SPACE } from '../theme/colors';
import { fmt } from '../i18n/translations';
import { formatIDR, timeAgo, trailImage, trailText } from '../utils/format';
import { remoteImage } from '../utils/image';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Loading / error placeholder shared by the curator tabs. */
export const CuratorPlaceholder: React.FC<{ error: string | null; onRetry: () => void }> = ({ error, onRetry }) => {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.center, { paddingTop: insets.top }]}>
      {error ? (
        <>
          <Ionicons name="cloud-offline-outline" size={40} color={Colors.muted} />
          <Text style={styles.centerText}>{error}</Text>
          <PillButton label={t.common.retry} variant="soft" onPress={onRetry} />
        </>
      ) : (
        <ActivityIndicator color={Colors.primary} />
      )}
    </View>
  );
};

/** Curator home: earnings, reach, a nudge to publish, and what happened lately. */
export const CuratorScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();
  const { data, error, refreshing, refresh, reload } = useCuratorDashboard();

  if (!data) return <CuratorPlaceholder error={error} onRetry={reload} />;

  const { curator } = data;
  const firstName = curator.name.split(/\s+/).slice(0, 2).join(' ');
  const top = [...data.trails].sort((a, b) => b.passes_sold - a.passes_sold)[0];
  const activity = data.recent_activity ?? [];
  const openTrail = (id: string) => navigation.navigate('TrailDetail', { trailId: id });

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 12 }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.primary} />}
    >
      {/* Greeting */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.hello} numberOfLines={1}>{fmt(t.curator.hello, { name: firstName })}</Text>
          <Text style={styles.helloSub}>{t.curator.helloSub}</Text>
        </View>
        <TouchableOpacity onPress={() => navigation.navigate('ProfileTab')} accessibilityRole="button" accessibilityLabel={t.tabs.profile}>
          <Avatar uri={curator.avatar_url} name={curator.name} size={46} />
        </TouchableOpacity>
      </View>

      {/* Earnings */}
      <View style={styles.earnings}>
        <View style={styles.blob1} />
        <View style={styles.blob2} />
        <Text style={styles.earnLabel}>{t.curator.monthEarnings}</Text>
        <Text style={styles.earnValue}>{formatIDR(data.commission_month_idr ?? 0)}</Text>
        <View style={styles.earnFoot}>
          <View>
            <Text style={styles.earnFootLabel}>{t.curator.totalEarnings}</Text>
            <Text style={styles.earnFootValue}>{formatIDR(data.commission_idr)}</Text>
          </View>
          <View style={styles.earnPill}>
            <Ionicons name="ticket" size={13} color={Colors.amber} />
            <Text style={styles.earnPillText}>{fmt(t.curator.fromTickets, { n: data.passes_sold })}</Text>
          </View>
        </View>
      </View>

      {/* Reach */}
      <View style={styles.grid}>
        <Stat icon="map" tint={Colors.primaryPale} color={Colors.primary} value={data.trails_count} label={t.curator.statTrails} />
        <Stat icon="ticket" tint={Colors.sunPale} color={Colors.amber} value={data.passes_sold} label={t.curator.statSold} />
        <Stat icon="people" tint={Colors.tealPale} color={Colors.teal} value={data.walkers ?? 0} label={t.curator.statWalkers} />
        <Stat icon="location" tint="#FBE7DD" color="#C2582B" value={data.checkins} label={t.curator.statCheckins} />
      </View>

      {/* Publish nudge */}
      <View style={styles.cta}>
        <View style={styles.ctaIcon}>
          <Ionicons name="trail-sign" size={20} color={Colors.teal} />
        </View>
        <Text style={styles.ctaTitle}>{t.curator.createCta}</Text>
        <Text style={styles.ctaSub}>{t.curator.createCtaSub}</Text>
        <PillButton
          label={t.curator.newTrail}
          icon="add"
          onPress={() => navigation.navigate('CuratorNewTrail')}
          style={{ marginTop: 14 }}
        />
      </View>

      {/* Best seller */}
      {top && top.passes_sold > 0 ? (
        <>
          <Text style={styles.section}>{t.curator.topTrail}</Text>
          <TouchableOpacity style={styles.top} onPress={() => openTrail(top.id)} activeOpacity={0.88}>
            <Image source={remoteImage(trailImage(top.id))} style={styles.topImg} />
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={styles.topTitle} numberOfLines={2}>{trailText({ id: top.id, title: top.title }, language).title}</Text>
              <Text style={styles.topMeta}>{fmt(t.curator.sold, { n: top.passes_sold })}</Text>
              <Text style={styles.topEarn}>+{formatIDR(top.commission_idr)}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={Colors.muted} />
          </TouchableOpacity>
        </>
      ) : null}

      {/* Activity */}
      <Text style={styles.section}>{t.curator.activity}</Text>
      {activity.length === 0 ? (
        <View style={styles.emptyBox}>
          <Ionicons name="pulse-outline" size={22} color={Colors.muted} />
          <Text style={styles.empty}>{t.curator.activityEmpty}</Text>
        </View>
      ) : (
        <View style={styles.card}>
          {activity.map((a, i) => (
            <ActivityRow key={`${a.kind}-${a.at}-${i}`} a={a} last={i === activity.length - 1} onPress={() => openTrail(a.trail_id)} />
          ))}
        </View>
      )}
    </ScrollView>
  );

  function ActivityRow({ a, last, onPress }: { a: CuratorActivity; last: boolean; onPress: () => void }) {
    const sale = a.kind === 'SALE';
    return (
      <TouchableOpacity style={[styles.actRow, !last && styles.actDivider]} onPress={onPress} activeOpacity={0.7}>
        <View style={[styles.actIcon, { backgroundColor: sale ? Colors.sunPale : Colors.tealPale }]}>
          <Ionicons name={sale ? 'ticket' : 'location'} size={16} color={sale ? Colors.amber : Colors.teal} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.actTitle} numberOfLines={1}>
            {sale
              ? t.curator.actSale
              : a.waypoint_name
                ? fmt(t.curator.actCheckin, { place: a.waypoint_name })
                : t.curator.actCheckinNoPlace}
          </Text>
          <Text style={styles.actSub} numberOfLines={1}>
            {trailText({ id: a.trail_id, title: a.trail_title }, language).title} · {timeAgo(a.at, language)}
          </Text>
        </View>
        {sale && a.amount_idr ? <Text style={styles.actAmount}>+{formatIDR(a.amount_idr)}</Text> : null}
      </TouchableOpacity>
    );
  }
};

const Stat = ({ icon, tint, color, value, label }: { icon: IconName; tint: string; color: string; value: number; label: string }) => (
  <View style={styles.stat}>
    <View style={[styles.statIcon, { backgroundColor: tint }]}>
      <Ionicons name={icon} size={17} color={color} />
    </View>
    <View style={{ flex: 1 }}>
      <Text style={styles.statValue}>{value.toLocaleString('id-ID')}</Text>
      <Text style={styles.statLabel} numberOfLines={1}>{label}</Text>
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingHorizontal: 20, paddingBottom: TAB_BAR_SPACE + 20 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32, backgroundColor: Colors.background },
  centerText: { color: Colors.inkSoft, textAlign: 'center' },

  header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  hello: { fontSize: 26, fontWeight: '800', color: Colors.ink, letterSpacing: -0.6 },
  helloSub: { fontSize: 14, color: Colors.muted, marginTop: 3 },

  earnings: { marginTop: 20, padding: 20, borderRadius: 24, backgroundColor: Colors.primary, overflow: 'hidden' },
  blob1: { position: 'absolute', right: -30, top: -40, width: 140, height: 140, borderRadius: 70, backgroundColor: Colors.teal, opacity: 0.6 },
  blob2: { position: 'absolute', right: 50, bottom: -55, width: 90, height: 90, borderRadius: 45, backgroundColor: Colors.mint, opacity: 0.25 },
  earnLabel: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.8)' },
  earnValue: { fontSize: 32, fontWeight: '800', color: '#fff', letterSpacing: -0.8, marginTop: 4 },
  earnFoot: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 16, gap: 10 },
  earnFootLabel: { fontSize: 12, color: 'rgba(255,255,255,0.7)', fontWeight: '600' },
  earnFootValue: { fontSize: 15, color: '#fff', fontWeight: '700', marginTop: 2 },
  earnPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.sunPale,
  },
  earnPillText: { fontSize: 12, fontWeight: '700', color: Colors.amber },

  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  stat: {
    width: '48.5%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  statValue: { fontSize: 18, fontWeight: '800', color: Colors.ink },
  statLabel: { fontSize: 12, color: Colors.muted },

  cta: { marginTop: 20, padding: 18, borderRadius: 22, backgroundColor: Colors.mintPale },
  ctaIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.surface, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  ctaTitle: { fontSize: 17, fontWeight: '800', color: Colors.ink, letterSpacing: -0.2 },
  ctaSub: { fontSize: 13.5, lineHeight: 19, color: Colors.inkSoft, marginTop: 4 },

  section: { letterSpacing: -0.3, fontSize: 19, fontWeight: '700', color: Colors.ink, marginTop: 28, marginBottom: 12 },

  top: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 20, backgroundColor: Colors.surface, ...Shadow.card },
  topImg: { width: 64, height: 64, borderRadius: 14, backgroundColor: Colors.mint },
  topTitle: { fontSize: 14.5, fontWeight: '800', color: Colors.ink, lineHeight: 19 },
  topMeta: { fontSize: 12, color: Colors.muted, fontWeight: '600' },
  topEarn: { fontSize: 13, color: Colors.teal, fontWeight: '800' },

  card: { borderRadius: 18, backgroundColor: Colors.surface, paddingHorizontal: 14, borderWidth: 1, borderColor: Colors.border },
  actRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  actDivider: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  actIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  actTitle: { fontSize: 14, fontWeight: '700', color: Colors.ink },
  actSub: { fontSize: 12, color: Colors.muted, marginTop: 2 },
  actAmount: { fontSize: 13, fontWeight: '800', color: Colors.teal },

  emptyBox: { flexDirection: 'row', gap: 12, padding: 16, borderRadius: 18, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border },
  empty: { flex: 1, fontSize: 13.5, lineHeight: 19, color: Colors.muted },
});
