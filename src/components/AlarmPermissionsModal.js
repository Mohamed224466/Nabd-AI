import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Modal, Platform, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { requestRecordingPermissionsAsync } from 'expo-audio';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { Layout } from '../constants/Layout';
import {
  hasPermissions,
  openBatteryOptimizationSettings,
  openExactAlarmSettings,
  requestPermissions,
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
 * First-launch Android prompt that triggers native in-app system permission
 * dialogs (notifications + microphone) directly on screen, and provides
 * one-tap shortcuts for Android 14+ special permissions (full-screen alarm,
 * exact alarm, battery optimization) that Android requires toggling in OS UI.
 */
export default function AlarmPermissionsModal({ visible, onDismiss }) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const [notifGranted, setNotifGranted] = useState(false);
  const [requesting, setRequesting] = useState(false);

  const refreshStatus = useCallback(async () => {
    try {
      const ok = await hasPermissions();
      setNotifGranted(Boolean(ok));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!visible) return;
    refreshStatus();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshStatus();
    });
    return () => sub.remove();
  }, [visible, refreshStatus]);

  async function handleRequestInAppDialogs() {
    if (requesting) return;
    setRequesting(true);
    try {
      // 1. Native Android 13+ system popup dialog right inside the app
      const granted = await requestPermissions();
      setNotifGranted(Boolean(granted));
      // 2. Native microphone popup dialog for voice AI right inside the app
      await requestRecordingPermissionsAsync().catch(() => {});
    } finally {
      setRequesting(false);
    }
  }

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
            {/* Direct in-app Android popup dialogs (no leaving the app) */}
            <AppButton
              variant="primary"
              icon={notifGranted ? 'check-circle-outline' : 'bell-ring-outline'}
              label={
                notifGranted
                  ? t('settings.inAppPermsGranted')
                  : t('settings.grantInAppPerms')
              }
              onPress={handleRequestInAppDialogs}
              disabled={requesting}
            />
            {/* Android OS special alarm toggles (one-tap direct page) */}
            <AppButton
              variant="secondary"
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
    zIndex: 2,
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
