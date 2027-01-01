import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../../domain/models/app_models.dart';
import '../../core/app_l10n.dart';
import '../../core/app_state.dart';
import '../../core/sky_hero_backdrop.dart';
import '../assistant/assistant_screen.dart';
import '../medications/add_medication_screen.dart';
import '../settings/settings_screen.dart';

class HomeScreen extends StatefulWidget {
  final AppState appState;
  const HomeScreen({super.key, required this.appState});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  String _selectedProfileId = 'all';
  int _currentHour = DateTime.now().hour;
  Timer? _clockTimer;

  @override
  void initState() {
    super.initState();
    _clockTimer = Timer.periodic(const Duration(minutes: 1), (_) {
      final h = DateTime.now().hour;
      if (h != _currentHour && mounted) setState(() => _currentHour = h);
    });
  }

  @override
  void dispose() {
    _clockTimer?.cancel();
    super.dispose();
  }

  String _greeting(int hour) {
    if (hour < 12) return 'صباح الخير';
    if (hour < 18) return 'طاب يومك';
    return 'مساء الخير';
  }

  String _relationLabel(String rel) => switch (rel) {
        'before_meal' => 'قبل الأكل',
        'after_meal' => 'بعد الأكل',
        'with_meal' => 'وسط الأكل',
        _ => 'غير مرتبط بطعام',
      };

  void _showGuideDialog(BuildContext context) {
    showDialog<void>(
      context: context,
      builder: (_) => const _AppGuideDialog(),
    );
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final state = widget.appState;
    final todayKey = todayIsoKey();
    final dateStr = DateFormat('EEEE، d MMMM y', 'ar').format(DateTime.now());

    final visibleMeds = _selectedProfileId == 'all'
        ? state.medications
        : state.medications.where((m) => m.profileId == _selectedProfileId).toList();

    final slots = <({Medication med, String time, String status})>[];
    for (final med in visibleMeds) {
      for (final time in med.doseTimes) {
        slots.add((med: med, time: time, status: med.statusForSlot(time, todayKey)));
      }
    }
    slots.sort((a, b) => timeToMinutes(a.time).compareTo(timeToMinutes(b.time)));

    final total = slots.length;
    final taken = slots.where((s) => s.status == 'taken').length;
    final pct = total > 0 ? ((taken / total) * 100).round() : 0;

    final nowMins = DateTime.now().hour * 60 + DateTime.now().minute;
    final pending = slots.where((s) => s.status != 'taken').toList();
    final nextSlot = pending.where((s) => timeToMinutes(s.time) >= nowMins).firstOrNull ?? pending.firstOrNull;

    final activeProfile = _selectedProfileId != 'all'
        ? state.profiles.where((p) => p.id == _selectedProfileId).firstOrNull
        : state.profiles.firstOrNull;

    final skyPhase = skyPhaseForHour(_currentHour);

    return Scaffold(
      body: SafeArea(
        child: CustomScrollView(
          slivers: [
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.fromLTRB(16, 14, 16, 10),
                child: Row(
                  children: [
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                        Text(
                          tr(state.localeCode, 'tab.today'),
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: Theme.of(context)
                              .textTheme
                              .headlineSmall
                              ?.copyWith(fontWeight: FontWeight.w800),
                        ),
                          Text(
                            dateStr,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(fontSize: 12.5, color: cs.onSurfaceVariant),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    FilledButton.icon(
                      onPressed: () => Navigator.push(
                        context,
                        MaterialPageRoute(builder: (_) => AssistantScreen(appState: state)),
                      ),
                      icon: const Icon(Icons.smart_toy_outlined, size: 18),
                      label: Text(
                        tr(state.localeCode, 'home.aiBtn'),
                        style: const TextStyle(fontSize: 12.5, fontWeight: FontWeight.w700),
                      ),
                      style: FilledButton.styleFrom(
                        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        shape: const StadiumBorder(),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Container(
                      decoration: BoxDecoration(
                        color: cs.surface,
                        shape: BoxShape.circle,
                        border: Border.all(color: cs.outlineVariant),
                        boxShadow: const [BoxShadow(color: Color(0x0D0F172A), blurRadius: 8, offset: Offset(0, 2))],
                      ),
                      child: IconButton(
                        tooltip: 'دليل استخدام التطبيق',
                        onPressed: () => _showGuideDialog(context),
                        icon: Icon(Icons.help_outline, color: cs.primary, size: 20),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Container(
                      decoration: BoxDecoration(
                        color: cs.surface,
                        shape: BoxShape.circle,
                        border: Border.all(color: cs.outlineVariant),
                        boxShadow: const [BoxShadow(color: Color(0x0D0F172A), blurRadius: 8, offset: Offset(0, 2))],
                      ),
                      child: IconButton(
                        tooltip: 'الإعدادات',
                        onPressed: () => Navigator.push(
                          context,
                          MaterialPageRoute(builder: (_) => SettingsScreen(appState: state)),
                        ),
                        icon: Icon(Icons.settings_outlined, color: cs.primary, size: 20),
                      ),
                    ),
                  ],
                ),
              ),
            ),

            // Realistic Sky Hero Summary Card
            SliverToBoxAdapter(
              child: Padding(
                padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(24),
                  child: SizedBox(
                    height: 176,
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        SkyHeroBackdrop(phase: skyPhase),
                        Padding(
                          padding: const EdgeInsets.all(20),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Row(
                                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                children: [
                                  Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        '${_greeting(_currentHour)}${activeProfile != null && activeProfile.name.isNotEmpty ? '، ${activeProfile.name}' : ''}',
                                        style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 14,
                                          fontWeight: FontWeight.w600,
                                        ),
                                      ),
                                      const SizedBox(height: 2),
                                      Text(
                                        '$taken من $total',
                                        style: const TextStyle(
                                          color: Colors.white,
                                          fontSize: 30,
                                          fontWeight: FontWeight.w800,
                                        ),
                                      ),
                                    ],
                                  ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                                    decoration: BoxDecoration(
                                      color: Colors.white.withValues(alpha: 0.22),
                                      borderRadius: BorderRadius.circular(999),
                                    ),
                                    child: Text(
                                      '$pct%',
                                      style: const TextStyle(
                                        color: Colors.white,
                                        fontWeight: FontWeight.w800,
                                        fontSize: 15,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              ClipRRect(
                                borderRadius: BorderRadius.circular(6),
                                child: LinearProgressIndicator(
                                  value: total > 0 ? taken / total : 0,
                                  minHeight: 8,
                                  backgroundColor: Colors.white.withValues(alpha: 0.26),
                                  valueColor: const AlwaysStoppedAnimation<Color>(Colors.white),
                                ),
                              ),
                              if (nextSlot != null)
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                  decoration: BoxDecoration(
                                    color: Colors.white.withValues(alpha: 0.20),
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(Icons.access_time, size: 15, color: Colors.white),
                                      const SizedBox(width: 6),
                                      Flexible(
                                        child: Text(
                                          'الجرعة القادمة: ${nextSlot.med.name} • ${formatTime12h(nextSlot.time)}',
                                          maxLines: 1,
                                          overflow: TextOverflow.ellipsis,
                                          style: const TextStyle(
                                            color: Colors.white,
                                            fontSize: 12.5,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                )
                              else
                                const Text(
                                  'تذكير آمن بمواعيد جرعاتك',
                                  style: TextStyle(color: Colors.white70, fontSize: 12.5),
                                ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),

            // Profile filter chips when >1 family member
            if (state.profiles.length > 1)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 4),
                  child: Wrap(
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
                ),
              ),

            // Empty state or medication slots list
            if (slots.isEmpty)
              SliverToBoxAdapter(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Card(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 38, horizontal: 20),
                      child: Column(
                        children: [
                          CircleAvatar(
                            radius: 34,
                            backgroundColor: cs.primaryContainer,
                            child: Icon(Icons.medication_outlined, size: 34, color: cs.primary),
                          ),
                          const SizedBox(height: 14),
                          const Text(
                            'قائمة أدوية اليوم فارغة',
                            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(height: 6),
                          Text(
                            'اضغط زر + لإضافة أول دواء وتفعيل تذكيره، أو اطلب من المساعد الذكي إضافته.',
                            textAlign: TextAlign.center,
                            style: TextStyle(color: cs.onSurfaceVariant, fontSize: 13.5),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              )
            else
              SliverPadding(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 100),
                sliver: SliverList.separated(
                  itemCount: slots.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (context, idx) {
                    final slot = slots[idx];
                    final isTaken = slot.status == 'taken';
                    return Card(
                      child: Padding(
                        padding: const EdgeInsets.all(14),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                if (slot.med.imageBase64 != null && slot.med.imageBase64!.isNotEmpty)
                                  ClipRRect(
                                    borderRadius: BorderRadius.circular(12),
                                    child: Image.memory(
                                      base64Decode(slot.med.imageBase64!),
                                      width: 44,
                                      height: 44,
                                      fit: BoxFit.cover,
                                    ),
                                  )
                                else
                                  CircleAvatar(
                                    backgroundColor: isTaken
                                        ? Colors.green.withValues(alpha: 0.15)
                                        : cs.primaryContainer,
                                    child: Icon(
                                      isTaken ? Icons.check_circle : Icons.medication,
                                      color: isTaken ? Colors.green : cs.primary,
                                    ),
                                  ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        slot.med.name,
                                        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
                                      ),
                                      Text(
                                        '${slot.med.dosage.isNotEmpty ? '${slot.med.dosage} • ' : ''}${slot.med.form} • ${_relationLabel(slot.med.foodRelation)}',
                                        style: TextStyle(fontSize: 12.5, color: cs.onSurfaceVariant),
                                      ),
                                    ],
                                  ),
                                ),
                                Chip(
                                  label: Text(
                                    formatTime12h(slot.time),
                                    style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 12),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                FilledButton.tonalIcon(
                                  onPressed: () => state.toggleDoseTaken(slot.med.id, slot.time),
                                  icon: Icon(isTaken ? Icons.undo : Icons.check, size: 17),
                                  label: Text(isTaken ? 'تم الأخذ' : 'تأكيد الأخذ'),
                                ),
                                const Spacer(),
                                IconButton(
                                  tooltip: 'تعديل',
                                  onPressed: () => Navigator.push(
                                    context,
                                    MaterialPageRoute(
                                      builder: (_) => AddMedicationScreen(
                                        appState: state,
                                        editing: slot.med,
                                      ),
                                    ),
                                  ),
                                  icon: const Icon(Icons.edit_outlined, size: 20),
                                ),
                                IconButton(
                                  tooltip: 'حذف',
                                  onPressed: () async {
                                    final ok = await showDialog<bool>(
                                      context: context,
                                      builder: (ctx) => AlertDialog(
                                        title: Text('حذف «${slot.med.name}»؟'),
                                        content: const Text('سيتم حذف الدواء وإلغاء جميع تنبيهاته.'),
                                        actions: [
                                          TextButton(
                                            onPressed: () => Navigator.pop(ctx, false),
                                            child: const Text('إلغاء'),
                                          ),
                                          FilledButton(
                                            onPressed: () => Navigator.pop(ctx, true),
                                            child: const Text('حذف'),
                                          ),
                                        ],
                                      ),
                                    );
                                    if (ok == true) {
                                      await state.removeMedication(slot.med.id);
                                    }
                                  },
                                  icon: Icon(Icons.delete_outline, size: 20, color: cs.error),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
              ),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton(
        onPressed: () => Navigator.push(
          context,
          MaterialPageRoute(builder: (_) => AddMedicationScreen(appState: state)),
        ),
        child: const Icon(Icons.add, size: 28),
      ),
    );
  }
}

class _AppGuideDialog extends StatefulWidget {
  const _AppGuideDialog();

  @override
  State<_AppGuideDialog> createState() => _AppGuideDialogState();
}

class _AppGuideDialogState extends State<_AppGuideDialog> {
  int _idx = 0;

  static const _steps = [
    (
      icon: Icons.medication_outlined,
      title: 'أدوية اليوم والمنبه الذكي',
      body: 'اضغط (+) لإضافة أي دواء بمواعيده وعلاقته بالطعام (قبل أو بعد الأكل).',
    ),
    (
      icon: Icons.smart_toy_outlined,
      title: 'المساعد الذكي نبض AI (بث فوري)',
      body: 'يكتبلك الرد فوراً كلمة بكلمة، يقرأ صور الروشتات والتحاليل، ويعدّل أو يحذف بياناتك بعد تأكيدك — ولا يغني عن زيارة الطبيب.',
    ),
    (
      icon: Icons.monitor_heart_outlined,
      title: 'القياسات الحيوية وتايمر الراحة',
      body: 'سجّل الضغط والسكر والحرارة والأكسجين مع تايمر راحة 5 دقائق قبل قياس الضغط.',
    ),
    (
      icon: Icons.folder_shared_outlined,
      title: 'أرشيف الفحوصات وملف الطبيب',
      body: 'احفظ تحاليلك وملاحظات الطبيب وشارك تقريراً طبياً مرتباً بضغطة واحدة.',
    ),
  ];

  @override
  Widget build(BuildContext context) {
    final step = _steps[_idx];
    final cs = Theme.of(context).colorScheme;
    final isLast = _idx == _steps.length - 1;
    return AlertDialog(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(24)),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          CircleAvatar(
            radius: 34,
            backgroundColor: cs.primaryContainer,
            child: Icon(step.icon, size: 34, color: cs.primary),
          ),
          const SizedBox(height: 14),
          Text(step.title, textAlign: TextAlign.center, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          Text(step.body, textAlign: TextAlign.center, style: TextStyle(color: cs.onSurfaceVariant, height: 1.5)),
          const SizedBox(height: 14),
          Text('${_idx + 1} / ${_steps.length}', style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant)),
        ],
      ),
      actions: [
        if (_idx > 0)
          TextButton(onPressed: () => setState(() => _idx--), child: const Text('السابق')),
        FilledButton(
          onPressed: () {
            if (isLast) {
              Navigator.pop(context);
            } else {
              setState(() => _idx++);
            }
          },
          child: Text(isLast ? 'فهمت، ابدأ الآن' : 'التالي'),
        ),
      ],
    );
  }
}
