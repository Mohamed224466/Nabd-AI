import 'package:flutter/material.dart';

class AppThemeSpec {
  final String key;
  final String labelAr;
  final String labelEn;
  final Color primary;
  final Color primaryContainer;
  final Color background;
  final Color surface;
  final bool isDark;

  const AppThemeSpec({
    required this.key,
    required this.labelAr,
    required this.labelEn,
    required this.primary,
    required this.primaryContainer,
    required this.background,
    required this.surface,
    this.isDark = false,
  });

  ThemeData toThemeData() {
    final brightness = isDark ? Brightness.dark : Brightness.light;
    final scheme = ColorScheme.fromSeed(
      seedColor: primary,
      brightness: brightness,
      primary: primary,
      primaryContainer: primaryContainer,
      surface: surface,
    );
    return ThemeData(
      useMaterial3: true,
      brightness: brightness,
      colorScheme: scheme,
      scaffoldBackgroundColor: background,
      appBarTheme: AppBarTheme(
        backgroundColor: background,
        foregroundColor: isDark ? Colors.white : const Color(0xFF0F172A),
        elevation: 0,
        centerTitle: false,
      ),
      cardTheme: CardThemeData(
        color: surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(20),
          side: BorderSide(
            color: isDark ? const Color(0xFF1E293B) : const Color(0xFFE2E8F0),
          ),
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        backgroundColor: surface,
        indicatorColor: primaryContainer,
        labelTextStyle: WidgetStateProperty.all(
          const TextStyle(fontSize: 12, fontWeight: FontWeight.w700),
        ),
      ),
    );
  }
}

const Map<String, AppThemeSpec> kAppThemes = {
  'medical': AppThemeSpec(
    key: 'medical',
    labelAr: 'أزرق طبي',
    labelEn: 'Medical Teal',
    primary: Color(0xFF0E7490),
    primaryContainer: Color(0xFFCFFAFE),
    background: Color(0xFFF4F8FA),
    surface: Color(0xFFFFFFFF),
  ),
  'calm': AppThemeSpec(
    key: 'calm',
    labelAr: 'سماء هادئة',
    labelEn: 'Calm Sky',
    primary: Color(0xFF2563EB),
    primaryContainer: Color(0xFFDBEAFE),
    background: Color(0xFFF5F8FF),
    surface: Color(0xFFFFFFFF),
  ),
  'fresh': AppThemeSpec(
    key: 'fresh',
    labelAr: 'نعناع منعش',
    labelEn: 'Fresh Mint',
    primary: Color(0xFF059669),
    primaryContainer: Color(0xFFD1FAE5),
    background: Color(0xFFF3FAF7),
    surface: Color(0xFFFFFFFF),
  ),
  'dark': AppThemeSpec(
    key: 'dark',
    labelAr: 'داكن',
    labelEn: 'Dark Mode',
    primary: Color(0xFF38BDF8),
    primaryContainer: Color(0xFF0C4A6E),
    background: Color(0xFF0B1120),
    surface: Color(0xFF111827),
    isDark: true,
  ),
};
