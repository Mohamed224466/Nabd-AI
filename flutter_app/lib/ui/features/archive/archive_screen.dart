import 'package:flutter/material.dart';
import '../../../domain/models/app_models.dart';
import '../../core/app_state.dart';

class ArchiveScreen extends StatelessWidget {
  final AppState appState;
  const ArchiveScreen({super.key, required this.appState});

  Future<void> _openAddLab(BuildContext context) async {
    final nameCtrl = TextEditingController();
    final labCtrl = TextEditingController();
    final resCtrl = TextEditingController();
    String category = 'دم';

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
              const Text('إضافة تحليل أو أشعة', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
              const SizedBox(height: 12),
              TextField(
                controller: nameCtrl,
                decoration: InputDecoration(
                  labelText: 'اسم التحليل أو الأشعة *',
                  hintText: 'مثال: صورة دم CBC',
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 6,
                children: ['دم', 'سكر تراكمي', 'أشعة', 'قلب', 'أخرى']
                    .map(
                      (c) => ChoiceChip(
                        label: Text(c),
                        selected: category == c,
                        onSelected: (_) => setSheet(() => category = c),
                      ),
                    )
                    .toList(),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: labCtrl,
                decoration: InputDecoration(
                  labelText: 'اسم المعمل أو المركز (اختياري)',
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: resCtrl,
                decoration: InputDecoration(
                  labelText: 'النتيجة أو الملخص (اختياري)',
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
                ),
              ),
              const SizedBox(height: 14),
              FilledButton(
                onPressed: () async {
                  if (nameCtrl.text.trim().isEmpty) return;
                  await appState.addLab(
                    LabTest(
                      id: 'lab_${DateTime.now().millisecondsSinceEpoch}',
                      name: nameCtrl.text.trim(),
                      category: category,
                      lab: labCtrl.text.trim(),
                      result: resCtrl.text.trim(),
                      testedAt: todayIsoKey(),
                    ),
                  );
                  if (ctx.mounted) Navigator.pop(ctx);
                },
                child: const Padding(
                  padding: EdgeInsets.symmetric(vertical: 12),
                  child: Text('حفظ في الأرشيف', style: TextStyle(fontWeight: FontWeight.w700)),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final labs = appState.labTests;
    return Scaffold(
      appBar: AppBar(title: const Text('أرشيف الفحوصات', style: TextStyle(fontWeight: FontWeight.w800))),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 90),
        children: [
          FilledButton.icon(
            onPressed: () => _openAddLab(context),
            icon: const Icon(Icons.add),
            label: const Padding(
              padding: EdgeInsets.symmetric(vertical: 12),
              child: Text('إضافة تحليل أو أشعة', style: TextStyle(fontWeight: FontWeight.w700)),
            ),
          ),
          const SizedBox(height: 16),
          if (labs.isEmpty)
            Card(
              child: Padding(
                padding: const EdgeInsets.all(28),
                child: Column(
                  children: [
                    Icon(Icons.folder_copy_outlined, size: 42, color: cs.primary),
                    const SizedBox(height: 10),
                    const Text('لا توجد فحوصات مضافة بعد', style: TextStyle(fontWeight: FontWeight.w700)),
                  ],
                ),
              ),
            )
          else
            ...labs.map(
              (l) => Card(
                margin: const EdgeInsets.only(bottom: 10),
                child: ListTile(
                  leading: CircleAvatar(
                    backgroundColor: cs.primaryContainer,
                    child: Icon(Icons.description_outlined, color: cs.primary),
                  ),
                  title: Text(l.name, style: const TextStyle(fontWeight: FontWeight.w700)),
                  subtitle: Text(
                    '${l.category}${l.lab.isNotEmpty ? ' • ${l.lab}' : ''} • ${l.testedAt}${l.result.isNotEmpty ? '\n${l.result}' : ''}',
                  ),
                  trailing: IconButton(
                    icon: Icon(Icons.delete_outline, color: cs.error),
                    onPressed: () => appState.removeLab(l.id),
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
