import React from 'react';
import {
  ActivityIndicator,
  Image,
  StyleProp,
  StyleSheet,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Text } from './Text';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Fonts } from '../theme/colors';
import { remoteImage } from '../utils/image';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export const PillButton: React.FC<{
  label: string;
  onPress: () => void;
  icon?: IconName;
  variant?: 'solid' | 'soft' | 'ghost';
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}> = ({ label, onPress, icon, variant = 'solid', loading, disabled, style }) => {
  const solid = variant === 'solid';
  const fg = solid ? Colors.onDark : Colors.primary;
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.85}
      style={[
        ui.pill,
        solid && ui.pillSolid,
        variant === 'soft' && ui.pillSoft,
        (disabled || loading) && { opacity: 0.6 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          <Text style={[ui.pillText, { color: fg }]}>{label}</Text>
          {icon && <Ionicons name={icon} size={18} color={fg} />}
        </>
      )}
    </TouchableOpacity>
  );
};

export const IconCircle: React.FC<{
  icon: IconName;
  onPress?: () => void;
  tone?: 'light' | 'glass';
  color?: string;
  label?: string;
}> = ({ icon, onPress, tone = 'light', color, label }) => (
  <TouchableOpacity
    onPress={onPress}
    accessibilityRole="button"
    accessibilityLabel={label ?? icon}
    disabled={!onPress}
    activeOpacity={0.8}
    style={[ui.iconCircle, tone === 'glass' && ui.iconGlass]}
  >
    <Ionicons name={icon} size={20} color={color ?? (tone === 'glass' ? '#fff' : Colors.ink)} />
  </TouchableOpacity>
);

export const Chip: React.FC<{
  label: string;
  active?: boolean;
  icon?: IconName;
  onPress: () => void;
}> = ({ label, active, icon, onPress }) => (
  <TouchableOpacity onPress={onPress} activeOpacity={0.85} style={[ui.chip, active && ui.chipActive]}>
    {icon && <Ionicons name={icon} size={15} color={active ? Colors.onDark : Colors.inkSoft} />}
    <Text style={[ui.chipText, active && ui.chipTextActive]}>{label}</Text>
  </TouchableOpacity>
);

export const SectionTitle: React.FC<{ title: string; aside?: string; style?: StyleProp<ViewStyle> }> = ({
  title,
  aside,
  style,
}) => (
  <View style={[ui.sectionRow, style]}>
    <Text style={ui.sectionTitle}>{title}</Text>
    {aside ? <Text style={ui.sectionAside}>{aside}</Text> : null}
  </View>
);

export const Segmented = <T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) => (
  <View style={ui.segment}>
    {options.map((o) => {
      const active = o.value === value;
      return (
        <TouchableOpacity
          key={o.value}
          style={[ui.segmentItem, active && ui.segmentItemActive]}
          onPress={() => onChange(o.value)}
          activeOpacity={0.85}
        >
          <Text style={[ui.segmentText, active && ui.segmentTextActive]}>{o.label}</Text>
        </TouchableOpacity>
      );
    })}
  </View>
);

export const ProgressBar: React.FC<{ pct: number; color?: string; track?: string }> = ({
  pct,
  color = Colors.teal,
  track = Colors.tealPale,
}) => (
  <View style={[ui.track, { backgroundColor: track }]}>
    <View style={[ui.fill, { width: `${Math.max(0, Math.min(100, pct))}%`, backgroundColor: color }]} />
  </View>
);

/** Small rounded link with an icon, for secondary actions such as opening Google Maps. */
/** Round profile photo; falls back to initials when there is no photo (e.g. a newly registered curator). */
export const Avatar: React.FC<{ uri?: string | null; name: string; size: number }> = ({ uri, name, size }) => {
  const box = { width: size, height: size, borderRadius: size / 2 };
  if (uri) return <Image source={remoteImage(uri)} style={[box, { backgroundColor: Colors.mint }]} />;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
  return (
    <View style={[box, { backgroundColor: Colors.primaryPale, alignItems: 'center', justifyContent: 'center' }]}>
      <Text style={{ color: Colors.primary, fontWeight: '800', fontSize: size * 0.36 }}>{initials || '?'}</Text>
    </View>
  );
};

export const LinkChip: React.FC<{
  label: string;
  icon: IconName;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}> = ({ label, icon, onPress, style }) => (
  <TouchableOpacity
    onPress={onPress}
    style={[ui.linkChip, style]}
    activeOpacity={0.8}
    accessibilityRole="link"
    accessibilityLabel={label}
  >
    <Ionicons name={icon} size={14} color={Colors.primary} />
    <Text style={ui.linkChipText}>{label}</Text>
  </TouchableOpacity>
);

export const ui = StyleSheet.create({
  linkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    height: 32,
    paddingHorizontal: 12,
    borderRadius: 16,
    backgroundColor: Colors.primaryPale,
  },
  linkChipText: { fontSize: 13, fontWeight: '700', color: Colors.primary },
  pill: {
    height: 54,
    borderRadius: 27,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  pillSolid: { backgroundColor: Colors.primary },
  pillSoft: { backgroundColor: Colors.primaryPale },
  pillText: { fontSize: 16, fontWeight: '700' },

  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  iconGlass: { backgroundColor: 'rgba(11,46,54,0.35)', borderColor: 'rgba(255,255,255,0.25)' },

  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 38,
    paddingHorizontal: 16,
    borderRadius: 19,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: 14, fontWeight: '600', color: Colors.inkSoft },
  chipTextActive: { color: Colors.onDark },

  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  sectionTitle: { letterSpacing: -0.3, fontSize: 21, color: Colors.ink, fontWeight: '700' },
  sectionAside: { fontSize: 13, color: Colors.muted, fontWeight: '600' },

  segment: {
    flexDirection: 'row',
    backgroundColor: Colors.surfaceAlt,
    borderRadius: 16,
    padding: 4,
  },
  segmentItem: { flex: 1, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  segmentItemActive: { backgroundColor: Colors.surface, shadowColor: '#000', shadowOpacity: 0.06, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
  segmentText: { fontSize: 14, fontWeight: '600', color: Colors.muted },
  segmentTextActive: { color: Colors.ink },

  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
});

/** Distance, steps and kcal for one stop (the walk from the previous stop). */
export const LegStats: React.FC<{
  leg?: { distanceM: number; steps: number; kcal: number };
  first: boolean;
  startLabel: string;
  stepsUnit: string;
  kcalUnit: string;
}> = ({ leg, first, startLabel, stepsUnit, kcalUnit }) => {
  if (first || !leg) {
    return (
      <View style={legStyles.legRow}>
        <View style={legStyles.legItem}>
          <Ionicons name="flag" size={12} color={Colors.teal} />
          <Text style={legStyles.legText}>{startLabel}</Text>
        </View>
      </View>
    );
  }
  const dist = leg.distanceM >= 1000 ? `${(leg.distanceM / 1000).toFixed(1)} km` : `${leg.distanceM} m`;
  return (
    <View style={legStyles.legRow}>
      <View style={legStyles.legItem}>
        <Ionicons name="walk" size={12} color={Colors.teal} />
        <Text style={legStyles.legText}>{dist}</Text>
      </View>
      <View style={legStyles.legItem}>
        <Ionicons name="footsteps" size={12} color={Colors.primary} />
        <Text style={legStyles.legText}>
          {leg.steps.toLocaleString('id-ID')} {stepsUnit}
        </Text>
      </View>
      <View style={legStyles.legItem}>
        <Ionicons name="flame" size={12} color="#C2582B" />
        <Text style={legStyles.legText}>
          {leg.kcal} {kcalUnit}
        </Text>
      </View>
    </View>
  );
};

const legStyles = StyleSheet.create({
  legRow: { flexDirection: 'row', flexWrap: 'nowrap', gap: 6, marginTop: 10 },
  legItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    height: 24,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: Colors.surfaceAlt,
  },
  legText: { fontSize: 11, fontWeight: '600', color: Colors.inkSoft },
});
