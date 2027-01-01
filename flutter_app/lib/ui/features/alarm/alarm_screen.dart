import 'dart:async';
import 'dart:convert';
import 'package:audioplayers/audioplayers.dart';
import 'package:flutter/material.dart';
import '../../../data/services/alarm_service.dart';
import '../../../domain/models/app_models.dart';
import '../../core/app_state.dart';

/// Strict 2-state full-screen medication alarm:
/// - State A (`alert`): looping alarm tone + Mute + Snooze
/// - State B (`standby`): 120-second confirmation countdown + Taken + Snooze
///   (re-alerts automatically if countdown reaches 00:00 without confirmation).
class AlarmScreen extends StatefulWidget {
  final AppState appState;
  final Medication? medication;
  final String? doseTime;
  final bool isTest;
  final int notificationId;

  const AlarmScreen({
    super.key,
    required this.appState,
    this.medication,
    this.doseTime,
    this.isTest = false,
    this.notificationId = 0,
  });

  @override
  State<AlarmScreen> createState() => _AlarmScreenState();
}

class _AlarmScreenState extends State<AlarmScreen> with SingleTickerProviderStateMixin {
  static const int _standbyTotalSeconds = 120;

  final AudioPlayer _player = AudioPlayer();
  late final AnimationController _pulseCtrl;

  String _phase = 'alert'; // 'alert' | 'standby'
  int _remaining = _standbyTotalSeconds;
  Timer? _countdownTimer;

  @override
  void initState() {
    super.initState();
    _pulseCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 850),
      lowerBound: 0.90,
      upperBound: 1.12,
    )..repeat(reverse: true);
    AlarmService.instance.stopAlarmNotification(widget.notificationId);
    _startRinging();
  }

  @override
  void dispose() {
    _countdownTimer?.cancel();
    _pulseCtrl.dispose();
    _player.dispose();
    super.dispose();
  }

  Future<void> _startRinging() async {
    if (!widget.appState.soundEnabled) return;
    try {
      await _player.setReleaseMode(ReleaseMode.loop);
      await _player.play(AssetSource('sounds/${widget.appState.alarmSound}.wav'));
    } catch (_) {}
  }

  Future<void> _stopRinging() async {
    try {
      await _player.stop();
    } catch (_) {}
  }

  void _enterStandby() {
    _stopRinging();
    _countdownTimer?.cancel();
    setState(() {
      _phase = 'standby';
      _remaining = _standbyTotalSeconds;
    });
    _countdownTimer = Timer.periodic(const Duration(seconds: 1), (t) {
      if (!mounted) {
        t.cancel();
        return;
      }
      if (_remaining <= 1) {
        t.cancel();
        setState(() => _phase = 'alert');
        _startRinging();
      } else {
        setState(() => _remaining--);
      }
    });
  }

  Future<void> _markTaken() async {
    _countdownTimer?.cancel();
    await _stopRinging();
    final med = widget.medication;
    if (med != null && !widget.isTest) {
      await widget.appState.toggleDoseTaken(med.id, widget.doseTime ?? med.doseTimes.first);
    }
    if (mounted) Navigator.pop(context);
  }

  Future<void> _openSnoozeSheet() async {
    const options = [(15, '15 دقيقة'), (30, '30 دقيقة'), (60, 'ساعة'), (120, 'ساعتان')];
    final mins = await showModalBottomSheet<int>(
      context: context,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(24))),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text('تأجيل التنبيه', textAlign: TextAlign.center, style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
            const SizedBox(height: 12),
            ...options.map(
              (o) => Padding(
                padding: const EdgeInsets.only(bottom: 8),
                child: FilledButton.tonal(
                  onPressed: () => Navigator.pop(ctx, o.$1),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 12),
                    child: Text(o.$2, style: const TextStyle(fontWeight: FontWeight.w700)),
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    );
    if (mins == null) return;
    _countdownTimer?.cancel();
    await _stopRinging();
    final med = widget.medication;
    if (med != null && !widget.isTest) {
      await AlarmService.instance.scheduleSnooze(
        med: med,
        doseTime: widget.doseTime ?? med.doseTimes.first,
        minutes: mins,
        soundId: widget.appState.alarmSound,
      );
    }
    if (mounted) Navigator.pop(context);
  }

  String _fmtCountdown(int secs) {
    final m = (secs ~/ 60).toString().padLeft(2, '0');
    final s = (secs % 60).toString().padLeft(2, '0');
    return '$m:$s';
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final medName = widget.isTest ? 'تجربة المنبه الكامل' : (widget.medication?.name ?? 'موعد الدواء');
    final dosage = widget.isTest
        ? 'هذا تنبيه تجريبي بنغمة مستمرة'
        : (widget.medication?.dosage ?? '');
    final slotLabel = widget.doseTime != null ? formatTime12h(widget.doseTime!) : '';

    return PopScope(
      canPop: widget.isTest,
      child: Scaffold(
        backgroundColor: _phase == 'alert' ? cs.primary : cs.surface,
        body: SafeArea(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Column(
                  children: [
                    const SizedBox(height: 24),
                    ScaleTransition(
                      scale: _phase == 'alert' ? _pulseCtrl : const AlwaysStoppedAnimation(1.0),
                      child: (widget.medication?.imageBase64 != null && widget.medication!.imageBase64!.isNotEmpty)
                          ? ClipRRect(
                              borderRadius: BorderRadius.circular(24),
                              child: Image.memory(
                                base64Decode(widget.medication!.imageBase64!),
                                width: 100,
                                height: 100,
                                fit: BoxFit.cover,
                              ),
                            )
                          : CircleAvatar(
                              radius: 48,
                              backgroundColor: _phase == 'alert'
                                  ? Colors.white.withValues(alpha: 0.22)
                                  : cs.primaryContainer,
                              child: Icon(
                                _phase == 'alert' ? Icons.alarm_on : Icons.hourglass_top,
                                size: 48,
                                color: _phase == 'alert' ? Colors.white : cs.primary,
                              ),
                            ),
                    ),
                    const SizedBox(height: 20),
                    Text(
                      _phase == 'alert' ? 'حان موعد الدواء' : 'تم إيقاف الصوت',
                      style: TextStyle(
                        fontSize: 26,
                        fontWeight: FontWeight.w800,
                        color: _phase == 'alert' ? Colors.white : cs.onSurface,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Text(
                      medName,
                      textAlign: TextAlign.center,
                      style: TextStyle(
                        fontSize: 22,
                        fontWeight: FontWeight.w700,
                        color: _phase == 'alert' ? Colors.white : cs.primary,
                      ),
                    ),
                    if (dosage.isNotEmpty || slotLabel.isNotEmpty) ...[
                      const SizedBox(height: 6),
                      Text(
                        [if (dosage.isNotEmpty) dosage, if (slotLabel.isNotEmpty) slotLabel].join(' • '),
                        textAlign: TextAlign.center,
                        style: TextStyle(
                          fontSize: 15,
                          color: _phase == 'alert' ? Colors.white70 : cs.onSurfaceVariant,
                        ),
                      ),
                    ],
                    if (_phase == 'standby') ...[
                      const SizedBox(height: 24),
                      Text(
                        _fmtCountdown(_remaining),
                        style: TextStyle(fontSize: 44, fontWeight: FontWeight.w900, color: cs.primary),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'متبقي لتأكيد أخذ الدواء قبل إعادة الرنين',
                        style: TextStyle(fontSize: 13.5, color: cs.onSurfaceVariant),
                      ),
                    ],
                  ],
                ),
                Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (_phase == 'alert')
                      FilledButton.icon(
                        onPressed: _enterStandby,
                        style: FilledButton.styleFrom(
                          backgroundColor: Colors.white,
                          foregroundColor: cs.primary,
                          padding: const EdgeInsets.symmetric(vertical: 16),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
                        ),
                        icon: const Icon(Icons.volume_off),
                        label: const Text('إيقاف الصوت (أخذت بالي)',
                            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                      )
                    else
                      FilledButton.icon(
                        onPressed: _markTaken,
                        style: FilledButton.styleFrom(
                          backgroundColor: Colors.green.shade700,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(vertical: 16),
                          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
                        ),
                        icon: const Icon(Icons.check_circle_outline),
                        label: const Text('تم أخذ الدواء',
                            style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800)),
                      ),
                    if (widget.medication?.foodRelation == 'after_meal') ...[
                      const SizedBox(height: 10),
                      FilledButton.tonalIcon(
                        onPressed: () async {
                          _countdownTimer?.cancel();
                          await _stopRinging();
                          final med = widget.medication!;
                          await AlarmService.instance.scheduleSnooze(
                            med: med,
                            doseTime: widget.doseTime ?? med.doseTimes.first,
                            minutes: med.mealExtendMins,
                            soundId: widget.appState.alarmSound,
                          );
                          if (context.mounted) Navigator.pop(context);
                        },
                        icon: const Icon(Icons.restaurant_outlined),
                        label: Text(
                          'لسه باكل (+${widget.medication!.mealExtendMins} دقيقة)',
                          style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                        ),
                      ),
                    ],
                    const SizedBox(height: 12),
                    OutlinedButton.icon(
                      onPressed: _openSnoozeSheet,
                      style: OutlinedButton.styleFrom(
                        foregroundColor: _phase == 'alert' ? Colors.white : cs.primary,
                        side: BorderSide(color: _phase == 'alert' ? Colors.white70 : cs.primary),
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(18)),
                      ),
                      icon: const Icon(Icons.snooze),
                      label: const Text('تأجيل', style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700)),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
