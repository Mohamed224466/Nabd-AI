import 'package:flutter/material.dart';
import '../../data/services/alarm_service.dart';
import '../../data/services/legacy_migration_service.dart';
import '../../data/services/storage_service.dart';
import '../../domain/models/app_models.dart';
import 'app_themes.dart';

/// Central reactive ViewModel (MVVM) owning offline state & full AI action execution.
class AppState extends ChangeNotifier {
  final StorageService storage;

  AppState(this.storage);

  bool ready = false;
  bool onboarded = false;
  String themeKey = 'medical';
  String localeCode = 'ar';
  String alarmSound = 'calm_chime';
  bool soundEnabled = true;
  bool vibrationEnabled = true;
  int defaultMealDuration = 20;
  int defaultWaitBeforeMeal = 30;
  int defaultWaitAfterMeal = 15;
  String geminiApiKey = '';
  String aiDialect = 'egyptian';

  List<PatientProfile> profiles = const [];
  List<Medication> medications = const [];
  List<VitalReading> vitals = const [];
  List<LabTest> labTests = const [];
  List<DoctorNote> doctorNotes = const [];
  List<ChatMessage> chatHistory = const [];
  List<String> aiMemory = const [];

  AppThemeSpec get currentTheme => kAppThemes[themeKey] ?? kAppThemes['medical']!;
  bool get isArabic => localeCode == 'ar';

  Future<void> init() async {
    final migrated = await LegacyMigrationService(storage).migrateIfNeeded();
    onboarded = await storage.hasCompletedOnboarding();
    themeKey = await storage.getThemeKey();
    localeCode = await storage.getLocaleCode();
    alarmSound = await storage.getAlarmSound();
    soundEnabled = await storage.getSoundEnabled();
    vibrationEnabled = await storage.getVibrationEnabled();
    defaultMealDuration = await storage.getDefaultMealDuration();
    defaultWaitBeforeMeal = await storage.getDefaultWaitBeforeMeal();
    defaultWaitAfterMeal = await storage.getDefaultWaitAfterMeal();
    geminiApiKey = await storage.getGeminiApiKey();
    aiDialect = await storage.getAiDialect();
    profiles = await storage.getProfiles();
    medications = await storage.getMedications();
    vitals = await storage.getVitals();
    labTests = await storage.getLabTests();
    doctorNotes = await storage.getDoctorNotes();
    chatHistory = await storage.getChatHistory();
    aiMemory = await storage.getAiMemory();
    if (migrated && medications.isNotEmpty) {
      for (final med in medications) {
        await AlarmService.instance.scheduleMedicationAlarms(med, soundId: alarmSound);
      }
    }
    ready = true;
    notifyListeners();
  }

  Future<void> completeOnboarding(String userName, {int? age}) async {
    final trimmed = userName.trim();
    if (trimmed.isNotEmpty) {
      profiles = [
        PatientProfile(id: kDefaultProfileId, name: trimmed, age: age, isDefault: true),
        ...profiles.where((p) => p.id != kDefaultProfileId),
      ];
      await storage.saveProfiles(profiles);
    }
    onboarded = true;
    await storage.setOnboardingComplete(true);
    notifyListeners();
  }

  Future<void> setTheme(String key) async {
    if (!kAppThemes.containsKey(key)) return;
    themeKey = key;
    await storage.setThemeKey(key);
    notifyListeners();
  }

  Future<void> setLocale(String code) async {
    localeCode = code;
    await storage.setLocaleCode(code);
    notifyListeners();
  }

  Future<void> setAlarmSoundPref(String id) async {
    alarmSound = id;
    await storage.setAlarmSound(id);
    notifyListeners();
  }

  Future<void> setSoundEnabled(bool enabled) async {
    soundEnabled = enabled;
    await storage.setSoundEnabled(enabled);
    notifyListeners();
  }

  Future<void> setVibrationEnabled(bool enabled) async {
    vibrationEnabled = enabled;
    await storage.setVibrationEnabled(enabled);
    notifyListeners();
  }

  Future<void> setMealDefaults({int? mealDuration, int? waitBefore, int? waitAfter}) async {
    if (mealDuration != null) {
      defaultMealDuration = mealDuration.clamp(5, 90);
      await storage.setDefaultMealDuration(defaultMealDuration);
    }
    if (waitBefore != null) {
      defaultWaitBeforeMeal = waitBefore.clamp(5, 120);
      await storage.setDefaultWaitBeforeMeal(defaultWaitBeforeMeal);
    }
    if (waitAfter != null) {
      defaultWaitAfterMeal = waitAfter.clamp(5, 120);
      await storage.setDefaultWaitAfterMeal(defaultWaitAfterMeal);
    }
    notifyListeners();
  }

  Future<void> setGeminiKey(String key) async {
    geminiApiKey = key.trim();
    await storage.setGeminiApiKey(geminiApiKey);
    notifyListeners();
  }

  Future<void> setDialect(String d) async {
    aiDialect = d;
    await storage.setAiDialect(d);
    notifyListeners();
  }

  /* ── Medications ── */
  Future<void> upsertMedication(Medication med) async {
    final idx = medications.indexWhere((m) => m.id == med.id);
    final next = List<Medication>.from(medications);
    if (idx >= 0) {
      next[idx] = med;
    } else {
      next.add(med);
    }
    medications = next;
    await storage.saveMedications(medications);
    await AlarmService.instance.scheduleMedicationAlarms(med, soundId: alarmSound);
    notifyListeners();
  }

  Future<void> removeMedication(String id) async {
    medications = medications.where((m) => m.id != id).toList();
    await storage.saveMedications(medications);
    await AlarmService.instance.cancelMedicationAlarms(id);
    notifyListeners();
  }

  Future<void> toggleDoseTaken(String medId, String slotTime) async {
    final today = todayIsoKey();
    medications = medications.map((m) {
      if (m.id != medId) return m;
      final base = m.statusDate == today ? Map<String, String>.from(m.doseStatuses) : <String, String>{};
      final cur = base[slotTime] ?? 'pending';
      base[slotTime] = cur == 'taken' ? 'pending' : 'taken';
      return m.copyWith(doseStatuses: base, statusDate: today);
    }).toList();
    await storage.saveMedications(medications);
    notifyListeners();
  }

  /* ── Vitals ── */
  Future<void> addVital(VitalReading v) async {
    vitals = [v, ...vitals];
    await storage.saveVitals(vitals);
    notifyListeners();
  }

  Future<void> removeVital(String id) async {
    vitals = vitals.where((v) => v.id != id).toList();
    await storage.saveVitals(vitals);
    notifyListeners();
  }

  /* ── Labs ── */
  Future<void> addLab(LabTest l) async {
    labTests = [l, ...labTests];
    await storage.saveLabTests(labTests);
    notifyListeners();
  }

  Future<void> removeLab(String id) async {
    labTests = labTests.where((l) => l.id != id).toList();
    await storage.saveLabTests(labTests);
    notifyListeners();
  }

  /* ── Doctor Notes ── */
  Future<void> addNote(DoctorNote n) async {
    doctorNotes = [n, ...doctorNotes];
    await storage.saveDoctorNotes(doctorNotes);
    notifyListeners();
  }

  Future<void> removeNote(String id) async {
    doctorNotes = doctorNotes.where((n) => n.id != id).toList();
    await storage.saveDoctorNotes(doctorNotes);
    notifyListeners();
  }

  /* ── Profiles ── */
  Future<void> addProfile(String name, {int? age}) async {
    final p = PatientProfile(
      id: 'prof_${DateTime.now().millisecondsSinceEpoch}',
      name: name.trim(),
      age: age,
    );
    profiles = [...profiles, p];
    await storage.saveProfiles(profiles);
    notifyListeners();
  }

  Future<void> updateProfile(String id, String newName, {int? age}) async {
    profiles = profiles.map((p) => p.id == id ? p.copyWith(name: newName.trim(), age: age) : p).toList();
    await storage.saveProfiles(profiles);
    notifyListeners();
  }

  Future<void> removeProfile(String id) async {
    if (id == kDefaultProfileId) return;
    profiles = profiles.where((p) => p.id != id).toList();
    await storage.saveProfiles(profiles);
    notifyListeners();
  }

  /* ── Chat & Memory ── */
  Future<void> setChatMessages(List<ChatMessage> list) async {
    chatHistory = list;
    await storage.saveChatHistory(chatHistory);
    notifyListeners();
  }

  Future<void> clearChat() async {
    chatHistory = const [];
    await storage.saveChatHistory(chatHistory);
    notifyListeners();
  }

  PatientProfile _resolveProfile(String? profileName) {
    if (profileName != null && profileName.trim().isNotEmpty) {
      final needle = profileName.trim().toLowerCase();
      final match = profiles.where((p) => p.name.toLowerCase().contains(needle)).firstOrNull;
      if (match != null) return match;
    }
    return profiles.firstOrNull ?? const PatientProfile(id: kDefaultProfileId, name: 'أنا', isDefault: true);
  }

  /// Executes a single AI action against local offline storage and returns a human summary.
  Future<String?> executeAiAction(Map<String, dynamic> act) async {
    final type = (act['type'] ?? '').toString();
    final prof = _resolveProfile(act['profileName']?.toString());

    switch (type) {
      case 'add_medication': {
        final name = (act['name'] ?? '').toString().trim();
        if (name.isEmpty) return null;
        final rawTimes = act['doseTimes'];
        final times = rawTimes is List && rawTimes.isNotEmpty
            ? rawTimes.map((e) => e.toString()).toList()
            : ['08:00'];
        final med = Medication(
          id: 'med_${DateTime.now().millisecondsSinceEpoch}',
          name: name,
          dosage: (act['dosage'] ?? '').toString().trim(),
          form: (act['form'] ?? 'أقراص').toString(),
          doseTimes: times,
          foodRelation: (act['foodRelation'] ?? 'none').toString(),
          profileId: prof.id,
        );
        await upsertMedication(med);
        return 'تمت إضافة الدواء «$name» بمواعيد: ${times.join('، ')}';
      }
      case 'update_medication': {
        final needle = (act['name'] ?? '').toString().trim().toLowerCase();
        final existing = medications.where((m) => m.name.toLowerCase().contains(needle)).firstOrNull;
        if (existing == null) return null;
        final rawTimes = act['doseTimes'];
        final nextTimes = rawTimes is List && rawTimes.isNotEmpty
            ? rawTimes.map((e) => e.toString()).toList()
            : existing.doseTimes;
        final updated = existing.copyWith(
          name: (act['newName'] ?? '').toString().trim().isNotEmpty ? act['newName'].toString().trim() : null,
          dosage: act['dosage'] != null ? act['dosage'].toString().trim() : null,
          doseTimes: nextTimes,
          foodRelation: act['foodRelation']?.toString(),
        );
        await upsertMedication(updated);
        return 'تم تعديل الدواء «${updated.name}»';
      }
      case 'delete_medication': {
        final needle = (act['name'] ?? '').toString().trim().toLowerCase();
        final existing = medications.where((m) => m.name.toLowerCase().contains(needle)).firstOrNull;
        if (existing == null) return null;
        await removeMedication(existing.id);
        return 'تم حذف الدواء «${existing.name}»';
      }
      case 'mark_dose_taken': {
        final needle = (act['name'] ?? '').toString().trim().toLowerCase();
        final existing = medications.where((m) => m.name.toLowerCase().contains(needle)).firstOrNull;
        if (existing == null) return null;
        final slot = act['doseTime']?.toString() ?? existing.doseTimes.first;
        await toggleDoseTaken(existing.id, slot);
        return 'تم تسجيل أخذ جرعة «${existing.name}»';
      }
      case 'log_vital': {
        final vType = (act['vitalType'] ?? 'bloodPressure').toString();
        final val = (act['valueText'] ?? '').toString().trim();
        if (val.isEmpty) return null;
        final reading = VitalReading(
          id: 'vital_${DateTime.now().millisecondsSinceEpoch}',
          type: vType,
          valueText: val,
          unit: (act['unit'] ?? '').toString(),
          level: (act['level'] ?? 'normal').toString(),
          measuredAt: DateTime.now().toIso8601String(),
          notes: (act['notes'] ?? '').toString(),
          profileId: prof.id,
        );
        await addVital(reading);
        return 'تم تسجيل القياس: $val ${reading.unit}';
      }
      case 'delete_vital': {
        if (vitals.isEmpty) return null;
        await removeVital(vitals.first.id);
        return 'تم حذف آخر قياس حيوي';
      }
      case 'add_lab_test': {
        final name = (act['name'] ?? '').toString().trim();
        if (name.isEmpty) return null;
        final lab = LabTest(
          id: 'lab_${DateTime.now().millisecondsSinceEpoch}',
          name: name,
          category: (act['category'] ?? 'دم').toString(),
          lab: (act['lab'] ?? '').toString(),
          result: (act['result'] ?? '').toString(),
          notes: (act['notes'] ?? '').toString(),
          testedAt: todayIsoKey(),
          profileId: prof.id,
        );
        await addLab(lab);
        return 'تم حفظ التحليل «$name» في الأرشيف';
      }
      case 'delete_lab_test': {
        final needle = (act['name'] ?? '').toString().trim().toLowerCase();
        final existing = labTests.where((l) => l.name.toLowerCase().contains(needle)).firstOrNull;
        if (existing == null) return null;
        await removeLab(existing.id);
        return 'تم حذف التحليل «${existing.name}»';
      }
      case 'add_doctor_note': {
        final content = (act['content'] ?? '').toString().trim();
        if (content.isEmpty) return null;
        final note = DoctorNote(
          id: 'note_${DateTime.now().millisecondsSinceEpoch}',
          doctorName: (act['doctorName'] ?? 'نبض AI').toString(),
          content: content,
          createdAt: todayIsoKey(),
          profileId: prof.id,
        );
        await addNote(note);
        return 'تم حفظ ملاحظة الطبيب';
      }
      case 'delete_doctor_note': {
        if (doctorNotes.isEmpty) return null;
        await removeNote(doctorNotes.first.id);
        return 'تم حذف ملاحظة الطبيب';
      }
      case 'add_profile': {
        final name = (act['name'] ?? '').toString().trim();
        if (name.isEmpty) return null;
        await addProfile(name, age: int.tryParse('${act['age'] ?? ''}'));
        return 'تمت إضافة ملف «$name»';
      }
      case 'rename_profile': {
        final target = _resolveProfile(act['name']?.toString());
        final newName = (act['newName'] ?? '').toString().trim();
        if (newName.isEmpty) return null;
        await updateProfile(target.id, newName, age: int.tryParse('${act['age'] ?? ''}'));
        return 'تم تعديل ملف «$newName»';
      }
      case 'delete_profile': {
        final target = _resolveProfile(act['name']?.toString());
        if (target.isDefault) return null;
        await removeProfile(target.id);
        return 'تم حذف ملف «${target.name}»';
      }
      case 'remember_fact': {
        final fact = (act['fact'] ?? '').toString().trim();
        if (fact.isEmpty) return null;
        await storage.addAiMemoryFact(fact);
        aiMemory = await storage.getAiMemory();
        notifyListeners();
        return 'تم الحفظ في الذاكرة الدائمة';
      }
      default:
        return null;
    }
  }
}
