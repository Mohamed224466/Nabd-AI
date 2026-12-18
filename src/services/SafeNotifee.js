import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';

/**
 * SafeNotifee — lazy-loading wrapper around @notifee/react-native.
 *
 * Notifee requires native Android/iOS bindings not present in Expo Go.
 * Inside Expo Go (or on web), this module serves safe no-op fallbacks and
 * constants so the app never crashes during UI preview. On standalone /
 * development Android builds, it lazily requires the real @notifee/react-native.
 */

const IS_EXPO_GO = isRunningInExpoGo();
const IS_NATIVE_ANDROID = Platform.OS === 'android' && !IS_EXPO_GO;

let cachedModule;

function loadNotifeeModule() {
  if (cachedModule !== undefined) return cachedModule;
  cachedModule = null;
  if (IS_NATIVE_ANDROID) {
    try {
      cachedModule = require('@notifee/react-native');
    } catch (error) {
      console.warn('[SafeNotifee] @notifee/react-native failed to load', error);
    }
  }
  return cachedModule;
}

export function isNotifeeAvailable() {
  const mod = loadNotifeeModule();
  return Boolean(mod && mod.default);
}

const FALLBACK_ENUMS = {
  AndroidImportance: { DEFAULT: 3, HIGH: 4, LOW: 2, MIN: 1, NONE: 0 },
  AndroidCategory: { ALARM: 'alarm', REMINDER: 'reminder' },
  AndroidVisibility: { PRIVATE: 0, PUBLIC: 1, SECRET: -1 },
  TriggerType: { TIMESTAMP: 0, INTERVAL: 1 },
  AlarmType: {
    SET: 0,
    SET_AND_ALLOW_WHILE_IDLE: 1,
    SET_EXACT: 2,
    SET_EXACT_AND_ALLOW_WHILE_IDLE: 3,
    SET_ALARM_CLOCK: 4,
  },
  RepeatFrequency: { NONE: -1, HOURLY: 0, DAILY: 1, WEEKLY: 2 },
  EventType: {
    UNKNOWN: -1,
    DISMISSED: 0,
    PRESS: 1,
    ACTION_PRESS: 2,
    DELIVERED: 3,
    APP_BLOCKED: 4,
    CHANNEL_BLOCKED: 5,
    CHANNEL_GROUP_BLOCKED: 6,
    TRIGGER_NOTIFICATION_CREATED: 7,
  },
  AuthorizationStatus: { NOT_DETERMINED: -1, DENIED: 0, AUTHORIZED: 1, PROVISIONAL: 2 },
};

const notifeeFallback = {
  createChannel: async (ch) => ch?.id || 'fallback-channel',
  createTriggerNotification: async (notification) =>
    notification?.id || `mock-notifee-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  displayNotification: async (notification) =>
    notification?.id || `mock-notifee-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  cancelNotification: async () => {},
  cancelTriggerNotification: async () => {},
  cancelDisplayedNotification: async () => {},
  cancelDisplayedNotifications: async () => {},
  cancelAllNotifications: async () => {},
  getTriggerNotificationIds: async () => [],
  getTriggerNotifications: async () => [],
  getDisplayedNotifications: async () => [],
  getInitialNotification: async () => null,
  onForegroundEvent: () => () => {},
  onBackgroundEvent: () => {},
  requestPermission: async () => ({ authorizationStatus: 1 }),
  getNotificationSettings: async () => ({
    authorizationStatus: 1,
    android: { alarm: 1 },
  }),
  openAlarmPermissionSettings: async () => {},
  openBatteryOptimizationSettings: async () => {},
  isBatteryOptimizationEnabled: async () => false,
};

export const NotifeeEnums = new Proxy(FALLBACK_ENUMS, {
  get(target, prop) {
    const mod = loadNotifeeModule();
    if (mod && prop in mod) return mod[prop];
    return target[prop];
  },
});

const SafeNotifee = new Proxy(
  {},
  {
    get(_target, prop) {
      const mod = loadNotifeeModule();
      const api = mod?.default;
      if (api && prop in api) {
        const val = api[prop];
        return typeof val === 'function' ? val.bind(api) : val;
      }
      return notifeeFallback[prop];
    },
  }
);

export default SafeNotifee;
