/**
 * Themes.js — calm Medical UI theme engine.
 *
 * Three soft, light themes share the same clean token shape so every
 * component can read `theme.*` without branching on the theme key:
 *   • medical  — Medical Aqua (soothing teal)
 *   • calm     — Calm Sky (soft clinical blue)
 *   • fresh    — Fresh Mint (gentle herbal green)
 *   • dark     — Deep Slate (premium eye-friendly dark mode)
 *
 * Light themes use crisp white cards on a soft slate background with 1px
 * subtle borders. The dark theme keeps the same token shape on a deep calm
 * slate canvas with soft cyan accents. No neon, no LCD boxes.
 */

export const THEMES = {
  /* --------------------------- Medical Aqua --------------------------- */

  medical: {
    key: 'medical',
    label: { en: 'Medical Aqua', ar: 'أزرق طبي' },
    // Calm soft slate background with crisp white surfaces
    background: '#F8FAFC',
    onBackground: '#0F172A',
    surface: '#FFFFFF',
    onSurface: '#0F172A',
    surfaceVariant: '#F1F5F9',
    onSurfaceVariant: '#64748B',
    surfaceContainerLow: '#FFFFFF',
    surfaceContainer: '#F8FAFC',
    surfaceContainerHigh: '#F1F5F9',
    surfaceContainerHighest: '#E2E8F0',
    // Soothing medical teal
    primary: '#0E7490',
    onPrimary: '#FFFFFF',
    primaryContainer: '#CFFAFE',
    onPrimaryContainer: '#083344',
    secondary: '#475569',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#F1F5F9',
    onSecondaryContainer: '#1E293B',
    // Theme personality accent
    accent: '#0E7490',
    // Gentle borders & shadow
    border: '#E2E8F0',
    shadow: '#0F172A',
    // Status roles
    success: '#059669',
    onSuccess: '#FFFFFF',
    successContainer: '#D1FAE5',
    onSuccessContainer: '#064E3B',
    warning: '#D97706',
    onWarning: '#FFFFFF',
    warningContainer: '#FEF3C7',
    onWarningContainer: '#78350F',
    error: '#DC2626',
    onError: '#FFFFFF',
    errorContainer: '#FEE2E2',
    onErrorContainer: '#7F1D1D',
    outline: '#94A3B8',
    outlineVariant: '#CBD5E1',
  },

  /* ------------------------------ Calm Sky ----------------------------- */

  calm: {
    key: 'calm',
    label: { en: 'Calm Sky', ar: 'سماء هادئة' },
    background: '#F8FAFC',
    onBackground: '#0F172A',
    surface: '#FFFFFF',
    onSurface: '#0F172A',
    surfaceVariant: '#F1F5F9',
    onSurfaceVariant: '#64748B',
    surfaceContainerLow: '#FFFFFF',
    surfaceContainer: '#F8FAFC',
    surfaceContainerHigh: '#F1F5F9',
    surfaceContainerHighest: '#E2E8F0',
    // Soft clinical blue
    primary: '#2563EB',
    onPrimary: '#FFFFFF',
    primaryContainer: '#DBEAFE',
    onPrimaryContainer: '#1E3A8A',
    secondary: '#475569',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#F1F5F9',
    onSecondaryContainer: '#1E293B',
    accent: '#2563EB',
    border: '#E2E8F0',
    shadow: '#0F172A',
    success: '#059669',
    onSuccess: '#FFFFFF',
    successContainer: '#D1FAE5',
    onSuccessContainer: '#064E3B',
    warning: '#D97706',
    onWarning: '#FFFFFF',
    warningContainer: '#FEF3C7',
    onWarningContainer: '#78350F',
    error: '#DC2626',
    onError: '#FFFFFF',
    errorContainer: '#FEE2E2',
    onErrorContainer: '#7F1D1D',
    outline: '#94A3B8',
    outlineVariant: '#CBD5E1',
  },

  /* ----------------------------- Fresh Mint ---------------------------- */

  fresh: {
    key: 'fresh',
    label: { en: 'Fresh Mint', ar: 'نعناع منعش' },
    background: '#F8FAFC',
    onBackground: '#0F172A',
    surface: '#FFFFFF',
    onSurface: '#0F172A',
    surfaceVariant: '#F1F5F9',
    onSurfaceVariant: '#64748B',
    surfaceContainerLow: '#FFFFFF',
    surfaceContainer: '#F8FAFC',
    surfaceContainerHigh: '#F1F5F9',
    surfaceContainerHighest: '#E2E8F0',
    // Gentle herbal green
    primary: '#059669',
    onPrimary: '#FFFFFF',
    primaryContainer: '#D1FAE5',
    onPrimaryContainer: '#064E3B',
    secondary: '#475569',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#F1F5F9',
    onSecondaryContainer: '#1E293B',
    accent: '#059669',
    border: '#E2E8F0',
    shadow: '#0F172A',
    success: '#059669',
    onSuccess: '#FFFFFF',
    successContainer: '#D1FAE5',
    onSuccessContainer: '#064E3B',
    warning: '#D97706',
    onWarning: '#FFFFFF',
    warningContainer: '#FEF3C7',
    onWarningContainer: '#78350F',
    error: '#DC2626',
    onError: '#FFFFFF',
    errorContainer: '#FEE2E2',
    onErrorContainer: '#7F1D1D',
    outline: '#94A3B8',
    outlineVariant: '#CBD5E1',
  },
/* ------------------------------ Deep Slate ----------------------------- */

  dark: {
    key: 'dark',
    isDark: true,
    label: { en: 'Deep Slate', ar: 'داكن' },
    // Deep calm slate canvas
    background: '#0F172A',
    onBackground: '#F8FAFC',
    surface: '#1E293B',
    onSurface: '#F8FAFC',
    surfaceVariant: '#243347',
    onSurfaceVariant: '#94A3B8',
    surfaceContainerLow: '#172033',
    surfaceContainer: '#1E293B',
    surfaceContainerHigh: '#263549',
    surfaceContainerHighest: '#2E3E55',
    // Soft medical cyan accent
    primary: '#38BDF8',
    onPrimary: '#082F49',
    primaryContainer: '#0C4A6E',
    onPrimaryContainer: '#BAE6FD',
    secondary: '#CBD5E1',
    onSecondary: '#1E293B',
    secondaryContainer: '#334155',
    onSecondaryContainer: '#E2E8F0',
    accent: '#38BDF8',
    // Subtle 1px borders & shadow
    border: '#334155',
    shadow: '#000000',
    // Status roles
    success: '#34D399',
    onSuccess: '#064E3B',
    successContainer: '#064E3B',
    onSuccessContainer: '#A7F3D0',
    warning: '#FBBF24',
    onWarning: '#78350F',
    warningContainer: '#78350F',
    onWarningContainer: '#FDE68A',
    error: '#F87171',
    onError: '#7F1D1D',
    errorContainer: '#7F1D1D',
    onErrorContainer: '#FECACA',
    outline: '#64748B',
    outlineVariant: '#334155',
  },

  /* --------------------------- Nabd AI Light --------------------------- */

  nabdLight: {
    key: 'nabdLight',
    isDark: false,
    label: { en: 'Nabd Light', ar: 'نبض فاتح' },
    background: '#FDF7FA',
    onBackground: '#1F1024',
    surface: '#FFFFFF',
    onSurface: '#1F1024',
    surfaceVariant: '#F7ECF4',
    onSurfaceVariant: '#6E4C6A',
    surfaceContainerLow: '#FFFFFF',
    surfaceContainer: '#FDF7FA',
    surfaceContainerHigh: '#F7ECF4',
    surfaceContainerHighest: '#EDD8E8',
    // Crimson-magenta logo primary + deep purple secondary
    primary: '#C2185B',
    onPrimary: '#FFFFFF',
    primaryContainer: '#FCE4EC',
    onPrimaryContainer: '#6A0935',
    secondary: '#7B1FA2',
    onSecondary: '#FFFFFF',
    secondaryContainer: '#F3E5F5',
    onSecondaryContainer: '#4A148C',
    accent: '#C2185B',
    border: '#EAD6E4',
    shadow: '#2D0A2E',
    success: '#059669',
    onSuccess: '#FFFFFF',
    successContainer: '#D1FAE5',
    onSuccessContainer: '#064E3B',
    warning: '#D97706',
    onWarning: '#FFFFFF',
    warningContainer: '#FEF3C7',
    onWarningContainer: '#78350F',
    error: '#DC2626',
    onError: '#FFFFFF',
    errorContainer: '#FEE2E2',
    onErrorContainer: '#7F1D1D',
    outline: '#A1749A',
    outlineVariant: '#E2C6DB',
  },

  /* ---------------------------- Nabd AI Dark --------------------------- */

  nabdDark: {
    key: 'nabdDark',
    isDark: true,
    label: { en: 'Nabd Dark', ar: 'نبض داكن' },
    background: '#130B18',
    onBackground: '#FAF2F7',
    surface: '#1F1428',
    onSurface: '#FAF2F7',
    surfaceVariant: '#2B1B38',
    onSurfaceVariant: '#C7A9C3',
    surfaceContainerLow: '#191022',
    surfaceContainer: '#1F1428',
    surfaceContainerHigh: '#291A36',
    surfaceContainerHighest: '#362347',
    // Luminous rose-magenta logo primary + violet accent
    primary: '#F43F8E',
    onPrimary: '#2A0516',
    primaryContainer: '#5C1136',
    onPrimaryContainer: '#FFD6E8',
    secondary: '#C084FC',
    onSecondary: '#2E1065',
    secondaryContainer: '#4C1D95',
    onSecondaryContainer: '#F3E8FF',
    accent: '#F43F8E',
    border: '#3C264F',
    shadow: '#000000',
    success: '#34D399',
    onSuccess: '#064E3B',
    successContainer: '#064E3B',
    onSuccessContainer: '#A7F3D0',
    warning: '#FBBF24',
    onWarning: '#78350F',
    warningContainer: '#78350F',
    onWarningContainer: '#FDE68A',
    error: '#F87171',
    onError: '#7F1D1D',
    errorContainer: '#7F1D1D',
    onErrorContainer: '#FECACA',
    outline: '#8B688E',
    outlineVariant: '#3C264F',
  },
};

export const ACTIVE_THEME_KEYS = Object.keys(THEMES);

/** Default theme — calm Medical Aqua. */
export const DEFAULT_THEME_KEY = 'medical';

/** Get the full theme object by key (falls back to medical). */
export function getThemeByKey(key) {
  return THEMES[key] || THEMES[DEFAULT_THEME_KEY];
}

export default THEMES;