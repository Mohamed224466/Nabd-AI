import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { I18nManager } from 'react-native';
import { DEFAULT_LANG, LANGUAGES, TRANSLATIONS, isRTLCode } from './locales';
import { getSettings, saveSettings } from '../services/StorageService';

/**
 * I18n — lightweight translation context (no external dependency).
 *
 *  - 10 languages bundled in `locales/` (Arabic default + RTL).
 *  - `t(key, params)` resolves a flat key with {param} interpolation.
 *  - Language choice is persisted; layout direction (RTL/LTR) follows the
 *    selected language and is applied through I18nManager.
 *
 * Surface:
 *   lang              - active language code
 *   setLang(code)     - switch language (persisted)
 *   t(key, params)    - translate with optional {param} interpolation
 *   ready             - true after the persisted language was hydrated
 *   isRTL             - whether active language is right-to-left
 *   languages         - full LANGUAGES registry
 */

const I18nContext = createContext(null);

function applyLayoutDirection(lang) {
  const rtl = isRTLCode(lang);
  try {
    if (I18nManager.isRTL !== rtl) {
      I18nManager.allowRTL(rtl);
      I18nManager.forceRTL(rtl);
    }
  } catch (error) {
    console.warn('[i18n] layout direction switch failed', error);
  }
}

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(DEFAULT_LANG);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getSettings().then((settings) => {
      if (cancelled) return;
      const saved = settings && LANGUAGES.some((l) => l.code === settings.language)
        ? settings.language
        : DEFAULT_LANG;
      setLangState(saved);
      applyLayoutDirection(saved);
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setLang = useCallback((next) => {
    if (!LANGUAGES.some((l) => l.code === next)) return;
    setLangState(next);
    applyLayoutDirection(next);
    saveSettings({ language: next });
  }, []);

  const t = useCallback(
    (key, params) => {
      const dict = TRANSLATIONS[lang] || TRANSLATIONS[DEFAULT_LANG];
      let text = dict[key];
      if (text == null) text = TRANSLATIONS[DEFAULT_LANG][key];
      if (text == null) return key;
      if (params) {
        Object.keys(params).forEach((k) => {
          text = text.split(`{${k}}`).join(String(params[k]));
        });
      }
      return text;
    },
    [lang]
  );

  const value = useMemo(
    () => ({
      lang,
      setLang,
      t,
      ready,
      isRTL: isRTLCode(lang),
      languages: LANGUAGES,
    }),
    [lang, setLang, t, ready]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside <I18nProvider>');
  return ctx;
}

/**
 * Format an hour/minute pair OR an "HH:MM" string as a localized 12-hour label ("8:30 ص").
 * Uses the active translation for the AM/PM marker via the passed `t`.
 */
export function formatTimeLabel(hourOrStr, minuteOrT, maybeT) {
  let hour = 8;
  let minute = 0;
  let tFn = maybeT;

  if (typeof hourOrStr === 'string' && hourOrStr.includes(':')) {
    const [hStr, mStr] = hourOrStr.split(':');
    hour = Number.isFinite(parseInt(hStr, 10)) ? parseInt(hStr, 10) : 8;
    minute = Number.isFinite(parseInt(mStr, 10)) ? parseInt(mStr, 10) : 0;
    if (typeof minuteOrT === 'function') tFn = minuteOrT;
  } else {
    hour = Number.isFinite(Number(hourOrStr)) ? Number(hourOrStr) : 8;
    minute = Number.isFinite(Number(minuteOrT)) ? Number(minuteOrT) : 0;
  }

  const period =
    typeof tFn === 'function'
      ? hour >= 12
        ? tFn('time.pm')
        : tFn('time.am')
      : hour >= 12
        ? 'PM'
        : 'AM';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  const m = String(minute).padStart(2, '0');
  return `${h}:${m} ${period}`;
}

export { DEFAULT_LANG, LANGUAGES, TRANSLATIONS };