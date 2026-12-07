
export const Colors = {
  // Brand — Sky Blue · Teal Ocean · Summer Sun · White Cloud, plus the lemon-pool set
  primary: '#005F73', // Sky Blue — main actions, headings accents
  teal: '#0A9396', // Teal Ocean — progress, active states
  mint: '#BAD9CE', // Seafoam — soft fills, chips
  sun: '#EE9B00', // Summer Sun — discounts, highlights
  lemon: '#F2BB16', // Lemon — badges, stars
  amber: '#BF820F', // Amber — text on lemon/sun tints

  // Tints
  primaryPale: '#DCEBEC',
  tealPale: '#E3F1EC',
  mintPale: '#EEF6F2',
  sunPale: '#FDF1D6',

  // Neutrals
  background: '#FFF9F4', // White Cloud
  surface: '#FFFFFF',
  surfaceAlt: '#F0F6F3',
  border: '#E4ECE8',

  // Text
  ink: '#0B2E36',
  inkSoft: '#4A6268',
  muted: '#8A9C9C',
  onDark: '#FFF9F4',

  // Feedback
  danger: '#B5452F',
  dangerPale: '#FBE7E2',

  overlay: 'rgba(5, 32, 38, 0.55)',
  shadow: 'rgba(0, 63, 77, 0.10)',
};

export const Fonts = {
  regular: 'PlusJakartaSans_400Regular',
  medium: 'PlusJakartaSans_500Medium',
  semibold: 'PlusJakartaSans_600SemiBold',
  bold: 'PlusJakartaSans_700Bold',
  extrabold: 'PlusJakartaSans_800ExtraBold',
};

export const Shadow = {
  card: {
    shadowColor: '#003F4D',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 3,
  },
  float: {
    shadowColor: '#003F4D',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 10,
  },
};

/** Bottom breathing room for tab screens (the tab bar takes its own space). */
export const TAB_BAR_SPACE = 28;
