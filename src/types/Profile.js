/**
 * Data model: Profile
 *
 * A profile represents one family member. Every medication belongs to exactly
 * one profile, which is what makes multi-patient support possible on a single
 * device without any account or server.
 *
 * @typedef {Object} Profile
 * @property {string} id        - unique id; the default profile uses a fixed id
 * @property {string} name      - display name, e.g. "أمي"
 * @property {boolean} isDefault - true for exactly one profile at all times
 * @property {string} color     - accent key from Colors.profileAccents
 */

/** Fixed id so the default profile can never be duplicated or orphaned. */
export const DEFAULT_PROFILE_ID = 'default';

/** Accent keys offered when creating a profile; index-picked for variety. */
export const PROFILE_COLORS = [
  'purple',
  'blue',
  'teal',
  'green',
  'amber',
  'pink',
];

function generateId() {
  return `profile_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Coerce anything read from storage into a valid Profile. */
export function normalizeProfile(raw, index = 0) {
  const name = typeof raw?.name === 'string' ? raw.name.trim() : '';
  const parsedAge = raw?.age != null && raw?.age !== '' ? parseInt(String(raw.age), 10) : null;
  const age = Number.isFinite(parsedAge) && parsedAge > 0 && parsedAge < 130 ? parsedAge : null;
  return {
    id: typeof raw?.id === 'string' && raw.id ? raw.id : generateId(),
    name: name || (raw?.isDefault ? 'Profile' : 'Profile'),
    age,
    isDefault: raw?.isDefault === true || raw?.id === DEFAULT_PROFILE_ID,
    color: PROFILE_COLORS.includes(raw?.color) ? raw.color : PROFILE_COLORS[index % PROFILE_COLORS.length],
  };
}

/**
 * The default profile. Always present, never deletable, used as the
 * fallback owner for medications that predate the profile feature.
 */
export function createDefaultProfile(name = 'Profile', age = null) {
  return normalizeProfile({ id: DEFAULT_PROFILE_ID, name, age, isDefault: true, color: PROFILE_COLORS[0] }, 0);
}

/** `colorIndex` is the caller's profile count; 1 avoids the default's index-0 color. */
export function createProfile(name, colorIndex = 1, age = null) {
  return normalizeProfile({ id: generateId(), name, age, isDefault: false }, colorIndex);
}
