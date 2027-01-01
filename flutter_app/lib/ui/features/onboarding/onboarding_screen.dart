import 'package:flutter/material.dart';
import '../../core/app_icons.dart';
import '../../core/app_panel.dart';
import '../../core/app_state.dart';
import '../../core/app_themes.dart';

class OnboardingScreen extends StatefulWidget {
  final AppState appState;
  const OnboardingScreen({super.key, required this.appState});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> with SingleTickerProviderStateMixin {
  final _nameCtrl = TextEditingController();
  final _ageCtrl = TextEditingController();
  bool _agreed = false;
  bool _nameError = false;
  late final AnimationController _pulseCtrl;

  @override
  void initState() {
    super.initState();
    _pulseCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1100),
      lowerBound: 0.96,
      upperBound: 1.06,
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _ageCtrl.dispose();
    _pulseCtrl.dispose();
    super.dispose();
  }

  Future<void> _start() async {
    final trimmed = _nameCtrl.text.trim();
    if (trimmed.isEmpty) {
      setState(() => _nameError = true);
      return;
    }
    await widget.appState.completeOnboarding(
      trimmed,
      age: int.tryParse(_ageCtrl.text.trim()),
    );
  }

  @override
  Widget build(BuildContext context) {
    final theme = widget.appState.currentTheme;
    final canStart = _agreed && _nameCtrl.text.trim().isNotEmpty;

    return Scaffold(
      backgroundColor: theme.background,
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 8),
              Center(
                child: Container(
                  width: 88,
                  height: 88,
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(24),
                    border: Border.all(color: theme.border, width: 1),
                    boxShadow: const [
                      BoxShadow(color: Color(0x0D0F172A), blurRadius: 4, offset: Offset(0, 1)),
                    ],
                  ),
                  child: ScaleTransition(
                    scale: _pulseCtrl,
                    child: Padding(
                      padding: const EdgeInsets.all(5),
                      child: Image.asset('assets/icon.png', fit: BoxFit.contain),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Text(
                'مرحباً بك في نبض AI',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 28, fontWeight: FontWeight.w700, color: theme.onBackground),
              ),
              const SizedBox(height: 4),
              Text(
                'رفيقك الطبي الشخصي بدون إنترنت — مواعيد الأدوية، المساعد الذكي، القياسات الحيوية وملف الطبيب.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 14, height: 1.6, color: theme.onSurfaceVariant),
              ),
              const SizedBox(height: 16),
              _policyCard(theme, MdiIcons.accountHeartOutline, 'مسؤوليتك الصحية',
                  'التطبيق أداة مساعدة لتنظيم الأدوية ولا يغني عن زيارة الطبيب المختص.'),
              _policyCard(theme, MdiIcons.shieldLockOutline, 'خصوصية كاملة 100%',
                  'جميع بياناتك وصورك محفوظة محلياً على جهازك فقط بدون أي تتبع.'),
              _policyCard(theme, MdiIcons.calendarClockOutline, 'تاريخ الصلاحية',
                  'راجع تواريخ صلاحية الأدوية واحفظها في مكان جاف بعيداً عن الأطفال.'),
              _policyCard(theme, MdiIcons.vibrate, 'الصوت والاهتزاز',
                  'نغمات واضحة ومنبه بملء الشاشة لمواعيد الجرعات قبل أو بعد الأكل.'),

              AppPanel(
                theme: theme,
                margin: const EdgeInsets.only(bottom: 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Text(
                      'اسمك أو اسم المريض *',
                      style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: theme.onSurfaceVariant),
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: _nameCtrl,
                      onChanged: (_) => setState(() => _nameError = false),
                      decoration: InputDecoration(
                        hintText: 'مثال: محمد',
                        errorText: _nameError ? 'الاسم مطلوب للمتابعة' : null,
                      ),
                    ),
                    const SizedBox(height: 14),
                    Text(
                      'العمر (اختياري)',
                      style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: theme.onSurfaceVariant),
                    ),
                    const SizedBox(height: 6),
                    TextField(
                      controller: _ageCtrl,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(hintText: 'مثال: 35'),
                    ),
                  ],
                ),
              ),

              InkWell(
                borderRadius: BorderRadius.circular(10),
                onTap: () => setState(() => _agreed = !_agreed),
                child: Padding(
                  padding: const EdgeInsets.symmetric(vertical: 8),
                  child: Row(
                    children: [
                      Container(
                        width: 24,
                        height: 24,
                        decoration: BoxDecoration(
                          color: _agreed ? theme.primary : Colors.transparent,
                          borderRadius: BorderRadius.circular(4),
                          border: Border.all(
                            color: _agreed ? theme.primary : theme.border,
                            width: 2,
                          ),
                        ),
                        child: _agreed
                            ? Icon(Icons.check, size: 17, color: theme.onPrimary)
                            : null,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          'أوافق على شروط الاستخدام وسياسة الخصوصية',
                          style: TextStyle(fontSize: 14, color: theme.onBackground),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 10),
              FilledButton.icon(
                onPressed: canStart ? _start : null,
                icon: const Icon(Icons.arrow_back_rounded),
                label: const Text('ابدأ الآن'),
              ),
              const SizedBox(height: 14),
              Row(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                  Icon(Icons.lock_outline, size: 16, color: theme.onSurfaceVariant),
                  const SizedBox(width: 6),
                  Text(
                    'بياناتك محفوظة على جهازك فقط • تطوير: م / محمد إبراهيم — Hook & Code',
                    style: TextStyle(fontSize: 11.5, color: theme.onSurfaceVariant),
                  ),
                ],
              ),
              const SizedBox(height: 12),
            ],
          ),
        ),
      ),
    );
  }

  Widget _policyCard(AppThemeSpec theme, IconData icon, String title, String body) {
    return AppPanel(
      theme: theme,
      margin: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 40,
            height: 40,
            decoration: BoxDecoration(
              color: theme.primaryContainer,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, size: 22, color: theme.primary),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: TextStyle(fontSize: 15.5, fontWeight: FontWeight.w700, color: theme.onBackground)),
                const SizedBox(height: 3),
                Text(body, style: TextStyle(fontSize: 12.5, height: 1.55, color: theme.onSurfaceVariant)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}
