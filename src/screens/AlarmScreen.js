import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, StyleSheet, Text, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAudioPlayer } from 'expo-audio';
import { useTheme } from '../context/ThemeContext';
import { useI18n, formatTimeLabel } from '../i18n';
import { Layout } from '../constants/Layout';
import Panel from '../components/Panel';
import AppButton from '../components/AppButton';
import {
  cancelDisplayedAlarm,
  getSelectedAlarmSource,
  scheduleBeforeMealEatReminder,
  scheduleDelayedNotification,
} from '../services/NotificationService';
import { getMedicationById, markDoseTaken, snoozeDose } from '../services/StorageService';
import { deriveMealTime, parseTimeParts } from '../types';

const COUNTDOWN_SECONDS = 120;

const SNOOZE_OPTIONS = [15, 30, 60, 120];

function formatCountdown(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function getRelationText(med, t) {
  switch (med.foodRelation) {
    case 'before_meal':
      return t('alarm.relation.before', { mins: med.waitAfterMins });
    case 'after_meal':
      return t('alarm.relation.after', { mins: med.postMealWaitMins });
    case 'with_meal':
      return t('alarm.relation.with');
    default:
      return t('alarm.relation.none');
  }
}

function buildTestMedication(t) {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return {
    id: '__test_alarm__',
    name: t('settings.testAlarmNow'),
    dosage: t('alarm.alertSubtitle'),
    form: 'pill',
    doseTime: `${hh}:${mm}`,
    foodRelation: 'none',
    isTest: true,
  };
}

export default function AlarmScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const params = route.params || {};

  const { theme, soundEnabled, vibrationEnabled } = useTheme();
  const { t } = useI18n();

  const [medication, setMedication] = useState(
    params.medication || (params.testAlarm ? buildTestMedication(t) : null)
  );
  const [phase, setPhase] = useState('alert'); // 'alert' | 'standby'
  const [remaining, setRemaining] = useState(COUNTDOWN_SECONDS);
  const [snoozeOpen, setSnoozeOpen] = useState(false);
  const [reAlertNotice, setReAlertNotice] = useState(false);
  const [sound, setSound] = useState(null);

  const endAtRef = useRef(null);
  const timerRef = useRef(null);
  const pulse = useRef(new Animated.Value(0)).current;
  const player = useAudioPlayer(require('../../assets/sounds/alarm.wav'));

  useEffect(() => {
    let cancelled = false;
    getSelectedAlarmSource().then((resolved) => {
      if (!cancelled) setSound(resolved);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!sound?.source) return;
    try {
      player.replace(sound.source);
    } catch (error) {
      console.warn('[Alarm] could not load selected tone', error);
    }
  }, [player, sound]);

  useEffect(() => {
    if (params.medication) {
      setMedication(params.medication);
      return;
    }
    if (params.testAlarm && !params.medicationId) {
      setMedication(buildTestMedication(t));
      return;
    }
    let cancelled = false;
    if (params.medicationId) {
      getMedicationById(params.medicationId).then((med) => {
        if (!cancelled && med) setMedication(med);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [params.medication, params.medicationId, params.testAlarm, t]);

  useEffect(() => {
    if (!medication) return;
    try {
      player.loop = true;
      if (phase === 'alert') {
        if (soundEnabled) {
          player.play();
        } else {
          player.pause();
        }
        if (vibrationEnabled) {
          Vibration.vibrate([600, 500], true);
        } else {
          Vibration.cancel();
        }
      } else {
        player.pause();
        Vibration.cancel();
      }
    } catch (error) {
      console.warn('[Alarm] audio/vibration failed', error);
      try {
        player.pause();
      } catch (inner) {
        console.warn('[Alarm] player pause failed', inner);
      }
      Vibration.cancel();
    }
  }, [phase, medication, player, sound, soundEnabled, vibrationEnabled]);

  useEffect(() => {
    if (phase !== 'standby') return;
    endAtRef.current = Date.now() + COUNTDOWN_SECONDS * 1000;
    setRemaining(COUNTDOWN_SECONDS);
    timerRef.current = setInterval(() => {
      const left = Math.max(0, Math.round((endAtRef.current - Date.now()) / 1000));
      setRemaining(left);
      if (left <= 0) {
        setReAlertNotice(true);
        setPhase('alert');
        scheduleDelayedNotification({
          title: `${t('app.name')}: ${medication.name}`,
          body: `${medication.dosage || medication.form}`,
          minutes: 0,
          data: {
            type: 'medication-reminder',
            ...(medication.isTest ? { testAlarm: true } : { medicationId: medication.id }),
          },
        });
        endAtRef.current = Date.now() + COUNTDOWN_SECONDS * 1000;
        setRemaining(COUNTDOWN_SECONDS);
        setTimeout(() => setReAlertNotice(false), 4000);
      }
    }, 1000);
    return () => clearInterval(timerRef.current);
  }, [phase, medication, t]);

  useEffect(() => {
    if (phase !== 'alert') {
      pulse.stopAnimation();
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [phase, pulse]);

  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      Vibration.cancel();
      try {
        player.pause();
      } catch (error) {
        console.warn('[Alarm] player pause failed', error);
      }
      try {
        player.remove();
      } catch (error) {
        console.warn('[Alarm] player cleanup failed', error);
      }
    };
  }, [player]);

  const activeDoseTime = params.doseTime || medication?.doseTime || '08:00';
  const activeNotificationId = params.notificationId || null;

  function handleMute() {
    cancelDisplayedAlarm(activeNotificationId).catch(() => {});
    setPhase('standby');
  }

  function handleSnooze(minutes) {
    cancelDisplayedAlarm(activeNotificationId).catch(() => {});
    if (medication) {
      scheduleDelayedNotification({
        title: `${t('app.name')}: ${medication.name}`,
        body: `${t('alarm.snoozeButton')} ${minutes} min — ${medication.dosage || medication.form}`,
        minutes,
        data: {
          type: 'medication-reminder',
          ...(medication.isTest
            ? { testAlarm: 'true' }
            : { medicationId: medication.id, doseTime: activeDoseTime }),
        },
      });
      if (!medication.isTest) {
        snoozeDose(medication.id, minutes, activeDoseTime);
      }
    }
    navigation.goBack();
  }

  async function handleTaken() {
    await cancelDisplayedAlarm(activeNotificationId);
    if (medication && !medication.isTest) {
      await markDoseTaken(medication.id, activeDoseTime);
      if (medication.foodRelation === 'before_meal') {
        await scheduleBeforeMealEatReminder(medication, t);
      }
    }
    navigation.goBack();
  }

  if (!medication) {
    return (
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
        <View style={styles.centerWrap}>
          <Panel tone="surface" style={styles.unavailablePanel}>
            <View style={[styles.unavailableIcon, { backgroundColor: theme.surfaceVariant }]}>
              <MaterialCommunityIcons name="alarm-off" size={Layout.iconXl} color={theme.onSurfaceVariant} />
            </View>
            <Text style={[styles.unavailableTitle, { color: theme.onSurface }]}>{t('alarm.unavailableTitle')}</Text>
            <Text style={[styles.unavailableSubtitle, { color: theme.onSurfaceVariant }]}>
              {t('alarm.unavailableSubtitle')}
            </Text>
          </Panel>
        </View>
        <View style={styles.footer}>
          <AppButton label={t('alarm.ok')} onPress={() => navigation.goBack()} />
        </View>
      </SafeAreaView>
    );
  }

  const { hour, minute } = parseTimeParts(activeDoseTime);
  const derivedMeal = deriveMealTime({ ...medication, doseTime: activeDoseTime });
  const mealParts = derivedMeal ? parseTimeParts(derivedMeal) : null;
  const pulseScale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
      <View style={styles.content}>
        {phase === 'alert' ? (
          <>
            <View style={styles.alertArea}>
              <Animated.View style={[styles.badgeHost, { transform: [{ scale: pulseScale }] }]}>
                <View style={[styles.alertBadge, { backgroundColor: theme.errorContainer }]}>
                  <MaterialCommunityIcons name="alarm-bell" size={52} color={theme.onErrorContainer} />
                </View>
              </Animated.View>

              <Text style={[styles.bigTitle, { color: theme.onBackground }]}>{t('alarm.alertTitle')}</Text>
              <Text style={[styles.subtitle, { color: theme.onSurfaceVariant }]}>{t('alarm.alertSubtitle')}</Text>

              <Panel tone="surface" style={styles.medPanel}>
                {medication.imageUri ? (
                  <Image
                    source={{ uri: medication.imageUri }}
                    style={styles.medPhoto}
                    resizeMode="cover"
                    accessibilityRole="image"
                    accessibilityLabel={`${t('photo.sectionTitle')}: ${medication.name}`}
                  />
                ) : (
                  <View style={[styles.medPhotoFallback, { backgroundColor: theme.surfaceVariant }]}>
                    <MaterialCommunityIcons name="pill" size={56} color={theme.onSurfaceVariant} />
                  </View>
                )}

                <Text style={[styles.medName, { color: theme.onSurface }]}>{medication.name}</Text>
                <Text style={[styles.medDose, { color: theme.onSurfaceVariant }]}>
                  {medication.dosage} {medication.form}
                </Text>

                {sound ? (
                  <View style={styles.infoRow}>
                    <View style={[styles.infoIcon, { backgroundColor: theme.primaryContainer }]}>
                      <MaterialCommunityIcons name="music-note" size={Layout.iconSm} color={theme.onPrimaryContainer} />
                    </View>
                    <Text style={[styles.medInfo, { color: theme.onSurfaceVariant }]}>
                      {t('settings.sound')}
                    </Text>
                    <Text style={[styles.medInfoValue, { color: theme.onSurface }]}>
                      {sound.isCustom ? sound.name : t(sound.labelKey)}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.infoRow}>
                  <View style={[styles.infoIcon, { backgroundColor: theme.primaryContainer }]}>
                    <MaterialCommunityIcons name="clock-outline" size={Layout.iconSm} color={theme.onPrimaryContainer} />
                  </View>
                  <Text style={[styles.medInfo, { color: theme.onSurfaceVariant }]}>{t('alarm.timeLabel')}</Text>
                  <Text style={[styles.medInfoValue, { color: theme.onSurface }]}>{formatTimeLabel(hour, minute, t)}</Text>
                </View>
                <View style={styles.infoRow}>
                  <View style={[styles.infoIcon, { backgroundColor: theme.primaryContainer }]}>
                    <MaterialCommunityIcons name="food" size={Layout.iconSm} color={theme.onPrimaryContainer} />
                  </View>
                  <Text style={[styles.medInfo, { color: theme.onSurfaceVariant }]}>{getRelationText(medication, t)}</Text>
                </View>
                {mealParts ? (
                  <View style={styles.infoRow}>
                    <View style={[styles.infoIcon, { backgroundColor: theme.primaryContainer }]}>
                      <MaterialCommunityIcons name="silverware-fork-knife" size={Layout.iconSm} color={theme.onPrimaryContainer} />
                    </View>
                    <Text style={[styles.medInfo, { color: theme.onSurfaceVariant }]}>{t('alarm.mealTimeLabel')}</Text>
                    <Text style={[styles.medInfoValue, { color: theme.onSurface }]}>
                      {formatTimeLabel(mealParts.hour, mealParts.minute, t)}
                    </Text>
                  </View>
                ) : null}
              </Panel>
            </View>

            <View style={styles.actions}>
              <AppButton
                variant="primary"
                icon="bell-off-outline"
                label={t('alarm.stopSoundButton')}
                onPress={handleMute}
              />
              <AppButton
                variant="secondary"
                icon="alarm-snooze"
                label={t('alarm.snoozeButton')}
                onPress={() => setSnoozeOpen(true)}
              />
            </View>
          </>
        ) : (
          <>
            <View style={styles.alertArea}>
              <View style={[styles.silentBadge, { backgroundColor: theme.successContainer }]}>
                <MaterialCommunityIcons name="bell-check" size={Layout.iconLg} color={theme.onSuccessContainer} />
              </View>
              <Text style={[styles.bigTitle, { color: theme.onBackground }]}>{t('alarm.silentTitle')}</Text>
              <Text style={[styles.subtitle, { color: theme.onSurfaceVariant }]}>
                {t('alarm.silentSubtitle', { countdown: formatCountdown(remaining) })}
              </Text>

              <View style={[styles.countdownCard, { backgroundColor: theme.surfaceVariant }]}>
                <Text style={[styles.countdown, { color: theme.onSurface, fontVariant: ['tabular-nums'] }]}>
                  {formatCountdown(remaining)}
                </Text>
              </View>
              <Text style={[styles.countdownLabel, { color: theme.onSurfaceVariant }]}>{t('alarm.countdownLabel')}</Text>

              {reAlertNotice ? (
                <View style={[styles.reAlertNotice, { backgroundColor: theme.warningContainer }]}>
                  <MaterialCommunityIcons name="bell-ring-outline" size={Layout.iconSm} color={theme.onWarningContainer} />
                  <Text style={[styles.reAlertText, { color: theme.onWarningContainer }]}>{t('alarm.followUpNotice')}</Text>
                </View>
              ) : null}
            </View>

            <View style={styles.actions}>
              <AppButton
                variant="success"
                icon="check"
                label={t('alarm.takenButton')}
                onPress={handleTaken}
              />
              {medication.foodRelation === 'after_meal' ? (
                <AppButton
                  variant="neutral"
                  icon="silverware-fork-knife"
                  label={t('alarm.stillEatingButton', { mins: medication.mealExtendMins ?? 10 })}
                  onPress={() => handleSnooze(medication.mealExtendMins ?? 10)}
                />
              ) : null}
              <AppButton
                variant="secondary"
                icon="alarm-snooze"
                label={t('alarm.snoozeButton')}
                onPress={() => setSnoozeOpen(true)}
              />
            </View>
          </>
        )}
      </View>

      {snoozeOpen ? (
        <View style={styles.scrim}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setSnoozeOpen(false)} />
          <View style={[styles.sheet, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sheetTitle, { color: theme.onSurface }]}>{t('alarm.sheetTitle')}</Text>
            <Text style={[styles.sheetSubtitle, { color: theme.onSurfaceVariant }]}>{t('alarm.sheetSubtitle')}</Text>
            {SNOOZE_OPTIONS.map((minutes) => (
              <AppButton
                key={minutes}
                variant="neutral"
                icon="clock-outline"
                label={t(`snooze.${minutes}`)}
                onPress={() => {
                  setSnoozeOpen(false);
                  handleSnooze(minutes);
                }}
                style={styles.snoozeOption}
              />
            ))}
            <Pressable style={styles.snoozeCancel} onPress={() => setSnoozeOpen(false)} hitSlop={8}>
              <Text style={[styles.snoozeCancelText, { color: theme.onSurfaceVariant }]}>{t('alarm.cancel')}</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  content: { flex: 1 },
  centerWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Layout.lg,
  },
  footer: { padding: Layout.md, paddingBottom: Layout.lg },

  alertArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Layout.md,
    paddingHorizontal: Layout.md,
  },
  badgeHost: { marginBottom: Layout.lg },
  alertBadge: {
    width: 104,
    height: 104,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
    ...Layout.elevation2,
  },
  silentBadge: {
    width: 80,
    height: 80,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Layout.lg,
  },
  bigTitle: {
    fontSize: Layout.fontXl,
    fontWeight: '700',
    textAlign: 'center',
  },
  subtitle: {
    fontSize: Layout.fontSm,
    textAlign: 'center',
    marginTop: Layout.xs,
    marginBottom: Layout.lg,
  },
  medPanel: {
    alignSelf: 'stretch',
    gap: Layout.sm,
    maxWidth: 480,
  },
  medPhoto: {
    width: '100%',
    height: 180,
    borderRadius: Layout.radiusMd,
    marginBottom: Layout.md,
  },
  medPhotoFallback: {
    width: '100%',
    height: 180,
    borderRadius: Layout.radiusMd,
    marginBottom: Layout.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medName: { fontSize: Layout.fontLg, fontWeight: '700' },
  medDose: { fontSize: Layout.fontMd, fontWeight: '600', marginBottom: Layout.xs },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.sm,
  },
  infoIcon: {
    width: 40,
    height: 40,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medInfo: { flex: 1, fontSize: Layout.fontSm, lineHeight: 20 },
  medInfoValue: { fontSize: Layout.fontSm, fontWeight: '700' },
  countdownCard: {
    alignSelf: 'stretch',
    maxWidth: 320,
    borderRadius: Layout.radiusLg,
    paddingVertical: Layout.md,
    paddingHorizontal: Layout.lg,
    alignItems: 'center',
  },
  countdown: {
    fontSize: Layout.fontDisplay,
    fontWeight: '700',
    letterSpacing: 2,
  },
  countdownLabel: {
    fontSize: Layout.fontSm,
    textAlign: 'center',
    marginTop: Layout.sm,
  },
  reAlertNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.sm,
    borderRadius: Layout.radiusFull,
    padding: Layout.sm,
    paddingHorizontal: Layout.md,
    marginTop: Layout.md,
  },
  reAlertText: { flex: 1, fontSize: Layout.fontXs, fontWeight: '600' },
  actions: {
    gap: Layout.sm,
    padding: Layout.md,
    paddingBottom: Layout.lg,
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.4)',
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: Layout.lg,
    paddingBottom: Layout.xl,
    ...Layout.elevation2,
  },
  sheetTitle: { fontSize: Layout.fontLg, fontWeight: '700', textAlign: 'center' },
  sheetSubtitle: {
    fontSize: Layout.fontSm,
    textAlign: 'center',
    marginTop: Layout.xs,
    marginBottom: Layout.md,
  },
  snoozeOption: { marginBottom: Layout.sm },
  snoozeCancel: {
    alignItems: 'center',
    paddingVertical: Layout.md,
    marginTop: Layout.xs,
  },
  snoozeCancelText: { fontSize: Layout.fontMd, fontWeight: '600' },
  unavailablePanel: { alignItems: 'center', paddingVertical: Layout.xl },
  unavailableIcon: {
    width: 88,
    height: 88,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Layout.md,
  },
  unavailableTitle: { fontSize: Layout.fontLg, fontWeight: '700', textAlign: 'center', marginBottom: Layout.sm },
  unavailableSubtitle: { fontSize: Layout.fontSm, textAlign: 'center', lineHeight: 20 },
});