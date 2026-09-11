/**
 * Medical UI color palette (soft, calm, light scheme).
 * Crisp white surfaces on a gentle slate background with a soothing
 * medical teal primary. Tokens follow the M3 naming convention
 * (primary, onPrimary, ...) so components can read them generically.
 */

export const Colors = {
  // Brand / primary roles — soothing medical teal
  primary: '#0E7490',
  onPrimary: '#FFFFFF',
  primaryContainer: '#CFFAFE',
  onPrimaryContainer: '#083344',

  // Secondary roles — calm slate
  secondary: '#475569',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#F1F5F9',
  onSecondaryContainer: '#1E293B',

  // Tertiary roles
  tertiary: '#64748B',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#E2E8F0',
  onTertiaryContainer: '#1E293B',

  // Error roles
  error: '#DC2626',
  onError: '#FFFFFF',
  errorContainer: '#FEE2E2',
  onErrorContainer: '#7F1D1D',

  // Surface roles — crisp white on calm soft slate
  background: '#F8FAFC',
  onBackground: '#0F172A',
  surface: '#FFFFFF',
  onSurface: '#0F172A',
  surfaceVariant: '#F1F5F9',
  onSurfaceVariant: '#64748B',
  surfaceContainerLowest: '#FFFFFF',
  surfaceContainerLow: '#FFFFFF',
  surfaceContainer: '#F8FAFC',
  surfaceContainerHigh: '#F1F5F9',
  surfaceContainerHighest: '#E2E8F0',
  surfaceTint: '#0E7490',

  // Outline roles — gentle 1px borders
  outline: '#94A3B8',
  outlineVariant: '#CBD5E1',

  // Semantic / app-specific roles
  success: '#059669',
  onSuccess: '#FFFFFF',
  successContainer: '#D1FAE5',
  onSuccessContainer: '#064E3B',
  warning: '#D97706',
  warningContainer: '#FEF3C7',
  onWarningContainer: '#78350F',
  info: '#0284C7',
  infoContainer: '#E0F2FE',
  onInfoContainer: '#0C4A6E',

  // Risk levels (vitals / labs)
  normal: '#059669',
  elevated: '#D97706',
  critical: '#DC2626',

  // Generic
  white: '#FFFFFF',
  black: '#000000',
  transparent: 'transparent',

  // Medication accent palette (assignable when creating a med)
  medAccents: {
    red: '#DC2626',
    orange: '#EA580C',
    amber: '#D97706',
    green: '#059669',
    teal: '#0D9488',
    blue: '#2563EB',
    purple: '#7C3AED',
    pink: '#DB2777',
  },
};

export default Colors;