import 'package:flutter/material.dart';
import 'package:share_plus/share_plus.dart';
import '../../../domain/models/app_models.dart';
import '../../core/app_state.dart';

class DoctorScreen extends StatelessWidget {
  final AppState appState;
  const DoctorScreen({super.key, required this.appState});

  Future<void> _openAddNote(BuildContext context) async {
    final docCtrl = TextEditingController();
    final contentCtrl = TextEditingController();

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => Padding(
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
            const SizedBox(height: 14),
            FilledButton(
              onPressed: () async {
                if (contentCtrl.text.trim().isEmpty) return;
                await appState.addNote(
                  DoctorNote(
                    id: 'note_${DateTime.now().millisecondsSinceEpoch}',
                    doctorName: docCtrl.text.trim().isEmpty ? 'الطبيب المعالج' : docCtrl.text.trim(),
                    content: contentCtrl.text.trim(),
                    createdAt: todayIsoKey(),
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
    );
  }

  void _shareReport() {
    final buf = StringBuffer('📋 التقرير الطبي الشامل — نبض AI\n');
    buf.writeln('التاريخ: ${todayIsoKey()}\n');
    buf.writeln('💊 الأدوية الحالية (${appState.medications.length}):');
    for (final m in appState.medications) {
      buf.writeln('- ${m.name} (${m.dosage}) — ${m.doseTimes.map(formatTime12h).join('، ')}');
    }
    buf.writeln('\n❤️ آخر القياسات (${appState.vitals.length}):');
    for (final v in appState.vitals.take(5)) {
      buf.writeln('- ${v.type}: ${v.valueText} ${v.unit} (${v.measuredAt})');
    }
    buf.writeln('\n🩺 ملاحظات الطبيب (${appState.doctorNotes.length}):');
    for (final n in appState.doctorNotes.take(5)) {
      buf.writeln('- ${n.doctorName}: ${n.content}');
    }
    Share.share(buf.toString(), subject: 'التقرير الطبي — نبض AI');
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final today = todayIsoKey();
    int totalSlots = 0;
    int takenSlots = 0;
    for (final m in appState.medications) {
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
            onPressed: _shareReport,
            icon: Icon(Icons.share_outlined, color: cs.primary),
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 90),
        children: [
          Card(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceAround,
                children: [
                  _statTile('$pct%', 'الالتزام اليوم', cs.primary),
                  _statTile('${appState.medications.length}', 'الأدوية', cs.primary),
                  _statTile('${appState.vitals.length}', 'القياسات', cs.primary),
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
                  onPressed: _shareReport,
                  icon: const Icon(Icons.share_outlined),
                  label: const Text('مشاركة التقرير'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 16),
          if (appState.doctorNotes.isEmpty)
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
            ...appState.doctorNotes.map(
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
                    onPressed: () => appState.removeNote(n.id),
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
          Text(value, style: TextStyle(fontSize: 22, fontWeight: FontWeight.w800, color: color)),
          const SizedBox(height: 2),
          Text(label, style: const TextStyle(fontSize: 12)),
        ],
      );
}
