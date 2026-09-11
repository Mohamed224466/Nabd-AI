import AsyncStorage from '@react-native-async-storage/async-storage';
import { createDoseLog, DOSE_STATUSES } from '../types/DoseLog';
import { MEDICATION_STATUSES, parseTimeToMinutes, todayDateString } from '../types/Medication';

/**
 * StorageService — thin typed wrapper around AsyncStorage.
 * All persistence for the app flows through this module so keys stay in one place.
 */

export const StorageKeys = {
  medications: 'medreminder.medications',
  doseLogs: 'medreminder.doseLogs',
  vitals: 'medreminder.vitals',
  labTests: 'medreminder.labTests',
  settings: 'medreminder.settings',
};

const NAMESPACE = 'medreminder';

export async function getItem(key) {
  try {
    return await AsyncStorage.getItem(key);
  } catch (error) {
    console.warn(`[StorageService] getItem failed for "${key}"`, error);
    return null;
  }
}

export async function setItem(key, value) {
  try {
    await AsyncStorage.setItem(key, value);
  } catch (error) {
    console.warn(`[StorageService] setItem failed for "${key}"`, error);
  }
}

export async function removeItem(key) {
  try {
    await AsyncStorage.removeItem(key);
  } catch (error) {
    console.warn(`[StorageService] removeItem failed for "${key}"`, error);
  }
}

/**
 * Read a JSON value. Never throws — returns `fallback` on missing/corrupt data.
 */
export async function readJSON(key, fallback = null) {
  const raw = await getItem(key);
  if (raw == null) return fallback;
  try {
    return JSON.parse(raw);
  } catch (error) {
    console.warn(`[StorageService] readJSON parse error for "${key}"`, error);
    return fallback;
  }
}

/**
 * Write a JSON value. Never throws.
 */
export async function writeJSON(key, value) {
  await setItem(key, JSON.stringify(value));
}

/* ------------------------------ Medications ------------------------------ */

export async function getMedications() {
  const list = await readJSON(StorageKeys.medications, []);
  return Array.isArray(list) ? list : [];
}

export async function saveMedication(medication) {
  const list = await getMedications();
  const index = list.findIndex((m) => m.id === medication.id);
  if (index >= 0) list[index] = medication;
  else list.push(medication);
  await writeJSON(StorageKeys.medications, list);
  return medication;
}

export async function deleteMedication(id) {
  const list = await getMedications();
  await writeJSON(
    StorageKeys.medications,
    list.filter((m) => m.id !== id)
  );
}

export async function getActiveMedications() {
  const list = await getMedications();
  return list.filter((m) => !m.archived);
}

export async function getMedicationById(id) {
  if (!id) return null;
  const list = await getMedications();
  return list.find((m) => m.id === id) || null;
}

export async function updateMedication(id, patch) {
  const med = await getMedicationById(id);
  if (!med) return null;
  const updated = { ...med, ...patch };
  await saveMedication(updated);
  return updated;
}

/* ------------------------------- Today -------------------------------- */

/**
 * Active medications with daily status reset, sorted by doseTime ascending.
 * Any medication whose statusDate is not today is reset to 'active'
 * (yesterday's taken/snoozed state must not leak into the new day).
 */
export async function getTodayMeds() {
  const list = await getMedications();
  const today = todayDateString();
  let changed = false;
  const refreshed = list.map((med) => {
    if (med.archived || med.statusDate === today) return med;
    changed = true;
    return { ...med, status: MEDICATION_STATUSES.ACTIVE, statusDate: today };
  });
  if (changed) await writeJSON(StorageKeys.medications, refreshed);
  return refreshed
    .filter((med) => !med.archived)
    .sort((a, b) => parseTimeToMinutes(a.doseTime) - parseTimeToMinutes(b.doseTime));
}

/* -------------------------------- DoseLogs ------------------------------- */

export async function getDoseLogs() {
  const list = await readJSON(StorageKeys.doseLogs, []);
  return Array.isArray(list) ? list : [];
}

export async function saveDoseLog(log) {
  const list = await getDoseLogs();
  const index = list.findIndex((l) => l.id === log.id);
  if (index >= 0) list[index] = log;
  else list.push(log);
  await writeJSON(StorageKeys.doseLogs, list);
  return log;
}

export async function getDoseLogsForMedication(medicationId) {
  const list = await getDoseLogs();
  return list.filter((l) => l.medicationId === medicationId);
}

/** Mark today's dose as taken, persist status and append a DoseLog entry. */
export async function markDoseTaken(medicationId) {
  try {
    const med = await getMedicationById(medicationId);
    if (!med) return null;
    const updated = { ...med, status: MEDICATION_STATUSES.TAKEN, statusDate: todayDateString() };
    await saveMedication(updated);
    await saveDoseLog(
      createDoseLog({
        medicationId,
        scheduledTime: new Date().toISOString(),
        status: DOSE_STATUSES.TAKEN,
      })
    );
    return updated;
  } catch (error) {
    console.warn('[StorageService] markDoseTaken failed', error);
    return null;
  }
}

/** Mark today's dose as snoozed (informational minutes param for the caller). */
export async function snoozeDose(medicationId, minutes) {
  try {
    const med = await getMedicationById(medicationId);
    if (!med) return null;
    const updated = { ...med, status: MEDICATION_STATUSES.SNOOZED, statusDate: todayDateString() };
    await saveMedication(updated);
    return updated;
  } catch (error) {
    console.warn('[StorageService] snoozeDose failed', error);
    return null;
  }
}

/* --------------------------------- Vitals -------------------------------- */

export async function getVitals() {
  const list = await readJSON(StorageKeys.vitals, []);
  return Array.isArray(list) ? list : [];
}

export async function saveVitalReading(reading) {
  const list = await getVitals();
  const index = list.findIndex((v) => v.id === reading.id);
  if (index >= 0) list[index] = reading;
  else list.push(reading);
  await writeJSON(StorageKeys.vitals, list);
  return reading;
}

export async function deleteVitalReading(id) {
  const list = await getVitals();
  await writeJSON(
    StorageKeys.vitals,
    list.filter((v) => v.id !== id)
  );
}

/* -------------------------------- LabTests ------------------------------- */

export async function getLabTests() {
  const list = await readJSON(StorageKeys.labTests, []);
  return Array.isArray(list) ? list : [];
}

export async function saveLabTest(test) {
  const list = await getLabTests();
  const index = list.findIndex((t) => t.id === test.id);
  if (index >= 0) list[index] = test;
  else list.push(test);
  await writeJSON(StorageKeys.labTests, list);
  return test;
}

export async function deleteLabTest(id) {
  const list = await getLabTests();
  await writeJSON(
    StorageKeys.labTests,
    list.filter((t) => t.id !== id)
  );
}

/* -------------------------------- Settings ------------------------------- */

export async function getSettings() {
  return readJSON(StorageKeys.settings, {});
}

export async function saveSettings(patch) {
  const current = await getSettings();
  const next = { ...current, ...patch };
  await writeJSON(StorageKeys.settings, next);
  return next;
}

/* --------------------------------- Debug --------------------------------- */

/** Wipe every key managed by this app. Useful for dev / "reset app data". */
export async function clearAll() {
  await Promise.all(
    Object.values(StorageKeys).map((key) => removeItem(key))
  );
}

const StorageService = {
  StorageKeys,
  getItem,
  setItem,
  removeItem,
  readJSON,
  writeJSON,
  getMedications,
  saveMedication,
  deleteMedication,
  getActiveMedications,
  getMedicationById,
  updateMedication,
  getTodayMeds,
  getDoseLogs,
  saveDoseLog,
  getDoseLogsForMedication,
  markDoseTaken,
  snoozeDose,
  getVitals,
  saveVitalReading,
  deleteVitalReading,
  getLabTests,
  saveLabTest,
  deleteLabTest,
  getSettings,
  saveSettings,
  clearAll,
};

export default StorageService;