import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { THEMES, DEFAULT_THEME_KEY, getThemeByKey } from '../constants/Themes';
import { getSettings, saveSettings } from '../services/StorageService';

/**
 * ThemeContext — holds the active calm Medical theme plus the audio/vibration
 * settings that drive the alarm chime. Every value is persisted through
 * StorageService so the user's theme and alert behaviour survive restarts.
 *
 * Surface:
 *   theme              - full token object for the active theme
 *   themeKey           - current key ('medical' | 'calm' | 'fresh' | 'dark')
 *   setThemeKey(key)   - switch theme (persisted, no-op for unknown keys)
 *   soundEnabled       - play chime on alarm (persisted)
 *   setSoundEnabled(v) - toggle chime (persisted)
 *   vibrationEnabled   - vibrate on alarm (persisted)
 *   setVibrationEnabled(v)
 *   defaultMealDuration - default meal length in minutes (new meds)
 *   setDefaultMealDuration(v)
 *   defaultWaitBeforeMeal - default pre-meal wait in minutes
 *   setDefaultWaitBeforeMeal(v)
 *   defaultWaitAfterMeal - default post-meal wait in minutes
 *   setDefaultWaitAfterMeal(v)
 *   ready              - true after persisted settings were hydrated
 */

const ThemeContext = createContext(null);

const PREFS_DEFAULTS = {
  defaultMealDuration: 25,
  defaultWaitBeforeMeal: 30,
  defaultWaitAfterMeal: 15,
};

function clampPref(value, min = 1, max = 240) {
  if (!Number.isFinite(value)) return value;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function ThemeProvider({ children }) {
  const [themeKey, setThemeKeyState] = useState(DEFAULT_THEME_KEY);
  const [soundEnabled, setSoundEnabledState] = useState(true);
  const [vibrationEnabled, setVibrationEnabledState] = useState(true);
  const [prefs, setPrefs] = useState(PREFS_DEFAULTS);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    getSettings().then((settings) => {
      if (cancelled) return;
      if (settings && THEMES[settings.themeKey]) setThemeKeyState(settings.themeKey);
      if (settings && typeof settings.soundEnabled === 'boolean') setSoundEnabledState(settings.soundEnabled);
      if (settings && typeof settings.vibrationEnabled === 'boolean') setVibrationEnabledState(settings.vibrationEnabled);
      if (settings) {
        setPrefs({
          defaultMealDuration:
            typeof settings.defaultMealDuration === 'number' && settings.defaultMealDuration > 0
              ? settings.defaultMealDuration
              : PREFS_DEFAULTS.defaultMealDuration,
          defaultWaitBeforeMeal:
            typeof settings.defaultWaitBeforeMeal === 'number' && settings.defaultWaitBeforeMeal > 0
              ? settings.defaultWaitBeforeMeal
              : PREFS_DEFAULTS.defaultWaitBeforeMeal,
          defaultWaitAfterMeal:
            typeof settings.defaultWaitAfterMeal === 'number' && settings.defaultWaitAfterMeal > 0
              ? settings.defaultWaitAfterMeal
              : PREFS_DEFAULTS.defaultWaitAfterMeal,
        });
      }
      setReady(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const setThemeKey = useCallback((key) => {
    if (!THEMES[key]) return;
    setThemeKeyState(key);
    saveSettings({ themeKey: key });
  }, []);

  const setSoundEnabled = useCallback((value) => {
    setSoundEnabledState(Boolean(value));
    saveSettings({ soundEnabled: Boolean(value) });
  }, []);

  const setVibrationEnabled = useCallback((value) => {
    setVibrationEnabledState(Boolean(value));
    saveSettings({ vibrationEnabled: Boolean(value) });
  }, []);

  const setPref = useCallback((key) => (value) => {
    const next = clampPref(value);
    setPrefs((current) => {
      const updated = { ...current, [key]: next };
      saveSettings({ [key]: next });
      return updated;
    });
  }, []);

  const theme = getThemeByKey(themeKey);
  const isNeon = false;

  const value = useMemo(
    () => ({
      theme,
      themeKey,
      isNeon,
      ready,
      themes: THEMES,
      setThemeKey,
      soundEnabled,
      setSoundEnabled,
      vibrationEnabled,
      setVibrationEnabled,
      defaultMealDuration: prefs.defaultMealDuration,
      defaultWaitBeforeMeal: prefs.defaultWaitBeforeMeal,
      defaultWaitAfterMeal: prefs.defaultWaitAfterMeal,
      setDefaultMealDuration: setPref('defaultMealDuration'),
      setDefaultWaitBeforeMeal: setPref('defaultWaitBeforeMeal'),
      setDefaultWaitAfterMeal: setPref('defaultWaitAfterMeal'),
    }),
    [
      theme,
      themeKey,
      isNeon,
      ready,
      setThemeKey,
      soundEnabled,
      setSoundEnabled,
      vibrationEnabled,
      setVibrationEnabled,
      prefs,
      setPref,
    ]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}

export { THEMES, DEFAULT_THEME_KEY, getThemeByKey };