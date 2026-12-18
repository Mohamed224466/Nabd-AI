/**
 * Data model: VitalReading
 * One measurement for a single vital type.
 *
 * @typedef {Object} VitalReading
 * @property {string} id        - unique id
 * @property {'bloodPressure'|'heartRate'|'temperature'|'bloodGlucose'|'weight'|'spo2'|'respiratoryRate'} type - vital kind
 * @property {Object} value     - type-specific value payload
 * @property {number} value.systolic      - blood pressure (mmHg)
 * @property {number} value.diastolic     - blood pressure (mmHg)
 * @property {number} value.bpm           - heart rate (beats/min)
 * @property {number} value.celsius       - temperature
 * @property {number} value.mgdl          - blood glucose (mg/dL)
 * @property {number} value.kg            - weight
 * @property {number} value.percent       - SpO2
 * @property {number} value.breathsPerMin - respiratory rate
 * @property {string} unit    - display unit (e.g. "mmHg", "bpm", "°C", "mg/dL", "kg", "%")
 * @property {'normal'|'elevated'|'critical'} level - classification hint
 * @property {string} measuredAt - ISO datetime of measurement
 * @property {string} [notes]    - optional user note
 */

export const VITAL_TYPES = [
  { key: 'bloodPressure', label: 'ضغط الدم', unit: 'mmHg', icon: 'water-pump' },
  { key: 'heartRate', label: 'نبض القلب', unit: 'bpm', icon: 'heart-pulse' },
  { key: 'bloodGlucose', label: 'سكر الدم', unit: 'mg/dL', icon: 'water-percent' },
  { key: 'temperature', label: 'الحرارة', unit: '°C', icon: 'thermometer' },
  { key: 'weight', label: 'الوزن', unit: 'kg', icon: 'scale-bathroom' },
  { key: 'spo2', label: 'نسبة الأكسجين', unit: '%', icon: 'lungs' },
  { key: 'respiratoryRate', label: 'التنفس', unit: '/min', icon: 'pulse' },
];

import { DEFAULT_PROFILE_ID } from './Profile';

/** Create a VitalReading entry. */
export function createVitalReading(partial = {}) {
  return {
    id: partial.id || `vital_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    type: partial.type || 'bloodPressure',
    value: partial.value || {},
    unit: partial.unit || '',
    level: partial.level || 'normal',
    measuredAt: partial.measuredAt || new Date().toISOString(),
    notes: partial.notes || '',
    profileId: partial.profileId || DEFAULT_PROFILE_ID,
  };
}