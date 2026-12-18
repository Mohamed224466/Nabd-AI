import React from 'react';
import { Linking, Modal, Platform, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { Layout } from '../constants/Layout';
import {
  openBatteryOptimizationSettings,
  openExactAlarmSettings,
} from '../services/NotificationService';
import AppButton from './AppButton';

export async function openOverlayPermissionSettings() {
  if (Platform.OS !== 'android') return;
  try {
    await Linking.sendIntent('android.settings.action.MANAGE_OVERLAY_PERMISSION');
  } catch {
    Linking.openSettings().catch(() => {});
  }
}

export async function openFullScreenPermissionSettings() {
  if (Platform.OS !== 'android') return;
  try {
    await Linking.sendIntent('android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT');
  } catch {
    Linking.openSettings().catch(() => {});
  }
}

/**
 * First-launch Android prompt guiding the user to grant overlay + full-screen
 * alarm permissions so medication alarms wake the screen and open immediately.
 */
export default function AlarmPermissionsModal({ visible, onDismiss }) {
  const { theme } = useTheme();
  const { t } = useI18n();

  if (Platform.OS !== 'android') return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onDismiss}>
      <View style={styles.scrim}>
        <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.iconWrap, { backgroundColor: theme.primaryContainer }]}>
            <MaterialCommunityIcons name="alarm-light-outline" size={Layout.iconLg} color={theme.primary} />
          </View>
          <Text style={[styles.title, { color: theme.onSurface }]}>
            {t('settings.fullScreenSection')}
          </Text>
          <Text style={[styles.body, { color: theme.onSurfaceVariant }]}>
            {t('settings.fullScreenSectionSub')}
          </Text>

          <View style={styles.actions}>
            <AppButton
              variant="primary"
              icon="fullscreen"
              label={t('settings.allowFullScreen')}
              onPress={openFullScreenPermissionSettings}
            />
            <AppButton
              variant="secondary"
              icon="alarm-check"
              label={t('settings.allowExactAlarm')}
              onPress={openExactAlarmSettings}
            />
            <AppButton
              variant="secondary"
              icon="battery-heart-outline"
              label={t('settings.disableBatteryOpt')}
              onPress={openBatteryOptimizationSettings}
            />
            <AppButton
              variant="secondary"
              icon="layers-outline"
              label={t('settings.allowOverlay')}
              onPress={openOverlayPermissionSettings}
            />
            <AppButton
              variant="neutral"
              label={t('add.done')}
              onPress={onDismiss}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Layout.lg,
  },
  sheet: {
    width: '100%',
    borderRadius: Layout.radiusXl,
    borderWidth: 1,
    padding: Layout.lg,
    alignItems: 'center',
    ...Layout.elevation2,
  },
  iconWrap: {
    width: 60,
    height: 60,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Layout.md,
  },
  title: {
    fontSize: Layout.fontLg,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: Layout.xs,
  },
  body: {
    fontSize: Layout.fontSm,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: Layout.lg,
  },
  actions: {
    width: '100%',
    gap: Layout.sm,
  },
});
