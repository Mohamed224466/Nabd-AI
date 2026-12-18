/**
 * Data model: LabTest
 * A lab / clinical test result archived for reference.
 *
 * @typedef {Object} LabTest
 * @property {string} id            - unique id
 * @property {string} name          - test name (e.g. "تحليل دم شامل CBC")
 * @property {string} [category]    - grouping (e.g. "دم", "بول", "كيمياء حيوية")
 * @property {string} [result]      - raw result value
 * @property {string} [unit]        - unit if any
 * @property {string} [referenceRange] - expected normal range
 * @property {'normal'|'elevated'|'critical'|'unknown'} level - flagged classification
 * @property {string} [lab]         - lab / clinic name
 * @property {string} testedAt      - ISO date of the test
 * @property {string} [notes]       - doctor/lab notes
 * @property {string[]} attachments - file uris (lab report photos/pdf)
 * @property {string} createdAt     - ISO datetime when recorded
 */

export const LAB_CATEGORIES = ['دم', 'بول', 'كيمياء حيوية', 'هرمونات', 'أشعة', 'أخرى'];

export const LAB_LEVELS = {
  NORMAL: 'normal',
  ELEVATED: 'elevated',
  CRITICAL: 'critical',
  UNKNOWN: 'unknown',
};

import { DEFAULT_PROFILE_ID } from './Profile';

/** Create a LabTest entry. */
export function createLabTest(partial = {}) {
  return {
    id: partial.id || `lab_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    name: partial.name || '',
    category: partial.category || 'دم',
    result: partial.result || '',
    unit: partial.unit || '',
    referenceRange: partial.referenceRange || '',
    level: partial.level || LAB_LEVELS.UNKNOWN,
    lab: partial.lab || '',
    testedAt: partial.testedAt || new Date().toISOString().slice(0, 10),
    notes: partial.notes || '',
    attachments: partial.attachments || [],
    profileId: partial.profileId || DEFAULT_PROFILE_ID,
    createdAt: partial.createdAt || new Date().toISOString(),
  };
}