import 'package:flutter/material.dart';
import 'package:share_plus/share_plus.dart';
import '../../../domain/models/app_models.dart';
import '../../core/app_state.dart';

class DoctorScreen extends StatefulWidget {
  final AppState appState;
  const DoctorScreen({super.key, required this.appState});

  @override
  State<DoctorScreen> createState() => _DoctorScreenState();
}

class _DoctorScreenState extends State<DoctorScreen> {
  String _selectedProfileId = 'all';

  Future<void> _openAddNote(BuildContext context) async {
    final docCtrl = TextEditingController();
    final contentCtrl = TextEditingController();
    String profileId = _selectedProfileId != 'all'
        ? _selectedProfileId
        : (widget.appState.profiles.firstOrNull?.id ?? kDefaultProfileId);

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => Padding(
          padding: EdgeInsets.fromLTRB(16, 18, 16, MediaQuery.of(ctx).viewInsets.bottom + 20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text('إضافة ملاحظة طبيب', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 12),
              TextField(
                controller: docCtrl,
                decoration: InputDecoration(
                  labelText: 'اسم الطبيب أو التخصص',
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: contentCtrl,
                maxLines: 3,
                decoration: InputDecoration(
                  labelText: 'ملاحظات الزيارة أو أسئلتك للطبيب *',
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
              if (widget.appState.profiles.length > 1) ...[
                const SizedBox(height: 10),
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
              const SizedBox(height: 14),
              FilledButton(
                onPressed: () async {
                  if (contentCtrl.text.trim().isEmpty) return;
                  await widget.appState.addNote(
                    DoctorNote(
                      id: 'note_${DateTime.now().millisecondsSinceEpoch}',
                      doctorName: docCtrl.text.trim().isEmpty ? 'الطبيب المعالج' : docCtrl.text.trim(),
                      content: contentCtrl.text.trim(),
                      createdAt: todayIsoKey(),
                      profileId: profileId,
                    ),
                  );
                  if (ctx.mounted) Navigator.pop(ctx);
                },
                child: const Padding(
                  padding: EdgeInsets.symmetric(vertical: 12),
                  child: Text('حفظ الملاحظة', style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _shareReport(
    List<Medication> meds,
    List<VitalReading> vitals,
    List<LabTest> labs,
    List<DoctorNote> notes,
  ) {
    final prof = _selectedProfileId == 'all'
        ? 'جميع أفراد العائلة'
        : (widget.appState.profiles.where((p) => p.id == _selectedProfileId).firstOrNull?.name ?? 'المريض');
    final buf = StringBuffer('📋 التقرير الطبي الشامل — نبض AI\n');
    buf.writeln('المريض: $prof • التاريخ: ${todayIsoKey()}\n');
    buf.writeln('💊 الأدوية الحالية (${meds.length}):');
    for (final m in meds) {
      buf.writeln('- ${m.name} (${m.dosage}) — ${m.doseTimes.map(formatTime12h).join('، ')}');
    }
    buf.writeln('\n❤️ آخر القياسات (${vitals.length}):');
    for (final v in vitals.take(6)) {
      buf.writeln('- ${v.type}: ${v.valueText} ${v.unit} (${v.measuredAt})');
    }
    buf.writeln('\n🧪 التحاليل والفحوصات (${labs.length}):');
    for (final l in labs.take(6)) {
      buf.writeln('- ${l.name} (${l.testedAt}): ${l.result}');
    }
    buf.writeln('\n🩺 ملاحظات الطبيب (${notes.length}):');
    for (final n in notes.take(6)) {
      buf.writeln('- ${n.doctorName}: ${n.content}');
    }
    Share.share(buf.toString(), subject: 'التقرير الطبي — نبض AI');
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final state = widget.appState;
    final today = todayIsoKey();

    final meds = _selectedProfileId == 'all'
        ? state.medications
        : state.medications.where((m) => m.profileId == _selectedProfileId).toList();
    final vitals = _selectedProfileId == 'all'
        ? state.vitals
        : state.vitals.where((v) => v.profileId == _selectedProfileId).toList();
    final labs = _selectedProfileId == 'all'
        ? state.labTests
        : state.labTests.where((l) => l.profileId == _selectedProfileId).toList();
    final notes = _selectedProfileId == 'all'
        ? state.doctorNotes
        : state.doctorNotes.where((n) => n.profileId == _selectedProfileId).toList();

    int totalSlots = 0;
    int takenSlots = 0;
    for (final m in meds) {
      for (final t in m.doseTimes) {
        totalSlots++;
        if (m.statusForSlot(t, today) == 'taken') takenSlots++;
      }
    }
    final pct = totalSlots > 0 ? ((takenSlots / totalSlots) * 100).round() : 0;

    return Scaffold(
      appBar: AppBar(
        title: const Text('ملف الطبيب', style: TextStyle(fontWeight: FontWeight.w800)),
        actions: [
          IconButton(
            tooltip: 'مشاركة التقرير',
            onPressed: () => _shareReport(meds, vitals, labs, notes),
            icon: Icon(Icons.share_outlined, color: cs.primary),
          ),
        ],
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
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: [
                  _statTile('$pct%', 'الالتزام', cs.primary),
                  _statTile('${meds.length}', 'الأدوية', cs.primary),
                  _statTile('${vitals.length}', 'القياسات', cs.primary),
                  _statTile('${labs.length}', 'التحاليل', cs.primary),
                ],
              ),
            ),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: FilledButton.icon(
                  onPressed: () => _openAddNote(context),
                  icon: const Icon(Icons.add),
                  label: const Text('إضافة ملاحظة'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: () => _shareReport(meds, vitals, labs, notes),
                  icon: const Icon(Icons.share_outlined),
                  label: const Text('مشاركة التقرير'),
                ),
              ),
            ],
          ),
          if (meds.isNotEmpty) ...[
            const SizedBox(height: 16),
            const Text('الأدوية الحالية للمريض', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
            const SizedBox(height: 8),
            Card(
              child: Column(
                children: meds
                    .map(
                      (m) => ListTile(
                        dense: true,
                        leading: Icon(Icons.medication_outlined, color: cs.primary),
                        title: Text(m.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                        subtitle: Text(
                          '${m.dosage.isNotEmpty ? '${m.dosage} • ' : ''}${m.doseTimes.map(formatTime12h).join('، ')}',
                        ),
                      ),
                    )
                    .toList(),
              ),
            ),
          ],
          const SizedBox(height: 16),
          const Text('ملاحظات الزيارات', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 15)),
          const SizedBox(height: 8),
          if (notes.isEmpty)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(28),
                child: Column(
                  children: [
                    Icon(Icons.medical_information_outlined, size: 42, color: cs.primary),
                    const SizedBox(height: 10),
                    const Text('لا توجد ملاحظات طبيب بعد', style: TextStyle(fontWeight: FontWeight.w700)),
                  ],
                ),
              ),
            )
          else
            ...notes.map(
              (n) => Card(
                margin: const EdgeInsets.only(bottom: 10),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: cs.primaryContainer,
                    child: Icon(Icons.local_hospital_outlined, color: cs.primary),
                  ),
                  title: Text(n.doctorName, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text('${n.content}\n${n.createdAt}'),
                  trailing: IconButton(
                    icon: Icon(Icons.delete_outline, color: cs.error),
                    onPressed: () => state.removeNote(n.id),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }

  Widget _statTile(String value, String label, Color color) => Column(
        children: [
          Text(value, style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800, color: color)),
          const SizedBox(height: 2),
          Text(label, style: const TextStyle(fontSize: 12)),
        ],
      );
}
