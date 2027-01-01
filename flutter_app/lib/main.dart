import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'data/services/alarm_service.dart';
import 'data/services/storage_service.dart';
import 'ui/core/app_l10n.dart';
import 'ui/core/app_state.dart';
import 'ui/features/alarm/alarm_screen.dart';
import 'ui/features/archive/archive_screen.dart';
import 'ui/features/doctor/doctor_screen.dart';
import 'ui/features/home/home_screen.dart';
import 'ui/features/onboarding/onboarding_screen.dart';
import 'ui/features/vitals/vitals_screen.dart';

final GlobalKey<NavigatorState> rootNavigatorKey = GlobalKey<NavigatorState>();

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final appState = AppState(StorageService());
  await appState.init();

  await AlarmService.instance.initialize(
    onAlarmTriggered: (payload) {
      final nav = rootNavigatorKey.currentState;
      if (nav == null) return;
      final med = payload.medicationId != null
          ? appState.medications.where((m) => m.id == payload.medicationId).firstOrNull
          : null;
      nav.push(
        MaterialPageRoute(
          builder: (_) => AlarmScreen(
            appState: appState,
            medication: med,
            doseTime: payload.doseTime,
            isTest: payload.isTest,
            notificationId: payload.notificationId,
          ),
        ),
      );
    },
  );

  runApp(NabdAiApp(appState: appState));
}

class NabdAiApp extends StatelessWidget {
  final AppState appState;
  const NabdAiApp({super.key, required this.appState});

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: appState,
      builder: (context, _) {
        return MaterialApp(
          navigatorKey: rootNavigatorKey,
          title: 'نبض AI',
          debugShowCheckedModeBanner: false,
          locale: Locale(appState.localeCode),
          supportedLocales: kSupportedLanguages.map((l) => Locale(l.code)).toList(),
          localizationsDelegates: const [
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          theme: appState.currentTheme.toThemeData(),
          builder: (context, child) {
            return Directionality(
              textDirection: isRtlLanguage(appState.localeCode) ? TextDirection.rtl : TextDirection.ltr,
              child: child ?? const SizedBox.shrink(),
            );
          },
          home: appState.onboarded
              ? MainTabsShell(appState: appState)
              : OnboardingScreen(appState: appState),
        );
      },
    );
  }
}

class MainTabsShell extends StatefulWidget {
  final AppState appState;
  const MainTabsShell({super.key, required this.appState});

  @override
  State<MainTabsShell> createState() => _MainTabsShellState();
}

class _MainTabsShellState extends State<MainTabsShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    final pages = [
      HomeScreen(appState: widget.appState),
      VitalsScreen(appState: widget.appState),
      ArchiveScreen(appState: widget.appState),
      DoctorScreen(appState: widget.appState),
    ];

    return Scaffold(
      body: IndexedStack(index: _index, children: pages),
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: [
          NavigationDestination(
            icon: const Icon(Icons.medication_outlined),
            selectedIcon: const Icon(Icons.medication),
            label: tr(widget.appState.localeCode, 'tab.today'),
          ),
          NavigationDestination(
            icon: const Icon(Icons.monitor_heart_outlined),
            selectedIcon: const Icon(Icons.monitor_heart),
            label: tr(widget.appState.localeCode, 'tab.vitals'),
          ),
          NavigationDestination(
            icon: const Icon(Icons.folder_copy_outlined),
            selectedIcon: const Icon(Icons.folder_copy),
            label: tr(widget.appState.localeCode, 'tab.archive'),
          ),
          NavigationDestination(
            icon: const Icon(Icons.medical_information_outlined),
            selectedIcon: const Icon(Icons.medical_information),
            label: tr(widget.appState.localeCode, 'tab.doctor'),
          ),
        ],
      ),
    );
  }
}
