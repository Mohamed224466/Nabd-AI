import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

/**
 * Determine time-of-day sky phase:
 * - 'morning'   (05:00 - 11:59): crisp dawn-to-morning sky with glowing sun & soft clouds
 * - 'afternoon' (12:00 - 16:59): deep clear daytime sky with radiant sun & layered parallax clouds
 * - 'sunset'    (17:00 - 18:59): atmospheric dusk sky (indigo -> rose -> amber horizon) + glowing low sun
 * - 'night'     (19:00 - 04:59): deep starry midnight sky + realistic glowing moon + shooting star + mist
 */
export function getSkyPhase(hour = new Date().getHours()) {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 19) return 'sunset';
  return 'night';
}

export function getSkyHeroColor(phase, fallbackPrimary) {
  switch (phase) {
    case 'morning':
      return '#1E64A8';
    case 'afternoon':
      return '#0B63B6';
    case 'sunset':
      return '#3B1D5A';
    case 'night':
      return '#081024';
    default:
      return fallbackPrimary || '#0B63B6';
  }
}

/** Realistic layered fluffy cloud built from overlapping translucent spheres (no flat icons). */
function FluffyCloud({ style, color = 'rgba(255,255,255,0.28)', highlight = 'rgba(255,255,255,0.18)', scale = 1 }) {
  return (
    <View style={[styles.cloudGroup, { transform: [{ scale }] }, style]}>
      <View style={[styles.cloudBase, { backgroundColor: color }]} />
      <View style={[styles.cloudPuffA, { backgroundColor: color }]} />
      <View style={[styles.cloudPuffB, { backgroundColor: highlight }]} />
      <View style={[styles.cloudPuffC, { backgroundColor: color }]} />
    </View>
  );
}

const NIGHT_STARS = [
  { top: 12, left: 22, size: 2.2, group: 0 },
  { top: 26, left: 48, size: 1.6, group: 1 },
  { top: 14, left: 78, size: 2.8, group: 2 },
  { top: 42, left: 62, size: 1.8, group: 0 },
  { top: 18, left: 136, size: 2.5, group: 1 },
  { top: 38, left: 158, size: 1.7, group: 2 },
  { top: 56, left: 122, size: 2.0, group: 0 },
  { top: 22, left: 186, size: 1.5, group: 1 },
  { top: 64, left: 174, size: 2.2, group: 2 },
  { top: 15, left: 220, size: 1.6, group: 0 },
  { top: 48, left: 24, size: 1.5, group: 1 },
  { top: 74, left: 86, size: 1.8, group: 2 },
  { top: 30, left: 112, size: 1.4, group: 0 },
  { top: 66, left: 146, size: 1.5, group: 1 },
];

/**
 * Google-Weather-inspired atmospheric sky backdrop for the Home Hero Card.
 * Uses pure React Native layered atmospheric bands, glowing celestial orbs,
 * parallax fluffy clouds, twinkling starfield, and occasional shooting star.
 */
export default function SkyHeroBackdrop({ phase = getSkyPhase() }) {
  const breathe = useRef(new Animated.Value(0)).current;
  const cloudSlow = useRef(new Animated.Value(0)).current;
  const cloudFast = useRef(new Animated.Value(0)).current;
  const starA = useRef(new Animated.Value(0.3)).current;
  const starB = useRef(new Animated.Value(0.85)).current;
  const starC = useRef(new Animated.Value(0.5)).current;
  const meteor = useRef(new Animated.Value(0)).current;

  const useNative = Platform.OS !== 'web';

  useEffect(() => {
    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, {
          toValue: 1,
          duration: 3600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(breathe, {
          toValue: 0,
          duration: 3600,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );

    const slowCloudLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(cloudSlow, {
          toValue: 1,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(cloudSlow, {
          toValue: 0,
          duration: 9000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );

    const fastCloudLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(cloudFast, {
          toValue: 1,
          duration: 6200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(cloudFast, {
          toValue: 0,
          duration: 6200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );

    breatheLoop.start();
    slowCloudLoop.start();
    fastCloudLoop.start();

    let nightLoops = [];
    if (phase === 'night') {
      const makeTwinkle = (val, dur) =>
        Animated.loop(
          Animated.sequence([
            Animated.timing(val, { toValue: 1, duration: dur, useNativeDriver: useNative }),
            Animated.timing(val, { toValue: 0.18, duration: dur, useNativeDriver: useNative }),
          ])
        );

      const meteorLoop = Animated.loop(
        Animated.sequence([
          Animated.delay(3800),
          Animated.timing(meteor, {
            toValue: 1,
            duration: 950,
            easing: Easing.out(Easing.quad),
            useNativeDriver: useNative,
          }),
          Animated.timing(meteor, {
            toValue: 0,
            duration: 0,
            useNativeDriver: useNative,
          }),
          Animated.delay(2400),
        ])
      );

      nightLoops = [
        makeTwinkle(starA, 1500),
        makeTwinkle(starB, 2200),
        makeTwinkle(starC, 1850),
        meteorLoop,
      ];
      nightLoops.forEach((l) => l.start());
    }

    return () => {
      breatheLoop.stop();
      slowCloudLoop.stop();
      fastCloudLoop.stop();
      nightLoops.forEach((l) => l.stop());
    };
  }, [phase, breathe, cloudSlow, cloudFast, starA, starB, starC, meteor, useNative]);

  const haloScale = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  const orbFloatY = breathe.interpolate({ inputRange: [0, 1], outputRange: [0, -5] });
  const cloudSlowX = cloudSlow.interpolate({ inputRange: [0, 1], outputRange: [-14, 18] });
  const cloudFastX = cloudFast.interpolate({ inputRange: [0, 1], outputRange: [14, -16] });

  const meteorX = meteor.interpolate({ inputRange: [0, 1], outputRange: [0, 72] });
  const meteorY = meteor.interpolate({ inputRange: [0, 1], outputRange: [0, 34] });
  const meteorOpacity = meteor.interpolate({
    inputRange: [0, 0.15, 0.75, 1],
    outputRange: [0, 0.95, 0.7, 0],
  });

  /* ── NIGHT: Deep midnight sky, realistic glowing lunar orb, starfield & shooting star ── */
  if (phase === 'night') {
    const starAnims = [starA, starB, starC];
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {/* Atmospheric depth bands */}
        <View style={[styles.bandTop, { backgroundColor: 'rgba(2, 6, 23, 0.72)' }]} />
        <View style={[styles.bandMid, { backgroundColor: 'rgba(30, 58, 138, 0.24)' }]} />
        <View style={[styles.bandHorizon, { backgroundColor: 'rgba(56, 189, 248, 0.12)' }]} />

        {/* Soft horizon mist silhouette */}
        <View style={[styles.horizonHillA, { backgroundColor: 'rgba(15, 23, 42, 0.55)' }]} />
        <View style={[styles.horizonHillB, { backgroundColor: 'rgba(30, 41, 59, 0.42)' }]} />

        {/* Twinkling starfield */}
        {NIGHT_STARS.map((s, idx) => (
          <Animated.View
            key={idx}
            style={{
              position: 'absolute',
              top: s.top,
              left: s.left,
              width: s.size,
              height: s.size,
              borderRadius: s.size / 2,
              backgroundColor: idx % 3 === 0 ? '#FEF9C3' : '#E0F2FE',
              opacity: starAnims[s.group],
            }}
          />
        ))}

        {/* Shooting star */}
        <Animated.View
          style={[
            styles.meteorWrap,
            {
              opacity: meteorOpacity,
              transform: [{ translateX: meteorX }, { translateY: meteorY }, { rotate: '25deg' }],
            },
          ]}
        >
          <View style={styles.meteorTail} />
          <View style={styles.meteorHead} />
        </Animated.View>

        {/* Realistic glowing moon with soft lunar aura & craters */}
        <Animated.View
          style={[
            styles.moonAnchor,
            { transform: [{ translateY: orbFloatY }] },
          ]}
        >
          <Animated.View
            style={[
              styles.moonHaloOuter,
              { transform: [{ scale: haloScale }] },
            ]}
          />
          <View style={styles.moonHaloInner} />
          <View style={styles.moonDisc}>
            <View style={[styles.crater, { width: 8, height: 8, top: 8, left: 10 }]} />
            <View style={[styles.crater, { width: 5, height: 5, top: 19, left: 21 }]} />
            <View style={[styles.crater, { width: 6, height: 6, top: 22, left: 9 }]} />
            {/* Shadow crescent overlay for natural waning-gibbous / crescent depth */}
            <View style={styles.moonShadowCut} />
          </View>
        </Animated.View>

        {/* Subtle translucent night cloud drifting near horizon */}
        <Animated.View style={[styles.nightCloudPos, { transform: [{ translateX: cloudSlowX }] }]}>
          <FluffyCloud
            color="rgba(148, 163, 184, 0.14)"
            highlight="rgba(226, 232, 240, 0.10)"
            scale={0.85}
          />
        </Animated.View>
      </View>
    );
  }

  /* ── SUNSET: Rich violet-crimson-amber dusk sky + glowing low sun + lit clouds ── */
  if (phase === 'sunset') {
    return (
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <View style={[styles.bandTop, { backgroundColor: 'rgba(49, 46, 129, 0.72)' }]} />
        <View style={[styles.bandMid, { backgroundColor: 'rgba(190, 24, 93, 0.45)' }]} />
        <View style={[styles.bandHorizon, { backgroundColor: 'rgba(249, 115, 22, 0.58)' }]} />

        {/* Glowing low sun near horizon */}
        <Animated.View
          style={[
            styles.sunsetOrbAnchor,
            { transform: [{ translateY: orbFloatY }] },
          ]}
        >
          <Animated.View style={[styles.sunsetHaloOuter, { transform: [{ scale: haloScale }] }]} />
          <View style={styles.sunsetHaloInner} />
          <View style={styles.sunsetDisc} />
        </Animated.View>

        {/* Dusk clouds lit warmly from below */}
        <Animated.View style={[styles.cloudLayerBack, { transform: [{ translateX: cloudSlowX }] }]}>
          <FluffyCloud
            color="rgba(253, 186, 116, 0.28)"
            highlight="rgba(254, 215, 170, 0.34)"
            scale={0.95}
          />
        </Animated.View>
        <Animated.View style={[styles.cloudLayerFront, { transform: [{ translateX: cloudFastX }] }]}>
          <FluffyCloud
            color="rgba(244, 114, 182, 0.22)"
            highlight="rgba(253, 186, 116, 0.25)"
            scale={0.75}
          />
        </Animated.View>

        <View style={[styles.horizonHillA, { backgroundColor: 'rgba(49, 16, 56, 0.38)' }]} />
      </View>
    );
  }

  /* ── MORNING & AFTERNOON: Atmospheric blue sky + radiant glowing sun + parallax clouds ── */
  const isMorning = phase === 'morning';
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View
        style={[
          styles.bandTop,
          { backgroundColor: isMorning ? 'rgba(29, 78, 216, 0.50)' : 'rgba(3, 105, 161, 0.55)' },
        ]}
      />
      <View
        style={[
          styles.bandMid,
          { backgroundColor: isMorning ? 'rgba(56, 189, 248, 0.40)' : 'rgba(14, 165, 233, 0.35)' },
        ]}
      />
      <View
        style={[
          styles.bandHorizon,
          { backgroundColor: isMorning ? 'rgba(253, 224, 71, 0.22)' : 'rgba(125, 211, 252, 0.24)' },
        ]}
      />

      {/* Radiant glowing sun */}
      <Animated.View
        style={[
          styles.sunAnchor,
          { transform: [{ translateY: orbFloatY }] },
        ]}
      >
        <Animated.View style={[styles.sunHaloOuter, { transform: [{ scale: haloScale }] }]} />
        <View style={styles.sunHaloInner} />
        <View style={styles.sunDisc} />
      </Animated.View>

      {/* Layered drifting clouds */}
      <Animated.View style={[styles.cloudLayerBack, { transform: [{ translateX: cloudSlowX }] }]}>
        <FluffyCloud
          color="rgba(255, 255, 255, 0.26)"
          highlight="rgba(255, 255, 255, 0.36)"
          scale={1.0}
        />
      </Animated.View>
      <Animated.View style={[styles.cloudLayerFront, { transform: [{ translateX: cloudFastX }] }]}>
        <FluffyCloud
          color="rgba(255, 255, 255, 0.20)"
          highlight="rgba(255, 255, 255, 0.30)"
          scale={0.74}
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  bandTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '45%',
  },
  bandMid: {
    position: 'absolute',
    top: '30%',
    left: 0,
    right: 0,
    height: '45%',
  },
  bandHorizon: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '42%',
  },
  horizonHillA: {
    position: 'absolute',
    bottom: -36,
    left: -24,
    width: 210,
    height: 76,
    borderRadius: 105,
  },
  horizonHillB: {
    position: 'absolute',
    bottom: -44,
    right: -30,
    width: 220,
    height: 74,
    borderRadius: 110,
  },

  /* Night moon */
  moonAnchor: {
    position: 'absolute',
    top: 18,
    left: 96,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moonHaloOuter: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(186, 230, 253, 0.11)',
  },
  moonHaloInner: {
    position: 'absolute',
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(254, 249, 195, 0.18)',
  },
  moonDisc: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FEF9C3',
    overflow: 'hidden',
    shadowColor: '#FEF08A',
    shadowOpacity: 0.7,
    shadowRadius: 12,
    elevation: 6,
  },
  crater: {
    position: 'absolute',
    borderRadius: 99,
    backgroundColor: 'rgba(202, 138, 4, 0.16)',
  },
  moonShadowCut: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    top: -4,
    left: 14,
    backgroundColor: '#0C1833',
  },
  meteorWrap: {
    position: 'absolute',
    top: 16,
    left: 34,
    flexDirection: 'row',
    alignItems: 'center',
  },
  meteorTail: {
    width: 36,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: 'rgba(224, 242, 254, 0.55)',
  },
  meteorHead: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  nightCloudPos: {
    position: 'absolute',
    bottom: 18,
    left: 112,
  },

  /* Daytime sun */
  sunAnchor: {
    position: 'absolute',
    top: 18,
    left: 98,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sunHaloOuter: {
    position: 'absolute',
    width: 108,
    height: 108,
    borderRadius: 54,
    backgroundColor: 'rgba(254, 240, 138, 0.18)',
  },
  sunHaloInner: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(254, 249, 195, 0.30)',
  },
  sunDisc: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FEF08A',
  },

  /* Sunset orb */
  sunsetOrbAnchor: {
    position: 'absolute',
    top: 32,
    left: 98,
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sunsetHaloOuter: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(251, 146, 60, 0.24)',
  },
  sunsetHaloInner: {
    position: 'absolute',
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: 'rgba(253, 186, 116, 0.38)',
  },
  sunsetDisc: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FED7AA',
  },

  /* Fluffy clouds */
  cloudLayerBack: {
    position: 'absolute',
    top: 44,
    left: 116,
  },
  cloudLayerFront: {
    position: 'absolute',
    top: 18,
    left: 162,
  },
  cloudGroup: {
    width: 76,
    height: 30,
    position: 'relative',
  },
  cloudBase: {
    position: 'absolute',
    bottom: 0,
    left: 8,
    width: 60,
    height: 16,
    borderRadius: 10,
  },
  cloudPuffA: {
    position: 'absolute',
    bottom: 6,
    left: 12,
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  cloudPuffB: {
    position: 'absolute',
    bottom: 9,
    left: 26,
    width: 28,
    height: 28,
    borderRadius: 14,
  },
  cloudPuffC: {
    position: 'absolute',
    bottom: 5,
    left: 44,
    width: 20,
    height: 20,
    borderRadius: 10,
  },
});
