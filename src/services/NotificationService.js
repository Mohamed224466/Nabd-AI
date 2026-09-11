import Notifications from './SafeNotifications';
import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';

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

export const NotificationChannelId = 'medication-reminders';

/** Create the Android channel (Android 8+). Safe to call on every launch. */
export async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync(NotificationChannelId, {
      name: 'تذكيرات الأدوية',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#38BDF8',
      sound: 'default',
    });
  } catch (error) {
    if (isExpoGo) warnIfExpoGo('ensureAndroidChannel', error);
    else console.warn('[NotificationService] setNotificationChannelAsync failed', error);
  }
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
    await ensureAndroidChannel();
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound,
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
    await ensureAndroidChannel();
    const id = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound,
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
  hasPermissions,
  requestPermissions,
  scheduleDailyReminder,
  scheduleDelayedNotification,
  cancelReminder,
  cancelReminders,
  cancelAllReminders,
  getAllScheduledReminders,
  formatReminderTime,
};

export default NotificationService;