import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../context/ThemeContext';
import { Layout } from '../constants/Layout';

/**
 * Card — Material 3 surface container (elevated tonal style).
 *
 * @param {Object} props
 * @param {React.ReactNode} props.children
 * @param {import('react-native').ViewStyle} [props.style] - override style
 * @param {boolean} [props.pressed] - raise elevation when active
 */
export default function Card({ children, style, pressed = false }) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: pressed ? theme.surfaceContainer : theme.surfaceContainerLow },
        pressed && styles.cardPressed,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: Layout.radiusLg,
    padding: Layout.md,
    ...Layout.elevation1,
  },
  cardPressed: {
    ...Layout.elevation2,
  },
});