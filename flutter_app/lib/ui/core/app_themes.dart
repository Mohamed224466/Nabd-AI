import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

class AppThemeSpec {
  final String key;
  final String labelAr;
  final String labelEn;
  final Color primary;
  final Color primaryContainer;
  final Color background;
  final Color surface;
  final Color surfaceVariant;
  final Color border;
  final Color onBackground;
  final Color onSurfaceVariant;
  final bool isDark;

  const AppThemeSpec({
    required this.key,
    required this.labelAr,
    required this.labelEn,
    required this.primary,
    required this.primaryContainer,
    required this.background,
    required this.surface,
    required this.surfaceVariant,
    required this.border,
    required this.onBackground,
    required this.onSurfaceVariant,
    this.isDark = false,
  });

  ThemeData toThemeData() {
    final brightness = isDark ? Brightness.dark : Brightness.light;
    final baseText = GoogleFonts.cairoTextTheme(
      brightness == Brightness.dark ? ThemeData.dark().textTheme : ThemeData.light().textTheme,
    ).apply(
      bodyColor: onBackground,
      displayColor: onBackground,
    );

    final scheme = ColorScheme.fromSeed(
      seedColor: primary,
      brightness: brightness,
      primary: primary,
      onPrimary: Colors.white,
      primaryContainer: primaryContainer,
      surface: surface,
      onSurface: onBackground,
      onSurfaceVariant: onSurfaceVariant,
      outlineVariant: border,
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
        scrolledUnderElevation: 0.5,
        centerTitle: false,
        titleTextStyle: baseText.titleLarge?.copyWith(
          fontWeight: FontWeight.w800,
          color: onBackground,
        ),
      ),
      cardTheme: CardThemeData(
        color: surface,
        elevation: isDark ? 0 : 2,
        shadowColor: const Color(0x140F172A),
        surfaceTintColor: Colors.transparent,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(22),
          side: BorderSide(color: border, width: 1),
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          elevation: 0,
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          textStyle: baseText.labelLarge?.copyWith(fontWeight: FontWeight.w700),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          side: BorderSide(color: border),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
          textStyle: baseText.labelLarge?.copyWith(fontWeight: FontWeight.w700),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: surface,
        selectedColor: primaryContainer,
        side: BorderSide(color: border),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
        labelStyle: baseText.bodySmall?.copyWith(fontWeight: FontWeight.w700),
      ),
      navigationBarTheme: NavigationBarThemeData(
        height: 70,
        backgroundColor: surface,
        surfaceTintColor: Colors.transparent,
        indicatorColor: primaryContainer,
        indicatorShape: const StadiumBorder(),
        elevation: 8,
        shadowColor: const Color(0x1A0F172A),
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return baseText.labelSmall?.copyWith(
            fontSize: 12,
            fontWeight: FontWeight.w700,
            color: selected ? primary : onSurfaceVariant,
          );
        }),
        iconTheme: WidgetStateProperty.resolveWith((states) {
          final selected = states.contains(WidgetState.selected);
          return IconThemeData(
            size: 24,
            color: selected ? primary : onSurfaceVariant,
          );
        }),
      ),
    );
  }
}

/// Exact Clean Medical UI palette matching Expo MedReminder + Nabd AI themes.
const Map<String, AppThemeSpec> kAppThemes = {
  'medical': AppThemeSpec(
    key: 'medical',
    labelAr: 'أزرق طبي',
    labelEn: 'Medical Teal',
    primary: Color(0xFF0E7490),
    primaryContainer: Color(0xFFCFFAFE),
    background: Color(0xFFF6F9FB),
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
    background: Color(0xFFF5F8FF),
    surface: Color(0xFFFFFFFF),
    surfaceVariant: Color(0xFFEFF6FF),
    border: Color(0xFFDBEAFE),
    onBackground: Color(0xFF0F172A),
    onSurfaceVariant: Color(0xFF475569),
  ),
  'fresh': AppThemeSpec(
    key: 'fresh',
    labelAr: 'نعناع منعش',
    labelEn: 'Fresh Mint',
    primary: Color(0xFF059669),
    primaryContainer: Color(0xFFD1FAE5),
    background: Color(0xFFF3FAF7),
    surface: Color(0xFFFFFFFF),
    surfaceVariant: Color(0xFFECFDF5),
    border: Color(0xFFD1FAE5),
    onBackground: Color(0xFF064E3B),
    onSurfaceVariant: Color(0xFF475569),
  ),
  'nabdLight': AppThemeSpec(
    key: 'nabdLight',
    labelAr: 'نبض وردي',
    labelEn: 'Nabd Rose',
    primary: Color(0xFFBE123C),
    primaryContainer: Color(0xFFFFE4E6),
    background: Color(0xFFFFF8F9),
    surface: Color(0xFFFFFFFF),
    surfaceVariant: Color(0xFFFFF1F2),
    border: Color(0xFFFECDD3),
    onBackground: Color(0xFF1F1216),
    onSurfaceVariant: Color(0xFF6B4F57),
  ),
  'dark': AppThemeSpec(
    key: 'dark',
    labelAr: 'داكن',
    labelEn: 'Dark Mode',
    primary: Color(0xFF38BDF8),
    primaryContainer: Color(0xFF0C4A6E),
    background: Color(0xFF0B1120),
    surface: Color(0xFF111827),
    surfaceVariant: Color(0xFF1E293B),
    border: Color(0xFF1F2937),
    onBackground: Color(0xFFF8FAFC),
    onSurfaceVariant: Color(0xFF94A3B8),
    isDark: true,
  ),
};
