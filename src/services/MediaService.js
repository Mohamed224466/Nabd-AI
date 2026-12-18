import { Platform } from 'react-native';
import { Directory, File, Paths } from 'expo-file-system';

const IS_WEB = Platform.OS === 'web';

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
  if (IS_WEB) return null;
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

function uniqueName(prefix, nameOrUri) {
  const clean = String(nameOrUri || '').split('?')[0].split('#')[0];
  const lastSegment = clean.split('/').pop() || '';
  const dotIndex = lastSegment.lastIndexOf('.');
  const rawExt = dotIndex >= 0 ? lastSegment.slice(dotIndex + 1).toLowerCase().slice(0, 6) : '';
  const safeExt = /^[a-z0-9]+$/.test(rawExt) ? rawExt : 'bin';
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${safeExt}`;
}

/**
 * Copy a picked file into app documents and return its permanent URI.
 * Returns null when the source cannot be read, so callers can keep the previous
 * value instead of persisting a dangling reference.
 */
export async function persistPickedFile(sourceUri, { prefix = 'file', fileName = null } = {}) {
  if (!sourceUri) return null;
  if (IS_WEB) return sourceUri;
  try {
    const source = new File(sourceUri);
    const dir = ensureDirectory();
    const target = new File(dir, uniqueName(prefix, fileName || sourceUri));
    await source.copy(target, { overwrite: true });
    return target.exists ? target.uri : null;
  } catch (error) {
    console.warn('[MediaService] persistPickedFile failed', error);
    return null;
  }
}

export function persistPickedImage(sourceUri, fileName = null) {
  return persistPickedFile(sourceUri, { prefix: IMAGE_PREFIX, fileName });
}

export function persistPickedSound(sourceUri, fileName = null) {
  return persistPickedFile(sourceUri, { prefix: SOUND_PREFIX, fileName });
}

export function deleteMediaFile(uri) {
  if (IS_WEB) return true;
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
  if (IS_WEB) return Boolean(uri);
  if (!isManagedUri(uri)) return false;
  try {
    return new File(uri).exists;
  } catch {
    return false;
  }
}

/** Drop metadata whose backing file the user removed outside the app. */
export async function pruneMissingFiles(entries = [], idKey = 'id') {
  if (IS_WEB) return null;
  const alive = entries.filter((entry) => mediaFileExists(entry?.uri));
  return alive.length === entries.length ? null : alive;
}
