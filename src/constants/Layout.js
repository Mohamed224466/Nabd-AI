import { Platform } from 'react-native';

/**
 * Layout tokens — spacing, radius, sizing.
 * Follows a 4pt spacing scale (M3 recommendation).
 */

export const Layout = {
  // Spacing scale (4pt base)
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,

  // Radius scale
  radiusXs: 4,
  radiusSm: 8,
  radiusMd: 12,
  radiusLg: 16,
  radiusXl: 28,
  radiusFull: 999,

  // Typography sizes
  fontXxs: 11,
  fontXs: 12,
  fontSm: 14,
  fontMd: 16,
  fontLg: 20,
  fontXl: 24,
  fontXxl: 32,
  fontDisplay: 40,

  // Icon sizes
  iconXs: 16,
  iconSm: 20,
  iconMd: 24,
  iconLg: 32,
  iconXl: 48,

  // Component sizes
  buttonHeight: 48,
  inputHeight: 56,
  fabSize: 56,
  tabBarHeight: 64 + (Platform.OS === 'ios' ? 0 : 8),
  headerHeight: 56,
  cardMinHeight: 72,

  // Shadows — soft, natural elevation (M3 tonal elevation level 1–2)
  elevation1: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },

  elevation2: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 4,
  },
};

export default Layout;