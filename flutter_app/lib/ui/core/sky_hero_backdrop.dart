import 'dart:math';
import 'package:flutter/material.dart';

enum SkyPhase { morning, afternoon, sunset, night }

SkyPhase skyPhaseForHour(int hour) {
  if (hour >= 5 && hour < 12) return SkyPhase.morning;
  if (hour >= 12 && hour < 17) return SkyPhase.afternoon;
  if (hour >= 17 && hour < 19) return SkyPhase.sunset;
  return SkyPhase.night;
}

String skyAssetForPhase(SkyPhase phase) => switch (phase) {
      SkyPhase.morning => 'assets/sky/morning.jpg',
      SkyPhase.afternoon => 'assets/sky/afternoon.jpg',
      SkyPhase.sunset => 'assets/sky/sunset.jpg',
      SkyPhase.night => 'assets/sky/night.jpg',
    };

/// Google-Pixel-Weather-inspired realistic sky backdrop with smooth 1.4s
/// crossfade between phases, subtle Ken Burns drift, and twinkling night stars.
class SkyHeroBackdrop extends StatefulWidget {
  final SkyPhase phase;

  const SkyHeroBackdrop({super.key, required this.phase});

  @override
  State<SkyHeroBackdrop> createState() => _SkyHeroBackdropState();
}

class _SkyHeroBackdropState extends State<SkyHeroBackdrop> with TickerProviderStateMixin {
  late final AnimationController _panCtrl;
  late final AnimationController _starCtrl;
  late final AnimationController _meteorCtrl;

  @override
  void initState() {
    super.initState();
    _panCtrl = AnimationController(vsync: this, duration: const Duration(seconds: 14))
      ..repeat(reverse: true);
    _starCtrl = AnimationController(vsync: this, duration: const Duration(milliseconds: 2200))
      ..repeat(reverse: true);
    _meteorCtrl = AnimationController(vsync: this, duration: const Duration(seconds: 7))
      ..repeat();
  }

  @override
  void dispose() {
    _panCtrl.dispose();
    _starCtrl.dispose();
    _meteorCtrl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final scrim = switch (widget.phase) {
      SkyPhase.night => const Color(0x38020617),
      SkyPhase.sunset => const Color(0x3D1E0A24),
      _ => const Color(0x380C2A4E),
    };

    return Stack(
      fit: StackFit.expand,
      children: [
        AnimatedBuilder(
          animation: _panCtrl,
          builder: (_, child) {
            final t = Curves.easeInOutSine.transform(_panCtrl.value);
            final scale = 1.06 + (0.08 * t);
            final dx = -8.0 + (16.0 * t);
            return Transform.translate(
              offset: Offset(dx, 0),
              child: Transform.scale(scale: scale, child: child),
            );
          },
          child: AnimatedSwitcher(
            duration: const Duration(milliseconds: 1400),
            switchInCurve: Curves.easeInOutCubic,
            switchOutCurve: Curves.easeInOutCubic,
            child: Image.asset(
              skyAssetForPhase(widget.phase),
              key: ValueKey(widget.phase),
              fit: BoxFit.cover,
              width: double.infinity,
              height: double.infinity,
            ),
          ),
        ),
        ColoredBox(color: scrim),
        if (widget.phase == SkyPhase.night) ...[
          AnimatedBuilder(
            animation: _starCtrl,
            builder: (_, __) => CustomPaint(
              painter: _NightStarsPainter(_starCtrl.value),
            ),
          ),
          AnimatedBuilder(
            animation: _meteorCtrl,
            builder: (_, __) {
              // Shooting star visible during [0.60 .. 0.74] of the 7s cycle
              final v = _meteorCtrl.value;
              if (v < 0.60 || v > 0.74) return const SizedBox.shrink();
              final p = (v - 0.60) / 0.14;
              final opacity = sin(p * pi).clamp(0.0, 1.0);
              return Positioned(
                top: 16 + p * 34,
                left: 24 + p * 84,
                child: Opacity(
                  opacity: opacity,
                  child: Transform.rotate(
                    angle: 0.40,
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Container(
                          width: 38,
                          height: 1.5,
                          decoration: BoxDecoration(
                            gradient: LinearGradient(
                              colors: [Colors.white.withValues(alpha: 0), Colors.white70],
                            ),
                          ),
                        ),
                        Container(
                          width: 4,
                          height: 4,
                          decoration: const BoxDecoration(
                            color: Colors.white,
                            shape: BoxShape.circle,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              );
            },
          ),
        ],
      ],
    );
  }
}

class _NightStarsPainter extends CustomPainter {
  final double progress;
  _NightStarsPainter(this.progress);

  static const _stars = [
    Offset(32, 16),
    Offset(78, 28),
    Offset(152, 18),
    Offset(192, 44),
    Offset(230, 22),
    Offset(138, 60),
  ];

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()..color = Colors.white;
    for (var i = 0; i < _stars.length; i++) {
      final phase = (progress + i * 0.25) % 1.0;
      final alpha = 0.25 + 0.75 * sin(phase * pi);
      paint.color = Colors.white.withValues(alpha: alpha.clamp(0.15, 1.0));
      canvas.drawCircle(_stars[i], i.isEven ? 1.5 : 1.1, paint);
    }
  }

  @override
  bool shouldRepaint(covariant _NightStarsPainter old) => old.progress != progress;
}
