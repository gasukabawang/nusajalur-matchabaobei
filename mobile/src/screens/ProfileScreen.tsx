import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { Text } from '../components/Text';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Colors, TAB_BAR_SPACE } from '../theme/colors';
import { apiService } from '../api/apiService';
import { getActiveApiUrl } from '../api/client';
import { UserTripHistory } from '../types';
import { fmt } from '../i18n/translations';
import { ServerSheet, serverLabel } from '../components/ServerSheet';
import { EditProfileSheet } from '../components/EditProfileSheet';
import { confirmAction } from '../utils/notify';
import { formatDate } from '../utils/format';

export const ProfileScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { user, logout } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const insets = useSafeAreaInsets();
  const [stats, setStats] = useState<UserTripHistory | null>(null);
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [serverUrl, setServerUrl] = useState('');
  const [serverOpen, setServerOpen] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      setStats(await apiService.getMyTrips());
    } catch (err: any) {
      if (err?.code === 'INVALID_TOKEN' || err?.code === 'USER_NOT_FOUND' || err?.status === 401) await logout();
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStats();
    }, [loadStats]),
  );

  useEffect(() => {
    getActiveApiUrl().then(setServerUrl);
  }, []);

  const handleLogout = async () => {
    if (await confirmAction(t.profile.logout, t.profile.logoutAsk, t.profile.logout, t.common.cancel)) logout();
  };

  const steps = stats?.total_steps_achieved ?? 0;
  const kcal = stats?.total_kcal_burned ?? 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: TAB_BAR_SPACE, paddingHorizontal: 20 }}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.pageTitle}>{t.profile.title}</Text>

      {/* Identity */}
      <View style={styles.identity}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{(user?.full_name?.[0] || 'N').toUpperCase()}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name} numberOfLines={2}>{user?.full_name}</Text>
          <Text style={styles.email} numberOfLines={1}>{user?.email}</Text>
          {user?.created_at ? (
            <Text style={styles.since}>{fmt(t.profile.since, { date: formatDate(user.created_at, language) })}</Text>
          ) : null}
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

      {/* Journey */}
      {loading ? (
        <ActivityIndicator color={Colors.primary} style={{ paddingVertical: 40 }} />
      ) : (
        <>
          <View style={styles.journey}>
            <View style={styles.journeyBlob1} />
            <View style={styles.journeyBlob2} />
            <Text style={styles.journeyLabel}>{t.profile.journey}</Text>
            <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6, marginTop: 6 }}>
              <Text style={styles.journeyBig}>{steps.toLocaleString('id-ID')}</Text>
              <Text style={styles.journeyUnit}>{t.profile.stepsUnit}</Text>
            </View>
            <View style={styles.kcalPill}>
              <Ionicons name="flame" size={13} color={Colors.amber} />
              <Text style={styles.kcalText}>
                {kcal.toLocaleString('id-ID')} {t.profile.kcalUnit}
              </Text>
            </View>
          </View>

          <View style={styles.smallRow}>
            <SmallStat
              icon="ticket"
              tint={Colors.sunPale}
              color={Colors.amber}
              value={stats?.total_passes_purchased ?? 0}
              label={t.profile.passes}
              onPress={() => navigation.navigate('PassesTab', { segment: 'active', at: Date.now() })}
            />
            <SmallStat
              icon="trophy"
              tint={Colors.tealPale}
              color={Colors.teal}
              value={stats?.total_completed_trips ?? 0}
              label={t.profile.completed}
              onPress={() => navigation.navigate('PassesTab', { segment: 'done', at: Date.now() })}
            />
          </View>
        </>
      )}

      {/* Settings */}
      <Text style={styles.section}>{t.profile.settings}</Text>
      <View style={styles.card}>
        <View style={styles.row}>
          <Ionicons name="language-outline" size={20} color={Colors.inkSoft} />
          <Text style={styles.rowLabel}>{t.profile.language}</Text>
          <View style={styles.langToggle}>
            {(['id', 'en'] as const).map((l) => (
              <TouchableOpacity
                key={l}
                onPress={() => setLanguage(l)}
                style={[styles.langOpt, language === l && styles.langOptOn]}
                accessibilityRole="button"
                accessibilityState={{ selected: language === l }}
              >
                <Text style={[styles.langText, language === l && styles.langTextOn]}>{l.toUpperCase()}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
        <View style={styles.divider} />
        <TouchableOpacity style={styles.row} onPress={() => setServerOpen(true)}>
          <Ionicons name="server-outline" size={20} color={Colors.inkSoft} />
          <Text style={styles.rowLabel}>{t.profile.server}</Text>
          <Text style={styles.rowValue}>{serverLabel(serverUrl, t.server)}</Text>
          <Ionicons name="chevron-forward" size={18} color={Colors.muted} />
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.logout} onPress={handleLogout} accessibilityRole="button">
        <Text style={styles.logoutText}>{t.profile.logout}</Text>
      </TouchableOpacity>

      <Text style={styles.version}>{t.profile.version}</Text>

      <EditProfileSheet visible={editOpen} onClose={() => setEditOpen(false)} />

      <ServerSheet
        visible={serverOpen}
        onClose={() => setServerOpen(false)}
        onChanged={(url) => {
          setServerUrl(url);
          loadStats();
        }}
      />
    </ScrollView>
  );
};

const SmallStat = ({
  icon,
  tint,
  color,
  value,
  label,
  onPress,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  tint: string;
  color: string;
  value: number;
  label: string;
  onPress: () => void;
}) => (
  <TouchableOpacity style={styles.small} onPress={onPress} activeOpacity={0.85} accessibilityRole="button">
    <View style={[styles.smallIcon, { backgroundColor: tint }]}>
      <Ionicons name={icon} size={18} color={color} />
    </View>
    <View>
      <Text style={styles.smallVal}>{value}</Text>
      <Text style={styles.smallLabel}>{label}</Text>
    </View>
    <Ionicons name="chevron-forward" size={16} color={Colors.muted} style={{ marginLeft: 'auto' }} />
  </TouchableOpacity>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  pageTitle: { fontSize: 26, fontWeight: '800', color: Colors.ink, letterSpacing: -0.6 },

  identity: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 18 },
  editBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primaryPale,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: Colors.primary, fontSize: 26, fontWeight: '800' },
  name: { fontSize: 18, lineHeight: 23, fontWeight: '700', color: Colors.ink },
  email: { fontSize: 13, color: Colors.muted, marginTop: 2 },
  since: { fontSize: 12, color: Colors.teal, fontWeight: '600', marginTop: 4 },

  journey: {
    marginTop: 22,
    padding: 20,
    borderRadius: 24,
    backgroundColor: Colors.primary,
    overflow: 'hidden',
  },
  journeyBlob1: { position: 'absolute', right: -30, top: -40, width: 140, height: 140, borderRadius: 70, backgroundColor: Colors.teal, opacity: 0.6 },
  journeyBlob2: { position: 'absolute', right: 40, bottom: -50, width: 90, height: 90, borderRadius: 45, backgroundColor: Colors.mint, opacity: 0.25 },
  journeyLabel: { fontSize: 13, fontWeight: '600', color: 'rgba(255,255,255,0.8)' },
  journeyBig: { fontSize: 34, fontWeight: '800', color: '#fff', letterSpacing: -0.8 },
  journeyUnit: { fontSize: 14, fontWeight: '600', color: 'rgba(255,255,255,0.8)' },
  kcalPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 12,
    paddingHorizontal: 10,
    height: 28,
    borderRadius: 14,
    backgroundColor: Colors.sunPale,
  },
  kcalText: { fontSize: 12, fontWeight: '700', color: Colors.amber },

  smallRow: { flexDirection: 'row', gap: 12, marginTop: 12 },
  small: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  smallIcon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  smallVal: { fontSize: 18, fontWeight: '800', color: Colors.ink },
  smallLabel: { fontSize: 12, color: Colors.muted },

  section: { fontSize: 13, fontWeight: '700', color: Colors.muted, marginTop: 28, marginBottom: 10, marginLeft: 4 },
  card: { borderRadius: 18, backgroundColor: Colors.surface, paddingHorizontal: 16, borderWidth: 1, borderColor: Colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  rowLabel: { flex: 1, fontSize: 15, fontWeight: '600', color: Colors.ink },
  rowValue: { fontSize: 14, color: Colors.muted },
  divider: { height: 1, backgroundColor: Colors.border, marginLeft: 32 },
  langToggle: { flexDirection: 'row', padding: 3, borderRadius: 10, backgroundColor: Colors.surfaceAlt },
  langOpt: { paddingHorizontal: 12, height: 28, borderRadius: 8, justifyContent: 'center' },
  langOptOn: { backgroundColor: Colors.primary },
  langText: { fontSize: 12, fontWeight: '700', color: Colors.muted },
  langTextOn: { color: '#fff' },

  logout: {
    marginTop: 14,
    height: 52,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  logoutText: { fontSize: 15, fontWeight: '700', color: Colors.danger },
  version: { textAlign: 'center', fontSize: 12, color: Colors.muted, marginTop: 20 },
});
