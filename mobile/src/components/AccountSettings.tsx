import React, { useEffect, useState } from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text } from './Text';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { getActiveApiUrl } from '../api/client';
import { ServerSheet, serverLabel } from './ServerSheet';
import { confirmAction } from '../utils/notify';
import { Colors } from '../theme/colors';

/** Language, server, sign-out and version: shared by the traveler and curator profile tabs. */
export const AccountSettings: React.FC<{ onServerChanged?: () => void }> = ({ onServerChanged }) => {
  const { logout } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const [serverUrl, setServerUrl] = useState('');
  const [serverOpen, setServerOpen] = useState(false);

  useEffect(() => {
    getActiveApiUrl().then(setServerUrl);
  }, []);

  const handleLogout = async () => {
    if (await confirmAction(t.profile.logout, t.profile.logoutAsk, t.profile.logout, t.common.cancel)) logout();
  };

  return (
    <>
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

      <ServerSheet
        visible={serverOpen}
        onClose={() => setServerOpen(false)}
        onChanged={(url) => {
          setServerUrl(url);
          onServerChanged?.();
        }}
      />
    </>
  );
};

export const settingsStyles = StyleSheet.create({
  section: { fontSize: 13, fontWeight: '700', color: Colors.muted, marginTop: 28, marginBottom: 10, marginLeft: 4 },
  card: { borderRadius: 18, backgroundColor: Colors.surface, paddingHorizontal: 16, borderWidth: 1, borderColor: Colors.border },
});

const styles = StyleSheet.create({
  ...settingsStyles,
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
