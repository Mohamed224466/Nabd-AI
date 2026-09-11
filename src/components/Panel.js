import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { Layout } from '../constants/Layout';

/**
 * Panel — clean Medical UI card surface.
 *
 * Crisp white card with a gentle 1px border, 16px rounded corners and a soft
 * natural shadow. No hard offset shadows, no neon glow.
 *
 * `tone` maps to a theme colour key for the card background:
 *
 *   'surface'        → theme.surface            (default)
 *   'surfaceVariant' → theme.surfaceVariant
 *   'primary'        → theme.primaryContainer
 *   'success'        → theme.successContainer
 *   'warning'        → theme.warningContainer
 *   'error'          → theme.errorContainer
 *   'secondary'      → theme.secondaryContainer
 *   'transparent'    → transparent
 */
const TONE_MAP = {
  surface: 'surface',
  surfaceVariant: 'surfaceVariant',
  primary: 'primaryContainer',
  success: 'successContainer',
  warning: 'warningContainer',
  error: 'errorContainer',
  secondary: 'secondaryContainer',
  transparent: null,
};

export default function Panel({ children, tone = 'surface', style }) {
  const { theme } = useTheme();
  const tokenName = TONE_MAP[tone] ?? 'surface';
  const bg = tokenName ? theme[tokenName] : 'transparent';

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: bg,
          borderColor: theme.border,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderRadius: Layout.radiusLg,
    padding: Layout.md,
    ...Layout.elevation2,
  },
});