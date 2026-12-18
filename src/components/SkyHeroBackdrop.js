import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

/**
 * Determine time-of-day sky phase:
 * - 'morning'   (05:00 - 11:59): bright rising sun + drifting soft cloud
 * - 'afternoon' (12:00 - 16:59): warm radiant sun + gentle clouds
 * - 'sunset'    (17:00 - 18:59): golden sunset orb + warm dusk tones
 * - 'night'     (19:00 - 04:59): swaying crescent moon + twinkling stars
 */
export function getSkyPhase(hour = new Date().getHours()) {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 19) return 'sunset';
  return 'night';
}

/**
 * Optional phase-tinted hero background color so the sky feels alive
 * while keeping crisp white text contrast on every phase.
 */
export function getSkyHeroColor(phase, fallbackPrimary) {
  switch (phase) {
    case 'morning':
      return '#0284C7'; // fresh morning sky blue
    case 'afternoon':
      return fallbackPrimary || '#0E7490'; // vibrant daytime teal/primary
    case 'sunset':
      return '#B45309'; // warm golden-amber dusk
    case 'night':
      return '#1E293B'; // calm deep midnight slate
    default:
      return fallbackPrimary;
  }
}

/**
 * Subtle, battery-friendly animated sky scenery (sun / sunset / moon & twinkling stars)
 * rendered behind the Home Hero Card text.
 */
export default function SkyHeroBackdrop({ phase = getSkyPhase() }) {
  const floatAnim = useRef(new Animated.Value(0)).current;
  const driftAnim = useRef(new Animated.Value(0)).current;
  const twinkle1 = useRef(new Animated.Value(0.35)).current;
  const twinkle2 = useRef(new Animated.Value(0.9)).current;
  const twinkle3 = useRef(new Animated.Value(0.5)).current;

  const useNative = Platform.OS !== 'web';

  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 3200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 3200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );

    const driftLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(driftAnim, {
          toValue: 1,
          duration: 5500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(driftAnim, {
          toValue: 0,
          duration: 5500,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );

    floatLoop.start();
    driftLoop.start();

    let starLoops = [];
    if (phase === 'night') {
      const makeTwinkle = (val, dur) =>
        Animated.loop(
          Animated.sequence([
            Animated.timing(val, { toValue: 1, duration: dur, useNativeDriver: useNative }),
            Animated.timing(val, { toValue: 0.2, duration: dur, useNativeDriver: useNative }),
          ])
        );
      starLoops = [
        makeTwinkle(twinkle1, 1400),
        makeTwinkle(twinkle2, 2100),
        makeTwinkle(twinkle3, 1750),
      ];
      starLoops.forEach((l) => l.start());
    }

    return () => {
      floatLoop.stop();
      driftLoop.stop();
      starLoops.forEach((l) => l.stop());
    };
  }, [phase, floatAnim, driftAnim, twinkle1, twinkle2, twinkle3, useNative]);

  const orbTranslateY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -7],
  });

  const orbScale = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.06],
  });

  const cloudTranslateX = driftAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-8, 12],
  });

  const moonRotate = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['-6deg', '6deg'],
  });

  if (phase === 'night') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* Soft night glow */}
        <View style={[styles.glowCircle, { backgroundColor: 'rgba(147, 197, 253, 0.14)', top: -34, left: -24 }]} />
        <View style={[styles.glowSmall, { backgroundColor: 'rgba(196, 181, 253, 0.10)', bottom: -26, right: -14 }]} />

        {/* Swaying crescent moon */}
        <Animated.View
          style={[
            styles.celestialWrap,
            {
              transform: [{ translateY: orbTranslateY }, { rotate: moonRotate }],
            },
          ]}
        >
          <MaterialCommunityIcons name="moon-waning-crescent" size={44} color="rgba(254, 240, 138, 0.92)" />
        </Animated.View>

        {/* Twinkling stars */}
        <Animated.View style={[styles.star, { top: 14, left: 150, opacity: twinkle1 }]}>
          <MaterialCommunityIcons name="star-four-points" size={14} color="#FEF08A" />
        </Animated.View>
        <Animated.View style={[styles.star, { top: 42, left: 168, opacity: twinkle2 }]}>
          <MaterialCommunityIcons name="star-four-points" size={10} color="#E0F2FE" />
        </Animated.View>
        <Animated.View style={[styles.star, { top: 62, left: 132, opacity: twinkle3 }]}>
          <MaterialCommunityIcons name="star-four-points" size={11} color="#FDE68A" />
        </Animated.View>
      </View>
    );
  }

  if (phase === 'sunset') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={[styles.glowCircle, { backgroundColor: 'rgba(251, 146, 60, 0.28)', top: -28, left: -20 }]} />
        <View style={[styles.glowSmall, { backgroundColor: 'rgba(244, 63, 94, 0.22)', bottom: -28, right: -16 }]} />

        <Animated.View
          style={[
            styles.celestialWrap,
            {
              transform: [{ translateY: orbTranslateY }, { scale: orbScale }],
            },
          ]}
        >
          <MaterialCommunityIcons name="weather-sunset-down" size={46} color="rgba(254, 215, 170, 0.95)" />
        </Animated.View>

        <Animated.View
          style={[
            styles.cloudWrap,
            { transform: [{ translateX: cloudTranslateX }] },
          ]}
        >
          <MaterialCommunityIcons name="cloud" size={30} color="rgba(255, 237, 213, 0.32)" />
        </Animated.View>
      </View>
    );
  }

  // Morning & Afternoon
  const sunColor = phase === 'morning' ? 'rgba(254, 240, 138, 0.95)' : 'rgba(253, 224, 71, 0.95)';
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[styles.glowCircle, { backgroundColor: 'rgba(255, 255, 255, 0.14)', top: -36, left: -24 }]} />
      <View style={[styles.glowSmall, { backgroundColor: 'rgba(255, 255, 255, 0.10)', bottom: -28, right: -16 }]} />

      <Animated.View
        style={[
          styles.celestialWrap,
          {
            transform: [{ translateY: orbTranslateY }, { scale: orbScale }],
          },
        ]}
      >
        <MaterialCommunityIcons name="white-balance-sunny" size={44} color={sunColor} />
      </Animated.View>

      <Animated.View
        style={[
          styles.cloudWrap,
          { transform: [{ translateX: cloudTranslateX }] },
        ]}
      >
        <MaterialCommunityIcons name="cloud" size={32} color="rgba(255, 255, 255, 0.34)" />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  glowCircle: {
    position: 'absolute',
    width: 148,
    height: 148,
    borderRadius: 74,
  },
  glowSmall: {
    position: 'absolute',
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  celestialWrap: {
    position: 'absolute',
    top: 16,
    left: 94,
    opacity: 0.92,
  },
  cloudWrap: {
    position: 'absolute',
    top: 46,
    left: 124,
  },
  star: {
    position: 'absolute',
  },
});
