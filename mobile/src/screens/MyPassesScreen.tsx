import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  RefreshControl,
  Image,
} from 'react-native';
import { Text } from '../components/Text';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { Colors, Fonts, Shadow, TAB_BAR_SPACE } from '../theme/colors';
import { apiService } from '../api/apiService';
import { PassDetail } from '../types';
import { fmt } from '../i18n/translations';
import { PillButton, ProgressBar, Segmented } from '../components/ui';
import { formatDate, trailImage, trailText } from '../utils/format';
import { passDay, passState } from '../utils/pass';
import { remoteImage } from '../utils/image';

type Tab = 'active' | 'done';

// Finished and expired passes both live under "Done"; expired ones carry a label.
const isDone = (p: PassDetail) => {
  const state = passState(p);
  return state === 'done' || state === 'expired';
};

export const MyPassesScreen: React.FC<{ navigation: any; route?: any }> = ({ navigation, route }) => {
  const { t, language } = useLanguage();
  const { logout } = useAuth();
  const insets = useSafeAreaInsets();
  const [passes, setPasses] = useState<PassDetail[]>([]);
  const [tab, setTab] = useState<Tab>('active');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Profile can deep-link here with { segment: 'active' | 'done' }.
  const wanted = route?.params?.segment as Tab | undefined;
  useEffect(() => {
    if (wanted) setTab(wanted);
  }, [wanted, route?.params?.at]);

  const load = async () => {
    try {
      const res = await apiService.getMyTrips();
      setPasses(res.passes || []);
    } catch (err: any) {
      if (err?.code === 'INVALID_TOKEN' || err?.code === 'USER_NOT_FOUND' || err?.status === 401) await logout();
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useFocusEffect(
    useCallback(() => {
      load();
    }, []),
  );

  const active = passes.filter((p) => !isDone(p));
  const done = passes.filter(isDone);
  const data = tab === 'active' ? active : done;

  const renderItem = ({ item }: { item: PassDetail }) => {
    const state = passState(item);
    const finished = state === 'done';
    const expired = state === 'expired';
    return (
      <TouchableOpacity
        style={[styles.card, expired && styles.cardExpired]}
        activeOpacity={0.9}
        onPress={() => navigation.navigate('Checkin', { passId: item.id, trailId: item.trail_id })}
      >
        <Image source={remoteImage(trailImage(item.trail_id))} style={styles.thumb} />
        <View style={styles.body}>
          {expired && (
            <View style={styles.expiredTag}>
              <Ionicons name="time-outline" size={11} color={Colors.danger} />
              <Text style={styles.expiredText}>{t.passes.expired}</Text>
            </View>
          )}
          <Text style={styles.title} numberOfLines={2}>
            {trailText({ id: item.trail_id, title: item.trail_title }, language).title}
          </Text>
          <View style={styles.metaRow}>
            <Ionicons name="calendar-outline" size={13} color={Colors.muted} />
            <Text style={styles.meta}>{fmt(t.passes.visit, { date: formatDate(`${passDay(item)}T00:00:00`, language) })}</Text>
          </View>
          <View style={styles.progressRow}>
            <View style={{ flex: 1 }}>
              <ProgressBar pct={item.completion_percentage} color={finished ? Colors.sun : expired ? Colors.muted : Colors.teal} />
            </View>
            <Text style={styles.progressText}>
              {fmt(t.passes.progress, { a: item.checked_in_count, b: item.total_waypoints })}
            </Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={20} color={Colors.muted} />
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text style={styles.headline}>{t.passes.title}</Text>
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'active', label: `${t.passes.active} · ${active.length}` },
            { value: 'done', label: `${t.passes.done} · ${done.length}` },
          ]}
        />
      </View>

      {loading ? (
        <ActivityIndicator color={Colors.primary} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={data}
          keyExtractor={(p) => p.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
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
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.emptyIcon}>
                <Ionicons name="ticket-outline" size={32} color={Colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>{tab === 'active' ? t.passes.empty : t.passes.emptyDone}</Text>
              {tab === 'active' && (
                <>
                  <Text style={styles.emptySub}>{t.passes.emptySub}</Text>
                  <PillButton
                    label={t.passes.explore}
                    icon="compass-outline"
                    onPress={() => navigation.navigate('ExploreTab')}
                    style={{ marginTop: 8 }}
                  />
                </>
              )}
            </View>
          }
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, gap: 16, paddingBottom: 8 },
  headline: { letterSpacing: -0.3, fontSize: 30, fontWeight: '700', color: Colors.ink },
  list: { padding: 20, paddingBottom: TAB_BAR_SPACE, gap: 14 },

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 12,
    borderRadius: 26,
    backgroundColor: Colors.surface,
    ...Shadow.card,
  },
  cardExpired: { opacity: 0.75 },
  expiredTag: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
    backgroundColor: Colors.dangerPale,
  },
  expiredText: { fontSize: 11, fontWeight: '700', color: Colors.danger },
  thumb: { width: 88, height: 96, borderRadius: 18, backgroundColor: Colors.surfaceAlt },
  body: { flex: 1, gap: 6 },
  title: { fontSize: 15, fontWeight: '800', color: Colors.ink, lineHeight: 20 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  meta: { fontSize: 12, color: Colors.muted, fontWeight: '600' },
  progressRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  progressText: { fontSize: 12, color: Colors.inkSoft, fontWeight: '700' },

  empty: { alignItems: 'center', paddingTop: 50, gap: 10, paddingHorizontal: 24 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: Colors.primaryPale, alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontSize: 17, fontWeight: '700', color: Colors.ink, textAlign: 'center' },
  emptySub: { fontSize: 14, color: Colors.muted, textAlign: 'center', lineHeight: 20 },
});
