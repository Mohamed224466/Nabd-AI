import 'dart:async';
import 'package:flutter/material.dart';
import '../../../domain/models/app_models.dart';
import '../../core/app_state.dart';

class VitalsScreen extends StatefulWidget {
  final AppState appState;
  const VitalsScreen({super.key, required this.appState});

  @override
  State<VitalsScreen> createState() => _VitalsScreenState();
}

class _VitalsScreenState extends State<VitalsScreen> {
  static const int _restTotal = 300;
  int _restRemaining = _restTotal;
  Timer? _timer;
  bool get _running => _timer != null;

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  void _toggleTimer() {
    if (_running) {
      _timer?.cancel();
      setState(() => _timer = null);
      return;
    }
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_restRemaining <= 1) {
        _timer?.cancel();
        setState(() {
          _timer = null;
          _restRemaining = 0;
        });
      } else {
        setState(() => _restRemaining--);
      }
    });
    setState(() {});
  }

  void _resetTimer() {
    _timer?.cancel();
    setState(() {
      _timer = null;
      _restRemaining = _restTotal;
    });
  }

  String _fmtTimer(int secs) {
    final m = (secs ~/ 60).toString().padLeft(2, '0');
    final s = (secs % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  Future<void> _openAddDialog() async {
    String selectedType = 'bloodPressure';
    final v1Ctrl = TextEditingController();
    final v2Ctrl = TextEditingController();
    final notesCtrl = TextEditingController();

    const types = [
      ('bloodPressure', 'ضغط الدم', 'mmHg'),
      ('heartRate', 'نبض القلب', 'bpm'),
      ('bloodGlucose', 'سكر الدم', 'mg/dL'),
      ('temperature', 'الحرارة', '°C'),
      ('spo2', 'الأكسجين', '%'),
      ('weight', 'الوزن', 'kg'),
    ];

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) {
          final meta = types.firstWhere((e) => e.$1 == selectedType);
          final isBp = selectedType == 'bloodPressure';
          return Padding(
            padding: EdgeInsets.fromLTRB(16, 18, 16, MediaQuery.of(ctx).viewInsets.bottom + 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                const Text('إضافة قياس جديد', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: types
                      .map(
                        (e) => ChoiceChip(
                          label: Text(e.$2),
                          selected: selectedType == e.$1,
                          onSelected: (_) => setSheet(() => selectedType = e.$1),
                        ),
                      )
                      .toList(),
                ),
                const SizedBox(height: 12),
                if (isBp)
                  Row(
                    children: [
                      Expanded(
                        child: TextField(
                          controller: v1Ctrl,
                          keyboardType: TextInputType.number,
                          decoration: InputDecoration(
                            labelText: 'الانقباضي (120)',
                            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: TextField(
                          controller: v2Ctrl,
                          keyboardType: TextInputType.number,
                          decoration: InputDecoration(
                            labelText: 'الانبساطي (80)',
                            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                          ),
                        ),
                      ),
                    ],
                  )
                else
                  TextField(
                    controller: v1Ctrl,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: InputDecoration(
                      labelText: '${meta.$2} (${meta.$3})',
                      border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                    ),
                  ),
                const SizedBox(height: 10),
                TextField(
                  controller: notesCtrl,
                  decoration: InputDecoration(
                    labelText: 'ملاحظات (اختياري)',
                    border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                  ),
                ),
                const SizedBox(height: 14),
                FilledButton(
                  onPressed: () async {
                    final valText = isBp
                        ? '${v1Ctrl.text.trim()} / ${v2Ctrl.text.trim()}'
                        : v1Ctrl.text.trim();
                    if (v1Ctrl.text.trim().isEmpty || (isBp && v2Ctrl.text.trim().isEmpty)) return;
                    await widget.appState.addVital(
                      VitalReading(
                        id: 'vital_${DateTime.now().millisecondsSinceEpoch}',
                        type: selectedType,
                        valueText: valText,
                        unit: meta.$3,
                        measuredAt: todayIsoKey(),
                        notes: notesCtrl.text.trim(),
                      ),
                    );
                    if (ctx.mounted) Navigator.pop(ctx);
                  },
                  child: const Padding(
                    padding: EdgeInsets.symmetric(vertical: 12),
                    child: Text('حفظ القياس', style: TextStyle(fontWeight: FontWeight.w700)),
                  ),
                ),
              ],
            ),
          );
        },
      ),
    );
  }

  IconData _iconFor(String type) => switch (type) {
        'bloodPressure' => Icons.speed,
        'heartRate' => Icons.monitor_heart_outlined,
        'bloodGlucose' => Icons.water_drop_outlined,
        'temperature' => Icons.thermostat_outlined,
        'spo2' => Icons.air_outlined,
        _ => Icons.monitor_weight_outlined,
      };

  String _labelFor(String type) => switch (type) {
        'bloodPressure' => 'ضغط الدم',
        'heartRate' => 'نبض القلب',
        'bloodGlucose' => 'سكر الدم',
        'temperature' => 'الحرارة',
        'spo2' => 'نسبة الأكسجين',
        _ => 'الوزن',
      };

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final list = widget.appState.vitals;

    return Scaffold(
      appBar: AppBar(
        title: const Text('القياسات الحيوية', style: TextStyle(fontWeight: FontWeight.w800)),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 90),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 26,
                    backgroundColor: cs.primaryContainer,
                    child: Icon(Icons.timer_outlined, color: cs.primary),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text('تايمر الراحة قبل القياس', style: TextStyle(fontWeight: FontWeight.w700)),
                        Text('اجلس بهدوء 5 دقائق قبل قياس ضغط الدم',
                            style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
                        const SizedBox(height: 6),
                        Text(
                          _fmtTimer(_restRemaining),
                          style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: cs.primary),
                        ),
                      ],
                    ),
                  ),
                  Column(
                    children: [
                      FilledButton.tonal(
                        onPressed: _toggleTimer,
                        child: Text(_running ? 'إيقاف' : 'ابدأ'),
                      ),
                      TextButton(onPressed: _resetTimer, child: const Text('إعادة')),
                    ],
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          FilledButton.icon(
            onPressed: _openAddDialog,
            icon: const Icon(Icons.add),
            label: const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: Text('إضافة قياس جديد', style: TextStyle(fontWeight: FontWeight.w700)),
            ),
          ),
          const SizedBox(height: 16),
          if (list.isEmpty)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(28),
                child: Column(
                  children: [
                    Icon(Icons.monitor_heart_outlined, size: 42, color: cs.primary),
                    const SizedBox(height: 10),
                    const Text('لا توجد قياسات مسجلة بعد', style: TextStyle(fontWeight: FontWeight.w700)),
                  ],
                ),
              ),
            )
          else
            ...list.map(
              (v) => Card(
                margin: const EdgeInsets.only(bottom: 10),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: cs.primaryContainer,
                    child: Icon(_iconFor(v.type), color: cs.primary),
                  ),
                  title: Text('${_labelFor(v.type)}: ${v.valueText} ${v.unit}',
                      style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('${v.measuredAt}${v.notes.isNotEmpty ? ' • ${v.notes}' : ''}'),
                  trailing: IconButton(
                    icon: Icon(Icons.delete_outline, color: cs.error),
                    onPressed: () => widget.appState.removeVital(v.id),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
