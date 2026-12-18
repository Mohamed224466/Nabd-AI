/**
 * Data model: Medication
 *
 * @typedef {Object} Medication
 * @property {string} id                  - unique id (timestamp based)
 * @property {string} name                - medication name (required, Arabic/English free text)
 * @property {string} dosage              - dose quantity as free text ("قرص واحد", "5 مل")
 * @property {string} form                - dosage form from MEDICATION_FORMS
 * @property {string} doseTime            - scheduled alarm time "HH:mm" (24h)
 * @property {'before_meal'|'after_meal'|'with_meal'|'none'} foodRelation - relation to food
 * @property {string} mealTime            - derived meal time "HH:mm" ('' when foodRelation === 'none')
 * @property {number} waitAfterMins       - before_meal: minutes to wait after pill before eating
 * @property {number} mealDurationMins    - after_meal: allocated meal time in minutes
 * @property {number} mealExtendMins      - after_meal: extra minutes when patient clicks "لسه باكل"
 * @property {number} postMealWaitMins    - after_meal: wait after finishing meal before taking med
 * @property {'active'|'taken'|'snoozed'|'skipped'} status - today's dose state
 * @property {string} statusDate          - local date (yyyy-mm-dd) the status was set (daily reset)
 * @property {number|null} stockCount     - remaining pills for refill alert (null = not tracked)
 * @property {boolean} reminderEnabled    - whether a daily notification is scheduled
 * @property {string[]} notificationIds   - expo-notifications scheduled ids (daily trigger)
 * @property {string} color               - accent key from Colors.medAccents
 * @property {string} startDate           - local date yyyy-mm-dd
 * @property {string|null} endDate        - optional local date
 * @property {string} notes               - optional instructions
 * @property {boolean} archived           - hidden from Today when true
 * @property {string} createdAt           - ISO datetime
 * @property {string} profileId           - owning Profile id (defaults to the default profile)
 * @property {string|null} imageUri       - local photo of the medication (null when none)
 */

import { DEFAULT_PROFILE_ID } from './Profile';

export const MEDICATION_FORMS = ['أقراص', 'كبسولات', 'شراب', 'حقن', 'نقط', 'بودرة', 'بخاخ', 'مرهم', 'أخرى'];

export const FOOD_RELATIONS = [
  { key: 'before_meal', label: 'قبل الأكل' },
  { key: 'after_meal', label: 'بعد الأكل' },
  { key: 'with_meal', label: 'وسط الأكل' },
  { key: 'none', label: 'غير مرتبط بطعام' },
];

export const MEDICATION_STATUSES = {
  ACTIVE: 'active',
  TAKEN: 'taken',
  SNOOZED: 'snoozed',
  SKIPPED: 'skipped',
};

export const MEDICATION_STATUS_LABELS = {
  active: 'في الانتظار',
  taken: 'تم الأخذ',
  snoozed: 'مؤجل',
  skipped: 'تم التخطي',
};

/** "HH:mm" -> minutes since midnight (normalized 0–1439). */
export function parseTimeToMinutes(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return 0;
  const [rawH, rawM] = hhmm.split(':');
  const h = parseInt(rawH, 10) || 0;
  const m = parseInt(rawM, 10) || 0;
  return (((h % 24) * 60 + (m % 60)) + 1440) % 1440;
}

/** "HH:mm" -> { hour, minute }. */
export function parseTimeParts(hhmm) {
  const [h, m] = String(hhmm || '').split(':');
  return { hour: parseInt(h, 10) || 0, minute: parseInt(m, 10) || 0 };
}

/** minutes since midnight -> "HH:mm", always normalized to 0–1439. */
export function minutesToHHMM(minutes) {
  const total = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** Shift "HH:mm" by minutes (negative allowed; wraps around midnight). */
export function addMinutesToTime(hhmm, minutes) {
  return minutesToHHMM(parseTimeToMinutes(hhmm) + minutes);
}

/** Today's local date as yyyy-mm-dd. */
export function todayDateString(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Arabic label for a foodRelation key ('' when unknown). */
export function getFoodRelationLabel(key) {
  const found = FOOD_RELATIONS.find((rel) => rel.key === key);
  return found ? found.label : '';
}

export function deriveMealTime({ foodRelation, doseTime, waitAfterMins, mealDurationMins, postMealWaitMins }) {
  switch (foodRelation) {
    case 'before_meal':
      return addMinutesToTime(doseTime, waitAfterMins);
    case 'after_meal':
      return addMinutesToTime(doseTime, -(mealDurationMins + postMealWaitMins));
    case 'with_meal':
      return doseTime;
    default:
      return '';
  }
}

/** Normalize an array of "HH:mm" times: deduplicate and sort ascending. */
export function normalizeDoseTimes(times, fallbackTime = '08:00') {
  const raw = Array.isArray(times) && times.length > 0 ? times : [fallbackTime || '08:00'];
  const unique = Array.from(
    new Set(
      raw
        .filter((t) => typeof t === 'string' && /^\d{1,2}:\d{2}$/.test(t.trim()))
        .map((t) => minutesToHHMM(parseTimeToMinutes(t.trim())))
    )
  );
  if (unique.length === 0) return [minutesToHHMM(parseTimeToMinutes(fallbackTime || '08:00'))];
  return unique.sort((a, b) => parseTimeToMinutes(a) - parseTimeToMinutes(b));
}

/** Always returns a non-empty sorted array of "HH:mm" dose times for a medication. */
export function getMedicationDoseTimes(med) {
  if (!med) return ['08:00'];
  return normalizeDoseTimes(med.doseTimes, med.doseTime || '08:00');
}

/** Get the status of a specific dose slot ("HH:mm") on a medication. */
export function getDoseStatus(med, time) {
  if (!med) return MEDICATION_STATUSES.ACTIVE;
  if (med.doseStatuses && typeof med.doseStatuses === 'object' && time && med.doseStatuses[time]) {
    return med.doseStatuses[time];
  }
  const times = getMedicationDoseTimes(med);
  if (times.length <= 1) return med.status || MEDICATION_STATUSES.ACTIVE;
  return med.status === MEDICATION_STATUSES.TAKEN ? MEDICATION_STATUSES.TAKEN : MEDICATION_STATUSES.ACTIVE;
}

/** Create a full Medication object with sane defaults (derives mealTime automatically). */
export function createMedication(partial = {}) {
  const doseTimes = normalizeDoseTimes(partial.doseTimes, partial.doseTime || '08:00');
  const primaryTime = doseTimes[0];
  const base = {
    id: partial.id || `med_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: partial.name || '',
    dosage: partial.dosage || '',
    form: partial.form || MEDICATION_FORMS[0],
    doseTime: primaryTime,
    doseTimes,
    doseStatuses: partial.doseStatuses && typeof partial.doseStatuses === 'object' ? { ...partial.doseStatuses } : {},
    foodRelation: partial.foodRelation || 'none',
    waitAfterMins: partial.waitAfterMins ?? 30,
    mealDurationMins: partial.mealDurationMins ?? 25,
    mealExtendMins: partial.mealExtendMins ?? 10,
    postMealWaitMins: partial.postMealWaitMins ?? 15,
    status: partial.status || MEDICATION_STATUSES.ACTIVE,
    statusDate: partial.statusDate || todayDateString(),
    stockCount: partial.stockCount == null ? null : partial.stockCount,
    reminderEnabled: partial.reminderEnabled ?? true,
    notificationIds: partial.notificationIds || [],
    color: partial.color || 'purple',
    startDate: partial.startDate || todayDateString(),
    endDate: partial.endDate || null,
    notes: partial.notes || '',
    archived: partial.archived ?? false,
    createdAt: partial.createdAt || new Date().toISOString(),
    profileId: partial.profileId || DEFAULT_PROFILE_ID,
    imageUri: partial.imageUri || null,
  };
  base.mealTime = deriveMealTime(base);
  return base;
}