import 'dart:convert';
import 'package:shared_preferences/shared_preferences.dart';
import '../../domain/models/app_models.dart';

/// Single offline-first persistence layer backed by SharedPreferences.
class StorageService {
  static const _kOnboarded = 'nabd_onboarded';
  static const _kThemeKey = 'nabd_theme_key';
  static const _kLocaleCode = 'nabd_locale_code';
  static const _kAlarmSound = 'nabd_alarm_sound';
  static const _kSoundEnabled = 'nabd_sound_enabled';
  static const _kVibrationEnabled = 'nabd_vibration_enabled';
  static const _kDefaultMealDuration = 'nabd_default_meal_duration';
  static const _kDefaultWaitBeforeMeal = 'nabd_default_wait_before_meal';
  static const _kDefaultWaitAfterMeal = 'nabd_default_wait_after_meal';
  static const _kProfiles = 'nabd_profiles';
  static const _kMedications = 'nabd_medications';
  static const _kVitals = 'nabd_vitals';
  static const _kLabs = 'nabd_labs';
  static const _kDoctorNotes = 'nabd_doctor_notes';
  static const _kGeminiKey = 'nabd_gemini_key';
  static const _kDialect = 'nabd_ai_dialect';
  static const _kChatHistory = 'nabd_chat_history';
  static const _kAiMemory = 'nabd_ai_memory';

  Future<SharedPreferences> get _prefs => SharedPreferences.getInstance();

  Future<bool> hasCompletedOnboarding() async => (await _prefs).getBool(_kOnboarded) ?? false;
  Future<void> setOnboardingComplete(bool done) async => (await _prefs).setBool(_kOnboarded, done);

  Future<String> getThemeKey() async => (await _prefs).getString(_kThemeKey) ?? 'medical';
  Future<void> setThemeKey(String key) async => (await _prefs).setString(_kThemeKey, key);

  Future<String> getLocaleCode() async => (await _prefs).getString(_kLocaleCode) ?? 'ar';
  Future<void> setLocaleCode(String code) async => (await _prefs).setString(_kLocaleCode, code);

  Future<String> getAlarmSound() async => (await _prefs).getString(_kAlarmSound) ?? 'calm_chime';
  Future<void> setAlarmSound(String id) async => (await _prefs).setString(_kAlarmSound, id);

  Future<bool> getSoundEnabled() async => (await _prefs).getBool(_kSoundEnabled) ?? true;
  Future<void> setSoundEnabled(bool v) async => (await _prefs).setBool(_kSoundEnabled, v);

  Future<bool> getVibrationEnabled() async => (await _prefs).getBool(_kVibrationEnabled) ?? true;
  Future<void> setVibrationEnabled(bool v) async => (await _prefs).setBool(_kVibrationEnabled, v);

  Future<int> getDefaultMealDuration() async => (await _prefs).getInt(_kDefaultMealDuration) ?? 20;
  Future<void> setDefaultMealDuration(int mins) async => (await _prefs).setInt(_kDefaultMealDuration, mins);

  Future<int> getDefaultWaitBeforeMeal() async => (await _prefs).getInt(_kDefaultWaitBeforeMeal) ?? 30;
  Future<void> setDefaultWaitBeforeMeal(int mins) async => (await _prefs).setInt(_kDefaultWaitBeforeMeal, mins);

  Future<int> getDefaultWaitAfterMeal() async => (await _prefs).getInt(_kDefaultWaitAfterMeal) ?? 15;
  Future<void> setDefaultWaitAfterMeal(int mins) async => (await _prefs).setInt(_kDefaultWaitAfterMeal, mins);

  Future<String> getGeminiApiKey() async => (await _prefs).getString(_kGeminiKey) ?? '';
  Future<void> setGeminiApiKey(String key) async => (await _prefs).setString(_kGeminiKey, key.trim());

  Future<String> getAiDialect() async => (await _prefs).getString(_kDialect) ?? 'egyptian';
  Future<void> setAiDialect(String d) async => (await _prefs).setString(_kDialect, d);

  Future<List<String>> getAiMemory() async => (await _prefs).getStringList(_kAiMemory) ?? const [];
  Future<void> addAiMemoryFact(String fact) async {
    final trimmed = fact.trim();
    if (trimmed.isEmpty) return;
    final current = List<String>.from(await getAiMemory());
    if (!current.contains(trimmed)) {
      current.add(trimmed);
      await (await _prefs).setStringList(_kAiMemory, current.take(40).toList());
    }
  }

  Future<List<PatientProfile>> getProfiles() async {
    final raw = (await _prefs).getString(_kProfiles);
    if (raw == null || raw.isEmpty) {
      return const [PatientProfile(id: kDefaultProfileId, name: 'أنا', isDefault: true)];
    }
    try {
      final list = (jsonDecode(raw) as List)
          .whereType<Map<String, dynamic>>()
          .map(PatientProfile.fromJson)
          .toList();
      return list.isEmpty
          ? const [PatientProfile(id: kDefaultProfileId, name: 'أنا', isDefault: true)]
          : list;
    } catch (_) {
      return const [PatientProfile(id: kDefaultProfileId, name: 'أنا', isDefault: true)];
    }
  }

  Future<void> saveProfiles(List<PatientProfile> list) async {
    await (await _prefs).setString(_kProfiles, jsonEncode(list.map((e) => e.toJson()).toList()));
  }

  Future<List<Medication>> getMedications() async {
    final raw = (await _prefs).getString(_kMedications);
    if (raw == null || raw.isEmpty) return const [];
    try {
      return (jsonDecode(raw) as List)
          .whereType<Map<String, dynamic>>()
          .map(Medication.fromJson)
          .toList();
    } catch (_) {
      return const [];
    }
  }

  Future<void> saveMedications(List<Medication> list) async {
    await (await _prefs).setString(_kMedications, jsonEncode(list.map((e) => e.toJson()).toList()));
  }

  Future<List<VitalReading>> getVitals() async {
    final raw = (await _prefs).getString(_kVitals);
    if (raw == null || raw.isEmpty) return const [];
    try {
      return (jsonDecode(raw) as List)
          .whereType<Map<String, dynamic>>()
          .map(VitalReading.fromJson)
          .toList();
    } catch (_) {
      return const [];
    }
  }

  Future<void> saveVitals(List<VitalReading> list) async {
    await (await _prefs).setString(_kVitals, jsonEncode(list.map((e) => e.toJson()).toList()));
  }

  Future<List<LabTest>> getLabTests() async {
    final raw = (await _prefs).getString(_kLabs);
    if (raw == null || raw.isEmpty) return const [];
    try {
      return (jsonDecode(raw) as List)
          .whereType<Map<String, dynamic>>()
          .map(LabTest.fromJson)
          .toList();
    } catch (_) {
      return const [];
    }
  }

  Future<void> saveLabTests(List<LabTest> list) async {
    await (await _prefs).setString(_kLabs, jsonEncode(list.map((e) => e.toJson()).toList()));
  }

  Future<List<DoctorNote>> getDoctorNotes() async {
    final raw = (await _prefs).getString(_kDoctorNotes);
    if (raw == null || raw.isEmpty) return const [];
    try {
      return (jsonDecode(raw) as List)
          .whereType<Map<String, dynamic>>()
          .map(DoctorNote.fromJson)
          .toList();
    } catch (_) {
      return const [];
    }
  }

  Future<void> saveDoctorNotes(List<DoctorNote> list) async {
    await (await _prefs).setString(_kDoctorNotes, jsonEncode(list.map((e) => e.toJson()).toList()));
  }

  Future<List<ChatMessage>> getChatHistory() async {
    final raw = (await _prefs).getString(_kChatHistory);
    if (raw == null || raw.isEmpty) return const [];
    try {
      return (jsonDecode(raw) as List)
          .whereType<Map<String, dynamic>>()
          .map(ChatMessage.fromJson)
          .toList();
    } catch (_) {
      return const [];
    }
  }

  Future<void> saveChatHistory(List<ChatMessage> list) async {
    final trimmed = list.length > 40 ? list.sublist(list.length - 40) : list;
    await (await _prefs).setString(_kChatHistory, jsonEncode(trimmed.map((e) => e.toJson()).toList()));
  }
}
