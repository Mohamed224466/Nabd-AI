import 'dart:convert';
import 'package:flutter_test/flutter_test.dart';
import 'package:nabd_ai/data/services/ai_streaming_service.dart';
import 'package:nabd_ai/data/services/legacy_migration_service.dart';
import 'package:nabd_ai/data/services/storage_service.dart';
import 'package:nabd_ai/domain/models/app_models.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() {
  test('formatTime12h formats morning and evening Arabic times cleanly', () {
    expect(formatTime12h('08:00'), '8:00 ص');
    expect(formatTime12h('20:30'), '8:30 م');
    expect(formatTime12h('00:15'), '12:15 ص');
  });

  test('AiStreamingService strips hidden actions block while preserving reply', () {
    final svc = AiStreamingService();
    const raw =
        'حاضر يا محمد، هضيفلك كونكور 5 مجم الساعة 8 الصبح.\n<<<ACTIONS>>>\n[{"type":"add_medication","name":"كونكور"}]\n<<<END_ACTIONS>>>';
    expect(svc.extractVisibleText(raw), 'حاضر يا محمد، هضيفلك كونكور 5 مجم الساعة 8 الصبح.');
    final actions = svc.extractActions(raw);
    expect(actions.length, 1);
    expect(actions.first['name'], 'كونكور');
  });

  test('LegacyMigrationService imports v1.0.x RKStorage data cleanly', () async {
    SharedPreferences.setMockInitialValues({});
    final storage = StorageService();
    final migrator = LegacyMigrationService(storage);

    final ok = await migrator.migrateFromMap({
      '@has_completed_onboarding': 'true',
      '@medreminder_profiles': jsonEncode([
        {'id': 'default', 'name': 'محمد', 'age': 32, 'isDefault': true},
      ]),
      'medreminder.medications': jsonEncode([
        {
          'id': 'm1',
          'name': 'كونكور',
          'dosage': '5 مجم',
          'form': 'أقراص',
          'doseTimes': ['08:00', '20:00'],
          'foodRelation': 'after_meal',
        },
      ]),
      'medreminder.vitals': jsonEncode([
        {
          'id': 'v1',
          'type': 'bloodPressure',
          'value': {'systolic': 125, 'diastolic': 82},
          'unit': 'mmHg',
          'measuredAt': '2026-12-20T10:00:00Z',
        },
      ]),
      '@medreminder_gemini_api_key': 'AIzaTestKey123',
      'medreminder.settings': jsonEncode({'theme': 'calm', 'language': 'ar'}),
    });

    expect(ok, isTrue);
    expect(await storage.hasCompletedOnboarding(), isTrue);
    final meds = await storage.getMedications();
    expect(meds.length, 1);
    expect(meds.first.name, 'كونكور');
    expect(meds.first.doseTimes, ['08:00', '20:00']);
    final vitals = await storage.getVitals();
    expect(vitals.length, 1);
    expect(vitals.first.valueText, '125 / 82');
    expect(await storage.getGeminiApiKey(), 'AIzaTestKey123');
    expect(await storage.getThemeKey(), 'calm');
  });
}
