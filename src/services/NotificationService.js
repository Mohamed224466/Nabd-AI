import Notifications from './SafeNotifications';
import Notifee, { NotifeeEnums, isNotifeeAvailable } from './SafeNotifee';
import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';
import { getAlarmSound, isCustomSoundId, DEFAULT_ALARM_SOUND_ID } from '../constants/AlarmSounds';
import { getAlarmSoundPref, getCustomSounds } from './StorageService';
import { mediaFileExists } from './MediaService';
import { deriveMealTime, getMedicationDoseTimes, parseTimeParts } from '../types';

/**
 * NotificationService — Local medication alarm & reminder engine.
 *
 * - On standalone/dev Android builds: uses `@notifee/react-native` for true
 *   full-screen looping alarm clock behaviour (wakes screen over lock screen,
 *   continuous looping sound, bypasses DND, AlarmManager allowWhileIdle).
 * - Inside Expo Go or on iOS: safely falls back to `SafeNotifications` so the
 *   app never crashes in Expo Go.
 * - Remote push APIs must NEVER be added here (offline-first local reminders only).
 */

const isExpoGo = isRunningInExpoGo();

let expoGoHintShown = false;
function warnIfExpoGo(apiName, error) {
  if (!isExpoGo || expoGoHintShown) return;
  expoGoHintShown = true;
  console.warn(
    `[NotificationService] ${apiName} failed inside Expo Go. ` +
      'Test full-screen looping alarms with a standalone/development Android build.',
    error
  );
}

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
} catch (error) {
  console.warn('[NotificationService] setNotificationHandler failed', error);
}

/** Legacy default channel id, kept for anything still referencing it in app.json. */
export const NotificationChannelId = 'medication-reminders';

/** Interrupt pattern for expo-notifications fallback. */
export const ALARM_VIBRATION_PATTERN = [0, 500, 250, 500];

/** Even-length positive vibration pattern required by Notifee Android channels. */
export const NOTIFEE_VIBRATION_PATTERN = [500, 250, 500, 250];

/** Prefix for Notifee per-sound Android alarm channels. */
const NOTIFEE_CHANNEL_PREFIX = 'nabd-alarm-';

function notifeeChannelIdForSound(soundId) {
  return `${NOTIFEE_CHANNEL_PREFIX}${soundId}`;
}

/** Notifee requires all `data` values to be strings on Android. */
function stringifyData(data = {}) {
  const out = {};
  Object.keys(data || {}).forEach((key) => {
    const val = data[key];
    if (val === undefined || val === null) return;
    out[key] = String(val);
  });
  return out;
}

/** Compute the next future timestamp (ms) for a local `hour:minute` daily alarm. */
function nextDailyTimestamp(hour, minute) {
  const now = new Date();
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hour,
    minute,
    0,
    0
  );
  if (target.getTime() <= now.getTime() + 1000) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime();
}

function buildNotifeeAndroidConfig({ channelId, isAlarm }) {
  const { AndroidImportance, AndroidCategory, AndroidVisibility } = NotifeeEnums;
  if (isAlarm) {
    return {
      channelId,
      category: AndroidCategory.ALARM,
      importance: AndroidImportance.HIGH,
      visibility: AndroidVisibility.PUBLIC,
      loopSound: true,
      ongoing: true,
      autoCancel: false,
      lightUpScreen: true,
      vibrationPattern: NOTIFEE_VIBRATION_PATTERN,
      fullScreenAction: {
        id: 'alarm_fullscreen',
        launchActivity: 'default',
      },
      pressAction: {
        id: 'default',
        launchActivity: 'default',
      },
      actions: [
        {
          title: 'فتح المنبه',
          pressAction: { id: 'open_alarm', launchActivity: 'default' },
        },
        {
          title: 'إيقاف الصوت',
          pressAction: { id: 'stop_alarm' },
        },
      ],
    };
  }
  return {
    channelId,
    importance: AndroidImportance.HIGH,
    visibility: AndroidVisibility.PUBLIC,
    autoCancel: true,
    pressAction: {
      id: 'default',
      launchActivity: 'default',
    },
  };
}

/**
 * Create (or refresh) the Android notification channel for one alarm tone.
 * Uses Notifee on standalone Android builds and expo-notifications otherwise.
 */
export async function ensureAndroidChannel(soundId) {
  if (Platform.OS !== 'android') return null;
  const sound = isCustomSoundId(soundId)
    ? getAlarmSound(DEFAULT_ALARM_SOUND_ID)
    : getAlarmSound(soundId);
  if (!sound) return null;

  if (isNotifeeAvailable()) {
    try {
      const { AndroidImportance, AndroidVisibility } = NotifeeEnums;
      return await Notifee.createChannel({
        id: notifeeChannelIdForSound(sound.id),
        name: 'منبه الدواء',
        importance: AndroidImportance.HIGH,
        sound: sound.resourceName,
        vibration: true,
        vibrationPattern: NOTIFEE_VIBRATION_PATTERN,
        bypassDnd: true,
        visibility: AndroidVisibility.PUBLIC,
        lights: true,
      });
    } catch (error) {
      console.warn('[NotificationService] Notifee.createChannel failed', error);
      return null;
    }
  }

  try {
    return await Notifications.setNotificationChannelAsync(sound.channelId, {
      name: 'تنبيه الدواء',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: ALARM_VIBRATION_PATTERN,
      enableVibrate: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      bypassDnd: true,
      sound: sound.resourceName,
      audioAttributes: {
        usage: Notifications.AndroidAudioUsage.ALARM,
        contentType: Notifications.AndroidAudioContentType.SONIFICATION,
        flags: {
          enforceAudibility: true,
          requestHardwareAudioVideoSynchronization: false,
        },
      },
    });
  } catch (error) {
    if (isExpoGo) warnIfExpoGo('ensureAndroidChannel', error);
    else console.warn('[NotificationService] setNotificationChannelAsync failed', error);
    return null;
  }
}

/**
 * Ensure the channel for the user's current tone and return its channelId.
 */
export async function ensureActiveAlarmChannel() {
  const soundId = await getAlarmSoundPref();
  const sound = isCustomSoundId(soundId)
    ? getAlarmSound(DEFAULT_ALARM_SOUND_ID)
    : getAlarmSound(soundId);
  const createdId = await ensureAndroidChannel(sound.id);
  if (isNotifeeAvailable()) {
    return createdId || notifeeChannelIdForSound(sound.id);
  }
  return sound.channelId;
}

/**
 * Resolve the selected tone into an `expo-audio` source so in-app playback
 * covers imported tones as well as bundled presets.
 */
export async function getSelectedAlarmSource() {
  const soundId = await getAlarmSoundPref();

  if (isCustomSoundId(soundId)) {
    const custom = (await getCustomSounds()).find((s) => s.id === soundId);
    if (custom && mediaFileExists(custom.uri)) {
      return {
        id: custom.id,
        name: custom.name,
        labelKey: null,
        source: { uri: custom.uri },
        isCustom: true,
      };
    }
  }

  const preset = getAlarmSound(soundId);
  return {
    id: preset.id,
    name: null,
    labelKey: preset.labelKey,
    source: preset.file,
    isCustom: false,
  };
}

/** Whether the app currently has permission to send notifications. */
export async function hasPermissions() {
  if (isNotifeeAvailable()) {
    try {
      const settings = await Notifee.getNotificationSettings();
      const { AuthorizationStatus } = NotifeeEnums;
      return (
        settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
        settings.authorizationStatus === AuthorizationStatus.PROVISIONAL
      );
    } catch (error) {
      console.warn('[NotificationService] Notifee.getNotificationSettings failed', error);
      return false;
    }
  }
  const settings = await Notifications.getPermissionsAsync();
  return (
    settings.granted ||
    settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  );
}

/** Request notification permission (Android 13+ shows the system dialog). */
export async function requestPermissions() {
  if (isNotifeeAvailable()) {
    try {
      const settings = await Notifee.requestPermission();
      const { AuthorizationStatus } = NotifeeEnums;
      return (
        settings.authorizationStatus === AuthorizationStatus.AUTHORIZED ||
        settings.authorizationStatus === AuthorizationStatus.PROVISIONAL
      );
    } catch (error) {
      console.warn('[NotificationService] Notifee.requestPermission failed', error);
      return false;
    }
  }
  try {
    const settings = await Notifications.requestPermissionsAsync();
    return settings.granted;
  } catch (error) {
    if (isExpoGo) warnIfExpoGo('requestPermissions', error);
    else console.warn('[NotificationService] requestPermissionsAsync failed', error);
    return false;
  }
}

/** Android 14+ helper: open Exact Alarm permission settings via Notifee. */
export async function openExactAlarmSettings() {
  if (!isNotifeeAvailable()) return;
  try {
    await Notifee.openAlarmPermissionSettings();
  } catch (error) {
    console.warn('[NotificationService] openAlarmPermissionSettings failed', error);
  }
}

/** Android helper: open Battery Optimization settings so alarms aren't killed. */
export async function openBatteryOptimizationSettings() {
  if (!isNotifeeAvailable()) return;
  try {
    await Notifee.openBatteryOptimizationSettings();
  } catch (error) {
    console.warn('[NotificationService] openBatteryOptimizationSettings failed', error);
  }
}

/**
 * Try scheduling a Notifee timestamp trigger with graceful fallback:
 * 1) SET_ALARM_CLOCK (true Android alarm clock — bypasses Doze & wakes lock screen)
 * 2) SET_AND_ALLOW_WHILE_IDLE (works even if user hasn't granted Exact Alarm yet)
 * 3) Default WorkManager trigger (last resort, never silently drops the reminder)
 */
async function createNotifeeTriggerWithFallback(notificationObj, { timestamp, repeatFrequency, isAlarm }) {
  const { TriggerType, AlarmType } = NotifeeEnums;
  const base = {
    type: TriggerType.TIMESTAMP,
    timestamp,
    ...(repeatFrequency !== undefined ? { repeatFrequency } : {}),
  };

  const attempts = [];
  if (isAlarm && AlarmType?.SET_ALARM_CLOCK !== undefined) {
    attempts.push({ ...base, alarmManager: { type: AlarmType.SET_ALARM_CLOCK } });
  }
  if (AlarmType?.SET_AND_ALLOW_WHILE_IDLE !== undefined) {
    attempts.push({ ...base, alarmManager: { type: AlarmType.SET_AND_ALLOW_WHILE_IDLE } });
  } else {
    attempts.push({ ...base, alarmManager: { allowWhileIdle: true } });
  }
  attempts.push(base);

  let lastError = null;
  for (const trigger of attempts) {
    try {
      return await Notifee.createTriggerNotification(notificationObj, trigger);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError || new Error('Notifee trigger scheduling failed');
}

/**
 * Schedule a daily repeating alarm/reminder.
 */
export async function scheduleDailyReminder({
  title,
  body,
  hour,
  minute,
  sound = true,
  data = {},
}) {
  const payload = { type: 'medication-reminder', ...data };
  const isAlarm = payload.type === 'medication-reminder';

  if (isNotifeeAvailable()) {
    try {
      const channelId = await ensureActiveAlarmChannel();
      const { RepeatFrequency } = NotifeeEnums;
      const timestamp = nextDailyTimestamp(hour, minute);
      const id = await createNotifeeTriggerWithFallback(
        {
          title,
          body,
          data: stringifyData(payload),
          android: buildNotifeeAndroidConfig({ channelId, isAlarm }),
        },
        {
          timestamp,
          repeatFrequency: RepeatFrequency.DAILY,
          isAlarm,
        }
      );
      return id;
    } catch (error) {
      console.warn('[NotificationService] Notifee daily trigger failed', error);
      return null;
    }
  }

  try {
    const channelId = await ensureActiveAlarmChannel();
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound,
        data: payload,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
        ...(Platform.OS === 'android' && channelId ? { channelId } : {}),
      },
    });
    return id;
  } catch (error) {
    if (isExpoGo) warnIfExpoGo('scheduleDailyReminder', error);
    else console.warn('[NotificationService] scheduleDailyReminder failed', error);
    return null;
  }
}

/**
 * Schedule a ONE-TIME notification `minutes` from now (immediate when 0).
 * Used for snoozed re-alerts, test alarms, and standby safety re-alerts.
 */
export async function scheduleDelayedNotification({
  title,
  body,
  minutes = 0,
  data = {},
  sound = true,
}) {
  const isAlarm = !data?.type || data.type === 'medication-reminder';
  const payload = { type: 'medication-reminder', ...data };

  if (isNotifeeAvailable()) {
    try {
      const channelId = await ensureActiveAlarmChannel();
      const seconds = Math.max(0, Math.round(minutes * 60));
      const notificationObj = {
        title,
        body,
        data: stringifyData(payload),
        android: buildNotifeeAndroidConfig({ channelId, isAlarm }),
      };

      if (seconds <= 0) {
        return await Notifee.displayNotification(notificationObj);
      }

      return await createNotifeeTriggerWithFallback(notificationObj, {
        timestamp: Date.now() + seconds * 1000,
        isAlarm,
      });
    } catch (error) {
      console.warn('[NotificationService] Notifee delayed trigger failed', error);
      return null;
    }
  }

  try {
    const channelId = await ensureActiveAlarmChannel();
    const seconds = Math.max(0, Math.round(minutes * 60));
    const trigger =
      seconds <= 0
        ? Platform.OS === 'android' && channelId
          ? { channelId }
          : null
        : {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds,
            repeats: false,
            ...(Platform.OS === 'android' && channelId ? { channelId } : {}),
          };
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound,
        data: payload,
      },
      trigger,
    });
    return id;
  } catch (error) {
    if (isExpoGo) warnIfExpoGo('scheduleDelayedNotification', error);
    else console.warn('[NotificationService] scheduleDelayedNotification failed', error);
    return null;
  }
}

/**
 * Fire a full-strength looping alarm `delaySeconds` from now on the active tone.
 */
export async function testAlarmNow({ title, body, delaySeconds = 5 } = {}) {
  await requestPermissions().catch(() => {});
  return scheduleDelayedNotification({
    title: title ?? 'تذكير الدواء — تجربة',
    body: body ?? 'هذا تنبيه تجريبي. سيتكرر كجرس المنبه الحقيقي.',
    minutes: delaySeconds / 60,
    data: { type: 'medication-reminder', testAlarm: 'true' },
  });
}

/**
 * Immediately stop a ringing/displayed alarm notification (kills Notifee's
 * continuous `loopSound` and clears the ongoing alarm notification).
 */
export async function cancelDisplayedAlarm(notificationId = null) {
  if (isNotifeeAvailable()) {
    try {
      if (notificationId) {
        await Notifee.cancelNotification(notificationId);
      }
      await Notifee.cancelDisplayedNotifications();
    } catch (error) {
      console.warn('[NotificationService] cancelDisplayedAlarm failed', error);
    }
  }
  try {
    if (notificationId && typeof Notifications.dismissNotificationAsync === 'function') {
      await Notifications.dismissNotificationAsync(notificationId);
    } else if (typeof Notifications.dismissAllNotificationsAsync === 'function') {
      await Notifications.dismissAllNotificationsAsync();
    }
  } catch {
    // ignore fallback dismissal errors
  }
}

/** Cancel a single previously scheduled reminder by its notification id. */
export async function cancelReminder(notificationId) {
  if (!notificationId) return;
  if (isNotifeeAvailable()) {
    try {
      await Notifee.cancelNotification(notificationId);
    } catch (error) {
      console.warn('[NotificationService] Notifee.cancelNotification failed', error);
    }
  }
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch (error) {
    console.warn('[NotificationService] cancelReminder failed', error);
  }
}

/** Cancel a batch of reminders (e.g. when deleting or editing a medication). */
export async function cancelReminders(notificationIds = []) {
  await Promise.all(notificationIds.map((id) => cancelReminder(id)));
}

/** Cancel every scheduled notification this app has created. */
export async function cancelAllReminders() {
  if (isNotifeeAvailable()) {
    try {
      await Notifee.cancelAllNotifications();
    } catch (error) {
      console.warn('[NotificationService] Notifee.cancelAllNotifications failed', error);
    }
  }
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.warn('[NotificationService] cancelAllReminders failed', error);
  }
}

/** List currently scheduled notifications. */
export async function getAllScheduledReminders() {
  if (isNotifeeAvailable()) {
    try {
      return await Notifee.getTriggerNotifications();
    } catch (error) {
      console.warn('[NotificationService] Notifee.getTriggerNotifications failed', error);
      return [];
    }
  }
  try {
    return await Notifications.getAllScheduledNotificationsAsync();
  } catch (error) {
    console.warn('[NotificationService] getAllScheduledReminders failed', error);
    return [];
  }
}

/** Format hour/minute as a 12-hour local label ("8:30 ص"). */
export function formatReminderTime(hour, minute) {
  const period = hour >= 12 ? 'م' : 'ص';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  const m = String(minute).padStart(2, '0');
  return `${h}:${m} ${period}`;
}

/**
 * Schedule all daily reminders for a medication (every dose slot + meal-prep
 * reminder for `after_meal` medications). Cancels any previous notificationIds.
 */
export async function scheduleMedicationReminders(medication, t) {
  if (!medication || medication.reminderEnabled === false) return [];
  const granted = await hasPermissions();
  if (!granted) return [];

  await cancelReminders(medication.notificationIds || []);
  const times = getMedicationDoseTimes(medication);
  const scheduledIds = [];

  for (const timeStr of times) {
    const { hour, minute } = parseTimeParts(timeStr);
    const appTitle = t ? `${t('app.name')}: ${medication.name}` : medication.name;
    const relationText = t ? t(`relation.${medication.foodRelation}`) : medication.foodRelation;
    const body = `${medication.dosage || medication.form} — ${relationText}`;

    const doseId = await scheduleDailyReminder({
      title: appTitle,
      body,
      hour,
      minute,
      data: {
        type: 'medication-reminder',
        stage: 'dose',
        medicationId: medication.id,
        doseTime: timeStr,
      },
    });
    if (doseId) scheduledIds.push(doseId);

    // For after-meal meds, schedule a meal-start reminder so the patient eats on time.
    if (medication.foodRelation === 'after_meal') {
      const mealTime = deriveMealTime({ ...medication, doseTime: timeStr });
      if (mealTime && mealTime !== timeStr) {
        const { hour: mh, minute: mm } = parseTimeParts(mealTime);
        const mealTitle = t
          ? t('meal.startTitle', { name: medication.name })
          : `تذكير الوجبة: ${medication.name}`;
        const mealBody = t
          ? t('meal.startBody', {
              time: formatReminderTime(hour, minute),
              mins: medication.postMealWaitMins ?? 15,
            })
          : `ابدأ وجبتك الآن — موعد الدواء ${formatReminderTime(hour, minute)}`;
        const mealId = await scheduleDailyReminder({
          title: mealTitle,
          body: mealBody,
          hour: mh,
          minute: mm,
          data: {
            type: 'meal-reminder',
            stage: 'meal_start',
            medicationId: medication.id,
            doseTime: timeStr,
          },
        });
        if (mealId) scheduledIds.push(mealId);
      }
    }
  }

  return scheduledIds;
}

/**
 * After taking a `before_meal` dose, notify the patient once the pre-meal wait
 * period has elapsed so they know they can eat safely.
 */
export async function scheduleBeforeMealEatReminder(medication, t) {
  if (!medication || medication.foodRelation !== 'before_meal') return null;
  const waitMins = Number(medication.waitAfterMins) || 0;
  if (waitMins <= 0) return null;
  return scheduleDelayedNotification({
    title: t ? t('meal.canEatTitle', { name: medication.name }) : medication.name,
    body: t
      ? t('meal.canEatBody', { mins: waitMins })
      : `مرّت ${waitMins} دقيقة — يمكنك تناول وجبتك الآن.`,
    minutes: waitMins,
    data: {
      type: 'meal-reminder',
      stage: 'can_eat',
      medicationId: medication.id,
    },
  });
}

const NotificationService = {
  NotificationChannelId,
  ensureAndroidChannel,
  ensureActiveAlarmChannel,
  getSelectedAlarmSource,
  hasPermissions,
  requestPermissions,
  openExactAlarmSettings,
  openBatteryOptimizationSettings,
  scheduleDailyReminder,
  scheduleDelayedNotification,
  scheduleMedicationReminders,
  scheduleBeforeMealEatReminder,
  testAlarmNow,
  cancelDisplayedAlarm,
  cancelReminder,
  cancelReminders,
  cancelAllReminders,
  getAllScheduledReminders,
  formatReminderTime,
};

export default NotificationService;
