import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, View } from 'react-native';

const SKY_IMAGES = {
  morning: require('../../assets/sky/morning.jpg'),
  afternoon: require('../../assets/sky/afternoon.jpg'),
  sunset: require('../../assets/sky/sunset.jpg'),
  night: require('../../assets/sky/night.jpg'),
};

/**
 * Determine time-of-day sky phase:
 * - 'morning'   (05:00 - 11:59): sunrise sky
 * - 'afternoon' (12:00 - 16:59): sunny clear daytime sky
 * - 'sunset'    (17:00 - 18:59): golden-hour dusk sky
 * - 'night'     (19:00 - 04:59): realistic starry midnight sky with glowing moon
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
      return '#4A1D4D';
    case 'night':
      return '#091126';
    default:
      return fallbackPrimary || '#0B63B6';
  }
}

const TWINKLE_STARS = [
  { top: 14, left: 32, size: 2.5, group: 0 },
  { top: 28, left: 74, size: 2.0, group: 1 },
  { top: 18, left: 152, size: 2.6, group: 2 },
  { top: 44, left: 186, size: 2.0, group: 0 },
  { top: 22, left: 224, size: 1.8, group: 1 },
  { top: 58, left: 142, size: 2.2, group: 2 },
];

/**
 * Realistic Google-Weather-style animated sky backdrop.
 * Combines high-resolution time-of-day sky artwork with gentle Ken Burns drift,
 * atmospheric readability scrim, and night-time twinkling stars + shooting star.
 */
export default function SkyHeroBackdrop({ phase = getSkyPhase() }) {
  const [prevPhase, setPrevPhase] = useState(null);
  const [activePhase, setActivePhase] = useState(phase);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const panAnim = useRef(new Animated.Value(0)).current;
  const starA = useRef(new Animated.Value(0.25)).current;
  const starB = useRef(new Animated.Value(0.9)).current;
  const starC = useRef(new Animated.Value(0.5)).current;
  const meteor = useRef(new Animated.Value(0)).current;

  const useNative = Platform.OS !== 'web';

  // Smooth cinematic crossfade whenever the time-of-day sky phase changes
  useEffect(() => {
    if (phase === activePhase) return;
    setPrevPhase(activePhase);
    setActivePhase(phase);
    fadeAnim.setValue(0);
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 1400,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: useNative,
    }).start(({ finished }) => {
      if (finished) setPrevPhase(null);
    });
  }, [phase, activePhase, fadeAnim, useNative]);

  useEffect(() => {
    const panLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(panAnim, {
          toValue: 1,
          duration: 14000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
        Animated.timing(panAnim, {
          toValue: 0,
          duration: 14000,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: useNative,
        }),
      ])
    );
    panLoop.start();

    let nightLoops = [];
    if (phase === 'night') {
      const makeTwinkle = (val, dur) =>
        Animated.loop(
          Animated.sequence([
            Animated.timing(val, { toValue: 1, duration: dur, useNativeDriver: useNative }),
            Animated.timing(val, { toValue: 0.15, duration: dur, useNativeDriver: useNative }),
          ])
        );

      const meteorLoop = Animated.loop(
        Animated.sequence([
          Animated.delay(4200),
          Animated.timing(meteor, {
            toValue: 1,
            duration: 900,
            easing: Easing.out(Easing.quad),
            useNativeDriver: useNative,
          }),
          Animated.timing(meteor, { toValue: 0, duration: 0, useNativeDriver: useNative }),
          Animated.delay(2800),
        ])
      );

      nightLoops = [
        makeTwinkle(starA, 1500),
        makeTwinkle(starB, 2100),
        makeTwinkle(starC, 1800),
        meteorLoop,
      ];
      nightLoops.forEach((l) => l.start());
    }

    return () => {
      panLoop.stop();
      nightLoops.forEach((l) => l.stop());
    };
  }, [phase, panAnim, starA, starB, starC, meteor, useNative]);

  const imgScale = panAnim.interpolate({ inputRange: [0, 1], outputRange: [1.06, 1.14] });
  const imgTranslateX = panAnim.interpolate({ inputRange: [0, 1], outputRange: [-8, 8] });

  const meteorX = meteor.interpolate({ inputRange: [0, 1], outputRange: [0, 76] });
  const meteorY = meteor.interpolate({ inputRange: [0, 1], outputRange: [0, 32] });
  const meteorOpacity = meteor.interpolate({
    inputRange: [0, 0.15, 0.75, 1],
    outputRange: [0, 0.95, 0.65, 0],
  });

  const starAnims = [starA, starB, starC];
  const currentSource = SKY_IMAGES[activePhase] || SKY_IMAGES.afternoon;
  const prevSource = prevPhase ? SKY_IMAGES[prevPhase] : null;
  const scrimColor =
    activePhase === 'night'
      ? 'rgba(2, 6, 23, 0.22)'
      : activePhase === 'sunset'
        ? 'rgba(30, 10, 36, 0.24)'
        : 'rgba(12, 42, 78, 0.22)';

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {prevSource ? (
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { transform: [{ scale: imgScale }, { translateX: imgTranslateX }] },
          ]}
        >
          <Image source={prevSource} style={styles.skyImage} resizeMode="cover" />
        </Animated.View>
      ) : null}

      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            opacity: fadeAnim,
            transform: [{ scale: imgScale }, { translateX: imgTranslateX }],
          },
        ]}
      >
        <Image source={currentSource} style={styles.skyImage} resizeMode="cover" />
      </Animated.View>

      {/* Subtle readability veil so white Arabic text stays crisp */}
      <View style={[StyleSheet.absoluteFill, { backgroundColor: scrimColor }]} />

      {/* Subtle twinkling stars & shooting star overlay at night */}
      {activePhase === 'night' ? (
        <>
          {TWINKLE_STARS.map((s, idx) => (
            <Animated.View
              key={idx}
              style={{
                position: 'absolute',
                top: s.top,
                left: s.left,
                width: s.size,
                height: s.size,
                borderRadius: s.size / 2,
                backgroundColor: '#FFFFFF',
                opacity: starAnims[s.group],
              }}
            />
          ))}
          <Animated.View
            style={[
              styles.meteorWrap,
              {
                opacity: meteorOpacity,
                transform: [{ translateX: meteorX }, { translateY: meteorY }, { rotate: '23deg' }],
              },
            ]}
          >
            <View style={styles.meteorTail} />
            <View style={styles.meteorHead} />
          </Animated.View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  skyImage: {
    width: '100%',
    height: '100%',
  },
  meteorWrap: {
    position: 'absolute',
    top: 16,
    left: 26,
    flexDirection: 'row',
    alignItems: 'center',
  },
  meteorTail: {
    width: 38,
    height: 1.5,
    borderRadius: 1,
    backgroundColor: 'rgba(224, 242, 254, 0.65)',
  },
  meteorHead: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
});
