import React, { useEffect, useState } from 'react';
import {
  View,
  Modal,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, TextInput } from './Text';
import { PillButton } from './ui';
import { Colors } from '../theme/colors';
import { useAuth, isMissingEndpoint } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { errorText } from '../utils/errors';
import { apiService } from '../api/apiService';
import { CuratorProfileInfo } from '../types';

export const EditProfileSheet: React.FC<{
  visible: boolean;
  onClose: () => void;
  /** Curator accounts also edit the public bio shown on their trails. */
  curatorBio?: string;
  onCuratorSaved?: (c: CuratorProfileInfo) => void;
}> = ({ visible, onClose, curatorBio, onCuratorSaved }) => {
  const isCurator = curatorBio !== undefined;
  const { user, updateProfile } = useAuth();
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [bio, setBio] = useState('');
  const [saving, setSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwSaving, setPwSaving] = useState(false);
  const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Start from the latest saved values every time the sheet opens.
  useEffect(() => {
    if (!visible) return;
    setName(user?.full_name ?? '');
    setEmail(user?.email ?? '');
    setBio(curatorBio ?? '');
    setCurrentPw('');
    setNewPw('');
    setProfileMsg(null);
    setPwMsg(null);
  }, [visible]);

  const nameChanged = name.trim() !== (user?.full_name ?? '');
  const bioChanged = isCurator && bio.trim() !== (curatorBio ?? '').trim();
  const changed = nameChanged || email.trim().toLowerCase() !== (user?.email ?? '') || bioChanged;

  const saveProfile = async () => {
    if (bioChanged && bio.trim().length < 10) {
      setProfileMsg({ ok: false, text: t.curator.bioShort });
      return;
    }
    setSaving(true);
    setProfileMsg(null);
    try {
      const changes: { full_name?: string; email?: string } = {};
      if (name.trim() !== user?.full_name) changes.full_name = name.trim();
      if (email.trim().toLowerCase() !== user?.email) changes.email = email.trim();
      let where: 'server' | 'device' = 'server';
      if (changes.full_name || changes.email) where = await updateProfile(changes);
      if (isCurator && (nameChanged || bioChanged)) {
        // Keep the public curator name in step with the account name.
        const c = await apiService.updateCuratorProfile({
          ...(nameChanged ? { name: name.trim() } : {}),
          ...(bioChanged ? { bio: bio.trim() } : {}),
        });
        onCuratorSaved?.(c);
      }
      setProfileMsg({ ok: true, text: where === 'device' ? t.profile.savedDevice : t.profile.saved });
    } catch (err: any) {
      setProfileMsg({ ok: false, text: isMissingEndpoint(err) ? t.profile.emailUnavailable : errorText(err, t, language, t.common.error) });
    } finally {
      setSaving(false);
    }
  };

  const savePassword = async () => {
    if (newPw.length < 6) {
      setPwMsg({ ok: false, text: t.profile.passwordShort });
      return;
    }
    setPwSaving(true);
    setPwMsg(null);
    try {
      await apiService.changePassword(currentPw, newPw);
      setCurrentPw('');
      setNewPw('');
      setPwMsg({ ok: true, text: t.profile.passwordSaved });
    } catch (err: any) {
      setPwMsg({ ok: false, text: isMissingEndpoint(err) ? t.profile.passwordUnavailable : errorText(err, t, language, t.common.error) });
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 20) + 4 }]}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <Text style={styles.title}>{t.profile.edit}</Text>
            <TouchableOpacity onPress={onClose} hitSlop={10} accessibilityLabel={t.common.close}>
              <Ionicons name="close" size={24} color={Colors.muted} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Field label={t.auth.fullName}>
              <TextInput style={styles.input} value={name} onChangeText={setName} autoCapitalize="words" />
            </Field>
            <Field label={t.auth.email}>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </Field>
            {isCurator && (
              <View style={{ marginBottom: 14 }}>
                <Text style={styles.label}>{t.curator.bio}</Text>
                <View style={[styles.inputWrap, { height: 104, paddingVertical: 12, justifyContent: 'flex-start' }]}>
                  <TextInput
                    style={[styles.input, { textAlignVertical: 'top' }]}
                    value={bio}
                    onChangeText={setBio}
                    placeholder={t.curator.bioPh}
                    placeholderTextColor={Colors.muted}
                    multiline
                    maxLength={300}
                  />
                </View>
              </View>
            )}
            {profileMsg && <Message {...profileMsg} />}
            <PillButton
              label={t.profile.save}
              onPress={saveProfile}
              loading={saving}
              disabled={!changed || name.trim().length < 2}
              style={{ marginTop: 6 }}
            />

            <View style={styles.divider} />

            <Text style={styles.section}>{t.profile.passwordTitle}</Text>
            <Field label={t.profile.currentPassword}>
              <TextInput style={styles.input} value={currentPw} onChangeText={setCurrentPw} secureTextEntry autoCapitalize="none" />
            </Field>
            <Field label={t.profile.newPassword}>
              <TextInput style={styles.input} value={newPw} onChangeText={setNewPw} secureTextEntry autoCapitalize="none" />
            </Field>
            {pwMsg && <Message {...pwMsg} />}
            <PillButton
              label={t.profile.passwordSave}
              variant="soft"
              onPress={savePassword}
              loading={pwSaving}
              disabled={!currentPw || !newPw}
              style={{ marginTop: 6 }}
            />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <View style={{ marginBottom: 14 }}>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.inputWrap}>{children}</View>
  </View>
);

const Message = ({ ok, text }: { ok: boolean; text: string }) => (
  <View style={[styles.msg, { backgroundColor: ok ? Colors.tealPale : Colors.dangerPale }]}>
    <Ionicons name={ok ? 'checkmark-circle' : 'alert-circle'} size={16} color={ok ? Colors.teal : Colors.danger} />
    <Text style={[styles.msgText, { color: ok ? Colors.teal : Colors.danger }]}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: Colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '90%',
    backgroundColor: Colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: Colors.border, marginBottom: 14 },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 },
  title: { fontSize: 22, fontWeight: '800', color: Colors.ink, letterSpacing: -0.4 },
  label: { fontSize: 13, fontWeight: '600', color: Colors.inkSoft, marginBottom: 8 },
  inputWrap: {
    height: 52,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
  },
  input: { flex: 1, fontSize: 15, color: Colors.ink },
  divider: { height: 1, backgroundColor: Colors.border, marginVertical: 24 },
  section: { fontSize: 16, fontWeight: '700', color: Colors.ink, marginBottom: 14 },
  msg: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 12, marginBottom: 10 },
  msgText: { flex: 1, fontSize: 13, fontWeight: '600' },
});
