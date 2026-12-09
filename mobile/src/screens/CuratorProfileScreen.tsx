import React, { useState } from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { Avatar } from '../components/ui';
import { AccountSettings, settingsStyles } from '../components/AccountSettings';
import { EditProfileSheet } from '../components/EditProfileSheet';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useCuratorDashboard } from '../hooks/useCuratorDashboard';
import { Colors, TAB_BAR_SPACE } from '../theme/colors';
import { fmt } from '../i18n/translations';
import { formatDate } from '../utils/format';
import { CuratorPlaceholder } from './CuratorScreen';

/** Curator profile: the public face shown on their trails, how payouts work, and account settings. */
export const CuratorProfileScreen: React.FC = () => {
  const { user } = useAuth();
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();
  const { data, setData, error, reload } = useCuratorDashboard();
  const [editOpen, setEditOpen] = useState(false);

  if (!data) return <CuratorPlaceholder error={error} onRetry={reload} />;
  const { curator } = data;

  const guide = [t.curator.guide1, t.curator.guide2, t.curator.guide3, t.curator.guide4];
  const split: [string, string, string][] = [
    ['70%', t.curator.splitUmkm.replace(/\s*70%/, ''), Colors.amber],
    ['15%', t.curator.splitCurator.replace(/\s*15%/, ''), Colors.teal],
    ['15%', t.curator.splitPlatform.replace(/\s*15%/, ''), Colors.primary],
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: TAB_BAR_SPACE, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.pageTitle}>{t.profile.title}</Text>

      {/* Identity */}
      <View style={styles.identity}>
        <Avatar uri={curator.avatar_url} name={curator.name} size={64} />
        <View style={{ flex: 1 }}>
          <View style={styles.nameRow}>
            <Text style={styles.name} numberOfLines={2}>{curator.name}</Text>
            <Ionicons name="checkmark-circle" size={17} color={Colors.teal} />
          </View>
          <View style={styles.badge}>
            <Ionicons name="ribbon" size={12} color={Colors.teal} style={{ marginTop: 2 }} />
            <Text style={styles.badgeText}>{curator.badge || t.curator.verified}</Text>
          </View>
          <Text style={styles.email} numberOfLines={1}>{user?.email}</Text>
        </View>
        <TouchableOpacity
          style={styles.editBtn}
          onPress={() => setEditOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t.profile.edit}
        >
          <Ionicons name="pencil" size={17} color={Colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Public bio */}
      <Text style={settingsStyles.section}>{t.curator.publicProfile}</Text>
      <TouchableOpacity style={styles.box} onPress={() => setEditOpen(true)} activeOpacity={0.85}>
        <Text style={styles.bio}>{curator.bio}</Text>
        <View style={styles.hintRow}>
          <Ionicons name="eye-outline" size={14} color={Colors.muted} />
          <Text style={styles.hint}>{t.curator.publicHint}</Text>
        </View>
      </TouchableOpacity>

      {/* Payout split */}
      <Text style={settingsStyles.section}>{t.curator.splitTitle}</Text>
      <View style={styles.box}>
        <View style={styles.splitBar}>
          <View style={{ flex: 70, backgroundColor: Colors.amber }} />
          <View style={{ flex: 15, backgroundColor: Colors.teal }} />
          <View style={{ flex: 15, backgroundColor: Colors.primary }} />
        </View>
        {/* One row per share, so long labels never run off the card. */}
        <View style={styles.splitLegend}>
          {split.map(([pct, label, color], i) => (
            <View key={i} style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: color }]} />
              <Text style={styles.legendLabel} numberOfLines={1}>{label}</Text>
              <Text style={styles.legendPct}>{pct}</Text>
            </View>
          ))}
        </View>
        <Text style={styles.splitBody}>{t.curator.splitBody}</Text>
      </View>

      {/* Guide */}
      <Text style={settingsStyles.section}>{t.curator.guideTitle}</Text>
      <View style={styles.box}>
        {guide.map((g, i) => (
          <View key={i} style={[styles.guideRow, i > 0 && { marginTop: 12 }]}>
            <View style={styles.guideNum}>
              <Text style={styles.guideNumText}>{i + 1}</Text>
            </View>
            <Text style={styles.guideText}>{g}</Text>
          </View>
        ))}
      </View>

      {user?.created_at ? (
        <Text style={styles.since}>{fmt(t.profile.since, { date: formatDate(user.created_at, language) })}</Text>
      ) : null}

      <AccountSettings onServerChanged={reload} />

      <EditProfileSheet
        visible={editOpen}
        onClose={() => setEditOpen(false)}
        curatorBio={curator.bio}
        onCuratorSaved={(c) => setData({ ...data, curator: c })}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  pageTitle: { fontSize: 26, fontWeight: '800', color: Colors.ink, letterSpacing: -0.6 },

  identity: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 18 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  name: { flexShrink: 1, fontSize: 18, lineHeight: 23, fontWeight: '700', color: Colors.ink },
  badge: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    marginTop: 5,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 11,
    backgroundColor: Colors.tealPale,
  },
  badgeText: { flexShrink: 1, fontSize: 11.5, lineHeight: 16, fontWeight: '700', color: Colors.teal },
  email: { fontSize: 13, color: Colors.muted, marginTop: 4 },
  editBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryPale,
  },

  box: { padding: 16, borderRadius: 18, backgroundColor: Colors.surface, borderWidth: 1, borderColor: Colors.border },
  bio: { fontSize: 14.5, lineHeight: 21, color: Colors.ink },
  hintRow: { flexDirection: 'row', gap: 6, marginTop: 10, alignItems: 'flex-start' },
  hint: { flex: 1, fontSize: 12, lineHeight: 17, color: Colors.muted },

  splitBar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 },
  splitLegend: { marginTop: 12, gap: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendDot: { width: 9, height: 9, borderRadius: 5 },
  legendLabel: { flex: 1, fontSize: 13.5, color: Colors.inkSoft },
  legendPct: { fontSize: 14, fontWeight: '800', color: Colors.ink },
  splitBody: { fontSize: 12.5, lineHeight: 18, color: Colors.muted, marginTop: 12 },

  guideRow: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  guideNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: Colors.primaryPale, alignItems: 'center', justifyContent: 'center' },
  guideNumText: { fontSize: 12, fontWeight: '800', color: Colors.primary },
  guideText: { flex: 1, fontSize: 13.5, lineHeight: 19, color: Colors.inkSoft },

  since: { textAlign: 'center', fontSize: 12, color: Colors.teal, fontWeight: '600', marginTop: 18 },
});
