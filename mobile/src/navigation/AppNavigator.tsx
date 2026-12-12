import React from 'react';
import {
  View,
  ActivityIndicator,
  TouchableOpacity,
  StyleSheet,
  Image,
} from 'react-native';
import { Text } from '../components/Text';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator, BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { Colors } from '../theme/colors';

import { AuthScreen } from '../screens/AuthScreen';
import { WelcomeScreen } from '../screens/WelcomeScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { TrailDetailScreen } from '../screens/TrailDetailScreen';
import { CheckinScreen } from '../screens/CheckinScreen';
import { MyPassesScreen } from '../screens/MyPassesScreen';
import { ProfileScreen } from '../screens/ProfileScreen';
import { CuratorScreen } from '../screens/CuratorScreen';
import { CuratorNewTrailScreen } from '../screens/CuratorNewTrailScreen';
import { CuratorTrailsScreen } from '../screens/CuratorTrailsScreen';
import { CuratorProfileScreen } from '../screens/CuratorProfileScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TAB_ICONS: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  ExploreTab: ['compass', 'compass-outline'],
  PassesTab: ['ticket', 'ticket-outline'],
  CuratorHomeTab: ['grid', 'grid-outline'],
  CuratorTrailsTab: ['map', 'map-outline'],
  ProfileTab: ['person', 'person-outline'],
};

function BottomBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const label = descriptors[route.key].options.tabBarLabel as string;
        const [on, off] = TAB_ICONS[route.name];
        return (
          <TouchableOpacity
            key={route.key}
            accessibilityRole="button"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}
            onPress={() => {
              const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
              if (!focused && !event.defaultPrevented) navigation.navigate(route.name);
            }}
            style={styles.tabItem}
            activeOpacity={0.7}
          >
            <View style={[styles.tabIndicator, focused && styles.tabIndicatorOn]} />
            <Ionicons name={focused ? on : off} size={22} color={focused ? Colors.primary : Colors.muted} />
            <Text style={[styles.tabLabel, focused && styles.tabLabelOn]}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function MainTabs() {
  const { t } = useLanguage();
  const { user } = useAuth();
  // Curator accounts get their own workspace: they publish and earn from trails, they don't book them.
  if (user?.curator_id) {
    return (
      <Tab.Navigator screenOptions={{ headerShown: false }} tabBar={(props) => <BottomBar {...props} />}>
        <Tab.Screen name="CuratorHomeTab" component={CuratorScreen} options={{ tabBarLabel: t.curator.tabHome }} />
        <Tab.Screen name="CuratorTrailsTab" component={CuratorTrailsScreen} options={{ tabBarLabel: t.curator.tabTrails }} />
        <Tab.Screen name="ProfileTab" component={CuratorProfileScreen} options={{ tabBarLabel: t.tabs.profile }} />
      </Tab.Navigator>
    );
  }
  return (
    <Tab.Navigator screenOptions={{ headerShown: false }} tabBar={(props) => <BottomBar {...props} />}>
      <Tab.Screen name="ExploreTab" component={HomeScreen} options={{ tabBarLabel: t.tabs.explore }} />
      <Tab.Screen name="PassesTab" component={MyPassesScreen} options={{ tabBarLabel: t.tabs.passes }} />
      <Tab.Screen name="ProfileTab" component={ProfileScreen} options={{ tabBarLabel: t.tabs.profile }} />
    </Tab.Navigator>
  );
}

const navTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: Colors.background, primary: Colors.primary },
};

export function AppNavigator() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={styles.splash}>
        <Image source={require('../../assets/logo-full.png')} style={styles.splashLogo} resizeMode="contain" accessibilityLabel="NusaJalur" />
        <ActivityIndicator color={Colors.teal} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={navTheme}>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: Colors.background } }}>
        {user ? (
          <>
            <Stack.Screen name="MainTabs" component={MainTabs} />
            <Stack.Screen name="TrailDetail" component={TrailDetailScreen} options={{ animation: 'slide_from_right' }} />
            <Stack.Screen name="Checkin" component={CheckinScreen} options={{ animation: 'slide_from_bottom' }} />
            <Stack.Screen name="CuratorNewTrail" component={CuratorNewTrailScreen} options={{ animation: 'slide_from_right' }} />
          </>
        ) : (
          <>
            <Stack.Screen name="Welcome" component={WelcomeScreen} />
            <Stack.Screen name="Auth" component={AuthScreen} options={{ animation: 'slide_from_right' }} />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, backgroundColor: Colors.background, alignItems: 'center', justifyContent: 'center', gap: 16 },
  splashLogo: { width: 180, height: 220 },

  tabBar: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  tabItem: { flex: 1, alignItems: 'center', paddingTop: 8, gap: 3 },
  tabIndicator: { width: 28, height: 3, borderRadius: 2, marginBottom: 5, backgroundColor: 'transparent' },
  tabIndicatorOn: { backgroundColor: Colors.primary },
  tabLabel: { fontSize: 11, fontWeight: '600', color: Colors.muted },
  tabLabelOn: { color: Colors.primary, fontWeight: '700' },
});
