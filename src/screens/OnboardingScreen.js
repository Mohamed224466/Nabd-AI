import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Screen from '../components/Screen';
import Panel from '../components/Panel';
import AppButton from '../components/AppButton';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { Layout } from '../constants/Layout';
import { completeOnboarding } from '../services/StorageService';

const POLICY_CARDS = [
  { key: 'responsibility', icon: 'account-heart-outline' },
  { key: 'privacy', icon: 'shield-lock-outline' },
  { key: 'expiry', icon: 'calendar-clock-outline' },
  { key: 'vibration', icon: 'vibrate' },
];

export default function OnboardingScreen({ onComplete }) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const [name, setName] = useState('');
  const [age, setAge] = useState('');
  const [agreed, setAgreed] = useState(false);
  const [nameError, setNameError] = useState(false);
  const [saving, setSaving] = useState(false);
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.08, duration: 220, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1.0, duration: 200, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1.05, duration: 180, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1.0, duration: 220, useNativeDriver: true }),
        Animated.delay(900),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  const trimmed = name.trim();
  const canStart = trimmed.length > 0 && agreed && !saving;

  async function handleStart() {
    if (!trimmed) {
      setNameError(true);
      return;
    }
    setSaving(true);
    try {
      await completeOnboarding(trimmed, age.trim() || null);
      onComplete?.();
    } catch (error) {
      console.warn('[Onboarding] could not complete onboarding', error);
      setSaving(false);
    }
  }

  return (
    <Screen edges={['top', 'bottom']}>
      <View style={styles.header}>
        <View style={[styles.logoFrame, { backgroundColor: '#FFFFFF', borderColor: theme.border }]}>
          <Animated.Image
            source={require('../../assets/icon.png')}
            style={[styles.logoImg, { transform: [{ scale: pulse }] }]}
            resizeMode="contain"
          />
        </View>
        <Text style={[styles.title, { color: theme.onSurface }]}>{t('onboarding.title')}</Text>
        <Text style={[styles.subtitle, { color: theme.onSurfaceVariant }]}>
          {t('onboarding.subtitle')}
        </Text>
      </View>

      {POLICY_CARDS.map((card) => (
        <Panel key={card.key} tone="surface" style={styles.card}>
          <View style={styles.cardRow}>
            <View style={[styles.cardIcon, { backgroundColor: theme.primaryContainer }]}>
              <MaterialCommunityIcons
                name={card.icon}
                size={Layout.iconMd}
                color={theme.primary}
              />
            </View>
            <View style={styles.cardText}>
              <Text style={[styles.cardTitle, { color: theme.onSurface }]}>
                {t(`onboarding.${card.key}Title`)}
              </Text>
              <Text style={[styles.cardBody, { color: theme.onSurfaceVariant }]}>
                {t(`onboarding.${card.key}Body`)}
              </Text>
            </View>
          </View>
        </Panel>
      ))}

      <Panel tone="surface" style={styles.card}>
        <Text style={[styles.fieldLabel, { color: theme.onSurfaceVariant }]}>
          {t('onboarding.nameLabel')}
        </Text>
        <TextInput
          value={name}
          onChangeText={(text) => {
            setName(text);
            if (nameError) setNameError(false);
          }}
          placeholder={t('onboarding.namePlaceholder')}
          placeholderTextColor={theme.onSurfaceVariant}
          style={[
            styles.input,
            {
              backgroundColor: theme.surfaceVariant,
              borderColor: nameError ? theme.error : theme.border,
              color: theme.onSurface,
            },
          ]}
          accessibilityLabel={t('onboarding.nameLabel')}
          returnKeyType="done"
        />
        <Text style={[styles.fieldLabel, { color: theme.onSurfaceVariant, marginTop: Layout.md }]}>
          {t('profile.ageLabel')}
        </Text>
        <TextInput
          value={age}
          onChangeText={(text) => setAge(text.replace(/[^0-9]/g, '').slice(0, 3))}
          placeholder={t('profile.agePlaceholder')}
          placeholderTextColor={theme.onSurfaceVariant}
          keyboardType="number-pad"
          style={[
            styles.input,
            {
              color: theme.onSurface,
              backgroundColor: theme.surfaceVariant,
              borderColor: theme.outlineVariant,
            },
          ]}
          returnKeyType="done"
        />
        {nameError ? (
          <Text style={[styles.error, { color: theme.error }]}>{t('onboarding.nameRequired')}</Text>
        ) : null}
      </Panel>

      <Pressable
        onPress={() => setAgreed((prev) => !prev)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: agreed }}
        accessibilityLabel={t('onboarding.agreement')}
        style={styles.agreementRow}
        hitSlop={6}
      >
        <View
          style={[
            styles.checkbox,
            {
              borderColor: agreed ? theme.primary : theme.border,
              backgroundColor: agreed ? theme.primary : 'transparent',
            },
          ]}
        >
          {agreed ? (
            <MaterialCommunityIcons name="check" size={Layout.iconSm} color={theme.onPrimary} />
          ) : null}
        </View>
        <Text style={[styles.agreementText, { color: theme.onSurface }]}>
          {t('onboarding.agreement')}
        </Text>
      </Pressable>

      <AppButton
        label={t('onboarding.start')}
        icon="arrow-right"
        onPress={handleStart}
        disabled={!canStart}
        style={styles.startButton}
      />

      <View style={styles.localOnlyRow}>
        <MaterialCommunityIcons name="lock-outline" size={Layout.iconSm} color={theme.onSurfaceVariant} />
        <Text style={[styles.localOnly, { color: theme.onSurfaceVariant }]}>
          {t('onboarding.localOnly')}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    alignItems: 'center',
    marginBottom: Layout.md,
  },
  logoFrame: {
    width: 88,
    height: 88,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginBottom: Layout.md,
    ...Layout.elevation1,
  },
  logoImg: {
    width: 78,
    height: 78,
  },
  title: {
    fontSize: Layout.fontXxl,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: Layout.fontSm,
    lineHeight: Layout.fontSm * 1.6,
    marginTop: Layout.xs,
  },
  card: {
    marginBottom: Layout.sm,
    padding: Layout.md,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  cardIcon: {
    width: 40,
    height: 40,
    borderRadius: Layout.radiusMd,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: Layout.sm,
  },
  cardText: {
    flex: 1,
  },
  cardTitle: {
    fontSize: Layout.fontMd,
    fontWeight: '700',
  },
  cardBody: {
    fontSize: Layout.fontXs,
    lineHeight: Layout.fontXs * 1.7,
    marginTop: Layout.xs,
  },
  fieldLabel: {
    fontSize: Layout.fontXs,
    fontWeight: '600',
    marginBottom: Layout.xs,
  },
  input: {
    borderWidth: 1,
    borderRadius: Layout.radiusMd,
    paddingHorizontal: Layout.md,
    height: 50,
    fontSize: Layout.fontMd,
  },
  error: {
    fontSize: Layout.fontXs,
    marginTop: Layout.xs,
  },
  agreementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Layout.xs,
    marginBottom: Layout.md,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: Layout.radiusXs,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginEnd: Layout.sm,
  },
  agreementText: {
    flex: 1,
    fontSize: Layout.fontSm,
    lineHeight: Layout.fontSm * 1.5,
  },
  startButton: {
    marginBottom: Layout.md,
  },
  localOnlyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  localOnly: {
    fontSize: Layout.fontXs,
    marginStart: Layout.xs,
  },
});
