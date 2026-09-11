import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Screen from '../components/Screen';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { Layout } from '../constants/Layout';

const QUICK_TYPES = [
  { key: 'bloodPressure', icon: 'water-pump' },
  { key: 'heartRate', icon: 'heart-pulse' },
  { key: 'bloodGlucose', icon: 'water-percent' },
  { key: 'temperature', icon: 'thermometer' },
];

function QuickCard({ icon, label }) {
  const { theme } = useTheme();
  return (
    <Card style={styles.quickCard}>
      <MaterialCommunityIcons name={icon} size={Layout.iconLg} color={theme.primary} />
      <Text style={[styles.quickLabel, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
        {label}
      </Text>
    </Card>
  );
}

export default function VitalsScreen() {
  const { t } = useI18n();
  return (
    <Screen title={t('vitals.title')}>
      <View style={styles.quickGrid}>
        {QUICK_TYPES.map((item) => (
          <QuickCard key={item.key} icon={item.icon} label={t(`vitals.${item.key}`)} />
        ))}
      </View>

      <EmptyState
        icon="heart-pulse"
        title={t('vitals.emptyTitle')}
        subtitle={t('vitals.emptySubtitle')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Layout.sm,
    marginBottom: Layout.lg,
  },
  quickCard: {
    width: '48%',
    alignItems: 'center',
    gap: Layout.sm,
    paddingVertical: Layout.md,
  },
  quickLabel: {
    fontSize: Layout.fontXs,
    fontWeight: '500',
  },
});