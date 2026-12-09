import React, { useCallback, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { Avatar, PillButton } from '../components/ui';
import { useLanguage } from '../context/LanguageContext';
import { apiService } from '../api/apiService';
import { CuratorDashboard, CuratorTrailSummary } from '../types';
import { Colors, Shadow, TAB_BAR_SPACE } from '../theme/colors';
import { fmt } from '../i18n/translations';
import { formatIDR, trailText } from '../utils/format';
import { errorText } from '../utils/errors';

export const CuratorScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<CuratorDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      setData(await apiService.getCuratorDashboard());
      setError(null);
    } catch (err) {
      setError(errorText(err, t, language, t.common.error));
    } finally {
      setRefreshing(false);
    }
  };

  // Reload on focus, so a freshly published trail shows up when coming back from the form.
  useFocusEffect(
    useCallback(() => {
      load();
    }, [language]),
  );

  if (!data) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        {error ? (
          <>
            <Text style={styles.centerText}>{error}</Text>
            <PillButton label={t.common.retry} variant="soft" onPress={load} />
          </>
        ) : (
          <ActivityIndicator color={Colors.primary} />
        )}
      </View>
    );
  }

  const { curator } = data;
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 12 }]}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            setRefreshing(true);
            load();
          }}
          tintColor={Colors.primary}
        />
      }
    >
      <Text style={styles.headline}>{t.curator.title}</Text>

      {/* Profile */}
      <View style={styles.profile}>
        <Avatar uri={curator.avatar_url} name={curator.name} size={56} />
        <View style={{ flex: 1 }}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={1}>{curator.name}</Text>
            <Ionicons name="checkmark-circle" size={16} color={Colors.teal} />
          </View>
          <Text style={styles.verified}>{curator.badge || t.curator.verified}</Text>
          <Text style={styles.bio} numberOfLines={2}>{curator.bio}</Text>
        </View>
      </View>

      {/* Commission */}
      <View style={styles.earnings}>
        <Text style={styles.earningsLabel}>{t.curator.earnings}</Text>
        <Text style={styles.earningsValue}>{formatIDR(data.commission_idr)}</Text>
        <Text style={styles.earningsSub}>{fmt(t.curator.earningsSub, { n: data.passes_sold })}</Text>
      </View>

      <View style={styles.stats}>
        <Stat value={data.trails_count} label={t.curator.statTrails} />
        <Stat value={data.passes_sold} label={t.curator.statSold} />
        <Stat value={data.checkins} label={t.curator.statCheckins} />
      </View>

      <PillButton
        label={t.curator.newTrail}
        icon="add"
        onPress={() => navigation.navigate('CuratorNewTrail')}
        style={{ marginTop: 18 }}
      />

      <Text style={styles.section}>{t.curator.myTrails}</Text>
      {data.trails.length === 0 ? (
        <Text style={styles.empty}>{t.curator.empty}</Text>
      ) : (
        data.trails.map((tr) => (
          <TrailRow
            key={tr.id}
            trail={tr}
            onPress={() => navigation.navigate('TrailDetail', { trailId: tr.id })}
          />
        ))
      )}
    </ScrollView>
  );

  function TrailRow({ trail: tr, onPress }: { trail: CuratorTrailSummary; onPress: () => void }) {
    return (
      <TouchableOpacity style={styles.trail} onPress={onPress} activeOpacity={0.88}>
        <View style={{ flex: 1, gap: 6 }}>
          <View style={styles.trailHead}>
            <View style={styles.activeTag}>
              <View style={styles.activeDot} />
              <Text style={styles.activeText}>{t.curator.active}</Text>
            </View>
            <Text style={styles.trailTheme}>{t.home.themes[tr.theme] ?? tr.theme}</Text>
          </View>
          <Text style={styles.trailTitle} numberOfLines={2}>
            {trailText({ id: tr.id, title: tr.title }, language).title}
          </Text>
          <Text style={styles.trailMeta}>
            {fmt(t.curator.stops, { n: tr.waypoint_count })} · {tr.distance_km} km · {tr.est_kcal} {t.common.kcalUnit} ·{' '}
            {formatIDR(tr.price_idr)}
          </Text>
          <View style={styles.trailFoot}>
            <Text style={styles.trailSold}>{fmt(t.curator.sold, { n: tr.passes_sold })}</Text>
            <Text style={styles.trailCommission}>+{formatIDR(tr.commission_idr)}</Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color={Colors.muted} />
      </TouchableOpacity>
    );
  }
};

const Stat = ({ value, label }: { value: number; label: string }) => (
  <View style={styles.stat}>
    <Text style={styles.statValue}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingHorizontal: 20, paddingBottom: TAB_BAR_SPACE + 20 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14, padding: 32, backgroundColor: Colors.background },
  centerText: { color: Colors.inkSoft, textAlign: 'center' },
  headline: { letterSpacing: -0.3, fontSize: 30, fontWeight: '700', color: Colors.ink, marginBottom: 16 },

  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 14,
    borderRadius: 20,
    backgroundColor: Colors.mintPale,
  },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: Colors.mint },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { flexShrink: 1, fontSize: 17, fontWeight: '700', color: Colors.ink },
  verified: { fontSize: 12, fontWeight: '700', color: Colors.teal, marginTop: 1 },
  bio: { fontSize: 13, lineHeight: 18, color: Colors.inkSoft, marginTop: 4 },

  earnings: { marginTop: 14, padding: 20, borderRadius: 24, backgroundColor: Colors.primary, ...Shadow.card },
  earningsLabel: { fontSize: 13, fontWeight: '600', color: 'rgba(255,249,244,0.8)' },
  earningsValue: { fontSize: 32, fontWeight: '800', color: Colors.onDark, marginTop: 4, letterSpacing: -0.5 },
  earningsSub: { fontSize: 13, color: 'rgba(255,249,244,0.8)', marginTop: 4 },

  stats: { flexDirection: 'row', gap: 10, marginTop: 12 },
  stat: { flex: 1, paddingVertical: 14, borderRadius: 18, alignItems: 'center', backgroundColor: Colors.surface, ...Shadow.card },
  statValue: { fontSize: 20, fontWeight: '800', color: Colors.ink },
  statLabel: { fontSize: 12, color: Colors.muted, marginTop: 2, fontWeight: '600' },

  section: { letterSpacing: -0.3, fontSize: 21, fontWeight: '700', color: Colors.ink, marginTop: 28, marginBottom: 12 },
  empty: { fontSize: 14, color: Colors.muted },

  trail: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    marginBottom: 12,
    borderRadius: 22,
    backgroundColor: Colors.surface,
    ...Shadow.card,
  },
  trailHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  activeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: Colors.tealPale,
  },
  activeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.teal },
  activeText: { fontSize: 11, fontWeight: '700', color: Colors.teal },
  trailTheme: { fontSize: 12, fontWeight: '600', color: Colors.amber },
  trailTitle: { fontSize: 15, fontWeight: '800', color: Colors.ink, lineHeight: 20 },
  trailMeta: { fontSize: 12, color: Colors.muted, fontWeight: '600' },
  trailFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 2 },
  trailSold: { fontSize: 12, color: Colors.inkSoft, fontWeight: '700' },
  trailCommission: { fontSize: 13, color: Colors.teal, fontWeight: '800' },
});
