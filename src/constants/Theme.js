import { DarkTheme, DefaultTheme } from '@react-navigation/native';
import { Colors } from './Colors';
import { Layout } from './Layout';

/**
 * Aggregated app theme + React Navigation theme mapping
 * (Material 3 light scheme).
 */

export const Theme = {
  colors: Colors,
  layout: Layout,
  fonts: {
    regular: '400',
    medium: '500',
    semibold: '600',
    bold: '700',
  },
  textStyles: {
    titleLarge: {
      fontSize: Layout.fontXl,
      fontWeight: '700',
      lineHeight: 32,
      letterSpacing: 0,
    },
    titleMedium: {
      fontSize: Layout.fontLg,
      fontWeight: '600',
      lineHeight: 28,
      letterSpacing: 0.15,
    },
    bodyLarge: {
      fontSize: Layout.fontMd,
      fontWeight: '400',
      lineHeight: 24,
      letterSpacing: 0.5,
    },
    bodyMedium: {
      fontSize: Layout.fontSm,
      fontWeight: '400',
      lineHeight: 20,
      letterSpacing: 0.25,
    },
    labelLarge: {
      fontSize: Layout.fontSm,
      fontWeight: '600',
      lineHeight: 20,
      letterSpacing: 0.1,
    },
  },
};

/** React Navigation theme bound to M3 colors. */
export const NavigationTheme = {
  ...DefaultTheme,
  dark: false,
  colors: {
    ...DefaultTheme.colors,
    primary: Colors.primary,
    background: Colors.background,
    card: Colors.surface,
    text: Colors.onSurface,
    border: Colors.outlineVariant,
    notification: Colors.error,
  },
};

/** Stub for a future dark scheme — keep the object shape stable. */
export const DarkNavigationTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    primary: Colors.primaryContainer,
    background: '#141218',
    card: '#1D1B20',
    text: '#E6E0E9',
    border: '#49454F',
    notification: Colors.errorContainer,
  },
};

export default Theme;