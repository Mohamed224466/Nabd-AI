import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Screen from '../components/Screen';
import Card from '../components/Card';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { Layout } from '../constants/Layout';
import EmptyState from '../components/EmptyState';

export default function ArchiveScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();
  return (
    <Screen title={t('archive.title')}>
      <Card style={styles.card}>
        <View style={styles.cardRow}>
          <MaterialCommunityIcons name="test-tube" size={Layout.iconLg} color={theme.secondary} />
          <View style={styles.cardText}>
            <Text style={[styles.cardTitle, { color: theme.onSurface }]}>{t('archive.cardTitle')}</Text>
            <Text style={[styles.cardSubtitle, { color: theme.onSurfaceVariant }]}>
              {t('archive.cardSubtitle')}
            </Text>
          </View>
        </View>
      </Card>

      <EmptyState
        icon="archive-outline"
        title={t('archive.emptyTitle')}
        subtitle={t('archive.emptySubtitle')}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    marginBottom: Layout.lg,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.md,
  },
  cardText: {
    flex: 1,
  },
  cardTitle: {
    fontSize: Layout.fontMd,
    fontWeight: '600',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: Layout.fontXs,
    lineHeight: 18,
  },
});