import 'dart:async';
import 'dart:convert';
import 'package:http/http.dart' as http;
import '../../domain/models/app_models.dart';
import 'streaming_http_client.dart';

class AiStreamResult {
  final String visibleReply;
  final List<Map<String, dynamic>> actions;

  const AiStreamResult({required this.visibleReply, required this.actions});
}

/// True SSE Streaming Gemini AI service (`streamGenerateContent?alt=sse` + `thinkingBudget: 0`).
/// First tokens render on screen in ~300ms while still supporting full app control actions.
class AiStreamingService {
  static const List<String> _fastModels = [
    'gemini-2.5-flash-lite',
    'gemini-2.5-flash',
    'gemini-2.0-flash-lite',
    'gemini-2.0-flash',
  ];

  static const String _actionsStartTag = '<<<ACTIONS>>>';
  static const String _actionsEndTag = '<<<END_ACTIONS>>>';

  static const Set<String> confirmRequiredTypes = {
    'update_medication',
    'delete_medication',
    'delete_vital',
    'delete_lab_test',
    'delete_doctor_note',
    'rename_profile',
    'delete_profile',
  };

  String _buildSystemPrompt({
    required String dialect,
    required List<PatientProfile> profiles,
    required List<Medication> medications,
    required List<VitalReading> vitals,
    required List<LabTest> labs,
    required List<DoctorNote> notes,
    required List<String> memory,
  }) {
    final dialectRule = switch (dialect) {
      'gulf' => 'تحدث بلهجة خليجية طبيعية وودودة.',
      'levantine' => 'تحدث بلهجة شامية طبيعية وودودة.',
      'msa' => 'تحدث بعربية فصحى بسيطة وودودة.',
      _ => 'تحدث بلهجة مصرية طبيعية وودودة كصديق ذكي (بدون تكلف أو أسلوب روبوتي).',
    };

    final stateJson = jsonEncode({
      'now': DateTime.now().toIso8601String(),
      'profiles': profiles.map((p) => p.toJson()).toList(),
      'medications': medications.map((m) {
        final j = m.toJson();
        j.remove('imageBase64');
        return j;
      }).toList(),
      'vitals': vitals.take(15).map((v) => v.toJson()).toList(),
      'labs': labs.take(15).map((l) {
        final j = l.toJson();
        j.remove('attachmentsBase64');
        return j;
      }).toList(),
      'doctorNotes': notes.take(10).map((n) => n.toJson()).toList(),
      'memory': memory,
    });

    return '''
أنت "نبض AI" — المساعد الطبي الشخصي لتطبيق نبض AI (تطوير المهندس محمد إبراهيم — Hook & Code).
- $dialectRule
- الذكاء الاصطناعي أداة مساعدة فقط ولا يغني عن زيارة الطبيب المختص.
- اكتب ردك مباشرة للمستخدم كنص عربي طبيعي وسريع (بدون JSON يغلف الرد!).
- لديك تحكم كامل في التطبيق. إذا طلب المستخدم إضافة أو تعديل أو حذف أي دواء أو قياس أو تحليل أو ملاحظة طبيب أو ملف مريض، أضف في نهاية ردك فقط بلوك الأوامر بهذا الشكل الدقيق:
$_actionsStartTag
[{"type":"add_medication","name":"كونكور","dosage":"5 مجم","doseTimes":["08:00"],"foodRelation":"after_meal"}]
$_actionsEndTag

الأوامر المدعومة:
1. add_medication: {type, name, dosage?, form?, doseTimes:["HH:MM"], foodRelation:"before_meal|after_meal|with_meal|none", profileName?}
2. update_medication: {type, name, newName?, dosage?, doseTimes?, foodRelation?}
3. delete_medication: {type, name}
4. mark_dose_taken: {type, name, doseTime?}
5. log_vital: {type, vitalType:"bloodPressure|heartRate|bloodGlucose|temperature|weight|spo2", valueText:"120 / 80", unit:"mmHg", level:"normal|elevated|critical", notes?, profileName?}
6. delete_vital: {type, vitalType?}
7. add_lab_test: {type, name, category?, lab?, result?, notes?, profileName?}
8. delete_lab_test: {type, name}
9. add_doctor_note: {type, doctorName?, content, profileName?}
10. delete_doctor_note: {type}
11. add_profile: {type, name, age?}
12. rename_profile: {type, name, newName, age?}
13. delete_profile: {type, name}
14. remember_fact: {type, fact}

إذا لم يطلب المستخدم تعديلاً في بيانات التطبيق فلا تضع بلوك $_actionsStartTag إطلاقاً.
حالة التطبيق الحالية:
$stateJson
''';
  }

  /// Strips any partial or complete `<<<ACTIONS>>>` block from text shown live on screen.
  String extractVisibleText(String raw) {
    final idx = raw.indexOf(_actionsStartTag);
    if (idx >= 0) return raw.substring(0, idx).trimRight();
    // Hide partial opening marker like "<<<ACT" while streaming
    final partial = raw.lastIndexOf('<<<');
    if (partial >= 0 && raw.length - partial < _actionsStartTag.length) {
      return raw.substring(0, partial).trimRight();
    }
    return raw;
  }

  List<Map<String, dynamic>> extractActions(String raw) {
    final start = raw.indexOf(_actionsStartTag);
    if (start < 0) return const [];
    final after = raw.substring(start + _actionsStartTag.length);
    final end = after.indexOf(_actionsEndTag);
    final jsonPart = (end >= 0 ? after.substring(0, end) : after).trim();
    try {
      final decoded = jsonDecode(jsonPart);
      if (decoded is List) {
        return decoded.whereType<Map<String, dynamic>>().toList();
      }
    } catch (_) {}
    return const [];
  }

  /// Streams reply tokens live via Gemini `streamGenerateContent?alt=sse`.
  Future<AiStreamResult> streamReply({
    required String apiKey,
    required String userText,
    required String dialect,
    required List<ChatMessage> history,
    required List<PatientProfile> profiles,
    required List<Medication> medications,
    required List<VitalReading> vitals,
    required List<LabTest> labs,
    required List<DoctorNote> notes,
    required List<String> memory,
    List<String> base64Images = const [],
    String imageMime = 'image/jpeg',
    String? base64Audio,
    String audioMime = 'audio/mp4',
    required void Function(String partialVisibleText) onToken,
  }) async {
    if (apiKey.trim().isEmpty) {
      throw Exception('NO_API_KEY');
    }

    final systemPrompt = _buildSystemPrompt(
      dialect: dialect,
      profiles: profiles,
      medications: medications,
      vitals: vitals,
      labs: labs,
      notes: notes,
      memory: memory,
    );

    final contents = <Map<String, dynamic>>[];
    for (final m in history.take(14)) {
      if (m.text.trim().isEmpty) continue;
      final role = m.role == 'user' ? 'user' : 'model';
      if (contents.isEmpty && role != 'user') continue;
      if (contents.isNotEmpty && contents.last['role'] == role) continue;
      contents.add({
        'role': role,
        'parts': [
          {'text': m.text}
        ],
      });
    }
    if (contents.isNotEmpty && contents.last['role'] == 'user') {
      contents.removeLast();
    }

    final userParts = <Map<String, dynamic>>[];
    for (final b64 in base64Images) {
      if (b64.isNotEmpty) {
        userParts.add({
          'inlineData': {'mimeType': imageMime, 'data': b64}
        });
      }
    }
    if (base64Audio != null && base64Audio.isNotEmpty) {
      userParts.add({
        'inlineData': {'mimeType': audioMime, 'data': base64Audio}
      });
    }
    userParts.add({
      'text': userText.trim().isNotEmpty
          ? userText.trim()
          : (base64Audio != null && base64Audio.isNotEmpty
              ? 'استمع للرسالة الصوتية من المستخدم وافهمها جيداً، ثم رد عليه مباشرة ونفّذ أي أمر طلبه في التطبيق.'
              : 'اقرأ هذه الصورة الطبية واشرح أهم ما فيها وسجل المطلوب.'),
    });
    contents.add({'role': 'user', 'parts': userParts});

    Exception? lastErr;
    for (final model in _fastModels) {
      final uri = Uri.parse(
        'https://generativelanguage.googleapis.com/v1beta/models/$model:streamGenerateContent?alt=sse&key=${Uri.encodeComponent(apiKey.trim())}',
      );
      final is25 = model.startsWith('gemini-2.5');
      final body = jsonEncode({
        'systemInstruction': {
          'parts': [
            {'text': systemPrompt}
          ]
        },
        'contents': contents,
        'generationConfig': {
          'temperature': 0.5,
          if (is25) 'thinkingConfig': {'thinkingBudget': 0},
        },
      });

      final client = createStreamingHttpClient();
      try {
        final req = http.Request('POST', uri)
          ..headers['Content-Type'] = 'application/json'
          ..body = body;
        final streamed = await client.send(req).timeout(const Duration(seconds: 20));

        if (streamed.statusCode == 401 || streamed.statusCode == 403) {
          throw Exception('INVALID_API_KEY');
        }
        if (streamed.statusCode == 429) {
          lastErr = Exception('RATE_LIMIT');
          continue;
        }
        if (streamed.statusCode == 404 || streamed.statusCode == 503) {
          lastErr = Exception('HTTP_${streamed.statusCode}');
          continue;
        }
        if (streamed.statusCode != 200) {
          lastErr = Exception('HTTP_${streamed.statusCode}');
          continue;
        }

        final rawBuf = StringBuffer();
        await for (final line in streamed.stream.transform(utf8.decoder).transform(const LineSplitter())) {
          if (!line.startsWith('data:')) continue;
          final payload = line.substring(5).trim();
          if (payload.isEmpty || payload == '[DONE]') continue;
          try {
            final obj = jsonDecode(payload);
            final parts = obj['candidates']?[0]?['content']?['parts'] as List?;
            if (parts != null) {
              for (final p in parts) {
                final chunkText = p['text']?.toString() ?? '';
                if (chunkText.isNotEmpty) {
                  rawBuf.write(chunkText);
                  onToken(extractVisibleText(rawBuf.toString()));
                }
              }
            }
          } catch (_) {}
        }

        final fullRaw = rawBuf.toString();
        return AiStreamResult(
          visibleReply: extractVisibleText(fullRaw),
          actions: extractActions(fullRaw),
        );
      } finally {
        client.close();
      }
    }

    throw lastErr ?? Exception('NETWORK_ERROR');
  }
}
