import 'package:flutter_test/flutter_test.dart';
import 'package:nabd_ai/data/services/ai_streaming_service.dart';
import 'package:nabd_ai/domain/models/app_models.dart';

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
}
