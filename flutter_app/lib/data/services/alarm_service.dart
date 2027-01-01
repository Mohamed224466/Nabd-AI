import 'dart:convert';
import 'dart:typed_data';
import 'package:flutter/foundation.dart';
import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:timezone/data/latest_all.dart' as tz;
import 'package:timezone/timezone.dart' as tz;
import '../../domain/models/app_models.dart';

class AlarmPayload {
  final String? medicationId;
  final String? doseTime;
  final bool isTest;
  final int notificationId;

  const AlarmPayload({
    this.medicationId,
    this.doseTime,
    this.isTest = false,
    required this.notificationId,
  });
}

/// Native Android full-screen looping medication alarm engine (safe no-op on Web).
class AlarmService {
  AlarmService._();
  static final AlarmService instance = AlarmService._();

  final FlutterLocalNotificationsPlugin _plugin = FlutterLocalNotificationsPlugin();
  bool _initialized = false;
  void Function(AlarmPayload payload)? _onAlarmTriggered;

  static const int _flagInsistent = 4; // Android Notification.FLAG_INSISTENT (loop sound)

  int _slotNotificationId(String medId, int slotIndex) {
    final base = medId.hashCode.abs() % 100000;
    return base * 10 + (slotIndex % 10);
  }

  Future<void> initialize({required void Function(AlarmPayload payload) onAlarmTriggered}) async {
    _onAlarmTriggered = onAlarmTriggered;
    if (kIsWeb || _initialized) return;

    tz.initializeTimeZones();
    const androidInit = AndroidInitializationSettings('@mipmap/ic_launcher');
    const settings = InitializationSettings(android: androidInit);

    await _plugin.initialize(
      settings,
      onDidReceiveNotificationResponse: (resp) {
        _dispatchPayload(resp.payload, resp.id ?? 0);
      },
    );
    _initialized = true;

    // Handle cold-start launch triggered by fullScreenIntent or notification tap
    final launchDetails = await _plugin.getNotificationAppLaunchDetails();
    if (launchDetails != null && launchDetails.didNotificationLaunchApp) {
      final resp = launchDetails.notificationResponse;
      if (resp != null) {
        _dispatchPayload(resp.payload, resp.id ?? 0);
      }
    }
  }

  void _dispatchPayload(String? raw, int id) {
    if (raw == null || raw.isEmpty) return;
    try {
      final map = jsonDecode(raw) as Map<String, dynamic>;
      _onAlarmTriggered?.call(
        AlarmPayload(
          medicationId: map['medicationId']?.toString(),
          doseTime: map['doseTime']?.toString(),
          isTest: map['isTest'] == true,
          notificationId: id,
        ),
      );
    } catch (_) {}
  }

  Future<void> requestPermissions() async {
    if (kIsWeb) return;
    final android =
        _plugin.resolvePlatformSpecificImplementation<AndroidFlutterLocalNotificationsPlugin>();
    if (android == null) return;
    await android.requestNotificationsPermission();
    await android.requestExactAlarmsPermission();
    await android.requestFullScreenIntentPermission();
  }

  NotificationDetails _alarmDetails(String soundId) {
    final safeSound = soundId.isEmpty ? 'calm_chime' : soundId;
    final androidDetails = AndroidNotificationDetails(
      'nabd_alarm_$safeSound',
      'منبه الدواء',
      channelDescription: 'تنبيهات مواعيد الأدوية بملء الشاشة وصوت مستمر',
      importance: Importance.max,
      priority: Priority.max,
      category: AndroidNotificationCategory.alarm,
      visibility: NotificationVisibility.public,
      fullScreenIntent: true,
      ongoing: true,
      autoCancel: false,
      playSound: true,
      sound: RawResourceAndroidNotificationSound(safeSound),
      audioAttributesUsage: AudioAttributesUsage.alarm,
      enableVibration: true,
      vibrationPattern: Int64List.fromList(const [0, 500, 250, 500]),
      additionalFlags: Int32List.fromList(const [_flagInsistent]),
    );
    return NotificationDetails(android: androidDetails);
  }

  tz.TZDateTime _nextDailyInstance(int hour, int minute) {
    final now = tz.TZDateTime.now(tz.local);
    var scheduled = tz.TZDateTime(tz.local, now.year, now.month, now.day, hour, minute);
    if (!scheduled.isAfter(now)) {
      scheduled = scheduled.add(const Duration(days: 1));
    }
    return scheduled;
  }

  Future<void> scheduleMedicationAlarms(Medication med, {required String soundId}) async {
    if (kIsWeb) return;
    await cancelMedicationAlarms(med.id);

    for (var i = 0; i < med.doseTimes.length; i++) {
      final slot = med.doseTimes[i];
      final parts = slot.split(':');
      final h = int.tryParse(parts[0]) ?? 8;
      final m = int.tryParse(parts.length > 1 ? parts[1] : '0') ?? 0;
      final id = _slotNotificationId(med.id, i);
      final payload = jsonEncode({'medicationId': med.id, 'doseTime': slot, 'isTest': false});

      try {
        await _plugin.zonedSchedule(
          id,
          'نبض AI: حان موعد ${med.name}',
          '${med.dosage.isNotEmpty ? '${med.dosage} — ' : ''}${med.form}',
          _nextDailyInstance(h, m),
          _alarmDetails(soundId),
          androidScheduleMode: AndroidScheduleMode.alarmClock,
          uiLocalNotificationDateInterpretation: UILocalNotificationDateInterpretation.absoluteTime,
          matchDateTimeComponents: DateTimeComponents.time,
          payload: payload,
        );
      } catch (_) {
        // Fallback if exact alarm permission not granted yet
        await _plugin.zonedSchedule(
          id,
          'نبض AI: حان موعد ${med.name}',
          '${med.dosage.isNotEmpty ? '${med.dosage} — ' : ''}${med.form}',
          _nextDailyInstance(h, m),
          _alarmDetails(soundId),
          androidScheduleMode: AndroidScheduleMode.inexactAllowWhileIdle,
          uiLocalNotificationDateInterpretation: UILocalNotificationDateInterpretation.absoluteTime,
          matchDateTimeComponents: DateTimeComponents.time,
          payload: payload,
        );
      }
    }
  }

  Future<void> cancelMedicationAlarms(String medId) async {
    if (kIsWeb) return;
    for (var i = 0; i < 6; i++) {
      await _plugin.cancel(_slotNotificationId(medId, i));
    }
  }

  Future<void> scheduleSnooze({
    required Medication med,
    required String doseTime,
    required int minutes,
    required String soundId,
  }) async {
    if (kIsWeb) return;
    final id = 800000 + (DateTime.now().millisecondsSinceEpoch % 100000);
    final when = tz.TZDateTime.now(tz.local).add(Duration(minutes: minutes));
    final payload = jsonEncode({'medicationId': med.id, 'doseTime': doseTime, 'isTest': false});
    await _plugin.zonedSchedule(
      id,
      'تأجيل الدواء: ${med.name}',
      'حان موعد الجرعة المؤجلة الآن',
      when,
      _alarmDetails(soundId),
      androidScheduleMode: AndroidScheduleMode.alarmClock,
      uiLocalNotificationDateInterpretation: UILocalNotificationDateInterpretation.absoluteTime,
      payload: payload,
    );
  }

  Future<void> scheduleTestAlarm({required String soundId, int delaySeconds = 5}) async {
    if (kIsWeb) {
      // On Web, directly open AlarmScreen preview after short delay
      Future.delayed(const Duration(milliseconds: 300), () {
        _onAlarmTriggered?.call(const AlarmPayload(isTest: true, notificationId: 999999));
      });
      return;
    }
    await requestPermissions();
    final when = tz.TZDateTime.now(tz.local).add(Duration(seconds: delaySeconds));
    final payload = jsonEncode({'isTest': true});
    await _plugin.zonedSchedule(
      999999,
      'نبض AI — تجربة المنبه',
      'منبه دواء حقيقي كامل الشاشة بصوت مستمر',
      when,
      _alarmDetails(soundId),
      androidScheduleMode: AndroidScheduleMode.alarmClock,
      uiLocalNotificationDateInterpretation: UILocalNotificationDateInterpretation.absoluteTime,
      payload: payload,
    );
  }

  Future<void> stopAlarmNotification(int id) async {
    if (kIsWeb) return;
    await _plugin.cancel(id);
  }
}
