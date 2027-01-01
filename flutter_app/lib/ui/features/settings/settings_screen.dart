import 'dart:convert';
import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:url_launcher/url_launcher.dart';
import '../../../data/services/alarm_service.dart';
import '../../core/app_l10n.dart';
import '../../core/app_state.dart';
import '../../core/app_themes.dart';

class SettingsScreen extends StatefulWidget {
  final AppState appState;
  const SettingsScreen({super.key, required this.appState});

  @override
  State<SettingsScreen> createState() => _SettingsScreenState();
}

class _SettingsScreenState extends State<SettingsScreen> {
  final _previewPlayer = AudioPlayer();
  String? _playingId;
  bool _checkingUpdate = false;

  static const _sounds = [
    ('calm_chime', 'نغمة هادئة', 'sounds/calm_chime.wav'),
    ('classic_digital', 'منبه رقمي كلاسيكي', 'sounds/classic_digital.wav'),
    ('gentle_alert', 'لحن تنبيه لطيف', 'sounds/gentle_alert.wav'),
    ('radar_pulse', 'نبضات رادار', 'sounds/radar_pulse.wav'),
    ('soft_bells', 'أجراس ناعمة', 'sounds/soft_bells.wav'),
  ];

  @override
  void dispose() {
    _previewPlayer.dispose();
    super.dispose();
  }

  Future<void> _togglePreview(String id, String assetPath) async {
    if (_playingId == id) {
      await _previewPlayer.stop();
      setState(() => _playingId = null);
      return;
    }
    setState(() => _playingId = id);
    await _previewPlayer.stop();
    await _previewPlayer.play(AssetSource(assetPath));
  }

  Future<void> _addProfileDialog() async {
    final nameCtrl = TextEditingController();
    final ageCtrl = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('إضافة فرد جديد'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextField(
              controller: nameCtrl,
              decoration: const InputDecoration(labelText: 'الاسم', hintText: 'مثال: أمي / أبي'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: ageCtrl,
              keyboardType: TextInputType.number,
              decoration: const InputDecoration(labelText: 'العمر (اختياري)', hintText: 'مثال: 55'),
            ),
          ],
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('إلغاء')),
          FilledButton(
            onPressed: () async {
              if (nameCtrl.text.trim().isNotEmpty) {
                await widget.appState.addProfile(
                  nameCtrl.text.trim(),
                  age: int.tryParse(ageCtrl.text.trim()),
                );
              }
              if (ctx.mounted) Navigator.pop(ctx);
            },
            child: const Text('إضافة'),
          ),
        ],
      ),
    );
  }

  Future<void> _openLanguagePicker() async {
    final state = widget.appState;
    await showModalBottomSheet<void>(
      context: context,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => ListView(
        shrinkWrap: true,
        padding: const EdgeInsets.symmetric(vertical: 14),
        children: [
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 20, vertical: 6),
            child: Text('اختر لغة التطبيق', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
          ),
          ...kSupportedLanguages.map(
            (lang) => ListTile(
              leading: Text(lang.flag, style: const TextStyle(fontSize: 22)),
              title: Text(lang.nativeName, style: const TextStyle(fontWeight: FontWeight.w700)),
              trailing: state.localeCode == lang.code
                  ? Icon(Icons.check_circle, color: Theme.of(ctx).colorScheme.primary)
                  : null,
              onTap: () async {
                await state.setLocale(lang.code);
                if (ctx.mounted) Navigator.pop(ctx);
              },
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _checkForUpdates() async {
    setState(() => _checkingUpdate = true);
    try {
      final uri = Uri.parse(
        'https://raw.githubusercontent.com/Mohamed224466/Nabd-AI/master/update.json?t=${DateTime.now().millisecondsSinceEpoch}',
      );
      final resp = await http.get(uri).timeout(const Duration(seconds: 8));
      if (!mounted) return;
      if (resp.statusCode == 200) {
        final data = jsonDecode(resp.body) as Map<String, dynamic>;
        final latest = (data['latestVersion'] ?? '2.0.0').toString();
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('أحدث إصدار منشور: v$latest • نسختك الحالية: Flutter v2.0.0')),
        );
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تعذر فحص التحديثات حالياً.')),
        );
      }
    } catch (_) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('تأكد من الاتصال بالإنترنت لفحص التحديثات.')),
        );
      }
    } finally {
      if (mounted) setState(() => _checkingUpdate = false);
    }
  }

  Widget _stepperTile(String title, int value, void Function(int) onChanged) {
    final cs = Theme.of(context).colorScheme;
    return ListTile(
      title: Text(title, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          IconButton.outlined(
            visualDensity: VisualDensity.compact,
            onPressed: value > 5 ? () => onChanged(value - 5) : null,
            icon: const Icon(Icons.remove, size: 16),
          ),
          SizedBox(
            width: 50,
            child: Text('$value د', textAlign: TextAlign.center, style: TextStyle(fontWeight: FontWeight.w800, color: cs.primary)),
          ),
          IconButton.outlined(
            visualDensity: VisualDensity.compact,
            onPressed: value < 90 ? () => onChanged(value + 5) : null,
            icon: const Icon(Icons.add, size: 16),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = widget.appState;
    final cs = Theme.of(context).colorScheme;
    final activeLang = kSupportedLanguages.firstWhere(
      (l) => l.code == state.localeCode,
      orElse: () => kSupportedLanguages.first,
    );

    return Scaffold(
      appBar: AppBar(title: Text(tr(state.localeCode, 'settings.title'), style: const TextStyle(fontWeight: FontWeight.w800))),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // 1. Profiles
          Card(
            child: ExpansionTile(
              leading: Icon(Icons.groups_outlined, color: cs.primary),
              title: Text(tr(state.localeCode, 'settings.profiles'), style: const TextStyle(fontWeight: FontWeight.w700)),
              subtitle: const Text('قسّم الأدوية لكل فرد من أفراد العائلة'),
              children: [
                ...state.profiles.map(
                  (p) => ListTile(
                    title: Text(p.name, style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: Text(
                      [
                        if (p.isDefault) 'الملف الافتراضي',
                        if (p.age != null) '${p.age} سنة',
                      ].join(' • '),
                    ),
                    trailing: p.isDefault
                        ? null
                        : IconButton(
                            icon: Icon(Icons.delete_outline, color: cs.error),
                            onPressed: () => state.removeProfile(p.id),
                          ),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                  child: OutlinedButton.icon(
                    onPressed: _addProfileDialog,
                    icon: const Icon(Icons.person_add_alt),
                    label: const Text('إضافة فرد جديد'),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),

          // 2. Appearance & Language
          Card(
            child: ExpansionTile(
              leading: Icon(Icons.palette_outlined, color: cs.primary),
              title: Text(tr(state.localeCode, 'settings.appearance'), style: const TextStyle(fontWeight: FontWeight.w700)),
              children: [
                ListTile(
                  leading: Text(activeLang.flag, style: const TextStyle(fontSize: 22)),
                  title: const Text('لغة التطبيق (10 لغات)', style: TextStyle(fontWeight: FontWeight.w600)),
                  subtitle: Text(activeLang.nativeName),
                  trailing: const Icon(Icons.chevron_left),
                  onTap: _openLanguagePicker,
                ),
                const Divider(height: 1),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
                  child: Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: kAppThemes.values
                        .map(
                          (spec) => ChoiceChip(
                            avatar: CircleAvatar(backgroundColor: spec.primary, radius: 8),
                            label: Text(spec.labelAr),
                            selected: state.themeKey == spec.key,
                            onSelected: (_) => state.setTheme(spec.key),
                          ),
                        )
                        .toList(),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),

          // 3. Default Meal Timing
          Card(
            child: ExpansionTile(
              leading: Icon(Icons.restaurant_outlined, color: cs.primary),
              title: Text(tr(state.localeCode, 'settings.timing'), style: const TextStyle(fontWeight: FontWeight.w700)),
              children: [
                _stepperTile(
                  'مدة الوجبة الافتراضية',
                  state.defaultMealDuration,
                  (v) => state.setMealDefaults(mealDuration: v),
                ),
                _stepperTile(
                  'الانتظار قبل الأكل',
                  state.defaultWaitBeforeMeal,
                  (v) => state.setMealDefaults(waitBefore: v),
                ),
                _stepperTile(
                  'الانتظار بعد الأكل',
                  state.defaultWaitAfterMeal,
                  (v) => state.setMealDefaults(waitAfter: v),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),

          // 4. Alarm Tones & Permissions
          Card(
            child: ExpansionTile(
              leading: Icon(Icons.notifications_active_outlined, color: cs.primary),
              title: Text(tr(state.localeCode, 'settings.audio'), style: const TextStyle(fontWeight: FontWeight.w700)),
              children: [
                SwitchListTile(
                  title: const Text('صوت المنبه', style: TextStyle(fontWeight: FontWeight.w600)),
                  value: state.soundEnabled,
                  onChanged: state.setSoundEnabled,
                ),
                SwitchListTile(
                  title: const Text('الاهتزاز', style: TextStyle(fontWeight: FontWeight.w600)),
                  value: state.vibrationEnabled,
                  onChanged: state.setVibrationEnabled,
                ),
                const Divider(height: 1),
                ..._sounds.map(
                  (s) => ListTile(
                    leading: Icon(
                      state.alarmSound == s.$1 ? Icons.radio_button_checked : Icons.radio_button_off,
                      color: cs.primary,
                    ),
                    title: Text(s.$2),
                    trailing: IconButton(
                      icon: Icon(_playingId == s.$1 ? Icons.stop : Icons.play_arrow, color: cs.primary),
                      onPressed: () => _togglePreview(s.$1, s.$3),
                    ),
                    onTap: () => state.setAlarmSoundPref(s.$1),
                  ),
                ),
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      FilledButton.icon(
                        onPressed: () async {
                          await AlarmService.instance.scheduleTestAlarm(soundId: state.alarmSound);
                          if (context.mounted) {
                            ScaffoldMessenger.of(context).showSnackBar(
                              const SnackBar(content: Text('سيعمل المنبه التجريبي خلال 5 ثوانٍ!')),
                            );
                          }
                        },
                        icon: const Icon(Icons.alarm_on),
                        label: const Text('تجربة المنبه الكامل الآن'),
                      ),
                      const SizedBox(height: 8),
                      OutlinedButton.icon(
                        onPressed: () => AlarmService.instance.requestPermissions(),
                        icon: const Icon(Icons.verified_user_outlined),
                        label: const Text('تفعيل أذونات المنبه بملء الشاشة'),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),

          // 5. About & Updates
          Card(
            child: ExpansionTile(
              leading: Icon(Icons.info_outline, color: cs.primary),
              title: Text(tr(state.localeCode, 'settings.about'), style: const TextStyle(fontWeight: FontWeight.w700)),
              initiallyExpanded: true,
              children: [
                ListTile(
                  title: const Text('نبض AI — إصدار Flutter'),
                  subtitle: Text('v2.0.0 • ${tr(state.localeCode, 'about.developer')}'),
                ),
                ListTile(
                  leading: Icon(Icons.refresh, color: cs.primary),
                  title: const Text('فحص التحديثات'),
                  trailing: _checkingUpdate
                      ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                      : null,
                  onTap: _checkingUpdate ? null : _checkForUpdates,
                ),
                ListTile(
                  leading: Icon(Icons.language, color: cs.primary),
                  title: const Text('موقع التطبيق الرسمي'),
                  subtitle: const Text('https://mohamed224466.github.io/Nabd-AI/'),
                  onTap: () => launchUrl(
                    Uri.parse('https://mohamed224466.github.io/Nabd-AI/'),
                    mode: LaunchMode.externalApplication,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
