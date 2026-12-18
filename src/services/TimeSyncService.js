import {
  getActiveMedications,
  readJSON,
  saveMedication,
  StorageKeys,
  writeJSON,
} from './StorageService';
import {
  hasPermissions,
  scheduleMedicationReminders,
} from './NotificationService';

/**
 * TimeSyncService — 100% local DST (Summer/Winter) & timezone drift guard.
 *
 * When a device switches between Daylight Saving Time (e.g. Egypt summer/winter
 * +1h / -1h) or changes timezone, previously scheduled OS daily triggers can
 * shift by an hour. This service compares the device's current local timezone
 * offset against the last saved one on launch & foreground resume, and
 * automatically reschedules every active medication to its exact local time.
 */

export function getCurrentTimezoneSnapshot() {
  const now = new Date();
  let timeZone = 'local';
  try {
    timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'local';
  } catch {
    timeZone = 'local';
  }
  return {
    offsetMinutes: now.getTimezoneOffset(),
    timeZone,
    checkedAt: now.toISOString(),
  };
}

/**
 * Cancel and re-schedule all daily reminders for every active medication
 * using the current local clock / timezone.
 */
export async function rescheduleAllActiveMedications(t) {
  const granted = await hasPermissions();
  if (!granted) return 0;

  const meds = await getActiveMedications();
  let rescheduledCount = 0;

  for (const med of meds) {
    if (med.reminderEnabled === false) continue;
    const newIds = await scheduleMedicationReminders(med, t);
    await saveMedication({ ...med, notificationIds: newIds });
    rescheduledCount += 1;
  }

  return rescheduledCount;
}

/**
 * Compare current local timezone/DST offset with the last recorded snapshot.
 * - First run: stores current snapshot without touching schedules.
 * - Offset/timezone changed: reschedules all active medications and returns
 *   `{ changed: true, diffMinutes, rescheduledCount }`.
 */
export async function checkAndSyncTimezoneChange(t) {
  try {
    const current = getCurrentTimezoneSnapshot();
    const previous = await readJSON(StorageKeys.lastTimezone, null);

    if (!previous || typeof previous.offsetMinutes !== 'number') {
      await writeJSON(StorageKeys.lastTimezone, current);
      return { changed: false, diffMinutes: 0, rescheduledCount: 0 };
    }

    const offsetChanged = previous.offsetMinutes !== current.offsetMinutes;
    const zoneChanged = previous.timeZone && current.timeZone && previous.timeZone !== current.timeZone;

    if (!offsetChanged && !zoneChanged) {
      return { changed: false, diffMinutes: 0, rescheduledCount: 0 };
    }

    const diffMinutes = previous.offsetMinutes - current.offsetMinutes;
    const rescheduledCount = await rescheduleAllActiveMedications(t);
    await writeJSON(StorageKeys.lastTimezone, current);

    return {
      changed: true,
      diffMinutes,
      rescheduledCount,
      previousOffset: previous.offsetMinutes,
      currentOffset: current.offsetMinutes,
    };
  } catch (error) {
    console.warn('[TimeSyncService] checkAndSyncTimezoneChange failed', error);
    return { changed: false, diffMinutes: 0, rescheduledCount: 0 };
  }
}

export default {
  getCurrentTimezoneSnapshot,
  rescheduleAllActiveMedications,
  checkAndSyncTimezoneChange,
};
