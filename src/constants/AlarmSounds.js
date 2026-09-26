/**
 * AlarmSounds — the catalogue of selectable medication-reminder alarm tones.
 *
 * Two things must stay in lockstep for every entry:
 *
 *  1. `file` — the asset bundled with the app and played by expo-audio for the
 *     in-app preview. Also the name handed to the `expo-notifications` config
 *     plugin, which copies it into `android/app/src/main/res/raw/` at prebuild.
 *  2. `resourceName` — the Android raw resource identifier the OS resolves on
 *     the notification channel. Android lowercases raw file names and forbids
 *     anything but `[a-z0-9_]`, so the resource is always the snake_case stem
 *     of the file (e.g. `calm_chime.wav` -> `"calm_chime"`).
 *
 * Every tone is procedurally synthesised (additive synthesis, no sampled or
 * third-party material), so the set is royalty-free by construction.
 *
 * Each tone also owns a dedicated notification channel. Android binds the sound
 * to the channel, not the notification, so a per-sound channel is the only way
 * to let the user switch the alarm sound without reinstalling the app.
 */

export const ALARM_CHANNEL_PREFIX = 'medreminder-alarm-';

/** The tone used when nothing has been chosen (or the stored id is unknown). */
export const DEFAULT_ALARM_SOUND_ID = 'calm_chime';

/** Channel id for a tone. Android channel ids are opaque and never surfaced. */
export function channelIdForSound(soundId) {
  return `${ALARM_CHANNEL_PREFIX}${soundId}`;
}

export const ALARM_SOUNDS = [
  {
    id: 'calm_chime',
    file: require('../../assets/sounds/calm_chime.wav'),
    resourceName: 'calm_chime',
    icon: 'weather-sunset-up',
    labelKey: 'sound.calmChime',
    descriptionKey: 'sound.calmChimeDesc',
  },
  {
    id: 'classic_digital',
    file: require('../../assets/sounds/classic_digital.wav'),
    resourceName: 'classic_digital',
    icon: 'timer-alert-outline',
    labelKey: 'sound.classicDigital',
    descriptionKey: 'sound.classicDigitalDesc',
  },
  {
    id: 'gentle_alert',
    file: require('../../assets/sounds/gentle_alert.wav'),
    resourceName: 'gentle_alert',
    icon: 'music-note-eighth',
    labelKey: 'sound.gentleAlert',
    descriptionKey: 'sound.gentleAlertDesc',
  },
  {
    id: 'radar_pulse',
    file: require('../../assets/sounds/radar_pulse.wav'),
    resourceName: 'radar_pulse',
    icon: 'radar',
    labelKey: 'sound.radarPulse',
    descriptionKey: 'sound.radarPulseDesc',
  },
  {
    id: 'soft_bells',
    file: require('../../assets/sounds/soft_bells.wav'),
    resourceName: 'soft_bells',
    icon: 'bell-ring-outline',
    labelKey: 'sound.softBells',
    descriptionKey: 'sound.softBellsDesc',
  },
].map((sound) => ({ ...sound, channelId: channelIdForSound(sound.id) }));

/** The original single-tone asset, still used by the in-app alarm screen chime. */
export const LEGACY_ALARM_ASSET = require('../../assets/sounds/alarm.wav');

export const CUSTOM_SOUND_PREFIX = 'custom_';

// Android channel ids accept only `[a-z0-9_.-]`, so custom tone ids are
// recognised by prefix rather than by catalogue membership, and the generator
// below keeps them inside that charset.
export function isCustomSoundId(soundId) {
  return typeof soundId === 'string' && soundId.startsWith(CUSTOM_SOUND_PREFIX);
}

export function createCustomSoundId(seed = Date.now()) {
  return `${CUSTOM_SOUND_PREFIX}${seed}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Look up a tone by id. Falls back to the default so a corrupt or removed
 * preference can never leave the alarm without a sound.
 */
export function getAlarmSound(soundId) {
  return (
    ALARM_SOUNDS.find((sound) => sound.id === soundId) ||
    ALARM_SOUNDS.find((sound) => sound.id === DEFAULT_ALARM_SOUND_ID)
  );
}

/** True when `soundId` names a real bundled tone. */
export function isValidAlarmSoundId(soundId) {
  return ALARM_SOUNDS.some((sound) => sound.id === soundId);
}

/** `labelKey` is intentionally absent: custom tones carry their own name. */
export function toCustomSoundOption(sound) {
  return {
    id: sound.id,
    name: sound.name,
    uri: sound.uri,
    icon: 'file-music-outline',
    isCustom: true,
    channelId: channelIdForSound(sound.id),
  };
}

export function mergeCustomSounds(customSounds = []) {
  return [
    ...ALARM_SOUNDS,
    ...customSounds.filter((sound) => sound && sound.id && sound.uri).map(toCustomSoundOption),
  ];
}

export default ALARM_SOUNDS;
