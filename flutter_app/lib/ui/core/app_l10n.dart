/// Lightweight 10-language localization matching MedReminder Expo (`ar` 🇪🇬 default RTL).
class AppLanguage {
  final String code;
  final String nativeName;
  final String flag;
  final bool isRtl;
  const AppLanguage(this.code, this.nativeName, this.flag, {this.isRtl = false});
}

const List<AppLanguage> kSupportedLanguages = [
  AppLanguage('ar', 'العربية', '🇪🇬', isRtl: true),
  AppLanguage('en', 'English', '🇬🇧'),
  AppLanguage('fr', 'Français', '🇫🇷'),
  AppLanguage('de', 'Deutsch', '🇩🇪'),
  AppLanguage('tr', 'Türkçe', '🇹🇷'),
  AppLanguage('zh', '中文', '🇨🇳'),
  AppLanguage('ru', 'Русский', '🇷🇺'),
  AppLanguage('es', 'Español', '🇪🇸'),
  AppLanguage('it', 'Italiano', '🇮🇹'),
  AppLanguage('hi', 'हिन्दी', '🇮🇳'),
];

bool isRtlLanguage(String code) => code == 'ar';

const Map<String, Map<String, String>> _strings = {
  'ar': {
    'app.name': 'نبض AI',
    'tab.today': 'أدوية اليوم',
    'tab.vitals': 'القياسات',
    'tab.archive': 'الفحوصات',
    'tab.doctor': 'ملف الطبيب',
    'home.aiBtn': 'المساعد الذكي',
    'home.morning': 'صباح الخير',
    'home.afternoon': 'طاب يومك',
    'home.evening': 'مساء الخير',
    'home.of': 'من',
    'home.emptyTitle': 'قائمة أدوية اليوم فارغة',
    'home.emptySub': 'اضغط زر + لإضافة أول دواء وتفعيل تذكيره.',
    'home.subtitle': 'تذكير آمن بمواعيد جرعاتك',
    'home.nextDose': 'الجرعة القادمة',
    'settings.title': 'الإعدادات',
    'settings.profiles': 'ملف المريض والعيلة',
    'settings.appearance': 'المظهر واللغة',
    'settings.audio': 'الصوت والمنبه والأذونات',
    'settings.timing': 'مواعيد الوجبات الافتراضية',
    'settings.about': 'حول التطبيق',
    'about.developer': 'تطوير: م / محمد إبراهيم — Hook & Code',
  },
  'en': {
    'app.name': 'Nabd AI',
    'tab.today': 'Today',
    'tab.vitals': 'Vitals',
    'tab.archive': 'Archive',
    'tab.doctor': 'Doctor',
    'home.aiBtn': 'AI Assistant',
    'home.morning': 'Good morning',
    'home.afternoon': 'Good afternoon',
    'home.evening': 'Good evening',
    'home.of': 'of',
    'home.emptyTitle': 'No medications today',
    'home.emptySub': 'Tap + to add your first medication and enable reminders.',
    'home.subtitle': 'Safe medication schedule reminders',
    'home.nextDose': 'Next dose',
    'settings.title': 'Settings',
    'settings.profiles': 'Patient & Family Profiles',
    'settings.appearance': 'Appearance & Language',
    'settings.audio': 'Sound, Alarm & Permissions',
    'settings.timing': 'Default Meal Timing',
    'settings.about': 'About',
    'about.developer': 'Developed by: Eng. Mohamed Ibrahim — Hook & Code',
  },
};

String tr(String lang, String key) {
  return _strings[lang]?[key] ?? _strings['ar']?[key] ?? _strings['en']?[key] ?? key;
}
