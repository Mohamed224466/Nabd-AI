import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { Layout } from '../constants/Layout';
import AppButton from './AppButton';

const GUIDE_STEPS = [
  { key: 'meds', icon: 'pill' },
  { key: 'ai', icon: 'robot-happy-outline' },
  { key: 'vitals', icon: 'heart-pulse' },
  { key: 'archive', icon: 'file-document-multiple-outline' },
  { key: 'doctor', icon: 'stethoscope' },
];

/**
 * Interactive step-by-step App Guide introducing Nabd AI and what every button does.
 */
export default function AppGuideModal({ visible, onClose }) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const [stepIndex, setStepIndex] = useState(0);

  const step = GUIDE_STEPS[stepIndex] || GUIDE_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === GUIDE_STEPS.length - 1;

  function handleClose() {
    setStepIndex(0);
    onClose?.();
  }

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <View style={styles.scrim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={handleClose} />
        <View style={[styles.sheet, { backgroundColor: theme.surface, borderColor: theme.border }]}>
          <View style={styles.topRow}>
            <Text style={[styles.stepCount, { color: theme.onSurfaceVariant }]}>
              {stepIndex + 1} / {GUIDE_STEPS.length}
            </Text>
            <Pressable onPress={handleClose} hitSlop={8}>
              <MaterialCommunityIcons name="close" size={22} color={theme.onSurfaceVariant} />
            </Pressable>
          </View>

          <View style={[styles.iconCircle, { backgroundColor: theme.primaryContainer }]}>
            <MaterialCommunityIcons name={step.icon} size={38} color={theme.primary} />
          </View>

          <Text style={[styles.title, { color: theme.onSurface }]}>
            {t(`guide.${step.key}Title`)}
          </Text>
          <Text style={[styles.body, { color: theme.onSurfaceVariant }]}>
            {t(`guide.${step.key}Body`)}
          </Text>

          {/* Progress dots */}
          <View style={styles.dots}>
            {GUIDE_STEPS.map((s, idx) => (
              <View
                key={s.key}
                style={[
                  styles.dot,
                  {
                    backgroundColor: idx === stepIndex ? theme.primary : theme.outlineVariant,
                    width: idx === stepIndex ? 22 : 8,
                  },
                ]}
              />
            ))}
          </View>

          <View style={styles.navRow}>
            {!isFirst ? (
              <AppButton
                variant="neutral"
                small
                label={t('guide.prev')}
                onPress={() => setStepIndex((i) => Math.max(0, i - 1))}
                style={styles.flex}
              />
            ) : null}
            <AppButton
              variant="primary"
              small
              label={isLast ? t('guide.finish') : t('guide.next')}
              onPress={() => {
                if (isLast) handleClose();
                else setStepIndex((i) => Math.min(GUIDE_STEPS.length - 1, i + 1));
              }}
              style={styles.flex}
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
    ...Layout.elevation2,
  },
  topRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Layout.sm,
  },
  stepCount: { fontSize: Layout.fontXs, fontWeight: '700' },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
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
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: Layout.lg,
  },
  dot: { height: 8, borderRadius: 4 },
  navRow: {
    width: '100%',
    flexDirection: 'row',
    gap: Layout.sm,
  },
  flex: { flex: 1 },
});
