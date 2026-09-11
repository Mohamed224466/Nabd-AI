/**
 * Locale registry — the ten interface languages.
 *
 * `ar` is the default language and the only RTL one in this set; every other
 * language renders left-to-right. Native names are shown in their own script
 * so a user can always recognise their language regardless of the active UI.
 */
import ar from './ar';
import en from './en';
import fr from './fr';
import de from './de';
import tr from './tr';
import zh from './zh';
import ru from './ru';
import es from './es';
import it from './it';
import hi from './hi';

export const LANGUAGES = [
  { code: 'ar', native: 'العربية', dir: 'rtl', flag: '🇪🇬' },
  { code: 'en', native: 'English', dir: 'ltr', flag: '🇬🇧' },
  { code: 'fr', native: 'Français', dir: 'ltr', flag: '🇫🇷' },
  { code: 'de', native: 'Deutsch', dir: 'ltr', flag: '🇩🇪' },
  { code: 'tr', native: 'Türkçe', dir: 'ltr', flag: '🇹🇷' },
  { code: 'zh', native: '中文', dir: 'ltr', flag: '🇨🇳' },
  { code: 'ru', native: 'Русский', dir: 'ltr', flag: '🇷🇺' },
  { code: 'es', native: 'Español', dir: 'ltr', flag: '🇪🇸' },
  { code: 'it', native: 'Italiano', dir: 'ltr', flag: '🇮🇹' },
  { code: 'hi', native: 'हिन्दी', dir: 'ltr', flag: '🇮🇳' },
];

export const DEFAULT_LANG = 'ar';

export const TRANSLATIONS = { ar, en, fr, de, tr, zh, ru, es, it, hi };

/** True when the given language code is a right-to-left UI. */
export function isRTLCode(code) {
  const found = LANGUAGES.find((l) => l.code === code);
  return found ? found.dir === 'rtl' : false;
}