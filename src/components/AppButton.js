import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { Layout } from '../constants/Layout';

/**
 * AppButton — clean, calm Medical UI button.
 *
 * Soft rounded corners (16px), gentle 1px borders, subtle natural elevation
 * and a quiet pressed state. No hard offset shadows, no neon glow.
 *
 * Variants:
 *   primary   — solid theme.primary
 *   secondary — white surface with a subtle border
 *   success   — solid theme.success
 *   danger    — solid theme.error
 *   neutral   — soft grey surface
 */
const VARIANT_COLORS = {
  primary: { bg: (t) => t.primary, text: (t) => t.onPrimary, border: (t) => 'transparent' },
  secondary: { bg: (t) => t.surface, text: (t) => t.primary, border: (t) => t.border },
  success: { bg: (t) => t.success, text: (t) => t.onSuccess, border: (t) => 'transparent' },
  danger: { bg: (t) => t.error, text: (t) => t.onError, border: (t) => 'transparent' },
  neutral: { bg: (t) => t.surfaceVariant, text: (t) => t.onSurface, border: (t) => 'transparent' },
};

export default function AppButton({
  variant = 'primary',
  label,
  icon,
  onPress,
  disabled = false,
  small = false,
  style,
  accessibilityLabel,
  accessibilityHint,
  ...rest
}) {
  const { theme } = useTheme();
  const vc = VARIANT_COLORS[variant] || VARIANT_COLORS.primary;
  const bg = vc.bg(theme);
  const textCol = vc.text(theme);
  const borderColor = vc.border(theme);
  const minHeight = small ? 40 : 50;
  const radius = 16;

  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={accessibilityLabel || label}
      accessibilityHint={accessibilityHint}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: bg,
          borderColor,
          borderRadius: radius,
          minHeight,
          opacity: pressed ? 0.88 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        pressed ? styles.pressedShadow : styles.restShadow,
        disabled && styles.disabled,
        small ? styles.smallPad : styles.normalPad,
        style,
      ]}
      disabled={disabled}
      hitSlop={4}
      {...rest}
    >
      {icon ? (
        <MaterialCommunityIcons name={icon} size={small ? 18 : 22} color={textCol} />
      ) : null}
      {label ? (
        <Text
          style={[
            styles.label,
            { color: textCol, fontSize: small ? 13 : 15, lineHeight: small ? 18 : 21 },
          ]}
          numberOfLines={2}
        >
          {label}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    overflow: 'hidden',
  },
  restShadow: { ...Layout.elevation1 },
  pressedShadow: { ...Layout.elevation1, shadowOpacity: 0.02, elevation: 1 },
  normalPad: { paddingHorizontal: 16, paddingVertical: 10 },
  smallPad: { paddingHorizontal: 12, paddingVertical: 8 },
  label: {
    fontWeight: '600',
    textAlign: 'center',
    flexShrink: 1,
  },
  disabled: { opacity: 0.5 },
});