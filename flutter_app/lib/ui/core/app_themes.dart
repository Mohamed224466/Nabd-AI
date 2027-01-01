import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Exact palette & layout tokens matching the original Clean Medical UI design.
class AppThemeSpec {
  final String key;
  final String labelAr;
  final String labelEn;
  final Color primary;
  final Color onPrimary;
  final Color primaryContainer;
  final Color onPrimaryContainer;
  final Color background;
  final Color surface;
  final Color surfaceVariant;
  final Color border;
  final Color onBackground;
  final Color onSurfaceVariant;
  final Color success;
  final Color successContainer;
  final Color onSuccessContainer;
  final Color warning;
  final Color warningContainer;
  final Color onWarningContainer;
  final Color error;
  final Color errorContainer;
  final Color onErrorContainer;
  final bool isDark;

  const AppThemeSpec({
    required this.key,
    required this.labelAr,
    required this.labelEn,
    required this.primary,
    this.onPrimary = Colors.white,
    required this.primaryContainer,
    required this.onPrimaryContainer,
    required this.background,
    required this.surface,
    required this.surfaceVariant,
    required this.border,
    required this.onBackground,
    required this.onSurfaceVariant,
    this.success = const Color(0xFF059669),
    this.successContainer = const Color(0xFFD1FAE5),
    this.onSuccessContainer = const Color(0xFF064E3B),
    this.warning = const Color(0xFFD97706),
    this.warningContainer = const Color(0xFFFEF3C7),
    this.onWarningContainer = const Color(0xFF78350F),
    this.error = const Color(0xFFDC2626),
    this.errorContainer = const Color(0xFFFEE2E2),
    this.onErrorContainer = const Color(0xFF7F1D1D),
    this.isDark = false,
  });

  ThemeData toThemeData() {
    final brightness = isDark ? Brightness.dark : Brightness.light;
    final baseText = GoogleFonts.tajawalTextTheme(
      brightness == Brightness.dark ? ThemeData.dark().textTheme : ThemeData.light().textTheme,
    ).apply(
      bodyColor: onBackground,
      displayColor: onBackground,
    );

    final scheme = ColorScheme.fromSeed(
      seedColor: primary,
      brightness: brightness,
      primary: primary,
      onPrimary: onPrimary,
      primaryContainer: primaryContainer,
      onPrimaryContainer: onPrimaryContainer,
      surface: surface,
      onSurface: onBackground,
      onSurfaceVariant: onSurfaceVariant,
      outlineVariant: border,
      error: error,
      errorContainer: errorContainer,
      onErrorContainer: onErrorContainer,
    );

    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: scheme,
      scaffoldBackgroundColor: background,
      textTheme: baseText,
      appBarTheme: AppBarTheme(
        backgroundColor: background,
        foregroundColor: onBackground,
        elevation: 0,
        scrolledUnderElevation: 0,
        centerTitle: false,
        titleTextStyle: baseText.titleLarge?.copyWith(
          fontSize: 22,
          fontWeight: FontWeight.w700,
          color: onBackground,
        ),
      ),
      cardTheme: CardThemeData(
        color: surface,
        elevation: isDark ? 0 : 2,
        shadowColor: const Color(0x120F172A),
        surfaceTintColor: Colors.transparent,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: border, width: 1),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: primary,
          foregroundColor: onPrimary,
          elevation: 0,
          minimumSize: const Size(0, 48),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: baseText.labelLarge?.copyWith(fontSize: 15, fontWeight: FontWeight.w700),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: primary,
          minimumSize: const Size(0, 44),
          side: BorderSide(color: border, width: 1),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          textStyle: baseText.labelLarge?.copyWith(fontSize: 14, fontWeight: FontWeight.w700),
        ),
      ),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: surfaceVariant,
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: border),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: border),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.circular(12),
          borderSide: BorderSide(color: primary, width: 1.5),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: surface,
        selectedColor: primaryContainer,
        side: BorderSide(color: border),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(999)),
        labelStyle: baseText.bodySmall?.copyWith(fontWeight: FontWeight.w600),
      ),
      floatingActionButtonTheme: FloatingActionButtonThemeData(
        backgroundColor: primary,
        foregroundColor: onPrimary,
        elevation: 4,
        shape: const CircleBorder(),
      ),
    );
  }
}

const List<Color> kMedAccents = [
  Color(0xFF0E7490),
  Color(0xFF7C3AED),
  Color(0xFF2563EB),
  Color(0xFF059669),
  Color(0xFFD97706),
  Color(0xFFDC2626),
];

/// All 6 exact Clean Medical UI themes.
const Map<String, AppThemeSpec> kAppThemes = {
  'medical': AppThemeSpec(
    key: 'medical',
    labelAr: 'أزرق طبي',
    labelEn: 'Medical Aqua',
    primary: Color(0xFF0E7490),
    primaryContainer: Color(0xFFCFFAFE),
    onPrimaryContainer: Color(0xFF083344),
    background: Color(0xFFF8FAFC),
    surface: Color(0xFFFFFFFF),
    surfaceVariant: Color(0xFFF1F5F9),
    border: Color(0xFFE2E8F0),
    onBackground: Color(0xFF0F172A),
    onSurfaceVariant: Color(0xFF64748B),
  ),
  'calm': AppThemeSpec(
    key: 'calm',
    labelAr: 'سماء هادئة',
    labelEn: 'Calm Sky',
    primary: Color(0xFF2563EB),
    primaryContainer: Color(0xFFDBEAFE),
    onPrimaryContainer: Color(0xFF1E3A8A),
    background: Color(0xFFF8FAFC),
    surface: Color(0xFFFFFFFF),
    surfaceVariant: Color(0xFFF1F5F9),
    border: Color(0xFFE2E8F0),
    onBackground: Color(0xFF0F172A),
    onSurfaceVariant: Color(0xFF64748B),
  ),
  'fresh': AppThemeSpec(
    key: 'fresh',
    labelAr: 'نعناع منعش',
    labelEn: 'Fresh Mint',
    primary: Color(0xFF059669),
    primaryContainer: Color(0xFFD1FAE5),
    onPrimaryContainer: Color(0xFF064E3B),
    background: Color(0xFFF8FAFC),
    surface: Color(0xFFFFFFFF),
    surfaceVariant: Color(0xFFF1F5F9),
    border: Color(0xFFE2E8F0),
    onBackground: Color(0xFF0F172A),
    onSurfaceVariant: Color(0xFF64748B),
  ),
  'dark': AppThemeSpec(
    key: 'dark',
    labelAr: 'داكن',
    labelEn: 'Deep Slate',
    primary: Color(0xFF38BDF8),
    onPrimary: Color(0xFF082F49),
    primaryContainer: Color(0xFF0C4A6E),
    onPrimaryContainer: Color(0xFFBAE6FD),
    background: Color(0xFF0F172A),
    surface: Color(0xFF1E293B),
    surfaceVariant: Color(0xFF243347),
    border: Color(0xFF334155),
    onBackground: Color(0xFFF8FAFC),
    onSurfaceVariant: Color(0xFF94A3B8),
    success: Color(0xFF34D399),
    successContainer: Color(0xFF064E3B),
    onSuccessContainer: Color(0xFFA7F3D0),
    warning: Color(0xFFFBBF24),
    warningContainer: Color(0xFF78350F),
    onWarningContainer: Color(0xFFFDE68A),
    error: Color(0xFFF87171),
    errorContainer: Color(0xFF7F1D1D),
    onErrorContainer: Color(0xFFFECACA),
    isDark: true,
  ),
  'nabdLight': AppThemeSpec(
    key: 'nabdLight',
    labelAr: 'نبض فاتح',
    labelEn: 'Nabd Light',
    primary: Color(0xFFC2185B),
    primaryContainer: Color(0xFFFCE4EC),
    onPrimaryContainer: Color(0xFF6A0935),
    background: Color(0xFFFDF7FA),
    surface: Color(0xFFFFFFFF),
    surfaceVariant: Color(0xFFF7ECF4),
    border: Color(0xFFEAD6E4),
    onBackground: Color(0xFF1F1024),
    onSurfaceVariant: Color(0xFF6E4C6A),
  ),
  'nabdDark': AppThemeSpec(
    key: 'nabdDark',
    labelAr: 'نبض داكن',
    labelEn: 'Nabd Dark',
    primary: Color(0xFFF43F8E),
    onPrimary: Color(0xFF2A0516),
    primaryContainer: Color(0xFF5C1136),
    onPrimaryContainer: Color(0xFFFFD6E8),
    background: Color(0xFF130B18),
    surface: Color(0xFF1F1428),
    surfaceVariant: Color(0xFF2B1B38),
    border: Color(0xFF3C264F),
    onBackground: Color(0xFFFAF2F7),
    onSurfaceVariant: Color(0xFFC7A9C3),
    success: Color(0xFF34D399),
    successContainer: Color(0xFF064E3B),
    onSuccessContainer: Color(0xFFA7F3D0),
    warning: Color(0xFFFBBF24),
    warningContainer: Color(0xFF78350F),
    onWarningContainer: Color(0xFFFDE68A),
    error: Color(0xFFF87171),
    errorContainer: Color(0xFF7F1D1D),
    onErrorContainer: Color(0xFFFECACA),
    isDark: true,
  ),
};
