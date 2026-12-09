import React, { useState } from 'react';
import { ActivityIndicator, Image, RefreshControl, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { PillButton } from '../components/ui';
import { useLanguage } from '../context/LanguageContext';
import { useCuratorDashboard } from '../hooks/useCuratorDashboard';
import { apiService } from '../api/apiService';
import { CuratorTrailSummary } from '../types';
import { Colors, Shadow, TAB_BAR_SPACE } from '../theme/colors';
import { fmt } from '../i18n/translations';
import { formatIDR, trailImage, trailText } from '../utils/format';
import { remoteImage } from '../utils/image';
import { confirmAction, notify } from '../utils/notify';
import { errorText } from '../utils/errors';
import { CuratorPlaceholder } from './CuratorScreen';

/** Every trail the curator publishes, with how each one is selling. */
export const CuratorTrailsScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();
  const { data, error, refreshing, refresh, reload } = useCuratorDashboard();
  const [busy, setBusy] = useState<string | null>(null);

  const run = async (id: string, action: () => Promise<unknown>) => {
    setBusy(id);
    try {
      await action();
      await reload();
    } catch (err) {
      notify(t.common.error, errorText(err, t, language, t.common.error));
    } finally {
      setBusy(null);
    }
  };

  const toggle = async (tr: CuratorTrailSummary) => {
    const archiving = tr.status !== 'ARCHIVED';
    const ok = await confirmAction(
      archiving ? t.curator.archive : t.curator.activate,
      archiving ? t.curator.archiveAsk : t.curator.activateAsk,
      archiving ? t.curator.archive : t.curator.activate,
      t.common.cancel,
    );
    if (ok) run(tr.id, () => apiService.setCuratorTrailStatus(tr.id, archiving ? 'ARCHIVED' : 'ACTIVE'));
  };

  const remove = async (tr: CuratorTrailSummary) => {
    if (await confirmAction(t.curator.delete, t.curator.deleteAsk, t.curator.delete, t.common.cancel)) {
      run(tr.id, () => apiService.deleteCuratorTrail(tr.id));
    }
  };

  if (!data) return <CuratorPlaceholder error={error} onRetry={reload} />;

  const create = () => navigation.navigate('CuratorNewTrail');

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.scroll, { paddingTop: insets.top + 12 }]}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={Colors.primary} />}
    >
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{t.curator.tabTrails}</Text>
          <Text style={styles.sub}>{fmt(t.curator.trailsSub, { n: data.trails_count, sold: data.passes_sold })}</Text>
        </View>
        <TouchableOpacity style={styles.newBtn} onPress={create} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={t.curator.newTrail}>
          <Ionicons name="add" size={18} color={Colors.onDark} />
          <Text style={styles.newText}>{t.curator.newShort}</Text>
        </TouchableOpacity>
      </View>

      {data.trails.length === 0 ? (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="trail-sign-outline" size={28} color={Colors.teal} />
          </View>
          <Text style={styles.emptyText}>{t.curator.empty}</Text>
          <PillButton label={t.curator.newTrail} icon="add" onPress={create} />
        </View>
      ) : (
        data.trails.map((tr) => (
          <TrailCard key={tr.id} trail={tr} onPress={() => navigation.navigate('TrailDetail', { trailId: tr.id })} />
        ))
      )}
    </ScrollView>
  );

  function TrailCard({ trail: tr, onPress }: { trail: CuratorTrailSummary; onPress: () => void }) {
    const archived = tr.status === 'ARCHIVED';
    const sold = tr.passes_sold > 0;
    return (
      <TouchableOpacity style={[styles.card, archived && { opacity: 0.85 }]} onPress={onPress} activeOpacity={0.9}>
        <View style={styles.cardTop}>
          <Image source={remoteImage(trailImage(tr.id))} style={styles.thumb} />
          <View style={{ flex: 1, gap: 5 }}>
            <View style={styles.tags}>
              <View style={[styles.activeTag, archived && { backgroundColor: Colors.surfaceAlt }]}>
                <View style={[styles.activeDot, archived && { backgroundColor: Colors.muted }]} />
                <Text style={[styles.activeText, archived && { color: Colors.muted }]}>
                  {archived ? t.curator.inactive : t.curator.active}
                </Text>
              </View>
              <Text style={styles.theme}>{t.home.themes[tr.theme] ?? tr.theme}</Text>
            </View>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {trailText({ id: tr.id, title: tr.title }, language).title}
            </Text>
            <Text style={styles.meta} numberOfLines={1}>
              {fmt(t.curator.stops, { n: tr.waypoint_count })} · {tr.distance_km} km · {formatIDR(tr.price_idr)}
            </Text>
          </View>
        </View>
        <View style={styles.statsRow}>
          <MiniStat value={tr.passes_sold} label={t.curator.sold.replace('{n} ', '')} />
          <MiniStat value={tr.completed ?? 0} label={t.curator.statDone} />
          <MiniStat value={tr.checkins} label={t.curator.statCheckinShort} />
          <View style={styles.earn}>
            <Text style={styles.earnValue}>+{formatIDR(tr.commission_idr)}</Text>
          </View>
        </View>
        {busy === tr.id ? (
          <ActivityIndicator color={Colors.primary} style={{ marginTop: 12, height: 34 }} />
        ) : (
          <View style={styles.actions}>
            <Action icon="create-outline" label={t.curator.edit} onPress={() => navigation.navigate('CuratorNewTrail', { trailId: tr.id })} />
            <Action
              icon={archived ? 'eye-outline' : 'eye-off-outline'}
              label={archived ? t.curator.activate : t.curator.archive}
              onPress={() => toggle(tr)}
            />
            {sold ? null : <Action icon="trash-outline" label={t.curator.delete} danger onPress={() => remove(tr)} />}
          </View>
        )}
        {sold ? <Text style={styles.soldHint}>{t.curator.deleteSoldHint}</Text> : null}
      </TouchableOpacity>
    );
  }
};

const Action = ({
  icon,
  label,
  onPress,
  danger,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  onPress: () => void;
  danger?: boolean;
}) => (
  <TouchableOpacity
    style={[styles.action, danger && { backgroundColor: Colors.dangerPale }]}
    onPress={onPress}
    activeOpacity={0.8}
    accessibilityRole="button"
    accessibilityLabel={label}
  >
    <Ionicons name={icon} size={15} color={danger ? Colors.danger : Colors.primary} />
    <Text style={[styles.actionText, danger && { color: Colors.danger }]} numberOfLines={1}>{label}</Text>
  </TouchableOpacity>
);

const MiniStat = ({ value, label }: { value: number; label: string }) => (
  <View style={styles.mini}>
    <Text style={styles.miniValue}>{value}</Text>
    <Text style={styles.miniLabel}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingHorizontal: 20, paddingBottom: TAB_BAR_SPACE + 20 },

  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 18 },
  title: { fontSize: 26, fontWeight: '800', color: Colors.ink, letterSpacing: -0.6 },
  sub: { fontSize: 13.5, color: Colors.muted, marginTop: 3 },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 19,
    backgroundColor: Colors.primary,
  },
  newText: { color: Colors.onDark, fontSize: 14, fontWeight: '700' },

  card: { padding: 14, marginBottom: 12, borderRadius: 22, backgroundColor: Colors.surface, ...Shadow.card },
  cardTop: { flexDirection: 'row', gap: 12 },
  thumb: { width: 76, height: 76, borderRadius: 16, backgroundColor: Colors.mint },
  tags: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  theme: { fontSize: 12, fontWeight: '600', color: Colors.amber },
  cardTitle: { fontSize: 15, fontWeight: '800', color: Colors.ink, lineHeight: 20 },
  meta: { fontSize: 12, color: Colors.muted, fontWeight: '600' },

  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  mini: { flex: 1 },
  miniValue: { fontSize: 15, fontWeight: '800', color: Colors.ink },
  miniLabel: { fontSize: 11, color: Colors.muted, marginTop: 1 },
  earn: { paddingHorizontal: 10, height: 30, borderRadius: 15, backgroundColor: Colors.tealPale, justifyContent: 'center' },
  earnValue: { fontSize: 13, fontWeight: '800', color: Colors.teal },

  actions: { flexDirection: 'row', gap: 8, marginTop: 12 },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 34,
    paddingHorizontal: 8,
    borderRadius: 17,
    backgroundColor: Colors.primaryPale,
  },
  actionText: { fontSize: 12.5, fontWeight: '700', color: Colors.primary, flexShrink: 1 },
  soldHint: { fontSize: 11.5, color: Colors.muted, marginTop: 8 },
  empty: { alignItems: 'center', gap: 14, paddingTop: 40 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: Colors.tealPale, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 14, color: Colors.muted, textAlign: 'center' },
});
