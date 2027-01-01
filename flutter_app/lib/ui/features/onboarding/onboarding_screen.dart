import 'package:flutter/material.dart';
import '../../core/app_state.dart';

class OnboardingScreen extends StatefulWidget {
  final AppState appState;
  const OnboardingScreen({super.key, required this.appState});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> with SingleTickerProviderStateMixin {
  final _nameCtrl = TextEditingController();
  bool _agreed = false;
  late final AnimationController _pulseCtrl;

  @override
  void initState() {
    super.initState();
    _pulseCtrl = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 1100),
      lowerBound: 0.94,
      upperBound: 1.06,
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _nameCtrl.dispose();
    _pulseCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final cs = Theme.of(context).colorScheme;
    final canStart = _agreed && _nameCtrl.text.trim().isNotEmpty;

    return Scaffold(
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const SizedBox(height: 12),
              Center(
                child: ScaleTransition(
                  scale: _pulseCtrl,
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(24),
                    child: Image.asset('assets/icon.png', width: 88, height: 88, fit: BoxFit.cover),
                  ),
                ),
              ),
              const SizedBox(height: 16),
              Text(
                'مرحباً بك في نبض AI',
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.headlineSmall?.copyWith(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 6),
              Text(
                'رفيقك الطبي الشخصي بدون إنترنت — مواعيد الأدوية، المساعد الذكي، القياسات الحيوية وملف الطبيب.',
                textAlign: TextAlign.center,
                style: Theme.of(context).textTheme.bodyMedium?.copyWith(color: cs.onSurfaceVariant),
              ),
              const SizedBox(height: 20),
              _infoTile(context, Icons.health_and_safety_outlined, 'مسؤولية المستخدم',
                  'التطبيق أداة مساعدة لتنظيم الأدوية ولا يغني عن زيارة الطبيب المختص.'),
              _infoTile(context, Icons.lock_outline, 'خصوصية كاملة 100%',
                  'جميع بياناتك وصورك محفوظة محلياً على جهازك فقط بدون أي تتبع.'),
              _infoTile(context, Icons.event_available_outlined, 'تنبيهات انتهاء الصلاحية',
                  'راجع تواريخ صلاحية الأدوية واحفظها في مكان جاف بعيداً عن الأطفال.'),
              _infoTile(context, Icons.alarm_on_outlined, 'منبه واضح وقوي',
                  'نغمات واضحة وتنبيهات دقيقة لمواعيد الجرعات قبل أو بعد الأكل.'),
              const SizedBox(height: 16),
              TextField(
                controller: _nameCtrl,
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(
                  labelText: 'اسمك أو اسم المريض *',
                  hintText: 'مثال: محمد',
                  filled: true,
                  fillColor: cs.surface,
                  border: OutlineInputBorder(borderRadius: BorderRadius.circular(14)),
                ),
              ),
              const SizedBox(height: 12),
              CheckboxListTile(
                value: _agreed,
                onChanged: (v) => setState(() => _agreed = v ?? false),
                controlAffinity: ListTileControlAffinity.leading,
                contentPadding: EdgeInsets.zero,
                title: const Text('أوافق على شروط الاستخدام وسياسة الخصوصية', style: TextStyle(fontSize: 13.5)),
              ),
              const SizedBox(height: 12),
              FilledButton.icon(
                onPressed: canStart ? () => widget.appState.completeOnboarding(_nameCtrl.text) : null,
                icon: const Icon(Icons.arrow_back),
                label: const Padding(
                  padding: EdgeInsets.symmetric(vertical: 14),
                  child: Text('ابدأ الآن', style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700)),
                ),
                style: FilledButton.styleFrom(
                  shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(16)),
                ),
              ),
              const SizedBox(height: 14),
              Text(
                'تطوير: م / محمد إبراهيم — Hook & Code',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 12, color: cs.onSurfaceVariant),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _infoTile(BuildContext context, IconData icon, String title, String body) {
    final cs = Theme.of(context).colorScheme;
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Row(
          children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: cs.primaryContainer,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Icon(icon, color: cs.primary),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14)),
                  const SizedBox(height: 2),
                  Text(body, style: TextStyle(fontSize: 12.5, color: cs.onSurfaceVariant)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
