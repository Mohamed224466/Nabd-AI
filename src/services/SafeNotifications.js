import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';

/**
 * SafeNotifications — single indirection point for expo-notifications.
 *
 * Importing 'expo-notifications' evaluates native module bindings at module
 * scope (e.g. ExpoTopicSubscriptionModule). Expo Go's Android binary stripped
 * those bindings in SDK 53+, so the import itself crashes in Expo Go. This
 * module never evaluates expo-notifications there — it serves safe in-memory
 * mocks instead, and lazily requires the real module only outside Expo Go
 * (standalone APK / development build), where native modules exist.
 */
const IS_EXPO_GO = isRunningInExpoGo();
const IS_WEB = Platform.OS === 'web';

let nativeNotifications;

function loadNative() {
  if (nativeNotifications !== undefined) return nativeNotifications;
  nativeNotifications = null;
  if (!IS_EXPO_GO && !IS_WEB) {
    try {
      nativeNotifications = require('expo-notifications');
    } catch (error) {
      console.warn('[SafeNotifications] expo-notifications failed to load', error);
    }
  }
  return nativeNotifications;
}

function mockNotificationId() {
  return `expo-go-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

const expoGoFallback = {
  setNotificationHandler: () => {},
  setNotificationChannelAsync: async () => null,
  AndroidImportance: { MAX: 7, HIGH: 6, DEFAULT: 5 },
  AndroidAudioUsage: { ALARM: 4, NOTIFICATION: 5, MEDIA: 1 },
  AndroidAudioContentType: { SONIFICATION: 4, MUSIC: 2, SPEECH: 1 },
  AndroidNotificationVisibility: { PUBLIC: 1, PRIVATE: 2, SECRET: 3, UNKNOWN: 0 },
  IosAuthorizationStatus: { PROVISIONAL: 1 },
  scheduleNotificationAsync: async (request) => {
    const { title, body } = request?.content ?? {};
    console.log(
      `[SafeNotifications] Expo Go mock — no real notification scheduled: "${title ?? ''}"${body ? ` (${body})` : ''}`
    );
    return mockNotificationId();
  },
  cancelScheduledNotificationAsync: async () => {},
  cancelAllScheduledNotificationsAsync: async () => {},
  dismissNotificationAsync: async () => {},
  dismissAllNotificationsAsync: async () => {},
  getAllScheduledNotificationsAsync: async () => [],
  requestPermissionsAsync: async () => ({ granted: true }),
  getPermissionsAsync: async () => ({ granted: true }),
  addNotificationReceivedListener: () => ({ remove: () => {} }),
  addNotificationResponseReceivedListener: () => ({ remove: () => {} }),
  getLastNotificationResponseAsync: async () => null,
  SchedulableTriggerInputTypes: { TIME_INTERVAL: 'timeInterval', DAILY: 'daily' },
};

export default new Proxy(
  {},
  {
    get(_target, prop) {
      const native = loadNative();
      if (native && prop in native) return native[prop];
      return expoGoFallback[prop];
    },
  }
);