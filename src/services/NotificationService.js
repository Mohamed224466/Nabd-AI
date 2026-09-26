import Notifications from './SafeNotifications';
import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';
import { getAlarmSound, isCustomSoundId, DEFAULT_ALARM_SOUND_ID } from '../constants/AlarmSounds';
import { getAlarmSoundPref, getCustomSounds } from './StorageService';
import { mediaFileExists } from './MediaService';

/**
 * NotificationService — wraps expo-notifications for LOCAL reminders only.
 *
 * Remote push APIs (getExpoPushTokenAsync, getDevicePushTokenAsync,
 * addPushTokenListener, ...) were removed from Expo Go in SDK 53 and THROW on
 * Android — they must never be added here. Every entry point below is
 * try/catch guarded so notification failures can never crash the app.
 */

const isExpoGo = isRunningInExpoGo();

let expoGoHintShown = false;
function warnIfExpoGo(apiName, error) {
  if (!isExpoGo || expoGoHintShown) return;
  expoGoHintShown = true;
  console.warn(
    `[NotificationService] ${apiName} failed inside Expo Go. ` +
      'Expo Go (SDK 53+) removed remote push-notification support, but local ' +
      'reminders are still supported. If notifications misbehave here, test with ' +
      'a development build. See https://docs.expo.dev/develop/development-builds/introduction/',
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

/** Interrupt pattern: two 500 ms buzzes separated by a 250 ms gap. */
export const ALARM_VIBRATION_PATTERN = [0, 500, 250, 500];

/**
 * Create (or refresh) the Android channel that backs one alarm tone.
 *
 * Android freezes a channel's sound, importance and vibration pattern at
 * creation time, so a tone can never be swapped in-place — a fresh channel id
 * is required. `setNotificationChannelAsync` is therefore called for the tone
 * that is about to be used, and it is safe (and cheap) to repeat on every
 * launch because Android ignores re-creations with identical settings.
 */
export async function ensureAndroidChannel(soundId) {
  if (Platform.OS !== 'android') return null;
  // Android binds a channel's sound to packaged res/raw at creation time, so a
  // runtime-imported file cannot back a channel: custom tones use the default
  // preset's channel here and play in-app via getSelectedAlarmSource().
  const sound = isCustomSoundId(soundId)
    ? getAlarmSound(DEFAULT_ALARM_SOUND_ID)
    : getAlarmSound(soundId);
  if (!sound) return null;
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
 * Ensure the channel for the user's current tone, returning the channel id to
 * attach to notifications. Falls back to the default tone when the stored
 * preference is missing or corrupt.
 */
export async function ensureActiveAlarmChannel() {
  const soundId = await getAlarmSoundPref();
  const sound = getAlarmSound(soundId);
  await ensureAndroidChannel(sound.id);
  return sound.channelId;
}

/**
 * Resolve the selected tone into an `expo-audio` source so in-app playback
 * covers imported tones as well as bundled presets. A custom tone whose file
 * was removed outside the app degrades to the default preset.
 */
export async function getSelectedAlarmSource() {
  const soundId = await getAlarmSoundPref();

  if (isCustomSoundId(soundId)) {
    const custom = (await getCustomSounds()).find((s) => s.id === soundId);
    if (custom && mediaFileExists(custom.uri)) {
      return { id: custom.id, name: custom.name, labelKey: null, source: { uri: custom.uri }, isCustom: true };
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
  const settings = await Notifications.getPermissionsAsync();
  return settings.granted || settings.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL;
}

/**
 * Request notification permission (Android 13+ shows the system dialog).
 * Returns true when granted.
 */
export async function requestPermissions() {
  try {
    const settings = await Notifications.requestPermissionsAsync();
    return settings.granted;
  } catch (error) {
    if (isExpoGo) warnIfExpoGo('requestPermissions', error);
    else console.warn('[NotificationService] requestPermissionsAsync failed', error);
    return false;
  }
}

/**
 * Schedule a daily repeating reminder.
 *
 * @param {Object} options
 * @param {string} options.title    - notification title
 * @param {string} options.body     - notification body
 * @param {number} options.hour     - 0-23
 * @param {number} options.minute   - 0-59
 * @param {boolean} [options.sound] - play sound (default true)
 * @returns {Promise<string|null>} the scheduled notification id (or null on failure)
 */
export async function scheduleDailyReminder({ title, body, hour, minute, sound = true }) {
  try {
    const channelId = await ensureActiveAlarmChannel();
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound,
        channelId,
        data: { type: 'medication-reminder' },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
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
 * Used for snoozed re-alerts and the standby safety re-alert.
 *
 * @param {Object} options
 * @param {string} options.title   - notification title
 * @param {string} options.body    - notification body
 * @param {number} [options.minutes] - delay in minutes (default 0)
 * @param {Object} [options.data]  - payload passed to the response listener
 * @param {boolean} [options.sound] - play sound (default true)
 * @returns {Promise<string|null>} the scheduled notification id (or null on failure)
 */
export async function scheduleDelayedNotification({ title, body, minutes = 0, data = {}, sound = true }) {
  try {
    const channelId = await ensureActiveAlarmChannel();
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound,
        channelId,
        data,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: Math.max(0, Math.round(minutes * 60)),
        repeats: false,
      },
    });
    return id;
  } catch (error) {
    if (isExpoGo) warnIfExpoGo('scheduleDelayedNotification', error);
    else console.warn('[NotificationService] scheduleDelayedNotification failed', error);
    return null;
  }
}

/**
 * Fire a full-strength alarm `delaySeconds` from now on the user's active tone,
 * so the sound, vibration and lock-screen behaviour can be verified on-device.
 *
 * @param {Object} [options]
 * @param {string} [options.title]
 * @param {string} [options.body]
 * @param {number} [options.delaySeconds] - countdown before it fires (default 5)
 * @returns {Promise<string|null>} the scheduled notification id (or null on failure)
 */
export async function testAlarmNow({ title, body, delaySeconds = 5 } = {}) {
  return scheduleDelayedNotification({
    title: title ?? 'تذكير الدواء — تجربة',
    body: body ?? 'هذا تنبيه تجريبي. سيتكرر كلجرس المنبه الحقيقي.',
    minutes: delaySeconds / 60,
    data: { type: 'medication-reminder', testAlarm: true },
  });
}

/** Cancel a single previously scheduled reminder by its notification id. */
export async function cancelReminder(notificationId) {
  if (!notificationId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
  } catch (error) {
    console.warn('[NotificationService] cancelReminder failed', error);
  }
}

/** Cancel a batch of reminders (e.g. when deleting a medication). */
export async function cancelReminders(notificationIds = []) {
  await Promise.all(notificationIds.map((id) => cancelReminder(id)));
}

/** Cancel every scheduled notification this app has created. */
export async function cancelAllReminders() {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.warn('[NotificationService] cancelAllReminders failed', error);
  }
}

/**
 * List currently scheduled notifications — useful for drift detection
 * between stored Medication.notificationIds and the OS schedule.
 */
export async function getAllScheduledReminders() {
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

const NotificationService = {
  NotificationChannelId,
  ensureAndroidChannel,
  ensureActiveAlarmChannel,
  getSelectedAlarmSource,
  hasPermissions,
  requestPermissions,
  scheduleDailyReminder,
  scheduleDelayedNotification,
  testAlarmNow,
  cancelReminder,
  cancelReminders,
  cancelAllReminders,
  getAllScheduledReminders,
  formatReminderTime,
};

export default NotificationService;