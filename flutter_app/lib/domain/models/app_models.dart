import 'dart:convert';

const String kDefaultProfileId = 'default';

class PatientProfile {
  final String id;
  final String name;
  final int? age;
  final bool isDefault;

  const PatientProfile({
    required this.id,
    required this.name,
    this.age,
    this.isDefault = false,
  });

  PatientProfile copyWith({String? name, int? age, bool? isDefault}) => PatientProfile(
        id: id,
        name: name ?? this.name,
        age: age ?? this.age,
        isDefault: isDefault ?? this.isDefault,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'age': age,
        'isDefault': isDefault,
      };

  factory PatientProfile.fromJson(Map<String, dynamic> j) => PatientProfile(
        id: (j['id'] ?? kDefaultProfileId).toString(),
        name: (j['name'] ?? '').toString(),
        age: j['age'] is int ? j['age'] as int : int.tryParse('${j['age'] ?? ''}'),
        isDefault: j['isDefault'] == true,
      );
}

class Medication {
  final String id;
  final String name;
  final String dosage;
  final String form; // أقراص، كبسولات، شراب، حقن، نقط، أخرى
  final List<String> doseTimes; // ["08:00", "20:00"]
  final String foodRelation; // before_meal | after_meal | with_meal | none
  final int waitBeforeMealMins;
  final int mealDurationMins;
  final int mealExtendMins;
  final int postMealWaitMins;
  final String? imageBase64;
  final String profileId;
  final Map<String, String> doseStatuses; // {"08:00": "taken" | "pending" | "snoozed"}
  final String statusDate; // YYYY-MM-DD

  const Medication({
    required this.id,
    required this.name,
    this.dosage = '',
    this.form = 'أقراص',
    this.doseTimes = const ['08:00'],
    this.foodRelation = 'none',
    this.waitBeforeMealMins = 30,
    this.mealDurationMins = 20,
    this.mealExtendMins = 10,
    this.postMealWaitMins = 15,
    this.imageBase64,
    this.profileId = kDefaultProfileId,
    this.doseStatuses = const {},
    this.statusDate = '',
  });

  String statusForSlot(String time, String todayKey) {
    if (statusDate != todayKey) return 'pending';
    return doseStatuses[time] ?? 'pending';
  }

  Medication copyWith({
    String? name,
    String? dosage,
    String? form,
    List<String>? doseTimes,
    String? foodRelation,
    int? waitBeforeMealMins,
    int? mealDurationMins,
    int? mealExtendMins,
    int? postMealWaitMins,
    String? imageBase64,
    bool clearImage = false,
    String? profileId,
    Map<String, String>? doseStatuses,
    String? statusDate,
  }) =>
      Medication(
        id: id,
        name: name ?? this.name,
        dosage: dosage ?? this.dosage,
        form: form ?? this.form,
        doseTimes: doseTimes ?? this.doseTimes,
        foodRelation: foodRelation ?? this.foodRelation,
        waitBeforeMealMins: waitBeforeMealMins ?? this.waitBeforeMealMins,
        mealDurationMins: mealDurationMins ?? this.mealDurationMins,
        mealExtendMins: mealExtendMins ?? this.mealExtendMins,
        postMealWaitMins: postMealWaitMins ?? this.postMealWaitMins,
        imageBase64: clearImage ? null : (imageBase64 ?? this.imageBase64),
        profileId: profileId ?? this.profileId,
        doseStatuses: doseStatuses ?? this.doseStatuses,
        statusDate: statusDate ?? this.statusDate,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'dosage': dosage,
        'form': form,
        'doseTimes': doseTimes,
        'foodRelation': foodRelation,
        'waitBeforeMealMins': waitBeforeMealMins,
        'mealDurationMins': mealDurationMins,
        'mealExtendMins': mealExtendMins,
        'postMealWaitMins': postMealWaitMins,
        'imageBase64': imageBase64,
        'profileId': profileId,
        'doseStatuses': doseStatuses,
        'statusDate': statusDate,
      };

  factory Medication.fromJson(Map<String, dynamic> j) {
    final rawTimes = j['doseTimes'];
    final times = rawTimes is List && rawTimes.isNotEmpty
        ? rawTimes.map((e) => e.toString()).toList()
        : ['08:00'];
    final rawStatuses = j['doseStatuses'];
    final statuses = <String, String>{};
    if (rawStatuses is Map) {
      rawStatuses.forEach((k, v) => statuses[k.toString()] = v.toString());
    }
    return Medication(
      id: (j['id'] ?? '').toString(),
      name: (j['name'] ?? '').toString(),
      dosage: (j['dosage'] ?? '').toString(),
      form: (j['form'] ?? 'أقراص').toString(),
      doseTimes: times,
      foodRelation: (j['foodRelation'] ?? 'none').toString(),
      waitBeforeMealMins: (j['waitBeforeMealMins'] as num?)?.toInt() ?? 30,
      mealDurationMins: (j['mealDurationMins'] as num?)?.toInt() ?? 20,
      mealExtendMins: (j['mealExtendMins'] as num?)?.toInt() ?? 10,
      postMealWaitMins: (j['postMealWaitMins'] as num?)?.toInt() ?? 15,
      imageBase64: j['imageBase64']?.toString(),
      profileId: (j['profileId'] ?? kDefaultProfileId).toString(),
      doseStatuses: statuses,
      statusDate: (j['statusDate'] ?? '').toString(),
    );
  }
}

class VitalReading {
  final String id;
  final String type; // bloodPressure | heartRate | bloodGlucose | temperature | weight | spo2
  final String valueText; // e.g. "120 / 80" or "98"
  final String unit;
  final String device;
  final String level; // normal | elevated | critical
  final String measuredAt;
  final String notes;
  final String profileId;

  const VitalReading({
    required this.id,
    required this.type,
    required this.valueText,
    required this.unit,
    this.device = '',
    this.level = 'normal',
    required this.measuredAt,
    this.notes = '',
    this.profileId = kDefaultProfileId,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'type': type,
        'valueText': valueText,
        'unit': unit,
        'device': device,
        'level': level,
        'measuredAt': measuredAt,
        'notes': notes,
        'profileId': profileId,
      };

  factory VitalReading.fromJson(Map<String, dynamic> j) => VitalReading(
        id: (j['id'] ?? '').toString(),
        type: (j['type'] ?? 'bloodPressure').toString(),
        valueText: (j['valueText'] ?? '').toString(),
        unit: (j['unit'] ?? '').toString(),
        device: (j['device'] ?? '').toString(),
        level: (j['level'] ?? 'normal').toString(),
        measuredAt: (j['measuredAt'] ?? '').toString(),
        notes: (j['notes'] ?? '').toString(),
        profileId: (j['profileId'] ?? kDefaultProfileId).toString(),
      );
}

class LabTest {
  final String id;
  final String name;
  final String category;
  final String lab;
  final String result;
  final String notes;
  final String testedAt;
  final List<String> attachmentsBase64;
  final String profileId;

  const LabTest({
    required this.id,
    required this.name,
    this.category = 'دم',
    this.lab = '',
    this.result = '',
    this.notes = '',
    required this.testedAt,
    this.attachmentsBase64 = const [],
    this.profileId = kDefaultProfileId,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'category': category,
        'lab': lab,
        'result': result,
        'notes': notes,
        'testedAt': testedAt,
        'attachmentsBase64': attachmentsBase64,
        'profileId': profileId,
      };

  factory LabTest.fromJson(Map<String, dynamic> j) => LabTest(
        id: (j['id'] ?? '').toString(),
        name: (j['name'] ?? '').toString(),
        category: (j['category'] ?? 'دم').toString(),
        lab: (j['lab'] ?? '').toString(),
        result: (j['result'] ?? '').toString(),
        notes: (j['notes'] ?? '').toString(),
        testedAt: (j['testedAt'] ?? '').toString(),
        attachmentsBase64: (j['attachmentsBase64'] as List?)?.map((e) => e.toString()).toList() ?? const [],
        profileId: (j['profileId'] ?? kDefaultProfileId).toString(),
      );
}

class DoctorNote {
  final String id;
  final String doctorName;
  final String content;
  final String createdAt;
  final String profileId;

  const DoctorNote({
    required this.id,
    required this.doctorName,
    required this.content,
    required this.createdAt,
    this.profileId = kDefaultProfileId,
  });

  Map<String, dynamic> toJson() => {
        'id': id,
        'doctorName': doctorName,
        'content': content,
        'createdAt': createdAt,
        'profileId': profileId,
      };

  factory DoctorNote.fromJson(Map<String, dynamic> j) => DoctorNote(
        id: (j['id'] ?? '').toString(),
        doctorName: (j['doctorName'] ?? '').toString(),
        content: (j['content'] ?? '').toString(),
        createdAt: (j['createdAt'] ?? '').toString(),
        profileId: (j['profileId'] ?? kDefaultProfileId).toString(),
      );
}

class ChatMessage {
  final String id;
  final String role; // 'user' | 'assistant'
  final String text;
  final List<String> actionSummaries;
  final List<Map<String, dynamic>> pendingActions;
  final bool pendingResolved;

  const ChatMessage({
    required this.id,
    required this.role,
    required this.text,
    this.actionSummaries = const [],
    this.pendingActions = const [],
    this.pendingResolved = false,
  });

  ChatMessage copyWith({
    String? text,
    List<String>? actionSummaries,
    List<Map<String, dynamic>>? pendingActions,
    bool? pendingResolved,
  }) =>
      ChatMessage(
        id: id,
        role: role,
        text: text ?? this.text,
        actionSummaries: actionSummaries ?? this.actionSummaries,
        pendingActions: pendingActions ?? this.pendingActions,
        pendingResolved: pendingResolved ?? this.pendingResolved,
      );

  Map<String, dynamic> toJson() => {
        'id': id,
        'role': role,
        'text': text,
        'actionSummaries': actionSummaries,
      };

  factory ChatMessage.fromJson(Map<String, dynamic> j) => ChatMessage(
        id: (j['id'] ?? '').toString(),
        role: (j['role'] ?? 'assistant').toString(),
        text: (j['text'] ?? '').toString(),
        actionSummaries: (j['actionSummaries'] as List?)?.map((e) => e.toString()).toList() ?? const [],
      );
}

String todayIsoKey() {
  final now = DateTime.now();
  return '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
}

String formatTime12h(String hhmm, {bool isArabic = true}) {
  final parts = hhmm.split(':');
  final h = int.tryParse(parts.isNotEmpty ? parts[0] : '8') ?? 8;
  final m = int.tryParse(parts.length > 1 ? parts[1] : '0') ?? 0;
  final isPm = h >= 12;
  final h12 = h % 12 == 0 ? 12 : h % 12;
  final period = isArabic ? (isPm ? 'م' : 'ص') : (isPm ? 'PM' : 'AM');
  return '$h12:${m.toString().padLeft(2, '0')} $period';
}

int timeToMinutes(String hhmm) {
  final parts = hhmm.split(':');
  final h = int.tryParse(parts.isNotEmpty ? parts[0] : '8') ?? 8;
  final m = int.tryParse(parts.length > 1 ? parts[1] : '0') ?? 0;
  return h * 60 + m;
}

String encodeJsonList(List<Map<String, dynamic>> items) => jsonEncode(items);
