import { Directory, File, Paths } from 'expo-file-system';

/**
 * MediaService — owns the app's private media folder.
 *
 * Image and document pickers hand back a cache/content URI that the OS is free
 * to reclaim, so anything the user picks is copied into app documents first and
 * only the copy's URI is persisted.
 */

const MEDIA_DIR_NAME = 'medreminder-media';
const IMAGE_PREFIX = 'medication';
const SOUND_PREFIX = 'alarm';

export function mediaDirectory() {
  return new Directory(Paths.document, MEDIA_DIR_NAME);
}

/** Guards against deleting something outside the folder we own. */
function isManagedUri(uri) {
  return typeof uri === 'string' && uri.includes(MEDIA_DIR_NAME);
}

function ensureDirectory() {
  const dir = mediaDirectory();
  if (!dir.exists) dir.create({ idempotent: true, intermediates: true });
  return dir;
}

function uniqueName(prefix, sourceUri) {
  const ext = (String(sourceUri).split('.').pop() || 'bin').toLowerCase().slice(0, 5);
  const safeExt = /^[a-z0-9]+$/.test(ext) ? ext : 'bin';
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${safeExt}`;
}

/**
 * Copy a picked file into app documents and return its permanent URI.
 * Returns null when the source cannot be read, so callers can keep the previous
 * value instead of persisting a dangling reference.
 */
export async function persistPickedFile(sourceUri, { prefix = 'file' } = {}) {
  if (!sourceUri) return null;
  try {
    const source = new File(sourceUri);
    if (!source.exists) return null;

    const dir = ensureDirectory();
    const target = dir.createFile(uniqueName(prefix, sourceUri), null);
    await source.copy(target);
    return target.uri;
  } catch (error) {
    console.warn('[MediaService] persistPickedFile failed', error);
    return null;
  }
}

export function persistPickedImage(sourceUri) {
  return persistPickedFile(sourceUri, { prefix: IMAGE_PREFIX });
}

export function persistPickedSound(sourceUri) {
  return persistPickedFile(sourceUri, { prefix: SOUND_PREFIX });
}

export function deleteMediaFile(uri) {
  if (!isManagedUri(uri)) return false;
  try {
    const file = new File(uri);
    if (file.exists) file.delete();
    return true;
  } catch (error) {
    console.warn('[MediaService] deleteMediaFile failed', error);
    return false;
  }
}

export function mediaFileExists(uri) {
  if (!isManagedUri(uri)) return false;
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}

/** Drop metadata whose backing file the user removed outside the app. */
export async function pruneMissingFiles(entries = [], idKey = 'id') {
  const alive = entries.filter((entry) => mediaFileExists(entry?.uri));
  return alive.length === entries.length ? null : alive;
}
