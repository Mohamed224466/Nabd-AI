import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

/**
 * SafeStorage — Platform-aware persistence layer.
 *
 * - On Android / iOS: uses real AsyncStorage (permanent on-device persistence).
 * - On Web (GitHub Pages live demo): uses ephemeral sessionStorage (with an
 *   in-memory fallback) so demo data works smoothly during the visit and is
 *   automatically forgotten as soon as the user leaves or closes the tab.
 */
const IS_WEB = Platform.OS === 'web';
const memoryStore = new Map();

if (IS_WEB && typeof window !== 'undefined') {
  try {
    // Clean up any legacy keys persisted in localStorage from earlier web visits.
    const toRemove = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && (k.includes('medreminder') || k.includes('nabd'))) {
        toRemove.push(k);
      }
    }
    toRemove.forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // Ignore storage access restrictions
  }
}

const webSessionStorage = {
  async getItem(key) {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        return window.sessionStorage.getItem(key);
      }
    } catch {
      // Fall through to in-memory store
    }
    return memoryStore.has(key) ? memoryStore.get(key) : null;
  },

  async setItem(key, value) {
    const str = String(value);
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem(key, str);
        return;
      }
    } catch {
      // Fall through to in-memory store
    }
    memoryStore.set(key, str);
  },

  async removeItem(key) {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem(key);
        return;
      }
    } catch {
      // Fall through to in-memory store
    }
    memoryStore.delete(key);
  },

  async clear() {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.clear();
      }
    } catch {
      // Ignore
    }
    memoryStore.clear();
  },
};

export default IS_WEB ? webSessionStorage : AsyncStorage;
