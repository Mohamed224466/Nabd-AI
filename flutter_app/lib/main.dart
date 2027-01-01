import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'data/services/storage_service.dart';
import 'ui/core/app_state.dart';
import 'ui/features/archive/archive_screen.dart';
import 'ui/features/doctor/doctor_screen.dart';
import 'ui/features/home/home_screen.dart';
import 'ui/features/onboarding/onboarding_screen.dart';
import 'ui/features/vitals/vitals_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final appState = AppState(StorageService());
  await appState.init();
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
          title: 'نبض AI',
          debugShowCheckedModeBanner: false,
          locale: Locale(appState.localeCode),
          supportedLocales: const [Locale('ar'), Locale('en')],
          localizationsDelegates: const [
            GlobalMaterialLocalizations.delegate,
            GlobalWidgetsLocalizations.delegate,
            GlobalCupertinoLocalizations.delegate,
          ],
          theme: appState.currentTheme.toThemeData(),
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
        destinations: const [
          NavigationDestination(
            icon: Icon(Icons.medication_outlined),
            selectedIcon: Icon(Icons.medication),
            label: 'أدوية اليوم',
          ),
          NavigationDestination(
            icon: Icon(Icons.monitor_heart_outlined),
            selectedIcon: Icon(Icons.monitor_heart),
            label: 'القياسات',
          ),
          NavigationDestination(
            icon: Icon(Icons.folder_copy_outlined),
            selectedIcon: Icon(Icons.folder_copy),
            label: 'الفحوصات',
          ),
          NavigationDestination(
            icon: Icon(Icons.medical_information_outlined),
            selectedIcon: Icon(Icons.medical_information),
            label: 'ملف الطبيب',
          ),
        ],
      ),
    );
  }
}
