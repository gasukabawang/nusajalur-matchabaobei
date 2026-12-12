import React, { useEffect, useState } from 'react';
import {
  View,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  ImageBackground,
  Image,
} from 'react-native';
import { Text, TextInput } from '../components/Text';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Colors } from '../theme/colors';
import { ServerSheet, serverLabel } from '../components/ServerSheet';
import { getActiveApiUrl } from '../api/client';
import { trailImage } from '../utils/format';
import { errorText } from '../utils/errors';
import { remoteImage } from '../utils/image';

type Mode = 'login' | 'register';

export const AuthScreen: React.FC<{ route?: any; navigation?: any }> = ({ route, navigation }) => {
  const { login, loginDemo, loginDemoCurator, register, sessionExpired, clearSessionNotice } = useAuth();
  const { t, language, setLanguage } = useLanguage();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>(route?.params?.mode === 'register' ? 'register' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState<'form' | 'demo' | 'demoCurator' | null>(null);
  const [asCurator, setAsCurator] = useState(false);
  const [error, setError] = useState<string | null>(() => (sessionExpired ? t.errors.SESSION_EXPIRED : null));
  const [serverUrl, setServerUrl] = useState('');
  const [serverOpen, setServerOpen] = useState(false);

  useEffect(() => {
    getActiveApiUrl().then(setServerUrl);
  }, []);

  // Arrived here because the saved login expired: say so once.
  useEffect(() => {
    if (sessionExpired) clearSessionNotice();
  }, [sessionExpired, clearSessionNotice]);

  const isLogin = mode === 'login';

  const switchMode = (m: Mode) => {
    setMode(m);
    setError(null);
  };

  const submit = async () => {
    if (!email.trim() || !password) return setError(t.auth.fillAll);
    if (mode === 'register' && !fullName.trim()) return setError(t.auth.fillName);
    setError(null);
    setLoading('form');
    try {
      if (mode === 'login') await login(email.trim(), password);
      else await register(email.trim(), password, fullName.trim(), asCurator);
    } catch (err: any) {
      setError(errorText(err, t, language, t.auth.failed));
      setLoading(null);
    }
  };

  const demo = async (asCuratorDemo: boolean) => {
    setError(null);
    setLoading(asCuratorDemo ? 'demoCurator' : 'demo');
    try {
      await (asCuratorDemo ? loginDemoCurator() : loginDemo());
    } catch (err: any) {
      setError(errorText(err, t, language, t.auth.failed));
      setLoading(null);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.root}>
      <ScrollView
        style={styles.root}
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        <ImageBackground source={remoteImage(trailImage('trail-braga-heritage'))} style={styles.hero} resizeMode="cover">
          <LinearGradient
            colors={['rgba(0,40,50,0.55)', 'rgba(0,40,50,0.15)', 'rgba(0,40,50,0.7)']}
            style={StyleSheet.absoluteFill}
          />
          <View style={[styles.topBar, { paddingTop: insets.top + 10 }]}>
            {navigation?.canGoBack() ? (
              <TouchableOpacity
                style={styles.backBtn}
                onPress={() => navigation.goBack()}
                accessibilityRole="button"
                accessibilityLabel="Back"
              >
                <Ionicons name="chevron-back" size={20} color="#fff" />
              </TouchableOpacity>
            ) : (
              <View />
            )}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <TouchableOpacity
                style={styles.topBtn}
                onPress={() => setLanguage(language === 'id' ? 'en' : 'id')}
                accessibilityRole="button"
                accessibilityLabel="Language"
              >
                <Text style={[styles.topText, language === 'id' && styles.topTextOn]}>ID</Text>
                <View style={styles.topDivider} />
                <Text style={[styles.topText, language === 'en' && styles.topTextOn]}>EN</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.topBtn} onPress={() => setServerOpen(true)} accessibilityRole="button">
                <View style={styles.dot} />
                <Text style={[styles.topText, styles.topTextOn]}>{serverLabel(serverUrl, t.server)}</Text>
              </TouchableOpacity>
            </View>
          </View>
          <View style={styles.heroText}>
            <Image source={require('../../assets/logo-mark.png')} style={styles.heroMark} resizeMode="contain" />
            <Text style={styles.brand}>NusaJalur</Text>
            <Text style={styles.tagline}>{t.auth.tagline}</Text>
          </View>
        </ImageBackground>

        <View style={[styles.sheet, { paddingBottom: insets.bottom + 28 }]}>
          <Text style={styles.title}>{isLogin ? t.auth.loginTitle : t.auth.registerTitle}</Text>
          <Text style={styles.subtitle}>{isLogin ? t.auth.loginSub : t.auth.registerSub}</Text>

          <View style={styles.form}>
            {!isLogin && (
              <View style={{ gap: 8 }}>
                <Text style={styles.label}>{t.auth.roleLabel}</Text>
                <View style={styles.roleRow}>
                  {([false, true] as const).map((cur) => {
                    const on = asCurator === cur;
                    return (
                      <TouchableOpacity
                        key={String(cur)}
                        onPress={() => setAsCurator(cur)}
                        activeOpacity={0.85}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: on }}
                        style={[styles.roleOpt, on && styles.roleOptOn]}
                      >
                        <Ionicons
                          name={cur ? 'ribbon-outline' : 'walk-outline'}
                          size={18}
                          color={on ? Colors.primary : Colors.muted}
                        />
                        <Text style={[styles.roleText, on && styles.roleTextOn]}>
                          {cur ? t.auth.roleCurator : t.auth.roleTraveler}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {asCurator && <Text style={styles.roleNote}>{t.auth.curatorNote}</Text>}
              </View>
            )}

            {!isLogin && (
              <Field label={t.auth.fullName}>
                <TextInput
                  style={styles.input}
                  placeholder={t.auth.fullNamePh}
                  placeholderTextColor={Colors.muted}
                  value={fullName}
                  onChangeText={setFullName}
                  autoCapitalize="words"
                />
              </Field>
            )}

            <Field label={t.auth.email}>
              <TextInput
                style={styles.input}
                placeholder={t.auth.emailPh}
                placeholderTextColor={Colors.muted}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </Field>

            <Field label={t.auth.password}>
              <TextInput
                style={styles.input}
                placeholder={t.auth.passwordPh}
                placeholderTextColor={Colors.muted}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={!showPass}
                autoCapitalize="none"
                onSubmitEditing={submit}
              />
              <TouchableOpacity
                onPress={() => setShowPass(!showPass)}
                hitSlop={10}
                accessibilityLabel={showPass ? 'Hide password' : 'Show password'}
              >
                <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={20} color={Colors.muted} />
              </TouchableOpacity>
            </Field>

            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}
          </View>

          <TouchableOpacity
            onPress={submit}
            disabled={!!loading}
            activeOpacity={0.88}
            accessibilityRole="button"
            style={[styles.primaryBtn, !!loading && loading !== 'form' && { opacity: 0.6 }]}
          >
            {loading === 'form' ? (
              <ActivityIndicator color={Colors.onDark} />
            ) : (
              <Text style={styles.primaryText}>{isLogin ? t.auth.login : t.auth.submitRegister}</Text>
            )}
          </TouchableOpacity>

          {isLogin && (
            <>
              <View style={styles.dividerRow}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>{t.auth.demoHint}</Text>
                <View style={styles.dividerLine} />
              </View>
              <View style={styles.demoRow}>
                {([false, true] as const).map((cur) => {
                  const key = cur ? 'demoCurator' : 'demo';
                  return (
                    <TouchableOpacity
                      key={key}
                      onPress={() => demo(cur)}
                      disabled={!!loading}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      style={[styles.secondaryBtn, !!loading && loading !== key && { opacity: 0.6 }]}
                    >
                      {loading === key ? (
                        <ActivityIndicator color={Colors.primary} />
                      ) : (
                        <>
                          <Ionicons name={cur ? 'ribbon-outline' : 'walk-outline'} size={17} color={Colors.primary} />
                          <Text style={styles.secondaryText} numberOfLines={1}>
                            {cur ? t.auth.demoCurator : t.auth.demoUser}
                          </Text>
                        </>
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}

          <View style={styles.footer}>
            <Text style={styles.footerText}>{isLogin ? t.auth.noAccount : t.auth.haveAccount} </Text>
            <TouchableOpacity onPress={() => switchMode(isLogin ? 'register' : 'login')} hitSlop={8}>
              <Text style={styles.footerLink}>{isLogin ? t.auth.register : t.auth.login}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <ServerSheet visible={serverOpen} onClose={() => setServerOpen(false)} onChanged={setServerUrl} />
    </KeyboardAvoidingView>
  );
};

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => (
  <View style={{ gap: 8 }}>
    <Text style={styles.label}>{label}</Text>
    <View style={styles.inputWrap}>{children}</View>
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.background },
  hero: { height: 300, justifyContent: 'space-between' },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 20 },
  topBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: 'rgba(0,0,0,0.28)',
  },
  backBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: 'rgba(0,0,0,0.28)', alignItems: 'center', justifyContent: 'center' },
  topText: { color: 'rgba(255,255,255,0.6)', fontSize: 13, fontWeight: '600' },
  topTextOn: { color: '#fff' },
  topDivider: { width: 1, height: 12, backgroundColor: 'rgba(255,255,255,0.35)' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#5FD3A3' },
  heroText: { paddingHorizontal: 24, paddingBottom: 48 },
  heroMark: { width: 48, height: 69, marginBottom: 10 },
  brand: { fontSize: 34, fontWeight: '800', color: '#fff', letterSpacing: -0.8 },
  tagline: { fontSize: 15, lineHeight: 22, color: 'rgba(255,255,255,0.88)', marginTop: 6, maxWidth: 300 },

  sheet: {
    flex: 1,
    marginTop: -24,
    backgroundColor: Colors.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 30,
  },
  title: { fontSize: 24, fontWeight: '800', color: Colors.ink, letterSpacing: -0.5 },
  subtitle: { fontSize: 14, lineHeight: 20, color: Colors.muted, marginTop: 6 },
  form: { gap: 16, marginTop: 26, marginBottom: 24 },
  label: { fontSize: 13, fontWeight: '600', color: Colors.inkSoft },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 52,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  input: { flex: 1, height: '100%', fontSize: 15, color: Colors.ink },
  errorBox: { padding: 12, borderRadius: 12, backgroundColor: Colors.dangerPale },
  errorText: { color: Colors.danger, fontSize: 13, fontWeight: '600', lineHeight: 18 },
  primaryBtn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { color: Colors.onDark, fontSize: 16, fontWeight: '700' },
  dividerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 20, marginBottom: 12 },
  dividerLine: { flex: 1, height: 1, backgroundColor: Colors.border },
  dividerText: { fontSize: 12, color: Colors.muted, fontWeight: '600' },
  demoRow: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    gap: 7,
    height: 50,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: Colors.primaryPale,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleRow: { flexDirection: 'row', gap: 10 },
  roleOpt: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  roleOptOn: { borderColor: Colors.primary, backgroundColor: Colors.primaryPale },
  roleText: { fontSize: 14, fontWeight: '600', color: Colors.inkSoft },
  roleTextOn: { color: Colors.primary, fontWeight: '700' },
  roleNote: { fontSize: 12.5, lineHeight: 18, color: Colors.muted },
  secondaryText: { color: Colors.primary, fontSize: 14.5, fontWeight: '700' },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', marginTop: 28 },
  footerText: { fontSize: 14, color: Colors.inkSoft },
  footerLink: { fontSize: 14, color: Colors.primary, fontWeight: '700' },
});
