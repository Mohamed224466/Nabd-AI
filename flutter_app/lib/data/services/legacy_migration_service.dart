import 'dart:convert';
import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../domain/models/app_models.dart';
import 'storage_service.dart';

/// Seamlessly migrates all existing v1.0.x user data from Android's `RKStorage`
/// SQLite database into our current offline storage on the first launch after update.
class LegacyMigrationService {
  static const _channel = MethodChannel('com.mohamedibrahim224466.MedReminder/legacy_migration');
  static const _kMigratedFlag = 'nabd_legacy_migrated_v1';

  final StorageService storage;
  LegacyMigrationService(this.storage);

  Future<bool> migrateIfNeeded() async {
    if (kIsWeb) return false;
    final prefs = await SharedPreferences.getInstance();
    if (prefs.getBool(_kMigratedFlag) == true) return false;

    try {
      final raw = await _channel.invokeMapMethod<String, String>('readLegacyStorage');
      if (raw == null || raw.isEmpty) {
        await prefs.setBool(_kMigratedFlag, true);
        return false;
      }
      final migrated = await migrateFromMap(raw);
      await prefs.setBool(_kMigratedFlag, true);
      return migrated;
    } catch (_) {
      return false;
    }
  }

  /// Pure data-conversion routine (tested directly in unit tests).
  Future<bool> migrateFromMap(Map<String, String> legacy) async {
    if (legacy.isEmpty) return false;
    var importedAnything = false;

    // 1. Onboarding status
    final onboardRaw = legacy['@has_completed_onboarding']?.trim().toLowerCase();
    if (onboardRaw == 'true' || onboardRaw == '1' || onboardRaw == '"true"') {
      await storage.setOnboardingComplete(true);
      importedAnything = true;
    }

    // 2. Profiles
    final profilesJson = _decodeList(legacy['@medreminder_profiles']);
    if (profilesJson.isNotEmpty) {
      final profiles = profilesJson.map((m) {
        return PatientProfile(
          id: (m['id'] ?? kDefaultProfileId).toString(),
          name: (m['name'] ?? 'أنا').toString(),
          age: m['age'] is int ? m['age'] as int : int.tryParse('${m['age'] ?? ''}'),
          isDefault: m['isDefault'] == true || m['id'] == kDefaultProfileId,
        );
      }).toList();
      await storage.saveProfiles(profiles);
      importedAnything = true;
    }

    // 3. Medications
    final medsJson = _decodeList(legacy['medreminder.medications']);
    if (medsJson.isNotEmpty) {
      final meds = medsJson.map((m) {
        final rawTimes = m['doseTimes'];
        List<String> times;
        if (rawTimes is List && rawTimes.isNotEmpty) {
          times = rawTimes.map((e) => e.toString()).toList();
        } else if (m['doseTime'] != null && m['doseTime'].toString().isNotEmpty) {
          times = [m['doseTime'].toString()];
        } else {
          times = ['08:00'];
        }
        final statuses = <String, String>{};
        if (m['doseStatuses'] is Map) {
          (m['doseStatuses'] as Map).forEach((k, v) => statuses[k.toString()] = v.toString());
        }
        return Medication(
          id: (m['id'] ?? 'med_${DateTime.now().millisecondsSinceEpoch}').toString(),
          name: (m['name'] ?? '').toString(),
          dosage: (m['dosage'] ?? '').toString(),
          form: (m['form'] ?? 'أقراص').toString(),
          doseTimes: times,
          foodRelation: (m['foodRelation'] ?? 'none').toString(),
          waitBeforeMealMins: (m['waitBeforeMealMins'] as num?)?.toInt() ?? 30,
          mealDurationMins: (m['mealDurationMins'] as num?)?.toInt() ?? 20,
          mealExtendMins: (m['mealExtendMins'] as num?)?.toInt() ?? 10,
          postMealWaitMins: (m['postMealWaitMins'] as num?)?.toInt() ?? 15,
          profileId: (m['profileId'] ?? kDefaultProfileId).toString(),
          doseStatuses: statuses,
          statusDate: (m['statusDate'] ?? '').toString(),
        );
      }).where((m) => m.name.isNotEmpty).toList();
      if (meds.isNotEmpty) {
        await storage.saveMedications(meds);
        await storage.setOnboardingComplete(true);
        importedAnything = true;
      }
    }

    // 4. Vitals
    final vitalsJson = _decodeList(legacy['medreminder.vitals']);
    if (vitalsJson.isNotEmpty) {
      final vitals = vitalsJson.map((v) {
        final type = (v['type'] ?? 'bloodPressure').toString();
        final valueMap = v['value'] is Map ? v['value'] as Map : const {};
        final valueText = _formatLegacyVitalValue(type, valueMap, v['valueText']?.toString());
        return VitalReading(
          id: (v['id'] ?? 'vital_${DateTime.now().millisecondsSinceEpoch}').toString(),
          type: type,
          valueText: valueText,
          unit: (v['unit'] ?? _defaultUnitFor(type)).toString(),
          device: (v['device'] ?? '').toString(),
          level: (v['level'] ?? 'normal').toString(),
          measuredAt: (v['measuredAt'] ?? todayIsoKey()).toString().split('T').first,
          notes: (v['notes'] ?? '').toString(),
          profileId: (v['profileId'] ?? kDefaultProfileId).toString(),
        );
      }).where((v) => v.valueText.isNotEmpty).toList();
      if (vitals.isNotEmpty) {
        await storage.saveVitals(vitals);
        importedAnything = true;
      }
    }

    // 5. Lab Tests
    final labsJson = _decodeList(legacy['medreminder.labTests']);
    if (labsJson.isNotEmpty) {
      final labs = labsJson.map((l) {
        return LabTest(
          id: (l['id'] ?? 'lab_${DateTime.now().millisecondsSinceEpoch}').toString(),
          name: (l['name'] ?? '').toString(),
          category: (l['category'] ?? 'دم').toString(),
          lab: (l['lab'] ?? '').toString(),
          result: (l['result'] ?? '').toString(),
          notes: (l['notes'] ?? '').toString(),
          testedAt: (l['testedAt'] ?? todayIsoKey()).toString().split('T').first,
          profileId: (l['profileId'] ?? kDefaultProfileId).toString(),
        );
      }).where((l) => l.name.isNotEmpty).toList();
      if (labs.isNotEmpty) {
        await storage.saveLabTests(labs);
        importedAnything = true;
      }
    }

    // 6. Doctor Notes
    final notesJson = _decodeList(legacy['@medreminder_doctor_notes']);
    if (notesJson.isNotEmpty) {
      final notes = notesJson.map((n) {
        return DoctorNote(
          id: (n['id'] ?? 'note_${DateTime.now().millisecondsSinceEpoch}').toString(),
          doctorName: (n['doctorName'] ?? 'الطبيب المعالج').toString(),
          content: (n['content'] ?? n['text'] ?? '').toString(),
          createdAt: (n['createdAt'] ?? todayIsoKey()).toString().split('T').first,
          profileId: (n['profileId'] ?? kDefaultProfileId).toString(),
        );
      }).where((n) => n.content.isNotEmpty).toList();
      if (notes.isNotEmpty) {
        await storage.saveDoctorNotes(notes);
        importedAnything = true;
      }
    }

    // 7. Settings (theme, language, sound/vibration, meal defaults)
    final settingsRaw = legacy['medreminder.settings'];
    if (settingsRaw != null && settingsRaw.isNotEmpty) {
      try {
        final s = jsonDecode(settingsRaw);
        if (s is Map) {
          if (s['theme'] is String) await storage.setThemeKey(s['theme'] as String);
          if (s['language'] is String) await storage.setLocaleCode(s['language'] as String);
          if (s['soundEnabled'] is bool) await storage.setSoundEnabled(s['soundEnabled'] as bool);
          if (s['vibrationEnabled'] is bool) await storage.setVibrationEnabled(s['vibrationEnabled'] as bool);
          if (s['defaultMealDuration'] is num) {
            await storage.setDefaultMealDuration((s['defaultMealDuration'] as num).toInt());
          }
          if (s['defaultWaitBeforeMeal'] is num) {
            await storage.setDefaultWaitBeforeMeal((s['defaultWaitBeforeMeal'] as num).toInt());
          }
          if (s['defaultWaitAfterMeal'] is num) {
            await storage.setDefaultWaitAfterMeal((s['defaultWaitAfterMeal'] as num).toInt());
          }
          importedAnything = true;
        }
      } catch (_) {}
    }

    // 8. Alarm tone & AI prefs
    final tone = legacy['@user_alarm_sound']?.replaceAll('"', '').trim();
    if (tone != null && tone.isNotEmpty) {
      await storage.setAlarmSound(tone);
      importedAnything = true;
    }

    final apiKey = legacy['@medreminder_gemini_api_key']?.replaceAll('"', '').trim();
    if (apiKey != null && apiKey.isNotEmpty) {
      await storage.setGeminiApiKey(apiKey);
      importedAnything = true;
    }

    final dialect = legacy['@medreminder_ai_dialect']?.replaceAll('"', '').trim();
    if (dialect != null && dialect.isNotEmpty) {
      await storage.setAiDialect(dialect);
      importedAnything = true;
    }

    final memRaw = legacy['@medreminder_ai_memory'];
    if (memRaw != null && memRaw.isNotEmpty) {
      try {
        final decoded = jsonDecode(memRaw);
        if (decoded is List) {
          for (final item in decoded) {
            await storage.addAiMemoryFact(item.toString());
          }
          importedAnything = true;
        }
      } catch (_) {}
    }

    final chatJson = _decodeList(legacy['@medreminder_chat_history']);
    if (chatJson.isNotEmpty) {
      final msgs = chatJson
          .map((c) => ChatMessage(
                id: (c['id'] ?? 'm_${DateTime.now().millisecondsSinceEpoch}').toString(),
                role: (c['role'] ?? 'assistant').toString(),
                text: (c['text'] ?? '').toString(),
              ))
          .where((m) => m.text.isNotEmpty)
          .toList();
      if (msgs.isNotEmpty) {
        await storage.saveChatHistory(msgs);
        importedAnything = true;
      }
    }

    return importedAnything;
  }

  List<Map<String, dynamic>> _decodeList(String? raw) {
    if (raw == null || raw.isEmpty) return const [];
    try {
      final decoded = jsonDecode(raw);
      if (decoded is List) {
        return decoded.whereType<Map<String, dynamic>>().toList();
      }
    } catch (_) {}
    return const [];
  }

  String _formatLegacyVitalValue(String type, Map valueMap, String? fallbackText) {
    if (fallbackText != null && fallbackText.trim().isNotEmpty) return fallbackText.trim();
    switch (type) {
      case 'bloodPressure':
        final sys = valueMap['systolic'];
        final dia = valueMap['diastolic'];
        if (sys != null || dia != null) return '${sys ?? '-'} / ${dia ?? '-'}';
        return '';
      case 'heartRate':
        return '${valueMap['bpm'] ?? ''}';
      case 'bloodGlucose':
        return '${valueMap['mgdl'] ?? ''}';
      case 'temperature':
        return '${valueMap['celsius'] ?? ''}';
      case 'weight':
        return '${valueMap['kg'] ?? ''}';
      case 'spo2':
        return '${valueMap['percent'] ?? ''}';
      default:
        return valueMap.values.isNotEmpty ? '${valueMap.values.first}' : '';
    }
  }

  String _defaultUnitFor(String type) => switch (type) {
        'bloodPressure' => 'mmHg',
        'heartRate' => 'bpm',
        'bloodGlucose' => 'mg/dL',
        'temperature' => '°C',
        'spo2' => '%',
        _ => 'kg',
      };
}
