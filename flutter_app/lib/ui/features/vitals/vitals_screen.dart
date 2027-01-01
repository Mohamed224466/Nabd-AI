import 'dart:async';
import 'package:flutter/material.dart';
import '../../core/app_icons.dart';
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
  String _selectedProfileId = 'all';
  bool get _running => _timer != null;

  static const _devices = [
    'جهاز ذراعي إلكتروني',
    'جهاز معصم',
    'جهاز زئبقي',
    'ساعة ذكية',
    'جهاز سكر منزلي',
    'ترمومتر رقمي',
  ];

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

  String _classifyLevel(String type, String v1, String v2) {
    final n1 = double.tryParse(v1);
    final n2 = double.tryParse(v2);
    if (n1 == null) return 'normal';
    switch (type) {
      case 'bloodPressure':
        if (n1 >= 160 || (n2 != null && n2 >= 100)) return 'critical';
        if (n1 >= 135 || (n2 != null && n2 >= 85)) return 'elevated';
        return 'normal';
      case 'bloodGlucose':
        if (n1 >= 250 || n1 < 65) return 'critical';
        if (n1 >= 140) return 'elevated';
        return 'normal';
      case 'temperature':
        if (n1 >= 39.0) return 'critical';
        if (n1 >= 37.6) return 'elevated';
        return 'normal';
      case 'spo2':
        if (n1 < 90) return 'critical';
        if (n1 < 95) return 'elevated';
        return 'normal';
      default:
        return 'normal';
    }
  }

  Future<void> _openAddDialog() async {
    String selectedType = 'bloodPressure';
    String selectedDevice = _devices.first;
    String profileId = _selectedProfileId != 'all'
        ? _selectedProfileId
        : (widget.appState.profiles.firstOrNull?.id ?? kDefaultProfileId);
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
          return SingleChildScrollView(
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
                const SizedBox(height: 12),
                const Text('نوع الجهاز', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: _devices
                      .map(
                        (d) => ChoiceChip(
                          label: Text(d, style: const TextStyle(fontSize: 12)),
                          selected: selectedDevice == d,
                          onSelected: (_) => setSheet(() => selectedDevice = d),
                        ),
                      )
                      .toList(),
                ),
                if (widget.appState.profiles.length > 1) ...[
                  const SizedBox(height: 10),
                  const Text('صاحب القياس', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 6,
                    children: widget.appState.profiles
                        .map(
                          (p) => ChoiceChip(
                            label: Text(p.name),
                            selected: profileId == p.id,
                            onSelected: (_) => setSheet(() => profileId = p.id),
                          ),
                        )
                        .toList(),
                  ),
                ],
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
                    final v1 = v1Ctrl.text.trim();
                    final v2 = v2Ctrl.text.trim();
                    if (v1.isEmpty || (isBp && v2.isEmpty)) return;
                    final valText = isBp ? '$v1 / $v2' : v1;
                    final level = _classifyLevel(selectedType, v1, v2);
                    await widget.appState.addVital(
                      VitalReading(
                        id: 'vital_${DateTime.now().millisecondsSinceEpoch}',
                        type: selectedType,
                        valueText: valText,
                        unit: meta.$3,
                        device: selectedDevice,
                        level: level,
                        measuredAt: todayIsoKey(),
                        notes: notesCtrl.text.trim(),
                        profileId: profileId,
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
        'bloodPressure' => MdiIcons.gauge,
        'heartRate' => MdiIcons.heartPulse,
        'bloodGlucose' => MdiIcons.waterOutline,
        'temperature' => MdiIcons.thermometer,
        'spo2' => MdiIcons.lungs,
        _ => MdiIcons.scaleBathroom,
      };

  String _labelFor(String type) => switch (type) {
        'bloodPressure' => 'ضغط الدم',
        'heartRate' => 'نبض القلب',
        'bloodGlucose' => 'سكر الدم',
        'temperature' => 'الحرارة',
        'spo2' => 'نسبة الأكسجين',
        _ => 'الوزن',
      };

  (String, Color) _levelBadge(String level) => switch (level) {
        'critical' => ('انتباه', Colors.red.shade700),
        'elevated' => ('مرتفع', Colors.orange.shade800),
        _ => ('طبيعي', Colors.green.shade700),
      };

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final state = widget.appState;
    final list = _selectedProfileId == 'all'
        ? state.vitals
        : state.vitals.where((v) => v.profileId == _selectedProfileId).toList();

    return Scaffold(
      appBar: AppBar(
        title: const Text('القياسات الحيوية', style: TextStyle(fontWeight: FontWeight.w800)),
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 90),
        children: [
          if (state.profiles.length > 1) ...[
            Wrap(
              spacing: 8,
              children: [
                ChoiceChip(
                  label: const Text('الكل'),
                  selected: _selectedProfileId == 'all',
                  onSelected: (_) => setState(() => _selectedProfileId = 'all'),
                ),
                ...state.profiles.map(
                  (p) => ChoiceChip(
                    label: Text(p.name),
                    selected: _selectedProfileId == p.id,
                    onSelected: (_) => setState(() => _selectedProfileId = p.id),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
          ],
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
                    Icon(MdiIcons.heartPulse, size: 42, color: cs.primary),
                    const SizedBox(height: 10),
                    const Text('لا توجد قياسات مسجلة بعد', style: TextStyle(fontWeight: FontWeight.w700)),
                  ],
                ),
              ),
            )
          else
            ...list.map((v) {
              final badge = _levelBadge(v.level);
              return Card(
                margin: const EdgeInsets.only(bottom: 10),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: badge.$2.withValues(alpha: 0.14),
                    child: Icon(_iconFor(v.type), color: badge.$2),
                  ),
                  title: Row(
                    children: [
                      Expanded(
                        child: Text(
                          '${_labelFor(v.type)}: ${v.valueText} ${v.unit}',
                          style: const TextStyle(fontWeight: FontWeight.w700),
                        ),
                      ),
                      Container(
                        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 2),
                        decoration: BoxDecoration(
                          color: badge.$2.withValues(alpha: 0.14),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          badge.$1,
                          style: TextStyle(fontSize: 11, fontWeight: FontWeight.w800, color: badge.$2),
                        ),
                      ),
                    ],
                  ),
                  subtitle: Text(
                    [
                      v.measuredAt,
                      if (v.device.isNotEmpty) v.device,
                      if (v.notes.isNotEmpty) v.notes,
                    ].join(' • '),
                  ),
                  trailing: IconButton(
                    icon: Icon(Icons.delete_outline, color: cs.error),
                    onPressed: () => state.removeVital(v.id),
                  ),
                ),
              );
            }),
        ],
      ),
    );
  }
}
