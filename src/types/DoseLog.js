/**
 * Data model: DoseLog
 * Records whether a scheduled dose was taken, missed or skipped.
 *
 * @typedef {Object} DoseLog
 * @property {string} id            - unique id
 * @property {string} medicationId  - FK -> Medication.id
 * @property {string} scheduledTime - ISO datetime (when the dose was due)
 * @property {string|null} takenAt  - ISO datetime when user confirmed taking it (null = not taken yet)
 * @property {'pending'|'taken'|'missed'|'skipped'} status - current state
 * @property {string|null} note     - optional user note (e.g. reason for skipping)
 * @property {string} createdAt     - ISO datetime when the log was created
 */

export const DOSE_STATUSES = {
  PENDING: 'pending',
  TAKEN: 'taken',
  MISSED: 'missed',
  SKIPPED: 'skipped',
};

export const DOSE_STATUS_LABELS = {
  pending: 'في الانتظار',
  taken: 'تم تناوله',
  missed: 'تم تفويته',
  skipped: 'تم تخطيه',
};

/** Create a DoseLog entry. */
export function createDoseLog({ medicationId, scheduledTime, status = DOSE_STATUSES.PENDING, note = null } = {}) {
  return {
    id: `dose_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    medicationId,
    scheduledTime,
    takenAt: status === DOSE_STATUSES.TAKEN ? new Date().toISOString() : null,
    status,
    note,
    createdAt: new Date().toISOString(),
  };
}