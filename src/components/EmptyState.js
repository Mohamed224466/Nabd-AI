import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { Layout } from '../constants/Layout';

/**
 * EmptyState — friendly placeholder for screens with no data yet.
 *
 * @param {Object} props
 * @param {string} props.icon       - MaterialCommunityIcons name
 * @param {string} props.title      - headline text
 * @param {string} [props.subtitle] - supporting text
 */
export default function EmptyState({ icon = 'pill', title, subtitle }) {
  const { theme } = useTheme();
  return (
    <View style={styles.container}>
      <View style={[styles.iconCircle, { backgroundColor: theme.primaryContainer }]}>
        <MaterialCommunityIcons name={icon} size={Layout.iconXl} color={theme.primary} />
      </View>
      <Text style={[styles.title, { color: theme.onSurface }]}>{title}</Text>
      {subtitle ? <Text style={[styles.subtitle, { color: theme.onSurfaceVariant }]}>{subtitle}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Layout.xl,
    minHeight: 320,
  },
  iconCircle: {
    width: 96,
    height: 96,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Layout.lg,
  },
  title: {
    fontSize: Layout.fontLg,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: Layout.sm,
  },
  subtitle: {
    fontSize: Layout.fontSm,
    textAlign: 'center',
    lineHeight: 20,
  },
});