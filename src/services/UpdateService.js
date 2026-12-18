import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';
import Notifee, { NotifeeEnums, isNotifeeAvailable } from './SafeNotifee';
import Notifications from './SafeNotifications';

const NOTIFIED_VERSION_KEY = '@medreminder:notified_update_version';
const UPDATE_CHANNEL_ID = 'medreminder-updates';

/**
 * UpdateService — Lightweight, offline-safe update checker for standalone APKs
 * before Play Store launch.
 *
 * How to publish a new update notification anytime:
 * Host a tiny JSON file (e.g. on GitHub Raw / Gist / Cloudflare Pages):
 *   {
 *     "latestVersion": "1.0.2",
 *     "downloadUrl": "https://expo.dev/accounts/.../builds/...",
 *     "notes": "تحسينات في المنبه والمساعد الذكي"
 *   }
 * Set `expo.extra.updateManifestUrl` in `app.json` to that raw JSON URL.
 * When no custom JSON URL is configured yet, users can still tap "Check for
 * updates" in Settings to open the Expo builds page directly.
 */

export function getCurrentAppVersion() {
  return Constants.expoConfig?.version || '1.0.1';
}

export function getExpoBuildsUrl() {
  return (
    Constants.expoConfig?.extra?.expoBuildsUrl ||
    'https://mohamed224466.github.io/Nabd-AI/'
  );
}

export function getUpdateManifestUrl() {
  return Constants.expoConfig?.extra?.updateManifestUrl || '';
}

/** Semantic version comparison: returns 1 if a > b, -1 if a < b, 0 if equal. */
export function compareVersions(a, b) {
  const pa = String(a || '0')
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const pb = String(b || '0')
    .replace(/^v/i, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const da = pa[i] || 0;
    const db = pb[i] || 0;
    if (da > db) return 1;
    if (da < db) return -1;
  }
  return 0;
}

/**
 * Check remote update JSON if configured. Never throws; returns:
 * { status: 'update_available' | 'up_to_date' | 'unconfigured' | 'offline',
 *   currentVersion, latestVersion, downloadUrl, notes }
 */
export async function checkForAppUpdate() {
  const currentVersion = getCurrentAppVersion();
  const manifestUrl = getUpdateManifestUrl();

  if (!manifestUrl) {
    return {
      status: 'unconfigured',
      currentVersion,
      latestVersion: currentVersion,
      downloadUrl: getExpoBuildsUrl(),
      notes: '',
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const sep = manifestUrl.includes('?') ? '&' : '?';
    const res = await fetch(`${manifestUrl}${sep}t=${Date.now()}`, {
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        status: 'offline',
        currentVersion,
        latestVersion: currentVersion,
        downloadUrl: getExpoBuildsUrl(),
        notes: '',
      };
    }
    const data = await res.json();
    const latestVersion = String(
      data?.latestVersion || data?.version || currentVersion
    ).trim();
    const downloadUrl = String(data?.downloadUrl || getExpoBuildsUrl()).trim();
    const notes = String(data?.notes || '').trim();
    const hasUpdate = compareVersions(latestVersion, currentVersion) > 0;

    return {
      status: hasUpdate ? 'update_available' : 'up_to_date',
      currentVersion,
      latestVersion,
      downloadUrl,
      notes,
    };
  } catch {
    return {
      status: 'offline',
      currentVersion,
      latestVersion: currentVersion,
      downloadUrl: getExpoBuildsUrl(),
      notes: '',
    };
  } finally {
    clearTimeout(timer);
  }
}

export async function openUpdateDownload(url) {
  const target = url || getExpoBuildsUrl();
  try {
    await Linking.openURL(target);
  } catch (error) {
    console.warn('[UpdateService] openURL failed', error);
  }
}

/**
 * Send a local system notification once per new version when an update is detected.
 */
export async function notifyAppUpdateAvailable(updateInfo, { title, body }) {
  if (!updateInfo || updateInfo.status !== 'update_available') return false;
  const version = String(updateInfo.latestVersion || '').trim();
  if (!version) return false;

  try {
    const alreadyNotified = await AsyncStorage.getItem(NOTIFIED_VERSION_KEY);
    if (alreadyNotified === version) return false;

    const data = {
      type: 'app-update',
      latestVersion: version,
      downloadUrl: updateInfo.downloadUrl || getExpoBuildsUrl(),
    };

    if (Platform.OS === 'android' && isNotifeeAvailable()) {
      const { AndroidImportance } = NotifeeEnums;
      await Notifee.createChannel({
        id: UPDATE_CHANNEL_ID,
        name: 'App Updates',
        importance: AndroidImportance.DEFAULT,
      });
      await Notifee.displayNotification({
        id: `app-update-${version}`,
        title,
        body,
        data,
        android: {
          channelId: UPDATE_CHANNEL_ID,
          pressAction: { id: 'default', launchActivity: 'default' },
          autoCancel: true,
        },
      });
    } else if (typeof Notifications.scheduleNotificationAsync === 'function') {
      await Notifications.scheduleNotificationAsync({
        content: { title, body, data },
        trigger: null,
      });
    }

    await AsyncStorage.setItem(NOTIFIED_VERSION_KEY, version);
    return true;
  } catch (error) {
    console.warn('[UpdateService] notifyAppUpdateAvailable failed', error);
    return false;
  }
}

export default {
  getCurrentAppVersion,
  getExpoBuildsUrl,
  getUpdateManifestUrl,
  compareVersions,
  checkForAppUpdate,
  openUpdateDownload,
  notifyAppUpdateAvailable,
};
