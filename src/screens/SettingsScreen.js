import React, { useEffect, useState } from 'react';
import { Modal, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { useTheme, THEMES } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { Layout } from '../constants/Layout';
import AppButton from '../components/AppButton';

/** Small coloured swatch circle to preview a theme's accent. */
function ThemeSwatch({ color, size = 32 }) {
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: Layout.radiusFull,
        backgroundColor: color,
      }}
    />
  );
}

/** Clean toggle row with a soft switch control. */
function ToggleRow({ label, description, value, onToggle, theme }) {
  return (
    <Pressable
      style={styles.toggleRow}
      onPress={onToggle}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      hitSlop={8}
    >
      <View
        style={[
          styles.switchTrack,
          { backgroundColor: value ? theme.primary : theme.surfaceContainerHighest },
        ]}
      >
        <View style={[styles.switchKnob, value && styles.switchKnobOn]} />
      </View>
      <View style={styles.toggleText}>
        <Text style={[styles.toggleLabel, { color: theme.onSurface }]}>{label}</Text>
        {description ? (
          <Text style={[styles.toggleDesc, { color: theme.onSurfaceVariant }]}>{description}</Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** Stepper row for minute values (meal defaults). */
function MinuteStepper({ label, value, min, max, step = 5, unit, onChange }) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const canDecrease = value > min;
  const canIncrease = value < max;
  const clamp = (next) => Math.min(max, Math.max(min, next));

  return (
    <View style={[styles.stepperPanel, { backgroundColor: theme.surfaceVariant }]}>
      <Text style={[styles.stepperLabel, { color: theme.onSurfaceVariant }]}>{label}</Text>
      <View style={styles.stepperRow}>
        <Pressable
          style={({ pressed }) => [
            styles.stepperBtn,
            { backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
            !canDecrease && styles.opacityDim,
          ]}
          onPress={() => canDecrease && onChange(clamp(value - step))}
          disabled={!canDecrease}
          accessibilityRole="button"
          accessibilityLabel={t('stepper.decrease')}
          hitSlop={6}
        >
          <MaterialCommunityIcons name="minus" size={Layout.iconSm} color={theme.primary} />
        </Pressable>
        <View style={styles.stepperValueWrap}>
          <Text style={[styles.stepperValue, { color: theme.onSurface, fontVariant: ['tabular-nums'] }]}>
            {String(value).padStart(2, '0')}
          </Text>
          <Text style={[styles.stepperUnit, { color: theme.onSurfaceVariant }]}>{unit}</Text>
        </View>
        <Pressable
          style={({ pressed }) => [
            styles.stepperBtn,
            { backgroundColor: theme.surface, borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
            !canIncrease && styles.opacityDim,
          ]}
          onPress={() => canIncrease && onChange(clamp(value + step))}
          disabled={!canIncrease}
          accessibilityRole="button"
          accessibilityLabel={t('stepper.increase')}
          hitSlop={6}
        >
          <MaterialCommunityIcons name="plus" size={Layout.iconSm} color={theme.primary} />
        </Pressable>
      </View>
    </View>
  );
}

/** Dropdown field + bottom-sheet modal with flags and native names. */
function LanguageDropdown({ lang, languages, onSelect }) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const active = languages.find((l) => l.code === lang) || languages[0];

  return (
    <>
      <Pressable
        style={[styles.dropdownField, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t('settings.languageSelect')}
      >
        <Text style={styles.dropdownFlag}>{active.flag}</Text>
        <Text style={[styles.dropdownText, { color: theme.onSurface }]}>{active.native}</Text>
        <MaterialCommunityIcons name="chevron-down" size={Layout.iconMd} color={theme.onSurfaceVariant} />
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <View style={styles.modalScrim}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} />
          <View style={[styles.modalSheet, { backgroundColor: theme.surface }]}>
            <Text style={[styles.modalTitle, { color: theme.onSurface }]}>{t('settings.languageSelect')}</Text>
            <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
              {languages.map((l) => {
                const selected = lang === l.code;
                return (
                  <Pressable
                    key={l.code}
                    style={[
                      styles.langRow,
                      { backgroundColor: selected ? theme.primaryContainer : 'transparent' },
                    ]}
                    onPress={() => {
                      onSelect(l.code);
                      setOpen(false);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                  >
                    <Text style={styles.langRowFlag}>{l.flag}</Text>
                    <Text
                      style={[
                        styles.langRowName,
                        { color: selected ? theme.onPrimaryContainer : theme.onSurface },
                      ]}
                    >
                      {l.native}
                    </Text>
                    {selected ? (
                      <MaterialCommunityIcons name="check" size={Layout.iconMd} color={theme.primary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

/** Clean centered modal for privacy policy / terms of use. */
function LegalModal({ visible, title, body, onClose }) {
  const { theme } = useTheme();
  const { t } = useI18n();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.legalScrim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityRole="button" />
        <View style={[styles.legalSheet, { backgroundColor: theme.surface }]}>
          <View style={[styles.legalIcon, { backgroundColor: theme.primaryContainer }]}>
            <MaterialCommunityIcons name="shield-check-outline" size={Layout.iconLg} color={theme.primary} />
          </View>
          <Text style={[styles.legalTitle, { color: theme.onSurface }]}>{title}</Text>
          <ScrollView style={styles.legalBody} showsVerticalScrollIndicator={false}>
            <Text style={[styles.legalText, { color: theme.onSurfaceVariant }]}>{body}</Text>
          </ScrollView>
          <AppButton variant="primary" label={t('about.close')} onPress={onClose} style={styles.legalClose} />
        </View>
      </View>
    </Modal>
  );
}

export default function SettingsScreen() {
  const {
    theme,
    themeKey,
    themes,
    setThemeKey,
    soundEnabled,
    setSoundEnabled,
    vibrationEnabled,
    setVibrationEnabled,
    defaultMealDuration,
    defaultWaitBeforeMeal,
    defaultWaitAfterMeal,
    setDefaultMealDuration,
    setDefaultWaitBeforeMeal,
    setDefaultWaitAfterMeal,
  } = useTheme();
  const { t, lang, setLang, languages } = useI18n();

  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);

  const themeKeys = Object.keys(themes);
  const labelFor = (key) => themes[key].label[lang === 'ar' ? 'ar' : 'en'] || key;
  const minutesUnit = t('settings.minutes');

  const testPlayer = useAudioPlayer(require('../../assets/sounds/alarm.wav'));
  const { playing: tonePlaying, didJustFinish } = useAudioPlayerStatus(testPlayer);

  useEffect(() => {
    if (didJustFinish) {
      try {
        testPlayer.seekTo(0);
      } catch (error) {
        console.warn('[Settings] test tone reset failed', error);
      }
    }
  }, [didJustFinish, testPlayer]);

  useEffect(() => {
    return () => {
      try {
        testPlayer.pause();
      } catch (error) {
        console.warn('[Settings] test tone pause failed', error);
      }
      try {
        testPlayer.remove();
      } catch (error) {
        console.warn('[Settings] test tone cleanup failed', error);
      }
    };
  }, [testPlayer]);

  function handleTestTone() {
    if (tonePlaying) {
      try {
        testPlayer.pause();
      } catch (error) {
        console.warn('[Settings] test tone pause failed', error);
      }
    } else {
      try {
        testPlayer.seekTo(0);
        testPlayer.play();
      } catch (error) {
        console.warn('[Settings] test tone play failed', error);
      }
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: theme.onBackground }]}>{t('settings.title')}</Text>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* ── Theme ───────────────────────────────────── */}
        <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>{t('settings.themeSection')}</Text>
        <Text style={[styles.sectionSub, { color: theme.onSurfaceVariant }]}>{t('settings.themeSectionSub')}</Text>

        <View style={styles.themeRow}>
          {themeKeys.map((key) => (
            <Pressable
              key={key}
              style={[
                styles.themeCard,
                {
                  backgroundColor: themeKey === key ? theme.primaryContainer : theme.surface,
                  borderColor: themeKey === key ? theme.primary : theme.outlineVariant,
                },
              ]}
              onPress={() => setThemeKey(key)}
              accessibilityRole="radio"
              accessibilityState={{ checked: themeKey === key }}
            >
              <ThemeSwatch color={themes[key].accent} />
              <Text style={[styles.themeName, { color: themeKey === key ? theme.onPrimaryContainer : theme.onSurface }]}>
                {labelFor(key)}
              </Text>
              {themeKey === key ? (
                <MaterialCommunityIcons name="check-circle" size={18} color={themes[key].accent} />
              ) : null}
            </Pressable>
          ))}
        </View>

        {/* ── Language ────────────────────────────────── */}
        <Text style={[styles.sectionTitle, { color: theme.onSurface, marginTop: 28 }]}>{t('settings.languageSection')}</Text>
        <Text style={[styles.sectionSub, { color: theme.onSurfaceVariant }]}>{t('settings.languageSectionSub')}</Text>
        <LanguageDropdown lang={lang} languages={languages} onSelect={setLang} />

        {/* ── Audio ───────────────────────────────────── */}
        <Text style={[styles.sectionTitle, { color: theme.onSurface, marginTop: 28 }]}>{t('settings.audioSection')}</Text>
        <Text style={[styles.sectionSub, { color: theme.onSurfaceVariant }]}>{t('settings.audioSectionSub')}</Text>

        <ToggleRow
          label={t('settings.sound')}
          description={t('settings.soundDesc')}
          value={soundEnabled}
          onToggle={() => setSoundEnabled(!soundEnabled)}
          theme={theme}
        />
        <ToggleRow
          label={t('settings.vibration')}
          description={t('settings.vibrationDesc')}
          value={vibrationEnabled}
          onToggle={() => setVibrationEnabled(!vibrationEnabled)}
          theme={theme}
        />

        <Pressable
          style={({ pressed }) => [
            styles.toneRow,
            { backgroundColor: theme.surface, borderColor: theme.outlineVariant, opacity: pressed ? 0.85 : 1 },
          ]}
          onPress={handleTestTone}
          accessibilityRole="button"
          accessibilityLabel={t('settings.testTone')}
          hitSlop={8}
        >
          <View style={[styles.toneIcon, { backgroundColor: theme.primaryContainer }]}>
            <MaterialCommunityIcons
              name={tonePlaying ? 'stop' : 'play'}
              size={Layout.iconMd}
              color={theme.primary}
            />
          </View>
          <View style={styles.toggleText}>
            <Text style={[styles.toggleLabel, { color: theme.onSurface }]}>
              {tonePlaying ? t('settings.stopTone') : t('settings.testTone')}
            </Text>
            <Text style={[styles.toggleDesc, { color: theme.onSurfaceVariant }]}>{t('settings.toneHint')}</Text>
          </View>
        </Pressable>

        {/* ── Default timing ──────────────────────────── */}
        <Text style={[styles.sectionTitle, { color: theme.onSurface, marginTop: 28 }]}>{t('settings.timingSection')}</Text>
        <Text style={[styles.sectionSub, { color: theme.onSurfaceVariant }]}>{t('settings.timingSectionSub')}</Text>

        <MinuteStepper
          label={t('settings.defaultMealDuration')}
          value={defaultMealDuration}
          min={10}
          max={90}
          step={5}
          unit={minutesUnit}
          onChange={setDefaultMealDuration}
        />
        <MinuteStepper
          label={t('settings.defaultWaitBeforeMeal')}
          value={defaultWaitBeforeMeal}
          min={5}
          max={120}
          step={5}
          unit={minutesUnit}
          onChange={setDefaultWaitBeforeMeal}
        />
        <MinuteStepper
          label={t('settings.defaultWaitAfterMeal')}
          value={defaultWaitAfterMeal}
          min={5}
          max={120}
          step={5}
          unit={minutesUnit}
          onChange={setDefaultWaitAfterMeal}
        />

        {/* ── About & Legal ──────────────────────────── */}
        <Text style={[styles.sectionTitle, { color: theme.onSurface, marginTop: 28 }]}>{t('about.sectionTitle')}</Text>
        <Text style={[styles.sectionSub, { color: theme.onSurfaceVariant }]}>{t('about.sectionSub')}</Text>

        <View style={[styles.aboutCard, { backgroundColor: theme.surface, borderColor: theme.outlineVariant }]}>
          <View style={styles.aboutRow}>
            <View style={[styles.aboutIcon, { backgroundColor: theme.primaryContainer }]}>
              <MaterialCommunityIcons name="information-outline" size={Layout.iconMd} color={theme.primary} />
            </View>
            <View style={styles.toggleText}>
              <Text style={[styles.toggleLabel, { color: theme.onSurface }]}>{t('about.versionLabel')}</Text>
              <Text style={[styles.toggleDesc, { color: theme.onSurfaceVariant }]}>{t('about.versionValue')}</Text>
            </View>
          </View>

          <View style={styles.aboutRow}>
            <View style={[styles.aboutIcon, { backgroundColor: theme.primaryContainer }]}>
              <MaterialCommunityIcons name="account-star-outline" size={Layout.iconMd} color={theme.primary} />
            </View>
            <View style={styles.toggleText}>
              <Text style={[styles.toggleLabel, { color: theme.onSurface }]}>{t('about.developer')}</Text>
            </View>
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.legalButton,
              { backgroundColor: theme.surfaceVariant, opacity: pressed ? 0.85 : 1 },
            ]}
            onPress={() => setPrivacyOpen(true)}
            accessibilityRole="button"
          >
            <MaterialCommunityIcons name="shield-lock-outline" size={Layout.iconMd} color={theme.primary} />
            <Text style={[styles.legalButtonText, { color: theme.onSurface }]}>{t('about.privacyButton')}</Text>
            <MaterialCommunityIcons name="chevron-right" size={Layout.iconMd} color={theme.onSurfaceVariant} />
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.legalButton,
              { backgroundColor: theme.surfaceVariant, opacity: pressed ? 0.85 : 1 },
            ]}
            onPress={() => setTermsOpen(true)}
            accessibilityRole="button"
          >
            <MaterialCommunityIcons name="file-document-outline" size={Layout.iconMd} color={theme.primary} />
            <Text style={[styles.legalButtonText, { color: theme.onSurface }]}>{t('about.termsButton')}</Text>
            <MaterialCommunityIcons name="chevron-right" size={Layout.iconMd} color={theme.onSurfaceVariant} />
          </Pressable>
        </View>
      </ScrollView>

      <LegalModal
        visible={privacyOpen}
        title={t('about.privacyTitle')}
        body={t('about.privacyBody')}
        onClose={() => setPrivacyOpen(false)}
      />
      <LegalModal
        visible={termsOpen}
        title={t('about.termsTitle')}
        body={t('about.termsBody')}
        onClose={() => setTermsOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { paddingHorizontal: Layout.md, paddingTop: Layout.md, paddingBottom: Layout.sm },
  title: { fontSize: Layout.fontXl, fontWeight: '700' },
  scroll: { flex: 1 },
  scrollContent: { padding: Layout.md, paddingBottom: Layout.xxl * 2 },

  sectionTitle: { fontSize: Layout.fontLg, fontWeight: '700', marginBottom: 2 },
  sectionSub: { fontSize: Layout.fontSm, marginBottom: Layout.md },

  themeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Layout.sm },
  themeCard: {
    width: '48%',
    flexGrow: 1,
    minWidth: 110,
    borderRadius: Layout.radiusLg,
    borderWidth: 1,
    padding: Layout.md,
    alignItems: 'center',
    gap: 8,
    ...Layout.elevation1,
  },
  themeName: { fontSize: Layout.fontXs, fontWeight: '600', textAlign: 'center' },

  dropdownField: {
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Layout.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.sm,
  },
  dropdownFlag: { fontSize: 22 },
  dropdownText: { flex: 1, fontSize: Layout.fontMd, fontWeight: '600' },

  modalScrim: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: Layout.lg,
    paddingBottom: Layout.xl,
    maxHeight: '75%',
    ...Layout.elevation2,
  },
  modalTitle: { fontSize: Layout.fontLg, fontWeight: '700', textAlign: 'center', marginBottom: Layout.md },
  modalList: { flexGrow: 0 },
  langRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.md,
    borderRadius: Layout.radiusMd,
    paddingVertical: Layout.md,
    paddingHorizontal: Layout.md,
    marginBottom: Layout.xs,
  },
  langRowFlag: { fontSize: 24 },
  langRowName: { flex: 1, fontSize: Layout.fontMd, fontWeight: '600' },

  toggleRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: Layout.md, gap: Layout.md },
  switchTrack: {
    width: 48,
    height: 28,
    borderRadius: Layout.radiusFull,
    padding: 3,
  },
  switchKnob: {
    width: 22,
    height: 22,
    borderRadius: Layout.radiusFull,
    backgroundColor: '#FFFFFF',
    ...Layout.elevation1,
  },
  switchKnobOn: {
    alignSelf: 'flex-end',
  },
  toggleText: { flex: 1 },
  toggleLabel: { fontSize: Layout.fontMd, fontWeight: '600' },
  toggleDesc: { fontSize: Layout.fontXs, marginTop: 2, lineHeight: 18 },

  toneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.md,
    borderRadius: Layout.radiusLg,
    borderWidth: 1,
    padding: Layout.md,
    marginTop: Layout.md,
    ...Layout.elevation1,
  },
  toneIcon: {
    width: 44,
    height: 44,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
  },

  stepperPanel: {
    borderRadius: Layout.radiusLg,
    padding: Layout.md,
    marginBottom: Layout.sm,
  },
  stepperLabel: { fontSize: Layout.fontSm, fontWeight: '600', marginBottom: Layout.sm },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepperBtn: {
    width: 44,
    height: 44,
    borderRadius: Layout.radiusFull,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperValueWrap: { flexDirection: 'row', alignItems: 'baseline', gap: 4, minWidth: 72, justifyContent: 'center' },
  stepperValue: { fontSize: Layout.fontLg, fontWeight: '700' },
  stepperUnit: { fontSize: Layout.fontXs, fontWeight: '600' },
  opacityDim: { opacity: 0.4 },

  aboutCard: {
    borderRadius: Layout.radiusLg,
    borderWidth: 1,
    padding: Layout.md,
    gap: Layout.sm,
    ...Layout.elevation1,
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.md,
    paddingVertical: Layout.sm,
  },
  aboutIcon: {
    width: 44,
    height: 44,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  legalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.md,
    borderRadius: Layout.radiusMd,
    padding: Layout.md,
    marginTop: Layout.xs,
  },
  legalButtonText: { flex: 1, fontSize: Layout.fontMd, fontWeight: '600' },

  legalScrim: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: Layout.lg,
  },
  legalSheet: {
    width: '100%',
    maxWidth: 420,
    borderRadius: Layout.radiusXl,
    padding: Layout.lg,
    alignItems: 'center',
    ...Layout.elevation2,
  },
  legalIcon: {
    width: 64,
    height: 64,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Layout.sm,
  },
  legalTitle: { fontSize: Layout.fontLg, fontWeight: '700', textAlign: 'center', marginBottom: Layout.sm },
  legalBody: { flexGrow: 0, marginBottom: Layout.md, maxHeight: 320 },
  legalText: { fontSize: Layout.fontSm, lineHeight: 22, textAlign: 'center' },
  legalClose: { alignSelf: 'stretch' },
});