import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { Text, TextInput } from './Text';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors, Fonts } from '../theme/colors';
import { useLanguage } from '../context/LanguageContext';
import { fmt } from '../i18n/translations';
import { DEFAULT_API_URL, LOCAL_API_URL, OFFICIAL_PROD_URL, getActiveApiUrl, setActiveApiUrl } from '../api/client';
import { apiService } from '../api/apiService';

export function serverLabel(url: string, labels: { local: string; lan: string; prod: string }) {
  if (url === OFFICIAL_PROD_URL || url.includes('stei.fun')) return labels.prod;
  if (url.includes('localhost') || url.includes('127.0.0.1')) return labels.local;
  return labels.lan;
}

/** One place to pick the backend server — used before login and from the profile. */
export const ServerSheet: React.FC<{
  visible: boolean;
  onClose: () => void;
  onChanged?: (url: string) => void;
}> = ({ visible, onClose, onChanged }) => {
  const insets = useSafeAreaInsets();
  const { t } = useLanguage();
  const [current, setCurrent] = useState('');
  const [custom, setCustom] = useState('');
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setStatus(null);
    getActiveApiUrl().then((u) => {
      setCurrent(u);
      setCustom(u);
    });
  }, [visible]);

  const presets = [
    { label: t.server.prod, url: OFFICIAL_PROD_URL },
    { label: t.server.local, url: DEFAULT_API_URL },
    { label: t.server.lan, url: LOCAL_API_URL },
  ];

  const apply = async (url: string) => {
    const clean = url.trim().replace(/\/+$/, '');
    if (!clean) return;
    await setActiveApiUrl(clean);
    setCurrent(clean);
    setCustom(clean);
    setStatus(null);
    onChanged?.(clean);
  };

  const test = async () => {
    setTesting(true);
    const start = Date.now();
    try {
      await apiService.checkHealth();
      setStatus({ ok: true, text: fmt(t.profile.connOk, { ms: Date.now() - start }) });
    } catch {
      setStatus({ ok: false, text: t.profile.connFail });
    } finally {
      setTesting(false);
    }
  };

  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={onClose}>
      <View style={s.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} activeOpacity={1} />
        <View style={[s.sheet, { paddingBottom: Math.max(insets.bottom, 20) + 20 }]}>
          <View style={s.handle} />
          <View style={s.header}>
            <Text style={s.title}>{t.profile.server}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={12}>
              <Ionicons name="close" size={24} color={Colors.inkSoft} />
            </TouchableOpacity>
          </View>

          {presets.map((p) => {
            const active = current === p.url;
            return (
              <TouchableOpacity key={p.url} style={[s.option, active && s.optionActive]} onPress={() => apply(p.url)}>
                <View style={{ flex: 1 }}>
                  <Text style={[s.optionLabel, active && { color: Colors.primary }]}>{p.label}</Text>
                  <Text style={s.optionUrl} numberOfLines={1}>{p.url}</Text>
                </View>
                <Ionicons
                  name={active ? 'radio-button-on' : 'radio-button-off'}
                  size={22}
                  color={active ? Colors.primary : Colors.muted}
                />
              </TouchableOpacity>
            );
          })}

          <Text style={s.label}>{t.profile.customUrl}</Text>
          <View style={s.row}>
            <TextInput
              style={s.input}
              value={custom}
              onChangeText={setCustom}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="http://10.0.0.2:8000/api/v1"
              placeholderTextColor={Colors.muted}
            />
            <TouchableOpacity style={s.applyBtn} onPress={() => apply(custom)}>
              <Text style={s.applyText}>{t.profile.apply}</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={s.testBtn} onPress={test} disabled={testing}>
            {testing ? (
              <ActivityIndicator color={Colors.primary} />
            ) : (
              <>
                <Ionicons name="pulse" size={18} color={Colors.primary} />
                <Text style={s.testText}>{t.profile.test}</Text>
              </>
            )}
          </TouchableOpacity>
          {status && (
            <Text style={[s.status, { color: status.ok ? Colors.teal : Colors.danger }]}>{status.text}</Text>
          )}
        </View>
      </View>
    </Modal>
  );
};

const s = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: Colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.background,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    padding: 24,
    paddingBottom: 40,
    gap: 10,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: Colors.border, marginBottom: 6 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  title: { letterSpacing: -0.3, fontSize: 24, fontWeight: '700', color: Colors.ink },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 18,
    backgroundColor: Colors.surface,
    borderWidth: 1.5,
    borderColor: Colors.border,
  },
  optionActive: { borderColor: Colors.primary },
  optionLabel: { fontSize: 15, fontWeight: '700', color: Colors.ink },
  optionUrl: { fontSize: 12, color: Colors.muted, marginTop: 2 },
  label: { fontSize: 13, fontWeight: '600', color: Colors.inkSoft, marginTop: 6 },
  row: { flexDirection: 'row', gap: 8 },
  input: {
    flex: 1,
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    paddingHorizontal: 14,
    fontSize: 13,
    color: Colors.ink,
  },
  applyBtn: { paddingHorizontal: 18, borderRadius: 14, backgroundColor: Colors.primary, justifyContent: 'center' },
  applyText: { color: Colors.onDark, fontWeight: '700' },
  testBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: Colors.primaryPale,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 4,
  },
  testText: { color: Colors.primary, fontWeight: '700', fontSize: 14 },
  status: { textAlign: 'center', fontSize: 13, fontWeight: '600' },
});
