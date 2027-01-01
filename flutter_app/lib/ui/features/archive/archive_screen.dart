import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import '../../core/app_icons.dart';
import '../../../domain/models/app_models.dart';
import '../../core/app_state.dart';

class ArchiveScreen extends StatefulWidget {
  final AppState appState;
  const ArchiveScreen({super.key, required this.appState});

  @override
  State<ArchiveScreen> createState() => _ArchiveScreenState();
}

class _ArchiveScreenState extends State<ArchiveScreen> {
  final _picker = ImagePicker();
  String _selectedProfileId = 'all';

  Future<void> _openAddLab(BuildContext context) async {
    final nameCtrl = TextEditingController();
    final labCtrl = TextEditingController();
    final resCtrl = TextEditingController();
    String category = 'دم';
    String profileId = _selectedProfileId != 'all'
        ? _selectedProfileId
        : (widget.appState.profiles.firstOrNull?.id ?? kDefaultProfileId);
    final attachments = <String>[];

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheet) => SingleChildScrollView(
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
              if (widget.appState.profiles.length > 1) ...[
                const SizedBox(height: 10),
                const Text('صاحب الفحص', style: TextStyle(fontWeight: FontWeight.w700, fontSize: 13)),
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
              const SizedBox(height: 12),
              Row(
                children: [
                  OutlinedButton.icon(
                    onPressed: () async {
                      try {
                        final picked = await _picker.pickImage(source: ImageSource.gallery, imageQuality: 70, maxWidth: 1024);
                        if (picked != null) {
                          final bytes = await picked.readAsBytes();
                          setSheet(() => attachments.add(base64Encode(bytes)));
                        }
                      } catch (_) {}
                    },
                    icon: const Icon(Icons.photo_library_outlined, size: 17),
                    label: const Text('إرفاق صورة'),
                  ),
                  const SizedBox(width: 8),
                  OutlinedButton.icon(
                    onPressed: () async {
                      try {
                        final picked = await _picker.pickImage(source: ImageSource.camera, imageQuality: 70, maxWidth: 1024);
                        if (picked != null) {
                          final bytes = await picked.readAsBytes();
                          setSheet(() => attachments.add(base64Encode(bytes)));
                        }
                      } catch (_) {}
                    },
                    icon: const Icon(Icons.camera_alt_outlined, size: 17),
                    label: const Text('تصوير'),
                  ),
                ],
              ),
              if (attachments.isNotEmpty) ...[
                const SizedBox(height: 10),
                SizedBox(
                  height: 76,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    itemCount: attachments.length,
                    separatorBuilder: (_, __) => const SizedBox(width: 8),
                    itemBuilder: (_, i) => Stack(
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(10),
                          child: Image.memory(
                            base64Decode(attachments[i]),
                            width: 76,
                            height: 76,
                            fit: BoxFit.cover,
                          ),
                        ),
                        Positioned(
                          top: 2,
                          right: 2,
                          child: InkWell(
                            onTap: () => setSheet(() => attachments.removeAt(i)),
                            child: const CircleAvatar(
                              radius: 11,
                              backgroundColor: Colors.black54,
                              child: Icon(Icons.close, size: 14, color: Colors.white),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
              const SizedBox(height: 14),
              FilledButton(
                onPressed: () async {
                  if (nameCtrl.text.trim().isEmpty) return;
                  await widget.appState.addLab(
                    LabTest(
                      id: 'lab_${DateTime.now().millisecondsSinceEpoch}',
                      name: nameCtrl.text.trim(),
                      category: category,
                      lab: labCtrl.text.trim(),
                      result: resCtrl.text.trim(),
                      testedAt: todayIsoKey(),
                      attachmentsBase64: List<String>.from(attachments),
                      profileId: profileId,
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

  void _openPhotoViewer(BuildContext context, List<String> images, int initialIndex) {
    showDialog<void>(
      context: context,
      builder: (ctx) => Dialog.fullscreen(
        backgroundColor: Colors.black,
        child: Stack(
          children: [
            PageView.builder(
              controller: PageController(initialPage: initialIndex),
              itemCount: images.length,
              itemBuilder: (_, i) => InteractiveViewer(
                child: Center(child: Image.memory(base64Decode(images[i]))),
              ),
            ),
            Positioned(
              top: 36,
              right: 16,
              child: IconButton.filled(
                onPressed: () => Navigator.pop(ctx),
                icon: const Icon(Icons.close),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final state = widget.appState;
    final labs = _selectedProfileId == 'all'
        ? state.labTests
        : state.labTests.where((l) => l.profileId == _selectedProfileId).toList();

    return Scaffold(
      appBar: AppBar(title: const Text('أرشيف الفحوصات', style: TextStyle(fontWeight: FontWeight.w800))),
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
                    Icon(MdiIcons.fileDocumentOutline, size: 42, color: cs.primary),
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
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          CircleAvatar(
                            backgroundColor: cs.primaryContainer,
                            child: Icon(MdiIcons.fileDocumentOutline, color: cs.primary),
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(l.name, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15.5)),
                                Text(
                                  '${l.category}${l.lab.isNotEmpty ? ' • ${l.lab}' : ''} • ${l.testedAt}',
                                  style: TextStyle(fontSize: 12.5, color: cs.onSurfaceVariant),
                                ),
                              ],
                            ),
                          ),
                          IconButton(
                            icon: Icon(Icons.delete_outline, color: cs.error),
                            onPressed: () => state.removeLab(l.id),
                          ),
                        ],
                      ),
                      if (l.result.isNotEmpty) ...[
                        const SizedBox(height: 8),
                        Text(l.result, style: const TextStyle(fontSize: 13.5)),
                      ],
                      if (l.attachmentsBase64.isNotEmpty) ...[
                        const SizedBox(height: 10),
                        SizedBox(
                          height: 70,
                          child: ListView.separated(
                            scrollDirection: Axis.horizontal,
                            itemCount: l.attachmentsBase64.length,
                            separatorBuilder: (_, __) => const SizedBox(width: 8),
                            itemBuilder: (_, i) => GestureDetector(
                              onTap: () => _openPhotoViewer(context, l.attachmentsBase64, i),
                              child: ClipRRect(
                                borderRadius: BorderRadius.circular(10),
                                child: Image.memory(
                                  base64Decode(l.attachmentsBase64[i]),
                                  width: 70,
                                  height: 70,
                                  fit: BoxFit.cover,
                                ),
                              ),
                            ),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
