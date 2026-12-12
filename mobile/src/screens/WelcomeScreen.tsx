import React, { useRef, useState } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ImageBackground,
  Image,
  useWindowDimensions,
  NativeSyntheticEvent,
  NativeScrollEvent,
  ScrollViewInstance,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../components/Text';
import { useLanguage } from '../context/LanguageContext';
import { Colors } from '../theme/colors';
import { WELCOME_IMAGES } from '../theme/trailAssets';
import { remoteImage } from '../utils/image';

export const WelcomeScreen: React.FC<{ navigation: any }> = ({ navigation }) => {
  const { t, language, setLanguage } = useLanguage();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollViewInstance>(null);
  const [index, setIndex] = useState(0);
  const slides = t.welcome.slides;
  const last = index === slides.length - 1;

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / width);
    if (i !== index) setIndex(i);
  };

  const next = () => {
    if (last) navigation.navigate('Auth', { mode: 'register' });
    else scroller.current?.scrollTo({ x: (index + 1) * width, animated: true });
  };

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scroller}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={32}
        style={StyleSheet.absoluteFill}
      >
        {slides.map((s, i) => (
          <ImageBackground key={i} source={remoteImage(WELCOME_IMAGES[i])}
            resizeMode="cover" style={{ width, flex: 1 }}>
            <LinearGradient
              colors={['rgba(0,35,43,0.45)', 'rgba(0,35,43,0)', 'rgba(0,35,43,0.92)']}
              locations={[0, 0.3, 0.78]}
              style={StyleSheet.absoluteFill}
            />
          </ImageBackground>
        ))}
      </ScrollView>

      {/* Top bar */}
      <View style={[styles.top, { paddingTop: insets.top + 10 }]} pointerEvents="box-none">
        <View style={styles.brandRow}>
          <Image source={require('../../assets/logo-mark.png')} style={styles.brandMark} resizeMode="contain" />
          <Text style={styles.brand}>NusaJalur</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <TouchableOpacity
            style={styles.topBtn}
            onPress={() => setLanguage(language === 'id' ? 'en' : 'id')}
            accessibilityRole="button"
            accessibilityLabel="Language"
          >
            <Text style={styles.topText}>{language === 'id' ? 'EN' : 'ID'}</Text>
          </TouchableOpacity>
          {!last && (
            <TouchableOpacity
              style={styles.topBtn}
              onPress={() => scroller.current?.scrollToEnd({ animated: true })}
              accessibilityRole="button"
            >
              <Text style={styles.topText}>{t.welcome.skip}</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Copy + actions */}
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 24 }]} pointerEvents="box-none">
        <Text style={styles.title}>{slides[index].title}</Text>
        <Text style={styles.text}>{slides[index].text}</Text>

        <View style={styles.dots}>
          {slides.map((_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>

        <TouchableOpacity style={styles.primary} onPress={next} activeOpacity={0.88} accessibilityRole="button">
          <Text style={styles.primaryText}>{last ? t.welcome.start : t.common.next}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.secondary}
          onPress={() => navigation.navigate('Auth', { mode: 'login' })}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryText}>{t.welcome.haveAccount}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: Colors.primary },
  top: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  brandMark: { width: 28, height: 40 },
  brand: { fontSize: 20, fontWeight: '800', color: '#fff', letterSpacing: -0.4 },
  topBtn: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(0,0,0,0.28)',
    justifyContent: 'center',
  },
  topText: { color: '#fff', fontSize: 13, fontWeight: '600' },

  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24 },
  title: { fontSize: 32, lineHeight: 38, fontWeight: '800', color: '#fff', letterSpacing: -0.8 },
  text: { fontSize: 16, lineHeight: 24, color: 'rgba(255,255,255,0.85)', marginTop: 10 },
  dots: { flexDirection: 'row', gap: 6, marginTop: 24, marginBottom: 24 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.35)' },
  dotActive: { width: 24, backgroundColor: Colors.lemon },
  primary: {
    height: 54,
    borderRadius: 27,
    backgroundColor: Colors.lemon,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontSize: 16, fontWeight: '700', color: Colors.ink },
  secondary: { height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  secondaryText: { fontSize: 14, fontWeight: '600', color: '#fff' },
});
