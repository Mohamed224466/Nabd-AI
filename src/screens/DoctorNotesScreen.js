import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Screen from '../components/Screen';
import Card from '../components/Card';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { Layout } from '../constants/Layout';

export default function DoctorNotesScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();
  return (
    <Screen title={t('doctor.title')}>
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <View style={[styles.avatarCircle, { backgroundColor: theme.primaryContainer }]}>
            <MaterialCommunityIcons name="doctor" size={Layout.iconLg} color={theme.onPrimaryContainer} />
          </View>
          <View style={styles.headerText}>
            <Text style={[styles.heading, { color: theme.onSurface }]}>{t('doctor.heading')}</Text>
            <Text style={[styles.subheading, { color: theme.onSurfaceVariant }]}>{t('doctor.subheading')}</Text>
          </View>
        </View>

        <View style={[styles.row, { backgroundColor: theme.surfaceContainer }]}>
          <MaterialCommunityIcons name="calendar-text" size={Layout.iconSm} color={theme.primary} />
          <Text style={[styles.rowText, { color: theme.onSurfaceVariant }]}>{t('doctor.prescriptionNotice')}</Text>
        </View>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: Layout.md,
    gap: Layout.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.md,
  },
  avatarCircle: {
    width: 56,
    height: 56,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: {
    flex: 1,
  },
  heading: {
    fontSize: Layout.fontMd,
    fontWeight: '600',
  },
  subheading: {
    fontSize: Layout.fontXs,
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.sm,
    borderRadius: Layout.radiusMd,
    padding: Layout.md,
  },
  rowText: {
    flex: 1,
    fontSize: Layout.fontSm,
    lineHeight: 20,
  },
});