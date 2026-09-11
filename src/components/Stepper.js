import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Colors } from '../constants/Colors';
import { Layout } from '../constants/Layout';
import { useI18n } from '../i18n';

/**
 * Stepper — minus/plus minute picker (Material 3).
 *
 * @param {Object} props
 * @param {string} props.label    - localized label
 * @param {number} props.value    - current value
 * @param {number} props.min      - lower bound
 * @param {number} props.max      - upper bound
 * @param {number} [props.step]   - increment (default 5)
 * @param {(value: number) => void} props.onChange - clamped next value
 */
export default function Stepper({ label, value, min, max, step = 5, onChange }) {
  const { t } = useI18n();
  const canDecrease = value > min;
  const canIncrease = value < max;
  const clamp = (next) => Math.min(max, Math.max(min, next));

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.row}>
        <Pressable
          style={[styles.button, !canDecrease && styles.buttonDisabled]}
          onPress={() => canDecrease && onChange(clamp(value - step))}
          disabled={!canDecrease}
          accessibilityRole="button"
          accessibilityLabel={t('stepper.decrease')}
          hitSlop={8}
        >
          <MaterialCommunityIcons name="minus" size={Layout.iconMd} color={Colors.primary} />
        </Pressable>
        <Text style={styles.value}>
          {value} <Text style={styles.unit}>{t('settings.minutes')}</Text>
        </Text>
        <Pressable
          style={[styles.button, !canIncrease && styles.buttonDisabled]}
          onPress={() => canIncrease && onChange(clamp(value + step))}
          disabled={!canIncrease}
          accessibilityRole="button"
          accessibilityLabel={t('stepper.increase')}
          hitSlop={8}
        >
          <MaterialCommunityIcons name="plus" size={Layout.iconMd} color={Colors.primary} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: Colors.surfaceContainerLow,
    borderRadius: Layout.radiusMd,
    padding: Layout.md,
    marginBottom: Layout.sm,
  },
  label: {
    fontSize: Layout.fontSm,
    fontWeight: '500',
    color: Colors.onSurfaceVariant,
    marginBottom: Layout.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  button: {
    width: 40,
    height: 40,
    borderRadius: Layout.radiusFull,
    backgroundColor: Colors.surfaceContainerHighest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: {
    opacity: 0.4,
  },
  value: {
    fontSize: Layout.fontLg,
    fontWeight: '700',
    color: Colors.onSurface,
  },
  unit: {
    fontSize: Layout.fontXs,
    fontWeight: '500',
    color: Colors.onSurfaceVariant,
  },
});