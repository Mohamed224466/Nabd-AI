import React from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { Layout } from '../constants/Layout';
import AppButton from './AppButton';

/**
 * Clean medical-styled prompt shown on app open when a newer APK version is available.
 * Offers two clear choices: Update Now or Later.
 */
export default function UpdateModal({ visible, updateInfo, onUpdateNow, onLater }) {
  const { theme } = useTheme();
  const { t } = useI18n();

  if (!updateInfo) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onLater}>
      <View style={styles.scrim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onLater} />
        <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={[styles.iconCircle, { backgroundColor: theme.primaryContainer }]}>
            <MaterialCommunityIcons name="update" size={38} color={theme.primary} />
          </View>

          <Text style={[styles.title, { color: theme.onSurface }]}>
            {t('update.availableTitle', { version: updateInfo.latestVersion })}
          </Text>

          <Text style={[styles.body, { color: theme.onSurfaceVariant }]}>
            {updateInfo.notes || t('update.availableBody')}
          </Text>

          <View style={styles.actions}>
            <AppButton
              variant="primary"
              label={t('update.updateNowBtn')}
              onPress={onUpdateNow}
              style={styles.btnFull}
            />
            <AppButton
              variant="neutral"
              small
              label={t('update.laterBtn')}
              onPress={onLater}
              style={styles.btnFull}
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
    backgroundColor: 'rgba(15, 23, 42, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Layout.lg,
  },
  sheet: {
    width: '100%',
    borderRadius: 24,
    borderWidth: 1,
    padding: Layout.lg,
    alignItems: 'center',
    zIndex: 2,
    opacity: 1,
    ...Layout.elevation2,
  },
  iconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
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
    lineHeight: 22,
    marginBottom: Layout.lg,
  },
  actions: {
    width: '100%',
    gap: Layout.sm,
  },
  btnFull: {
    width: '100%',
  },
});
