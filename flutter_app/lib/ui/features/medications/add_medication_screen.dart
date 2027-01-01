import 'package:flutter/material.dart';
import '../../../domain/models/app_models.dart';
import '../../core/app_state.dart';

class AddMedicationScreen extends StatefulWidget {
  final AppState appState;
  final Medication? editing;

  const AddMedicationScreen({super.key, required this.appState, this.editing});

  @override
  State<AddMedicationScreen> createState() => _AddMedicationScreenState();
}

class _AddMedicationScreenState extends State<AddMedicationScreen> {
  final _nameCtrl = TextEditingController();
  final _dosageCtrl = TextEditingController();
  String _form = 'أقراص';
  String _foodRelation = 'none';
  String _profileId = kDefaultProfileId;
  List<String> _doseTimes = ['08:00'];
  bool _nameError = false;

  static const _forms = ['أقراص', 'كبسولات', 'شراب', 'حقن', 'نقط', 'بخاخ', 'مرهم', 'أخرى'];
  static const _relations = [
    ('before_meal', 'قبل الأكل'),
    ('after_meal', 'بعد الأكل'),
    ('with_meal', 'وسط الأكل'),
    ('none', 'غير مرتبط بطعام'),
  ];

  @override
  void initState() {
    super.initState();
    final e = widget.editing;
    if (e != null) {
      _nameCtrl.text = e.name;
      _dosageCtrl.text = e.dosage;
      _form = e.form;
      _foodRelation = e.foodRelation;
      _profileId = e.profileId;
      _doseTimes = List<String>.from(e.doseTimes);
    } else if (widget.appState.profiles.isNotEmpty) {
      _profileId = widget.appState.profiles.first.id;
    }
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _dosageCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickTime(int index) async {
    final parts = _doseTimes[index].split(':');
    final initial = TimeOfDay(
      hour: int.tryParse(parts[0]) ?? 8,
      minute: int.tryParse(parts.length > 1 ? parts[1] : '0') ?? 0,
    );
    final picked = await showTimePicker(context: context, initialTime: initial);
    if (picked == null) return;
    final formatted =
        '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}';
    setState(() => _doseTimes[index] = formatted);
  }

  Future<void> _save() async {
    if (_nameCtrl.text.trim().isEmpty) {
      setState(() => _nameError = true);
      return;
    }
    final med = Medication(
      id: widget.editing?.id ?? 'med_${DateTime.now().millisecondsSinceEpoch}',
      name: _nameCtrl.text.trim(),
      dosage: _dosageCtrl.text.trim(),
      form: _form,
      doseTimes: _doseTimes.toSet().toList()..sort(),
      foodRelation: _foodRelation,
      profileId: _profileId,
      doseStatuses: widget.editing?.doseStatuses ?? const {},
      statusDate: widget.editing?.statusDate ?? '',
    );
    await widget.appState.upsertMedication(med);
    if (mounted) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.editing != null ? 'تعديل الدواء' : 'إضافة دواء'),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: _nameCtrl,
              onChanged: (_) {
                if (_nameError) setState(() => _nameError = false);
              },
              decoration: InputDecoration(
                labelText: 'اسم الدواء *',
                hintText: 'مثال: كونكور 5 مجم',
                errorText: _nameError ? 'اسم الدواء مطلوب' : null,
                filled: true,
                fillColor: cs.surface,
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
              ),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _dosageCtrl,
              decoration: InputDecoration(
                labelText: 'الجرعة',
                hintText: 'مثال: قرص واحد، 5 مل',
                filled: true,
                fillColor: cs.surface,
                border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
              ),
            ),
            const SizedBox(height: 16),
            const Text('الشكل الدوائي', style: TextStyle(fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: _forms
                  .map(
                    (f) => ChoiceChip(
                      label: Text(f),
                      selected: _form == f,
                      onSelected: (_) => setState(() => _form = f),
                    ),
                  )
                  .toList(),
            ),
            const SizedBox(height: 16),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('مواعيد الجرعات اليومية', style: TextStyle(fontWeight: FontWeight.w700)),
                TextButton.icon(
                  onPressed: _doseTimes.length >= 6
                      ? null
                      : () => setState(() => _doseTimes.add('20:00')),
                  icon: const Icon(Icons.add, size: 18),
                  label: const Text('إضافة موعد'),
                ),
              ],
            ),
            ...List.generate(_doseTimes.length, (i) {
              return Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  leading: Icon(Icons.access_time, color: cs.primary),
                  title: Text('الجرعة ${i + 1}: ${formatTime12h(_doseTimes[i])}',
                      style: const TextStyle(fontWeight: FontWeight.w700)),
                  trailing: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      TextButton(onPressed: () => _pickTime(i), child: const Text('تغيير')),
                      if (_doseTimes.length > 1)
                        IconButton(
                          onPressed: () => setState(() => _doseTimes.removeAt(i)),
                          icon: Icon(Icons.close, color: cs.error, size: 20),
                        ),
                    ],
                  ),
                ),
              );
            }),
            const SizedBox(height: 14),
            const Text('العلاقة بالطعام', style: TextStyle(fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: _relations
                  .map(
                    (r) => ChoiceChip(
                      label: Text(r.$2),
                      selected: _foodRelation == r.$1,
                      onSelected: (_) => setState(() => _foodRelation = r.$1),
                    ),
                  )
                  .toList(),
            ),
            if (widget.appState.profiles.length > 1) ...[
              const SizedBox(height: 16),
              const Text('صاحب الدواء', style: TextStyle(fontWeight: FontWeight.w700)),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                children: widget.appState.profiles
                    .map(
                      (p) => ChoiceChip(
                        label: Text(p.name),
                        selected: _profileId == p.id,
                        onSelected: (_) => setState(() => _profileId = p.id),
                      ),
                    )
                    .toList(),
              ),
            ],
            const SizedBox(height: 24),
            FilledButton.icon(
              onPressed: _save,
              icon: const Icon(Icons.save_outlined),
              label: const Padding(
                padding: EdgeInsets.symmetric(vertical: 14),
                child: Text('حفظ الدواء', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
              ),
              style: FilledButton.styleFrom(
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
