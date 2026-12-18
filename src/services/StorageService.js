import AsyncStorage from '@react-native-async-storage/async-storage';
import { createDoseLog, DOSE_STATUSES } from '../types/DoseLog';
import {
  MEDICATION_STATUSES,
  getMedicationDoseTimes,
  parseTimeToMinutes,
  todayDateString,
} from '../types/Medication';
import {
  DEFAULT_PROFILE_ID,
  createDefaultProfile,
  createProfile,
  normalizeProfile,
} from '../types/Profile';
import {
  DEFAULT_ALARM_SOUND_ID,
  isCustomSoundId,
  isValidAlarmSoundId,
} from '../constants/AlarmSounds';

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
  // The chosen alarm tone lives under its own top-level key rather than inside
  // `settings` because NotificationService reads it on cold start, before the
  // settings blob has necessarily been hydrated by the React tree.
  userAlarmSound: '@user_alarm_sound',
  customSounds: '@medreminder_custom_sounds',
  profiles: '@medreminder_profiles',
  hasCompletedOnboarding: '@has_completed_onboarding',
  alarmPermissionsPrompted: '@medreminder_alarm_perms_prompted',
  lastTimezone: '@medreminder_last_timezone',
  geminiApiKey: '@medreminder_gemini_api_key',
  chatHistory: '@medreminder_chat_history',
  aiMemory: '@medreminder_ai_memory',
  aiDialect: '@medreminder_ai_dialect',
  doctorNotes: '@medreminder_doctor_notes',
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
  const stored = await readJSON(StorageKeys.medications, []);
  if (!Array.isArray(stored)) return [];

  // Backfill owner for pre-profiles records; writes here so it settles to a
  // cheap no-op on later reads.
  let changed = false;
  const list = stored.map((med) => {
    if (med && !med.profileId) {
      changed = true;
      return { ...med, profileId: DEFAULT_PROFILE_ID };
    }
    return med;
  });
  if (changed) await writeJSON(StorageKeys.medications, list);
  return list;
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
    const doseTimes = getMedicationDoseTimes(med);
    const needsTimes = !Array.isArray(med.doseTimes) || med.doseTimes.length === 0;
    const needsReset = !med.archived && med.statusDate !== today;
    if (!needsTimes && !needsReset) return med;
    changed = true;
    return {
      ...med,
      doseTime: doseTimes[0],
      doseTimes,
      ...(needsReset
        ? { status: MEDICATION_STATUSES.ACTIVE, doseStatuses: {}, statusDate: today }
        : {}),
    };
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

/** Mark today's dose (optionally a specific "HH:mm" slot) as taken and append a DoseLog. */
export async function markDoseTaken(medicationId, doseTime = null) {
  try {
    const med = await getMedicationById(medicationId);
    if (!med) return null;
    const today = todayDateString();
    const times = getMedicationDoseTimes(med);
    const prevStatuses = med.statusDate === today && med.doseStatuses ? { ...med.doseStatuses } : {};
    const targetTime = doseTime && times.includes(doseTime) ? doseTime : times[0];
    prevStatuses[targetTime] = MEDICATION_STATUSES.TAKEN;
    const allTaken = times.every((t) => prevStatuses[t] === MEDICATION_STATUSES.TAKEN);
    const updated = {
      ...med,
      doseTimes: times,
      doseStatuses: prevStatuses,
      status: allTaken ? MEDICATION_STATUSES.TAKEN : MEDICATION_STATUSES.ACTIVE,
      statusDate: today,
    };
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

/** Mark today's dose (optionally a specific "HH:mm" slot) as snoozed. */
export async function snoozeDose(medicationId, minutes, doseTime = null) {
  try {
    const med = await getMedicationById(medicationId);
    if (!med) return null;
    const today = todayDateString();
    const times = getMedicationDoseTimes(med);
    const prevStatuses = med.statusDate === today && med.doseStatuses ? { ...med.doseStatuses } : {};
    const targetTime = doseTime && times.includes(doseTime) ? doseTime : times[0];
    prevStatuses[targetTime] = MEDICATION_STATUSES.SNOOZED;
    const updated = {
      ...med,
      doseTimes: times,
      doseStatuses: prevStatuses,
      status: times.length <= 1 ? MEDICATION_STATUSES.SNOOZED : med.status,
      statusDate: today,
    };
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

/* ----------------------------- Alarm sound -------------------------------- */

/**
 * The tone id the user picked, or the default when unset/unrecognised.
 * Kept as a plain string so a stale id from a removed tone can never throw.
 */
export async function getAlarmSoundPref() {
  const raw = await getItem(StorageKeys.userAlarmSound);
  if (isValidAlarmSoundId(raw)) return raw;
  // A custom id is only honoured while its file is still registered.
  if (isCustomSoundId(raw) && (await getCustomSounds()).some((s) => s.id === raw)) return raw;
  return DEFAULT_ALARM_SOUND_ID;
}

/** Persist the user's tone choice. Ignores unknown ids. */
export async function setAlarmSoundPref(soundId) {
  if (isCustomSoundId(soundId)) {
    if (!(await getCustomSounds()).some((s) => s.id === soundId)) return DEFAULT_ALARM_SOUND_ID;
    await setItem(StorageKeys.userAlarmSound, soundId);
    return soundId;
  }
  if (!isValidAlarmSoundId(soundId)) return DEFAULT_ALARM_SOUND_ID;
  await setItem(StorageKeys.userAlarmSound, soundId);
  return soundId;
}

/* ----------------------------- Custom sounds ------------------------------ */

export async function getCustomSounds() {
  const list = await readJSON(StorageKeys.customSounds, []);
  return Array.isArray(list) ? list.filter((s) => s && s.id && s.uri) : [];
}

export async function addCustomSound(sound) {
  if (!sound?.id || !sound?.uri) return null;
  const list = await getCustomSounds();
  list.push({ id: sound.id, name: sound.name || sound.id, uri: sound.uri });
  await writeJSON(StorageKeys.customSounds, list);
  return list[list.length - 1];
}

export async function deleteCustomSound(id) {
  const list = await getCustomSounds();
  const remaining = list.filter((s) => s.id !== id);
  if (remaining.length === list.length) return false;
  await writeJSON(StorageKeys.customSounds, remaining);
  return true;
}

/* -------------------------------- Profiles -------------------------------- */

export async function getProfiles() {
  const list = await readJSON(StorageKeys.profiles, []);
  const valid = Array.isArray(list) ? list.map(normalizeProfile) : [];
  const hasDefault = valid.some((p) => p.isDefault);
  const result = hasDefault ? valid : [createDefaultProfile(), ...valid];
  if (!hasDefault) await writeJSON(StorageKeys.profiles, result);
  return result;
}

export async function getDefaultProfile() {
  const profiles = await getProfiles();
  return profiles.find((p) => p.isDefault) || profiles[0];
}

/** Create a profile from a name string or Profile object. Blank names are rejected. */
export async function saveProfile(nameOrProfile) {
  const isObj = nameOrProfile && typeof nameOrProfile === 'object';
  const rawName = isObj ? nameOrProfile.name : nameOrProfile;
  const trimmed = String(rawName || '').trim();
  if (!trimmed) return null;
  const profiles = await getProfiles();
  const profile = isObj
    ? normalizeProfile({ ...nameOrProfile, name: trimmed, isDefault: false }, profiles.length)
    : createProfile(trimmed, profiles.length);
  profiles.push(profile);
  await writeJSON(StorageKeys.profiles, profiles);
  return profile;
}

export async function renameProfile(id, name, age = undefined) {
  const trimmed = String(name || '').trim();
  if (!id || !trimmed) return null;
  const profiles = await getProfiles();
  const target = profiles.find((p) => p.id === id);
  if (!target) return null;
  target.name = trimmed;
  if (age !== undefined) {
    const parsed = age != null && age !== '' ? parseInt(String(age), 10) : null;
    target.age = Number.isFinite(parsed) && parsed > 0 && parsed < 130 ? parsed : null;
  }
  await writeJSON(StorageKeys.profiles, profiles);
  return target;
}

/** Deleting a profile re-homes its medications on the default profile. */
export async function deleteProfile(id) {
  const profiles = await getProfiles();
  const target = profiles.find((p) => p.id === id);
  if (!target || target.isDefault) return false;

  await writeJSON(
    StorageKeys.profiles,
    profiles.filter((p) => p.id !== id)
  );

  const meds = await getMedications();
  const reassigned = meds.map((med) =>
    med.profileId === id ? { ...med, profileId: DEFAULT_PROFILE_ID } : med
  );
  if (reassigned.some((med, i) => med !== meds[i])) {
    await writeJSON(StorageKeys.medications, reassigned);
  }
  return true;
}

/* ------------------------------- Onboarding ------------------------------- */

export async function hasCompletedOnboarding() {
  return (await getItem(StorageKeys.hasCompletedOnboarding)) === 'true';
}

/** Persist the first profile name & optional age, then never show onboarding again. */
export async function completeOnboarding(profileName, age = null) {
  const trimmed = String(profileName || '').trim();
  if (trimmed) {
    const profiles = await getProfiles();
    const target = profiles.find((p) => p.isDefault);
    if (target) {
      target.name = trimmed;
      const parsed = age != null && age !== '' ? parseInt(String(age), 10) : null;
      if (Number.isFinite(parsed) && parsed > 0 && parsed < 130) {
        target.age = parsed;
      }
    }
    await writeJSON(StorageKeys.profiles, profiles);
  }
  await setItem(StorageKeys.hasCompletedOnboarding, 'true');
  return true;
}

export async function hasPromptedAlarmPermissions() {
  return (await getItem(StorageKeys.alarmPermissionsPrompted)) === 'true';
}

export async function markAlarmPermissionsPrompted() {
  await setItem(StorageKeys.alarmPermissionsPrompted, 'true');
  return true;
}

export async function getGeminiApiKey() {
  return (await getItem(StorageKeys.geminiApiKey)) || '';
}

export async function setGeminiApiKey(key) {
  const cleaned = String(key || '').trim();
  if (!cleaned) {
    await removeItem(StorageKeys.geminiApiKey);
    return '';
  }
  await setItem(StorageKeys.geminiApiKey, cleaned);
  return cleaned;
}

export async function getChatHistory() {
  const list = await readJSON(StorageKeys.chatHistory, []);
  return Array.isArray(list) ? list : [];
}

export async function saveChatHistory(messages = []) {
  const trimmed = Array.isArray(messages) ? messages.slice(-80) : [];
  await writeJSON(StorageKeys.chatHistory, trimmed);
  return trimmed;
}

export async function clearChatHistory() {
  await removeItem(StorageKeys.chatHistory);
}

export async function getAiMemory() {
  const list = await readJSON(StorageKeys.aiMemory, []);
  return Array.isArray(list) ? list : [];
}

export async function addAiMemoryFact(fact) {
  const cleaned = String(fact || '').trim();
  if (!cleaned) return null;
  const list = await getAiMemory();
  if (list.some((item) => item.toLowerCase() === cleaned.toLowerCase())) return cleaned;
  const updated = [...list, cleaned].slice(-50);
  await writeJSON(StorageKeys.aiMemory, updated);
  return cleaned;
}

export async function clearAiMemory() {
  await removeItem(StorageKeys.aiMemory);
}

export async function getAiDialect() {
  return (await getItem(StorageKeys.aiDialect)) || 'egyptian';
}

export async function setAiDialect(dialect) {
  const valid = ['egyptian', 'gulf', 'levantine', 'msa'];
  const next = valid.includes(dialect) ? dialect : 'egyptian';
  await setItem(StorageKeys.aiDialect, next);
  return next;
}

/* ------------------------------ Doctor Notes ----------------------------- */

export async function getDoctorNotes() {
  const list = await readJSON(StorageKeys.doctorNotes, []);
  return Array.isArray(list) ? list : [];
}

export async function saveDoctorNote(note) {
  const list = await getDoctorNotes();
  const entry = {
    id: note.id || `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    doctorName: String(note.doctorName || '').trim(),
    visitDate: note.visitDate || new Date().toISOString().slice(0, 10),
    content: String(note.content || '').trim(),
    profileId: note.profileId || DEFAULT_PROFILE_ID,
    createdAt: note.createdAt || new Date().toISOString(),
  };
  const idx = list.findIndex((item) => item.id === entry.id);
  if (idx >= 0) list[idx] = entry;
  else list.unshift(entry);
  await writeJSON(StorageKeys.doctorNotes, list);
  return entry;
}

export async function deleteDoctorNote(id) {
  const list = await getDoctorNotes();
  await writeJSON(
    StorageKeys.doctorNotes,
    list.filter((item) => item.id !== id)
  );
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
  getAlarmSoundPref,
  setAlarmSoundPref,
  getCustomSounds,
  addCustomSound,
  deleteCustomSound,
  getProfiles,
  getDefaultProfile,
  saveProfile,
  renameProfile,
  deleteProfile,
  hasCompletedOnboarding,
  completeOnboarding,
  hasPromptedAlarmPermissions,
  markAlarmPermissionsPrompted,
  getGeminiApiKey,
  setGeminiApiKey,
  getChatHistory,
  saveChatHistory,
  clearChatHistory,
  getAiMemory,
  addAiMemoryFact,
  clearAiMemory,
  getAiDialect,
  setAiDialect,
  getDoctorNotes,
  saveDoctorNote,
  deleteDoctorNote,
  clearAll,
};

export default StorageService;