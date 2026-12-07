import React, { createContext, useContext } from 'react';
import {
  StyleSheet,
  Text as RNText,
  TextInput as RNTextInput,
  TextStyle,
} from 'react-native';
import { Fonts } from '../theme/colors';

// Custom fonts ship one file per weight, so `fontWeight` alone does nothing on
// Android. These wrappers turn the weight into the matching Plus Jakarta Sans file.
const familyFor = (weight: TextStyle['fontWeight']): string => {
  switch (String(weight ?? '400')) {
    case '500':
      return Fonts.medium;
    case '600':
      return Fonts.semibold;
    case '700':
    case 'bold':
      return Fonts.bold;
    case '800':
    case '900':
      return Fonts.extrabold;
    default:
      return Fonts.regular;
  }
};

// Nested <Text> without its own weight inherits the parent's family.
const ParentFamily = createContext<string | null>(null);

export const Text = ({ style, ...props }: React.ComponentProps<typeof RNText>) => {
  const parent = useContext(ParentFamily);
  const { fontWeight, fontFamily, ...rest } = (StyleSheet.flatten(style) || {}) as TextStyle;
  const family = fontFamily ?? (fontWeight == null && parent ? parent : familyFor(fontWeight));
  return (
    <ParentFamily.Provider value={family}>
      <RNText {...props} style={[rest, { fontFamily: family }]} />
    </ParentFamily.Provider>
  );
};

export const TextInput = ({ style, ...props }: React.ComponentProps<typeof RNTextInput>) => {
  const { fontWeight, fontFamily, ...rest } = (StyleSheet.flatten(style) || {}) as TextStyle;
  return <RNTextInput {...props} style={[rest, { fontFamily: fontFamily ?? familyFor(fontWeight) }]} />;
};
