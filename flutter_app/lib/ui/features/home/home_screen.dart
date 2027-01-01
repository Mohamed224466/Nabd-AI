import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../../../domain/models/app_models.dart';
import '../../core/app_l10n.dart';
import '../../core/app_panel.dart';
import '../../core/app_state.dart';
import '../../core/app_themes.dart';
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

  String _greeting(int hour, String lang) {
    if (hour < 12) return tr(lang, 'home.morning');
    if (hour < 18) return tr(lang, 'home.afternoon');
    return tr(lang, 'home.evening');
  }

  String _relationLabel(String rel) => switch (rel) {
        'before_meal' => 'قبل الأكل',
        'after_meal' => 'بعد الأكل',
        'with_meal' => 'وسط الأكل',
        _ => '',
      };

  void _showGuideDialog(BuildContext context) {
    showDialog<void>(
      context: context,
      builder: (_) => _AppGuideDialog(theme: widget.appState.currentTheme),
    );
  }

  Widget _pill({
    required Color bg,
    required Color fg,
    IconData? icon,
    required String label,
    VoidCallback? onTap,
  }) {
    final child = Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 15, color: fg),
            const SizedBox(width: 5),
          ],
          Text(
            label,
            style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w600, color: fg),
          ),
        ],
      ),
    );
    return onTap != null ? GestureDetector(onTap: onTap, child: child) : child;
  }

  Widget _headerCircleButton({
    required AppThemeSpec theme,
    required IconData icon,
    required String tooltip,
    required VoidCallback onTap,
  }) {
    return Tooltip(
      message: tooltip,
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(999),
        child: Container(
          width: 42,
          height: 42,
          decoration: BoxDecoration(
            color: theme.surface,
            shape: BoxShape.circle,
            border: Border.all(color: theme.border, width: 1),
            boxShadow: theme.isDark
                ? null
                : const [
                    BoxShadow(
                      color: Color(0x0D0F172A),
                      blurRadius: 4,
                      offset: Offset(0, 1),
                    ),
                  ],
          ),
          child: Icon(icon, size: 22, color: theme.primary),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = widget.appState;
    final theme = state.currentTheme;
    final todayKey = todayIsoKey();
    final dateStr = DateFormat('EEEE، d MMMM y', state.isArabic ? 'ar' : 'en').format(DateTime.now());

    final visibleMeds = _selectedProfileId == 'all'
        ? state.medications
        : state.medications.where((m) => m.profileId == _selectedProfileId).toList();

    final slots = <({Medication med, String time, String status, int doseCount})>[];
    for (final med in visibleMeds) {
      for (final time in med.doseTimes) {
        slots.add((
          med: med,
          time: time,
          status: med.statusForSlot(time, todayKey),
          doseCount: med.doseTimes.length,
        ));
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
      backgroundColor: theme.background,
      body: SafeArea(
        bottom: false,
        child: Stack(
          children: [
            Column(
              children: [
                // Header — exact match to original HomeScreen
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 16, 16, 8),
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
                              style: TextStyle(
                                fontSize: 24,
                                fontWeight: FontWeight.w700,
                                color: theme.onBackground,
                                height: 1.2,
                              ),
                            ),
                            const SizedBox(height: 2),
                            Text(
                              dateStr,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(fontSize: 13.5, color: theme.onSurfaceVariant),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(width: 10),
                      // AI Pill Button (height 42, radius 999)
                      Material(
                        color: theme.primary,
                        borderRadius: BorderRadius.circular(999),
                        elevation: theme.isDark ? 0 : 2,
                        shadowColor: const Color(0x180F172A),
                        child: InkWell(
                          borderRadius: BorderRadius.circular(999),
                          onTap: () => Navigator.push(
                            context,
                            MaterialPageRoute(builder: (_) => AssistantScreen(appState: state)),
                          ),
                          child: Container(
                            height: 42,
                            padding: const EdgeInsets.symmetric(horizontal: 14),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                Icon(Icons.smart_toy_outlined, size: 20, color: theme.onPrimary),
                                const SizedBox(width: 6),
                                Text(
                                  tr(state.localeCode, 'home.aiBtn'),
                                  style: TextStyle(
                                    fontSize: 12.5,
                                    fontWeight: FontWeight.w700,
                                    color: theme.onPrimary,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                      const SizedBox(width: 8),
                      _headerCircleButton(
                        theme: theme,
                        icon: Icons.help_outline_rounded,
                        tooltip: 'دليل استخدام التطبيق',
                        onTap: () => _showGuideDialog(context),
                      ),
                      const SizedBox(width: 8),
                      _headerCircleButton(
                        theme: theme,
                        icon: Icons.settings_rounded,
                        tooltip: 'الإعدادات',
                        onTap: () => Navigator.push(
                          context,
                          MaterialPageRoute(builder: (_) => SettingsScreen(appState: state)),
                        ),
                      ),
                    ],
                  ),
                ),

                Expanded(
                  child: ListView(
                    padding: const EdgeInsets.fromLTRB(16, 8, 16, 110),
                    children: [
                      // Hero Summary Card — borderRadius 24, padding 24, dynamic sky backdrop
                      Container(
                        margin: const EdgeInsets.only(bottom: 16),
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(24),
                          boxShadow: theme.isDark
                              ? null
                              : const [
                                  BoxShadow(
                                    color: Color(0x180F172A),
                                    blurRadius: 10,
                                    offset: Offset(0, 3),
                                  ),
                                ],
                        ),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(24),
                          child: SizedBox(
                            height: 174,
                            child: Stack(
                              fit: StackFit.expand,
                              children: [
                                SkyHeroBackdrop(phase: skyPhase),
                                Padding(
                                  padding: const EdgeInsets.all(24),
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                    children: [
                                      Row(
                                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                                        crossAxisAlignment: CrossAxisAlignment.center,
                                        children: [
                                          Expanded(
                                            child: Column(
                                              crossAxisAlignment: CrossAxisAlignment.start,
                                              children: [
                                                Text(
                                                  '${_greeting(_currentHour, state.localeCode)}${activeProfile != null && activeProfile.name.isNotEmpty ? '، ${activeProfile.name}' : ''}',
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: TextStyle(
                                                    color: Colors.white.withValues(alpha: 0.92),
                                                    fontSize: 14,
                                                    fontWeight: FontWeight.w600,
                                                  ),
                                                ),
                                                const SizedBox(height: 2),
                                                Text(
                                                  '$taken ${tr(state.localeCode, 'home.of')} $total',
                                                  style: const TextStyle(
                                                    color: Colors.white,
                                                    fontSize: 30,
                                                    fontWeight: FontWeight.w800,
                                                    height: 1.15,
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                          Container(
                                            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
                                            decoration: BoxDecoration(
                                              color: Colors.white.withValues(alpha: 0.20),
                                              borderRadius: BorderRadius.circular(999),
                                            ),
                                            child: Text(
                                              '$pct%',
                                              style: const TextStyle(
                                                color: Colors.white,
                                                fontWeight: FontWeight.w800,
                                                fontSize: 16,
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                      ClipRRect(
                                        borderRadius: BorderRadius.circular(4),
                                        child: LinearProgressIndicator(
                                          value: total > 0 ? taken / total : 0,
                                          minHeight: 8,
                                          backgroundColor: Colors.white.withValues(alpha: 0.25),
                                          valueColor: const AlwaysStoppedAnimation<Color>(Colors.white),
                                        ),
                                      ),
                                      if (nextSlot != null)
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                          decoration: BoxDecoration(
                                            color: Colors.white.withValues(alpha: 0.18),
                                            borderRadius: BorderRadius.circular(999),
                                          ),
                                          child: Row(
                                            mainAxisSize: MainAxisSize.min,
                                            children: [
                                              const Icon(Icons.access_time, size: 15, color: Colors.white),
                                              const SizedBox(width: 6),
                                              Flexible(
                                                child: Text(
                                                  '${tr(state.localeCode, 'home.nextDose')}: ${nextSlot.med.name} • ${formatTime12h(nextSlot.time, isArabic: state.isArabic)}',
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: const TextStyle(
                                                    color: Colors.white,
                                                    fontSize: 12,
                                                    fontWeight: FontWeight.w700,
                                                  ),
                                                ),
                                              ),
                                            ],
                                          ),
                                        )
                                      else
                                        Text(
                                          tr(state.localeCode, 'home.subtitle'),
                                          style: TextStyle(
                                            color: Colors.white.withValues(alpha: 0.90),
                                            fontSize: 12.5,
                                          ),
                                        ),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),

                      // Profile filter chips when >1 family member
                      if (state.profiles.length > 1)
                        Padding(
                          padding: const EdgeInsets.only(bottom: 14),
                          child: Wrap(
                            spacing: 8,
                            runSpacing: 8,
                            children: [
                              _profileChip(
                                theme: theme,
                                label: 'الكل',
                                selected: _selectedProfileId == 'all',
                                onTap: () => setState(() => _selectedProfileId = 'all'),
                              ),
                              ...state.profiles.map(
                                (p) => _profileChip(
                                  theme: theme,
                                  label: p.name,
                                  selected: _selectedProfileId == p.id,
                                  dotColor: theme.primary,
                                  onTap: () => setState(() => _selectedProfileId = p.id),
                                ),
                              ),
                            ],
                          ),
                        ),

                      // Empty state or time-grouped medication cards
                      if (slots.isEmpty)
                        AppPanel(
                          theme: theme,
                          padding: const EdgeInsets.symmetric(vertical: 34, horizontal: 16),
                          margin: const EdgeInsets.only(top: 6),
                          child: Column(
                            children: [
                              Container(
                                width: 88,
                                height: 88,
                                decoration: BoxDecoration(
                                  color: theme.primaryContainer,
                                  shape: BoxShape.circle,
                                ),
                                child: Icon(
                                  Icons.medication_rounded,
                                  size: 46,
                                  color: theme.onPrimaryContainer,
                                ),
                              ),
                              const SizedBox(height: 16),
                              Text(
                                tr(state.localeCode, 'home.emptyTitle'),
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 20,
                                  fontWeight: FontWeight.w700,
                                  color: theme.onBackground,
                                ),
                              ),
                              const SizedBox(height: 8),
                              Text(
                                tr(state.localeCode, 'home.emptySub'),
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 14,
                                  color: theme.onSurfaceVariant,
                                  height: 1.5,
                                ),
                              ),
                            ],
                          ),
                        )
                      else
                        ...List.generate(slots.length, (idx) {
                          final slot = slots[idx];
                          final showHeader = idx == 0 || slots[idx - 1].time != slot.time;
                          final isTaken = slot.status == 'taken';
                          final isSnoozed = slot.status == 'snoozed';
                          final accent = kMedAccents[slot.med.id.hashCode.abs() % kMedAccents.length];
                          final relLabel = _relationLabel(slot.med.foodRelation);
                          final profile = state.profiles.where((p) => p.id == slot.med.profileId).firstOrNull;

                          final statusBg = isTaken
                              ? theme.successContainer
                              : isSnoozed
                                  ? theme.warningContainer
                                  : theme.primaryContainer;
                          final statusFg = isTaken
                              ? theme.onSuccessContainer
                              : isSnoozed
                                  ? theme.onWarningContainer
                                  : theme.onPrimaryContainer;
                          final statusIcon = isTaken
                              ? Icons.check_circle_rounded
                              : isSnoozed
                                  ? Icons.snooze_rounded
                                  : Icons.access_time_rounded;
                          final statusLabel = isTaken
                              ? 'تم الأخذ'
                              : isSnoozed
                                  ? 'مؤجل'
                                  : 'في الانتظار';

                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.stretch,
                            children: [
                              if (showHeader)
                                Padding(
                                  padding: EdgeInsets.only(top: idx == 0 ? 4 : 14, bottom: 8, left: 4, right: 4),
                                  child: Row(
                                    children: [
                                      Icon(Icons.access_time, size: 16, color: theme.onSurfaceVariant),
                                      const SizedBox(width: 6),
                                      Text(
                                        formatTime12h(slot.time, isArabic: state.isArabic),
                                        style: TextStyle(
                                          fontSize: 14,
                                          fontWeight: FontWeight.w700,
                                          color: theme.onSurfaceVariant,
                                        ),
                                      ),
                                      const SizedBox(width: 8),
                                      Expanded(
                                        child: Container(height: 1, color: theme.border),
                                      ),
                                    ],
                                  ),
                                ),
                              AppPanel(
                                theme: theme,
                                margin: const EdgeInsets.only(bottom: 10),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    // Top Row: 4px accent bar + 40x40 thumb + name/dose + time pill
                                    Row(
                                      children: [
                                        Container(
                                          width: 4,
                                          height: 36,
                                          decoration: BoxDecoration(
                                            color: accent,
                                            borderRadius: BorderRadius.circular(2),
                                          ),
                                        ),
                                        const SizedBox(width: 10),
                                        if (slot.med.imageBase64 != null && slot.med.imageBase64!.isNotEmpty)
                                          ClipRRect(
                                            borderRadius: BorderRadius.circular(8),
                                            child: Image.memory(
                                              base64Decode(slot.med.imageBase64!),
                                              width: 40,
                                              height: 40,
                                              fit: BoxFit.cover,
                                            ),
                                          )
                                        else
                                          Container(
                                            width: 40,
                                            height: 40,
                                            decoration: BoxDecoration(
                                              color: theme.surfaceVariant,
                                              borderRadius: BorderRadius.circular(8),
                                            ),
                                            child: Icon(Icons.medication_rounded, size: 20, color: accent),
                                          ),
                                        const SizedBox(width: 10),
                                        Expanded(
                                          child: Column(
                                            crossAxisAlignment: CrossAxisAlignment.start,
                                            children: [
                                              Text(
                                                slot.med.name,
                                                style: TextStyle(
                                                  fontSize: 16,
                                                  fontWeight: FontWeight.w700,
                                                  color: theme.onBackground,
                                                ),
                                              ),
                                              const SizedBox(height: 2),
                                              Text(
                                                slot.med.dosage.isNotEmpty
                                                    ? '${slot.med.dosage} ${slot.med.form}'
                                                    : slot.med.form,
                                                style: TextStyle(
                                                  fontSize: 13.5,
                                                  color: theme.onSurfaceVariant,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                        Container(
                                          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                                          decoration: BoxDecoration(
                                            color: theme.primaryContainer,
                                            borderRadius: BorderRadius.circular(999),
                                          ),
                                          child: Row(
                                            mainAxisSize: MainAxisSize.min,
                                            children: [
                                              Icon(Icons.access_time, size: 15, color: theme.onPrimaryContainer),
                                              const SizedBox(width: 5),
                                              Text(
                                                formatTime12h(slot.time, isArabic: state.isArabic),
                                                style: TextStyle(
                                                  fontSize: 12,
                                                  fontWeight: FontWeight.w700,
                                                  color: theme.onPrimaryContainer,
                                                ),
                                              ),
                                            ],
                                          ),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 10),
                                    // Status & relation pills row (tap status pill to toggle Taken)
                                    Wrap(
                                      spacing: 6,
                                      runSpacing: 6,
                                      children: [
                                        _pill(
                                          bg: statusBg,
                                          fg: statusFg,
                                          icon: statusIcon,
                                          label: statusLabel,
                                          onTap: () => state.toggleDoseTaken(slot.med.id, slot.time),
                                        ),
                                        if (slot.doseCount > 1)
                                          _pill(
                                            bg: theme.surfaceVariant,
                                            fg: theme.onSurfaceVariant,
                                            icon: Icons.repeat_rounded,
                                            label: '${slot.doseCount}×',
                                          ),
                                        if (relLabel.isNotEmpty)
                                          _pill(
                                            bg: theme.surfaceVariant,
                                            fg: theme.onSurfaceVariant,
                                            icon: Icons.restaurant_rounded,
                                            label: relLabel,
                                          ),
                                        if (profile != null && !profile.isDefault)
                                          _pill(
                                            bg: theme.surfaceVariant,
                                            fg: theme.onSurfaceVariant,
                                            label: profile.name,
                                          ),
                                      ],
                                    ),
                                    const SizedBox(height: 10),
                                    // Split bottom action bar matching exact Expo MedCard
                                    Container(
                                      padding: const EdgeInsets.only(top: 10),
                                      decoration: BoxDecoration(
                                        border: Border(top: BorderSide(color: theme.border, width: 1)),
                                      ),
                                      child: Row(
                                        children: [
                                          Expanded(
                                            child: InkWell(
                                              borderRadius: BorderRadius.circular(12),
                                              onTap: () => Navigator.push(
                                                context,
                                                MaterialPageRoute(
                                                  builder: (_) => AddMedicationScreen(
                                                    appState: state,
                                                    editing: slot.med,
                                                  ),
                                                ),
                                              ),
                                              child: Container(
                                                height: 36,
                                                decoration: BoxDecoration(
                                                  color: theme.surfaceVariant,
                                                  borderRadius: BorderRadius.circular(12),
                                                ),
                                                child: Row(
                                                  mainAxisAlignment: MainAxisAlignment.center,
                                                  children: [
                                                    Icon(Icons.edit_outlined, size: 16, color: theme.primary),
                                                    const SizedBox(width: 6),
                                                    Text(
                                                      'تعديل',
                                                      style: TextStyle(
                                                        fontSize: 12.5,
                                                        fontWeight: FontWeight.w700,
                                                        color: theme.primary,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                            ),
                                          ),
                                          const SizedBox(width: 8),
                                          Expanded(
                                            child: InkWell(
                                              borderRadius: BorderRadius.circular(12),
                                              onTap: () async {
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
                                                        style: FilledButton.styleFrom(backgroundColor: theme.error),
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
                                              child: Container(
                                                height: 36,
                                                decoration: BoxDecoration(
                                                  color: theme.errorContainer,
                                                  borderRadius: BorderRadius.circular(12),
                                                ),
                                                child: Row(
                                                  mainAxisAlignment: MainAxisAlignment.center,
                                                  children: [
                                                    Icon(Icons.delete_outline, size: 16, color: theme.onErrorContainer),
                                                    const SizedBox(width: 6),
                                                    Text(
                                                      'حذف',
                                                      style: TextStyle(
                                                        fontSize: 12.5,
                                                        fontWeight: FontWeight.w700,
                                                        color: theme.onErrorContainer,
                                                      ),
                                                    ),
                                                  ],
                                                ),
                                              ),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            ],
                          );
                        }),
                    ],
                  ),
                ),
              ],
            ),

            // Exact circular 56x56 solid primary FAB at bottom-right
            Positioned(
              right: 16,
              bottom: 24,
              child: Material(
                color: theme.primary,
                shape: const CircleBorder(),
                elevation: 4,
                shadowColor: const Color(0x330F172A),
                child: InkWell(
                  customBorder: const CircleBorder(),
                  onTap: () => Navigator.push(
                    context,
                    MaterialPageRoute(builder: (_) => AddMedicationScreen(appState: state)),
                  ),
                  child: SizedBox(
                    width: 56,
                    height: 56,
                    child: Icon(Icons.add_rounded, size: 28, color: theme.onPrimary),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _profileChip({
    required AppThemeSpec theme,
    required String label,
    required bool selected,
    Color? dotColor,
    required VoidCallback onTap,
  }) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8),
        decoration: BoxDecoration(
          color: selected ? theme.primaryContainer : theme.surface,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(
            color: selected ? theme.primary : theme.border,
            width: 1,
          ),
        ),
        child: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (dotColor != null) ...[
              Container(
                width: 8,
                height: 8,
                decoration: BoxDecoration(color: dotColor, shape: BoxShape.circle),
              ),
              const SizedBox(width: 6),
            ],
            Text(
              label,
              style: TextStyle(
                fontSize: 13.5,
                fontWeight: FontWeight.w600,
                color: selected ? theme.onPrimaryContainer : theme.onSurfaceVariant,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _AppGuideDialog extends StatefulWidget {
  final AppThemeSpec theme;
  const _AppGuideDialog({required this.theme});

  @override
  State<_AppGuideDialog> createState() => _AppGuideDialogState();
}

class _AppGuideDialogState extends State<_AppGuideDialog> {
  int _idx = 0;

  static const _steps = [
    (
      icon: Icons.medication_rounded,
      title: 'أدوية اليوم والمنبه الذكي',
      body: 'اضغط (+) لإضافة أي دواء بمواعيده وعلاقته بالطعام (قبل أو بعد الأكل).',
    ),
    (
      icon: Icons.smart_toy_outlined,
      title: 'المساعد الذكي نبض AI',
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
    final theme = widget.theme;
    final isLast = _idx == _steps.length - 1;
    return AlertDialog(
      backgroundColor: theme.surface,
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(20)),
      content: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 68,
            height: 68,
            decoration: BoxDecoration(color: theme.primaryContainer, shape: BoxShape.circle),
            child: Icon(step.icon, size: 34, color: theme.primary),
          ),
          const SizedBox(height: 14),
          Text(step.title, textAlign: TextAlign.center, style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w700)),
          const SizedBox(height: 8),
          Text(step.body, textAlign: TextAlign.center, style: TextStyle(color: theme.onSurfaceVariant, height: 1.5)),
          const SizedBox(height: 14),
          Text('${_idx + 1} / ${_steps.length}', style: TextStyle(fontSize: 12, color: theme.onSurfaceVariant)),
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
