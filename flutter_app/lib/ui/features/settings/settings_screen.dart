import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../../../data/services/alarm_service.dart';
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
    final ctrl = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('إضافة فرد جديد'),
        content: TextField(
          controller: ctrl,
          decoration: const InputDecoration(hintText: 'مثال: أمي / أبي'),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(ctx), child: const Text('إلغاء')),
          FilledButton(
            onPressed: () async {
              if (ctrl.text.trim().isNotEmpty) {
                await widget.appState.addProfile(ctrl.text.trim());
              }
              if (ctx.mounted) Navigator.pop(ctx);
            },
            child: const Text('إضافة'),
          ),
        ],
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = widget.appState;
    final cs = Theme.of(context).colorScheme;

    return Scaffold(
      appBar: AppBar(title: const Text('الإعدادات', style: TextStyle(fontWeight: FontWeight.w800))),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          // 1. Profiles
          Card(
            child: ExpansionTile(
              leading: Icon(Icons.groups_outlined, color: cs.primary),
              title: const Text('ملف المريض والعيلة', style: TextStyle(fontWeight: FontWeight.w700)),
              subtitle: const Text('قسّم الأدوية لكل فرد من أفراد العائلة'),
              children: [
                ...state.profiles.map(
                  (p) => ListTile(
                    title: Text(p.name, style: const TextStyle(fontWeight: FontWeight.w600)),
                    subtitle: p.isDefault ? const Text('الملف الافتراضي') : null,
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

          // 2. Theme
          Card(
            child: ExpansionTile(
              leading: Icon(Icons.palette_outlined, color: cs.primary),
              title: const Text('المظهر والثيمات', style: TextStyle(fontWeight: FontWeight.w700)),
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 4, 16, 14),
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

          // 3. Alarm Tones & Test Alarm
          Card(
            child: ExpansionTile(
              leading: Icon(Icons.notifications_active_outlined, color: cs.primary),
              title: const Text('الصوت والمنبه والأذونات', style: TextStyle(fontWeight: FontWeight.w700)),
              children: [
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

          // 4. About & Updates
          Card(
            child: ExpansionTile(
              leading: Icon(Icons.info_outline, color: cs.primary),
              title: const Text('حول التطبيق والتحديثات', style: TextStyle(fontWeight: FontWeight.w700)),
              initiallyExpanded: true,
              children: [
                const ListTile(
                  title: Text('نبض AI — إصدار Flutter'),
                  subtitle: Text('v2.0.0 • تطوير: م / محمد إبراهيم — Hook & Code'),
                ),
                ListTile(
                  leading: Icon(Icons.system_update_outlined, color: cs.primary),
                  title: const Text('موقع التطبيق والتحديثات'),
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
