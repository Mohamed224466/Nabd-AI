import 'package:flutter/material.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'ui/core/app_icons.dart';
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
    final theme = widget.appState.currentTheme;
    final lang = widget.appState.localeCode;
    final bottomInset = MediaQuery.of(context).padding.bottom;

    final pages = [
      HomeScreen(appState: widget.appState),
      VitalsScreen(appState: widget.appState),
      ArchiveScreen(appState: widget.appState),
      DoctorScreen(appState: widget.appState),
    ];

    final tabs = [
      (icon: MdiIcons.pill, label: tr(lang, 'tab.today')),
      (icon: MdiIcons.heartPulse, label: tr(lang, 'tab.vitals')),
      (icon: MdiIcons.fileDocumentOutline, label: tr(lang, 'tab.archive')),
      (icon: MdiIcons.doctor, label: tr(lang, 'tab.doctor')),
    ];

    return Scaffold(
      body: IndexedStack(index: _index, children: pages),
      bottomNavigationBar: Container(
        decoration: BoxDecoration(
          color: theme.surface,
          border: Border(top: BorderSide(color: theme.border, width: 1)),
          boxShadow: theme.isDark
              ? null
              : const [
                  BoxShadow(
                    color: Color(0x0F0F172A),
                    blurRadius: 10,
                    offset: Offset(0, -3),
                  ),
                ],
        ),
        padding: EdgeInsets.only(top: 8, bottom: bottomInset > 0 ? bottomInset : 10),
        child: SizedBox(
          height: 54,
          child: Row(
            children: List.generate(tabs.length, (i) {
              final focused = _index == i;
              final color = focused ? theme.primary : theme.onSurfaceVariant;
              return Expanded(
                child: InkWell(
                  onTap: () => setState(() => _index = i),
                  splashColor: Colors.transparent,
                  highlightColor: Colors.transparent,
                  child: Column(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      AnimatedContainer(
                        duration: const Duration(milliseconds: 180),
                        width: 54,
                        height: 30,
                        decoration: BoxDecoration(
                          color: focused ? theme.primaryContainer : Colors.transparent,
                          borderRadius: BorderRadius.circular(15),
                        ),
                        child: Icon(
                          tabs[i].icon,
                          size: focused ? 22 : 21,
                          color: color,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        tabs[i].label,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 12,
                          fontWeight: FontWeight.w700,
                          color: color,
                        ),
                      ),
                    ],
                  ),
                ),
              );
            }),
          ),
        ),
      ),
    );
  }
}
