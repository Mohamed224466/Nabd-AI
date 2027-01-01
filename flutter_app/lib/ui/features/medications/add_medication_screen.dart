import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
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
  final _picker = ImagePicker();

  String _form = 'أقراص';
  String _foodRelation = 'none';
  String _profileId = kDefaultProfileId;
  List<String> _doseTimes = ['08:00'];
  String? _imageBase64;
  late int _waitBeforeMealMins;
  late int _mealDurationMins;
  late int _mealExtendMins;
  late int _postMealWaitMins;
  bool _nameError = false;

  static const _forms = ['أقراص', 'كبسولات', 'شراب', 'حقن', 'نقط', 'بخاخ', 'مرهم', 'أخرى'];
  static const _relations = [
    ('before_meal', 'قبل الأكل'),
    ('after_meal', 'بعد الأكل'),
    ('with_meal', 'وسط الأكل'),
    ('none', 'غير مرتبط بطعام'),
  ];
  static const _freqPresets = [
    ('مرة يومياً', ['08:00']),
    ('مرتين يومياً', ['08:00', '20:00']),
    ('3 مرات يومياً', ['08:00', '14:00', '20:00']),
    ('4 مرات يومياً', ['08:00', '12:00', '16:00', '20:00']),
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
      _imageBase64 = e.imageBase64;
      _waitBeforeMealMins = e.waitBeforeMealMins;
      _mealDurationMins = e.mealDurationMins;
      _mealExtendMins = e.mealExtendMins;
      _postMealWaitMins = e.postMealWaitMins;
    } else {
      _waitBeforeMealMins = widget.appState.defaultWaitBeforeMeal;
      _mealDurationMins = widget.appState.defaultMealDuration;
      _mealExtendMins = 10;
      _postMealWaitMins = widget.appState.defaultWaitAfterMeal;
      if (widget.appState.profiles.isNotEmpty) {
        _profileId = widget.appState.profiles.first.id;
      }
    }
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _dosageCtrl.dispose();
    super.dispose();
  }

  Future<void> _pickPhoto(ImageSource source) async {
    try {
      final picked = await _picker.pickImage(source: source, imageQuality: 65, maxWidth: 640);
      if (picked == null) return;
      final bytes = await picked.readAsBytes();
      setState(() => _imageBase64 = base64Encode(bytes));
    } catch (_) {}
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
      waitBeforeMealMins: _waitBeforeMealMins,
      mealDurationMins: _mealDurationMins,
      mealExtendMins: _mealExtendMins,
      postMealWaitMins: _postMealWaitMins,
      imageBase64: _imageBase64,
      profileId: _profileId,
      doseStatuses: widget.editing?.doseStatuses ?? const {},
      statusDate: widget.editing?.statusDate ?? '',
    );
    await widget.appState.upsertMedication(med);
    if (mounted) Navigator.pop(context);
  }

  Widget _stepperRow(String label, int value, void Function(int) onChanged, {int min = 5, int max = 120, int step = 5}) {
    final cs = Theme.of(context).colorScheme;
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 6),
      child: Row(
        children: [
          Expanded(child: Text(label, style: const TextStyle(fontSize: 13.5, fontWeight: FontWeight.w600))),
          IconButton.outlined(
            visualDensity: VisualDensity.compact,
            onPressed: value > min ? () => onChanged(value - step) : null,
            icon: const Icon(Icons.remove, size: 18),
          ),
          SizedBox(
            width: 56,
            child: Text(
              '$value د',
              textAlign: TextAlign.center,
              style: TextStyle(fontWeight: FontWeight.w800, color: cs.primary),
            ),
          ),
          IconButton.outlined(
            visualDensity: VisualDensity.compact,
            onPressed: value < max ? () => onChanged(value + step) : null,
            icon: const Icon(Icons.add, size: 18),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.editing != null ? 'تعديل الدواء' : 'إضافة دواء'),
      ),
      body: SingleChildScrollView(
        padding: const EdgeInsets.fromLTRB(16, 10, 16, 32),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            // Medication Photo Card
            Card(
              child: Padding(
                padding: const EdgeInsets.all(14),
                child: Row(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(14),
                      child: _imageBase64 != null
                          ? Image.memory(
                              base64Decode(_imageBase64!),
                              width: 66,
                              height: 66,
                              fit: BoxFit.cover,
                            )
                          : Container(
                              width: 66,
                              height: 66,
                              color: cs.primaryContainer,
                              child: Icon(Icons.medication_outlined, color: cs.primary, size: 32),
                            ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Text('صورة علبة الدواء (اختياري)', style: TextStyle(fontWeight: FontWeight.w700)),
                          const SizedBox(height: 6),
                          Wrap(
                            spacing: 6,
                            children: [
                              OutlinedButton.icon(
                                onPressed: () => _pickPhoto(ImageSource.gallery),
                                icon: const Icon(Icons.photo_library_outlined, size: 16),
                                label: const Text('المعرض', style: TextStyle(fontSize: 12)),
                              ),
                              OutlinedButton.icon(
                                onPressed: () => _pickPhoto(ImageSource.camera),
                                icon: const Icon(Icons.camera_alt_outlined, size: 16),
                                label: const Text('كاميرا', style: TextStyle(fontSize: 12)),
                              ),
                              if (_imageBase64 != null)
                                IconButton(
                                  tooltip: 'حذف الصورة',
                                  onPressed: () => setState(() => _imageBase64 = null),
                                  icon: Icon(Icons.delete_outline, color: cs.error, size: 20),
                                ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 14),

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

            // Quick frequency presets
            const Text('تكرار الجرعات يومياً', style: TextStyle(fontWeight: FontWeight.w700)),
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              children: _freqPresets
                  .map(
                    (p) => ChoiceChip(
                      label: Text(p.$1),
                      selected: _doseTimes.length == p.$2.length,
                      onSelected: (_) => setState(() => _doseTimes = List<String>.from(p.$2)),
                    ),
                  )
                  .toList(),
            ),
            const SizedBox(height: 10),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('مواعيد الجرعات', style: TextStyle(fontWeight: FontWeight.w700)),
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

            if (_foodRelation == 'before_meal') ...[
              const SizedBox(height: 10),
              Card(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                  child: _stepperRow(
                    'الانتظار قبل الأكل',
                    _waitBeforeMealMins,
                    (v) => setState(() => _waitBeforeMealMins = v),
                  ),
                ),
              ),
            ],
            if (_foodRelation == 'after_meal') ...[
              const SizedBox(height: 10),
              Card(
                child: Padding(
                  padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                  child: Column(
                    children: [
                      _stepperRow(
                        'مدة الوجبة الافتراضية',
                        _mealDurationMins,
                        (v) => setState(() => _mealDurationMins = v),
                      ),
                      const Divider(height: 8),
                      _stepperRow(
                        'تمديد "لسه باكل"',
                        _mealExtendMins,
                        (v) => setState(() => _mealExtendMins = v),
                        max: 60,
                      ),
                      const Divider(height: 8),
                      _stepperRow(
                        'الانتظار بعد الأكل',
                        _postMealWaitMins,
                        (v) => setState(() => _postMealWaitMins = v),
                      ),
                    ],
                  ),
                ),
              ),
            ],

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
            ),
          ],
        ),
      ),
    );
  }
}
