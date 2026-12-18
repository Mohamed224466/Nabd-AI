import React, { useEffect, useRef, useState } from 'react';
import { Alert, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import * as DocumentPicker from 'expo-document-picker';
import { useTheme, THEMES } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { Layout } from '../constants/Layout';
import { Colors } from '../constants/Colors';
import { ALARM_SOUNDS, DEFAULT_ALARM_SOUND_ID, createCustomSoundId, toCustomSoundOption } from '../constants/AlarmSounds';
import {
  addCustomSound,
  deleteCustomSound,
  deleteProfile,
  getAlarmSoundPref,
  getCustomSounds,
  getProfiles,
  renameProfile,
  saveProfile,
  setAlarmSoundPref,
} from '../services/StorageService';
import { deleteMediaFile, persistPickedSound } from '../services/MediaService';
import {
  ensureAndroidChannel,
  openBatteryOptimizationSettings,
  openExactAlarmSettings,
  testAlarmNow,
} from '../services/NotificationService';
import { checkForAppUpdate, openUpdateDownload } from '../services/UpdateService';
import AppButton from '../components/AppButton';
import AppGuideModal from '../components/AppGuideModal';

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

/** One selectable alarm tone: icon, labels, radio marker and inline preview. */
function AlarmSoundRow({ sound, label, description, selected, previewing, onSelect, onTogglePreview, t }) {
  const { theme } = useTheme();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.soundRow,
        {
          backgroundColor: selected ? theme.primaryContainer : theme.surface,
          borderColor: selected ? theme.primary : theme.outlineVariant,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
      onPress={onSelect}
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
    >
      <View style={[styles.soundIcon, { backgroundColor: selected ? theme.surface : theme.primaryContainer }]}>
        <MaterialCommunityIcons name={sound.icon} size={Layout.iconMd} color={theme.primary} />
      </View>

      <View style={styles.soundText}>
        <Text style={[styles.toggleLabel, { color: theme.onSurface }]}>{label}</Text>
        <Text style={[styles.toggleDesc, { color: theme.onSurfaceVariant }]}>{description}</Text>
      </View>

      <Pressable
        style={({ pressed }) => [
          styles.previewBtn,
          {
            backgroundColor: previewing ? theme.primary : theme.surfaceVariant,
            borderColor: previewing ? theme.primary : theme.outlineVariant,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
        onPress={onTogglePreview}
        accessibilityRole="button"
        accessibilityLabel={t('settings.previewLabel', { name: label })}
        accessibilityState={{ selected: previewing }}
        hitSlop={6}
      >
        <MaterialCommunityIcons
          name={previewing ? 'stop' : 'play'}
          size={Layout.iconSm}
          color={previewing ? theme.onPrimary : theme.primary}
        />
      </Pressable>

      {selected ? (
        <MaterialCommunityIcons name="check-circle" size={20} color={theme.primary} />
      ) : null}
    </Pressable>
  );
}

/** Clean collapsible section card so Settings stays organized instead of a long wall. */
function SettingsSection({ icon, title, subtitle, expanded, onToggle, theme, children }) {
  return (
    <View
      style={[
        styles.sectionCard,
        { backgroundColor: theme.surface, borderColor: expanded ? theme.primary : theme.outlineVariant },
      ]}
    >
      <Pressable
        onPress={onToggle}
        style={styles.sectionHeader}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
      >
        <View style={[styles.sectionIconWrap, { backgroundColor: theme.primaryContainer }]}>
          <MaterialCommunityIcons name={icon} size={22} color={theme.primary} />
        </View>
        <View style={styles.sectionHeaderText}>
          <Text style={[styles.sectionCardTitle, { color: theme.onSurface }]}>{title}</Text>
          {subtitle ? (
            <Text style={[styles.sectionCardSub, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <MaterialCommunityIcons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={22}
          color={theme.onSurfaceVariant}
        />
      </Pressable>
      {expanded ? <View style={[styles.sectionBody, { borderTopColor: theme.border }]}>{children}</View> : null}
    </View>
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
  const navigation = useNavigation();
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
  const [guideOpen, setGuideOpen] = useState(false);
  const [checkingUpdate, setCheckingUpdate] = useState(false);

  const themeKeys = Object.keys(themes);
  const labelFor = (key) => themes[key].label[lang === 'ar' ? 'ar' : 'en'] || key;
  const minutesUnit = t('settings.minutes');

  const [selectedSoundId, setSelectedSoundId] = useState(DEFAULT_ALARM_SOUND_ID);
  const [previewingId, setPreviewingId] = useState(null);
  const [testStatus, setTestStatus] = useState(null);
  const [testPending, setTestPending] = useState(false);
  const [customSounds, setCustomSounds] = useState([]);
  const [customError, setCustomError] = useState(null);
  const [customNotice, setCustomNotice] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [profileName, setProfileName] = useState('');
  const [profileAge, setProfileAge] = useState('');
  const [profileError, setProfileError] = useState(false);
  const [profileNotice, setProfileNotice] = useState(null);
  const [renaming, setRenaming] = useState(null);
  const [openSection, setOpenSection] = useState('profiles');
  const statusTimerRef = useRef(null);
  const pendingTimerRef = useRef(null);

  const previewPlayer = useAudioPlayer(null);
  const { didJustFinish } = useAudioPlayerStatus(previewPlayer);

  useEffect(() => {
    let cancelled = false;
    getAlarmSoundPref().then((id) => {
      if (!cancelled) setSelectedSoundId(id);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getCustomSounds().then((list) => {
      if (!cancelled) setCustomSounds(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    getProfiles().then((list) => {
      if (!cancelled) setProfiles(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
      if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
      try {
        previewPlayer.pause();
      } catch (error) {
        console.warn('[Settings] preview pause failed', error);
      }
      try {
        previewPlayer.remove();
      } catch (error) {
        console.warn('[Settings] preview cleanup failed', error);
      }
    };
  }, [previewPlayer]);

  useEffect(() => {
    if (!didJustFinish) return;
    setPreviewingId(null);
  }, [didJustFinish]);

  function flashStatus(kind, message) {
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    setTestStatus({ kind, message });
    statusTimerRef.current = setTimeout(() => {
      setTestStatus(null);
      statusTimerRef.current = null;
    }, 5000);
  }

  function handleSelectSound(soundId) {
    setSelectedSoundId(soundId);
    setAlarmSoundPref(soundId)
      .then(() => ensureAndroidChannel(soundId))
      .catch((error) => console.warn('[Settings] persist sound failed', error));
  }

  function handleTogglePreview(sound) {
    try {
      if (previewingId === sound.id) {
        previewPlayer.pause();
        setPreviewingId(null);
        return;
      }
      previewPlayer.replace(sound.file);
      previewPlayer.play();
      setPreviewingId(sound.id);
    } catch (error) {
      console.warn('[Settings] preview toggle failed', error);
      setPreviewingId(null);
    }
  }

  async function handleImportTone() {
    setCustomError(null);
    setCustomNotice(null);
    let picked;
    try {
      picked = await DocumentPicker.getDocumentAsync({
        type: 'audio/*',
        copyToCacheDirectory: true,
      });
    } catch (error) {
      console.warn('[Settings] tone picker failed', error);
      setCustomError(t('customTone.pickFailed'));
      return;
    }
    if (picked.canceled) return;
    const asset = picked.assets && picked.assets[0];
    if (!asset) {
      setCustomError(t('customTone.pickFailed'));
      return;
    }
    const uri = await persistPickedSound(asset.uri, asset.name);
    if (!uri) {
      setCustomError(t('customTone.importedError'));
      return;
    }
    const entry = { id: createCustomSoundId(), name: asset.name || t('customTone.import'), uri };
    try {
      await addCustomSound(entry);
      setCustomSounds((prev) => [...prev, entry]);
      setCustomNotice(t('customTone.imported', { name: entry.name }));
    } catch (error) {
      console.warn('[Settings] could not store tone', error);
      deleteMediaFile(uri);
      setCustomError(t('customTone.importedError'));
    }
  }

  function handleDeleteTone(sound) {
    Alert.alert(t('customTone.deleteConfirmTitle', { name: sound.name }), '', [
      { text: t('alarm.cancel'), style: 'cancel' },
      {
        text: t('customTone.delete'),
        style: 'destructive',
        onPress: async () => {
          await deleteCustomSound(sound.id);
          deleteMediaFile(sound.uri);
          setCustomSounds((prev) => prev.filter((item) => item.id !== sound.id));
          if (selectedSoundId === sound.id) handleSelectSound(DEFAULT_ALARM_SOUND_ID);
        },
      },
    ]);
  }

  async function handleAddProfile() {
    const trimmed = profileName.trim();
    if (!trimmed) {
      setProfileError(true);
      return;
    }
    const saved = await saveProfile({ name: trimmed, age: profileAge.trim() || null });
    if (saved) {
      setProfiles((prev) => [...prev, saved]);
    }
    setProfileName('');
    setProfileAge('');
    setProfileError(false);
  }

  async function commitRename() {
    const trimmed = renaming.name.trim();
    if (!trimmed) {
      setProfileError(true);
      return;
    }
    const target = profiles.find((item) => item.id === renaming.id);
    if (!target) return;
    const updated = await renameProfile(target.id, trimmed, renaming.age ?? null);
    if (updated) {
      setProfiles((prev) => prev.map((item) => (item.id === target.id ? updated : item)));
    }
    setRenaming(null);
    setProfileError(false);
  }

  function handleDeleteProfile(profile) {
    if (profile.isDefault) {
      setProfileNotice(t('profile.cannotDeleteDefault'));
      return;
    }
    Alert.alert(t('profile.deleteConfirmTitle', { name: profile.name }), t('profile.deleteConfirmBody'), [
      { text: t('alarm.cancel'), style: 'cancel' },
      {
        text: t('profile.delete'),
        style: 'destructive',
        onPress: async () => {
          const ok = await deleteProfile(profile.id);
          if (ok) setProfiles(await getProfiles());
        },
      },
    ]);
  }

  async function handleCheckUpdates() {
    if (checkingUpdate) return;
    setCheckingUpdate(true);
    try {
      const res = await checkForAppUpdate();
      if (res.status === 'update_available') {
        Alert.alert(
          t('update.availableTitle', { version: res.latestVersion }),
          res.notes || t('update.availableBody'),
          [
            { text: t('alarm.cancel'), style: 'cancel' },
            {
              text: t('update.downloadBtn'),
              onPress: () => openUpdateDownload(res.downloadUrl),
            },
          ]
        );
      } else if (res.status === 'up_to_date') {
        Alert.alert(t('update.upToDateTitle'), t('update.upToDateBody', { version: res.currentVersion }));
      } else {
        Alert.alert(t('update.portalTitle'), t('update.portalBody'), [
          { text: t('alarm.cancel'), style: 'cancel' },
          {
            text: t('update.openPortalBtn'),
            onPress: () => openUpdateDownload(res.downloadUrl),
          },
        ]);
      }
    } finally {
      setCheckingUpdate(false);
    }
  }

  async function handleOpenOverlayPermission() {
    try {
      await Linking.sendIntent('android.settings.action.MANAGE_OVERLAY_PERMISSION');
    } catch {
      Linking.openSettings().catch(() => {});
    }
  }

  async function handleOpenFullScreenPermission() {
    try {
      await Linking.sendIntent('android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT');
    } catch {
      Linking.openSettings().catch(() => {});
    }
  }

  async function handleTestAlarm() {
    setTestPending(true);
    try {
      const id = await testAlarmNow({ title: t('alarm.alertTitle'), body: t('alarm.alertSubtitle') });
      if (id) flashStatus('success', t('settings.testAlarmScheduled', { seconds: 5 }));
      else flashStatus('error', t('settings.testAlarmFailed'));
    } catch (error) {
      console.warn('[Settings] test alarm failed', error);
      flashStatus('error', t('settings.testAlarmFailed'));
    } finally {
      if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = setTimeout(() => {
        setTestPending(false);
        pendingTimerRef.current = null;
      }, 5000);
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
      <View style={[styles.header, { flexDirection: 'row', alignItems: 'center', gap: 10 }]}>
        {navigation.canGoBack() ? (
          <Pressable
            onPress={() => navigation.goBack()}
            style={({ pressed }) => ({
              width: 38,
              height: 38,
              borderRadius: 19,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.surface,
              borderWidth: 1,
              borderColor: theme.outlineVariant,
              opacity: pressed ? 0.7 : 1,
            })}
            accessibilityRole="button"
            hitSlop={6}
          >
            <MaterialCommunityIcons name="arrow-right" size={20} color={theme.onSurface} />
          </Pressable>
        ) : null}
        <Text style={[styles.title, { color: theme.onBackground }]}>{t('settings.title')}</Text>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ── 1. Profiles & Patient Info (Name + Age) ── */}
        <SettingsSection
          icon="account-group-outline"
          title={t('settings.groupProfiles')}
          subtitle={t('profile.sectionSub')}
          expanded={openSection === 'profiles'}
          onToggle={() => setOpenSection((cur) => (cur === 'profiles' ? null : 'profiles'))}
          theme={theme}
        >
          {profiles.length === 0 ? (
            <Text style={[styles.emptyNote, { color: theme.onSurfaceVariant }]}>
              {t('profile.empty')}
            </Text>
          ) : (
            profiles.map((profile) => (
              <View key={profile.id} style={styles.profileRow}>
                <View
                  style={[
                    styles.profileDot,
                    { backgroundColor: Colors.medAccents[profile.color] || theme.primary },
                  ]}
                />
                <View style={styles.profileText}>
                  <Text style={[styles.toggleLabel, { color: theme.onSurface }]} numberOfLines={1}>
                    {profile.name}
                    {profile.age ? ` — ${t('profile.yearsOld', { age: profile.age })}` : ''}
                  </Text>
                  {profile.isDefault ? (
                    <Text style={[styles.toggleDesc, { color: theme.onSurfaceVariant }]}>
                      {t('profile.default')}
                    </Text>
                  ) : null}
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.previewBtn,
                    {
                      backgroundColor: theme.surfaceVariant,
                      borderColor: theme.outlineVariant,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                  onPress={() => {
                    setProfileError(false);
                    setRenaming({
                      id: profile.id,
                      name: profile.name,
                      age: profile.age != null ? String(profile.age) : '',
                    });
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t('profile.rename')}
                  hitSlop={6}
                >
                  <MaterialCommunityIcons name="pencil-outline" size={Layout.iconSm} color={theme.primary} />
                </Pressable>
                <Pressable
                  style={({ pressed }) => [
                    styles.previewBtn,
                    {
                      backgroundColor: theme.surfaceVariant,
                      borderColor: theme.outlineVariant,
                      opacity: pressed ? 0.8 : profile.isDefault ? 0.4 : 1,
                    },
                  ]}
                  onPress={() => handleDeleteProfile(profile)}
                  disabled={profile.isDefault}
                  accessibilityRole="button"
                  accessibilityLabel={t('profile.delete')}
                  hitSlop={6}
                >
                  <MaterialCommunityIcons
                    name="trash-can-outline"
                    size={Layout.iconSm}
                    color={profile.isDefault ? theme.onSurfaceVariant : theme.error}
                  />
                </Pressable>
              </View>
            ))
          )}

          <View style={styles.addProfileRow}>
            <TextInput
              value={profileName}
              onChangeText={(text) => {
                setProfileName(text);
                if (profileError) setProfileError(false);
              }}
              placeholder={t('profile.addPlaceholder')}
              placeholderTextColor={theme.outline}
              style={[
                styles.profileInput,
                {
                  backgroundColor: theme.background,
                  borderColor: profileError ? theme.error : theme.outlineVariant,
                  color: theme.onSurface,
                },
              ]}
              accessibilityLabel={t('profile.nameLabel')}
              returnKeyType="next"
            />
            <TextInput
              value={profileAge}
              onChangeText={(text) => setProfileAge(text.replace(/[^0-9]/g, '').slice(0, 3))}
              placeholder={t('profile.ageLabel')}
              placeholderTextColor={theme.outline}
              keyboardType="number-pad"
              style={[
                styles.ageInput,
                {
                  backgroundColor: theme.background,
                  borderColor: theme.outlineVariant,
                  color: theme.onSurface,
                },
              ]}
              returnKeyType="done"
              onSubmitEditing={handleAddProfile}
            />
          </View>
          <AppButton
            variant="primary"
            small
            icon="account-plus-outline"
            label={t('profile.add')}
            onPress={handleAddProfile}
            style={styles.importToneButton}
          />
          {profileError ? (
            <Text style={[styles.emptyNote, { color: theme.error }]}>{t('profile.nameRequired')}</Text>
          ) : null}
          {profileNotice ? (
            <Text style={[styles.emptyNote, { color: theme.onSurfaceVariant }]}>{profileNotice}</Text>
          ) : null}
        </SettingsSection>

        {/* ── 2. Appearance & Language ────────────────── */}
        <SettingsSection
          icon="palette-outline"
          title={t('settings.groupAppearance')}
          subtitle={`${t('settings.themeSection')} • ${t('settings.languageSection')}`}
          expanded={openSection === 'appearance'}
          onToggle={() => setOpenSection((cur) => (cur === 'appearance' ? null : 'appearance'))}
          theme={theme}
        >
        <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>{t('settings.themeSection')}</Text>
        <Text style={[styles.sectionSub, { color: theme.onSurfaceVariant }]}>{t('settings.themeSectionSub')}</Text>

        <View style={styles.themeRow}>
          {themeKeys.map((key) => (
            <Pressable
              key={key}
              style={[
                styles.themeCard,
                {
                  backgroundColor: themeKey === key ? theme.primaryContainer : theme.background,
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

        <Text style={[styles.sectionTitle, { color: theme.onSurface, marginTop: 20 }]}>{t('settings.languageSection')}</Text>
        <Text style={[styles.sectionSub, { color: theme.onSurfaceVariant }]}>{t('settings.languageSectionSub')}</Text>
        <LanguageDropdown lang={lang} languages={languages} onSelect={setLang} />
        </SettingsSection>

        {/* ── 3. Audio, Alarm Tone & Permissions ──────── */}
        <SettingsSection
          icon="bell-ring-outline"
          title={t('settings.groupAudio')}
          subtitle={t('settings.audioSectionSub')}
          expanded={openSection === 'audio'}
          onToggle={() => setOpenSection((cur) => (cur === 'audio' ? null : 'audio'))}
          theme={theme}
        >
        <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>{t('settings.audioSection')}</Text>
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

        {/* ── Alarm sound ─────────────────────────────── */}
        <Text style={[styles.sectionTitle, { color: theme.onSurface, marginTop: 28 }]}>
          {t('settings.alarmSoundSection')}
        </Text>
        <Text style={[styles.sectionSub, { color: theme.onSurfaceVariant }]}>
          {t('settings.alarmSoundSectionSub')}
        </Text>

        {ALARM_SOUNDS.map((sound) => (
          <AlarmSoundRow
            key={sound.id}
            sound={sound}
            label={t(sound.labelKey)}
            description={t(sound.descriptionKey)}
            selected={selectedSoundId === sound.id}
            previewing={previewingId === sound.id}
            onSelect={() => handleSelectSound(sound.id)}
            onTogglePreview={() => handleTogglePreview(sound)}
            t={t}
          />
        ))}

        {/* ── Custom tones ────────────────────────────── */}
        <Text style={[styles.sectionTitle, { color: theme.onSurface, marginTop: 28 }]}>
          {t('customTone.sectionTitle')}
        </Text>
        <Text style={[styles.sectionSub, { color: theme.onSurfaceVariant }]}>
          {t('customTone.sectionSub')}
        </Text>

        {customSounds.length === 0 ? (
          <Text style={[styles.emptyNote, { color: theme.onSurfaceVariant }]}>
            {t('customTone.empty')}
          </Text>
        ) : (
          customSounds.map((entry) => {
            const option = toCustomSoundOption(entry);
            const selected = selectedSoundId === option.id;
            const previewing = previewingId === option.id;
            return (
              <View key={option.id} style={styles.toneRow}>
                <Pressable
                  onPress={() => handleSelectSound(option.id)}
                  style={[
                    styles.toneSelect,
                    {
                      backgroundColor: selected ? theme.primaryContainer : theme.surface,
                      borderColor: selected ? theme.primary : theme.outlineVariant,
                    },
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={option.name}
                >
                  <MaterialCommunityIcons name={option.icon} size={Layout.iconMd} color={theme.primary} />
                  <Text
                    style={[
                      styles.toggleLabel,
                      { color: selected ? theme.onPrimaryContainer : theme.onSurface, flex: 1 },
                    ]}
                    numberOfLines={1}
                  >
                    {option.name}
                  </Text>
                  {selected ? (
                    <MaterialCommunityIcons name="check-circle" size={20} color={theme.primary} />
                  ) : null}
                </Pressable>

                <Pressable
                  style={({ pressed }) => [
                    styles.previewBtn,
                    {
                      backgroundColor: previewing ? theme.primary : theme.surfaceVariant,
                      borderColor: previewing ? theme.primary : theme.outlineVariant,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                  onPress={() => handleTogglePreview({ id: option.id, file: { uri: option.uri } })}
                  accessibilityRole="button"
                  accessibilityLabel={t('settings.previewLabel', { name: option.name })}
                  accessibilityState={{ selected: previewing }}
                  hitSlop={6}
                >
                  <MaterialCommunityIcons
                    name={previewing ? 'stop' : 'play'}
                    size={Layout.iconSm}
                    color={previewing ? theme.onPrimary : theme.primary}
                  />
                </Pressable>

                <Pressable
                  style={({ pressed }) => [
                    styles.previewBtn,
                    {
                      backgroundColor: theme.surfaceVariant,
                      borderColor: theme.outlineVariant,
                      opacity: pressed ? 0.8 : 1,
                    },
                  ]}
                  onPress={() => handleDeleteTone(entry)}
                  accessibilityRole="button"
                  accessibilityLabel={t('customTone.delete')}
                  hitSlop={6}
                >
                  <MaterialCommunityIcons
                    name="trash-can-outline"
                    size={Layout.iconSm}
                    color={theme.error}
                  />
                </Pressable>
              </View>
            );
          })
        )}

        <AppButton
          variant="secondary"
          icon="music-note-plus-outline"
          label={t('customTone.import')}
          onPress={handleImportTone}
          style={styles.importToneButton}
        />

        {customError ? (
          <Text style={[styles.emptyNote, { color: theme.error }]}>{customError}</Text>
        ) : null}
        {customNotice ? (
          <Text style={[styles.emptyNote, { color: theme.onSurfaceVariant }]}>{customNotice}</Text>
        ) : null}
        <Text style={[styles.emptyNote, { color: theme.onSurfaceVariant }]}>
          {t('customTone.androidNote')}
        </Text>

        <AppButton
          variant="primary"
          icon="bell-ring-outline"
          label={t('settings.testAlarmNow')}
          onPress={handleTestAlarm}
          disabled={testPending}
          style={styles.testAlarmButton}
          accessibilityHint={t('settings.testAlarmHint')}
        />

        {testStatus ? (
          <Text
            style={[
              styles.testStatus,
              { color: testStatus.kind === 'error' ? theme.error : theme.onSurfaceVariant },
            ]}
          >
            {testStatus.message}
          </Text>
        ) : null}

        {Platform.OS === 'android' ? (
          <View style={styles.alarmPermBox}>
            <Text style={[styles.sectionTitle, { color: theme.onSurface, marginTop: 20 }]}>
              {t('settings.fullScreenSection')}
            </Text>
            <Text style={[styles.sectionSub, { color: theme.onSurfaceVariant }]}>
              {t('settings.fullScreenSectionSub')}
            </Text>
            <AppButton
              variant="secondary"
              icon="layers-outline"
              label={t('settings.allowOverlay')}
              onPress={handleOpenOverlayPermission}
              style={styles.importToneButton}
            />
            <AppButton
              variant="secondary"
              icon="fullscreen"
              label={t('settings.allowFullScreen')}
              onPress={handleOpenFullScreenPermission}
              style={styles.importToneButton}
            />
            <AppButton
              variant="secondary"
              icon="alarm-check"
              label={t('settings.allowExactAlarm')}
              onPress={openExactAlarmSettings}
              style={styles.importToneButton}
            />
            <AppButton
              variant="secondary"
              icon="battery-heart-outline"
              label={t('settings.disableBatteryOpt')}
              onPress={openBatteryOptimizationSettings}
              style={styles.importToneButton}
            />
          </View>
        ) : null}

        </SettingsSection>

        {/* ── 4. Default timing ───────────────────────── */}
        <SettingsSection
          icon="silverware-fork-knife"
          title={t('settings.groupTiming')}
          subtitle={t('settings.timingSectionSub')}
          expanded={openSection === 'timing'}
          onToggle={() => setOpenSection((cur) => (cur === 'timing' ? null : 'timing'))}
          theme={theme}
        >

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
        </SettingsSection>

        {/* ── 5. About & Legal ───────────────────────── */}
        <SettingsSection
          icon="information-outline"
          title={t('settings.groupAbout')}
          subtitle={t('about.sectionSub')}
          expanded={openSection === 'about'}
          onToggle={() => setOpenSection((cur) => (cur === 'about' ? null : 'about'))}
          theme={theme}
        >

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
            onPress={() => setGuideOpen(true)}
            accessibilityRole="button"
          >
            <MaterialCommunityIcons name="help-circle-outline" size={Layout.iconMd} color={theme.primary} />
            <Text style={[styles.legalButtonText, { color: theme.onSurface }]}>{t('guide.openButton')}</Text>
            <MaterialCommunityIcons name="chevron-right" size={Layout.iconMd} color={theme.onSurfaceVariant} />
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.legalButton,
              { backgroundColor: theme.surfaceVariant, opacity: pressed ? 0.85 : 1 },
            ]}
            onPress={handleCheckUpdates}
            accessibilityRole="button"
          >
            <MaterialCommunityIcons name="cloud-download-outline" size={Layout.iconMd} color={theme.primary} />
            <Text style={[styles.legalButtonText, { color: theme.onSurface }]}>
              {checkingUpdate ? t('update.checking') : t('update.checkButton')}
            </Text>
            <MaterialCommunityIcons name="chevron-right" size={Layout.iconMd} color={theme.onSurfaceVariant} />
          </Pressable>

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
        </SettingsSection>
      </ScrollView>

      <AppGuideModal visible={guideOpen} onClose={() => setGuideOpen(false)} />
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

      <Modal
        visible={Boolean(renaming)}
        transparent
        animationType="fade"
        onRequestClose={() => setRenaming(null)}
      >
        <View style={styles.legalScrim}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setRenaming(null)} accessibilityRole="button" />
          <View style={[styles.renameSheet, { backgroundColor: theme.surface }]}>
            <Text style={[styles.renameTitle, { color: theme.onSurface }]}>{t('profile.rename')}</Text>
            <TextInput
              value={renaming ? renaming.name : ''}
              onChangeText={(text) =>
                setRenaming((prev) => {
                  setProfileError(false);
                  return prev ? { ...prev, name: text } : prev;
                })
              }
              style={[
                styles.profileInput,
                {
                  backgroundColor: theme.surfaceVariant,
                  borderColor: profileError ? theme.error : theme.outlineVariant,
                  color: theme.onSurface,
                },
              ]}
              accessibilityLabel={t('profile.nameLabel')}
              autoFocus
              returnKeyType="next"
            />
            <TextInput
              value={renaming ? renaming.age || '' : ''}
              onChangeText={(text) =>
                setRenaming((prev) =>
                  prev ? { ...prev, age: text.replace(/[^0-9]/g, '').slice(0, 3) } : prev
                )
              }
              placeholder={t('profile.agePlaceholder')}
              placeholderTextColor={theme.outline}
              keyboardType="number-pad"
              style={[
                styles.profileInput,
                {
                  marginTop: Layout.sm,
                  backgroundColor: theme.surfaceVariant,
                  borderColor: theme.outlineVariant,
                  color: theme.onSurface,
                },
              ]}
              returnKeyType="done"
              onSubmitEditing={commitRename}
            />
            {profileError ? (
              <Text style={[styles.emptyNote, { color: theme.error }]}>{t('profile.nameRequired')}</Text>
            ) : null}
            <View style={styles.renameActions}>
              <AppButton
                variant="neutral"
                small
                label={t('alarm.cancel')}
                onPress={() => setRenaming(null)}
                style={styles.renameButton}
              />
              <AppButton
                variant="primary"
                small
                icon="check"
                label={t('profile.rename')}
                onPress={commitRename}
                style={styles.renameButton}
              />
            </View>
          </View>
        </View>
      </Modal>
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

  soundRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.md,
    borderRadius: Layout.radiusLg,
    borderWidth: 1,
    padding: Layout.md,
    marginBottom: Layout.sm,
    ...Layout.elevation1,
  },
  soundIcon: {
    width: 44,
    height: 44,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  soundText: { flex: 1 },
  previewBtn: {
    width: 40,
    height: 40,
    borderRadius: Layout.radiusFull,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  testAlarmButton: { marginTop: Layout.md },
  testStatus: {
    fontSize: Layout.fontXs,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: Layout.sm,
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

  emptyNote: { fontSize: Layout.fontXs, lineHeight: 18, marginTop: Layout.xs },

  toneRow: { flexDirection: 'row', alignItems: 'center', gap: Layout.sm, marginBottom: Layout.sm },
  toneSelect: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.sm,
    paddingHorizontal: Layout.md,
    paddingVertical: Layout.sm,
    borderRadius: Layout.radiusMd,
    borderWidth: 1,
  },
  importToneButton: { marginTop: Layout.xs },

  profileRow: { flexDirection: 'row', alignItems: 'center', gap: Layout.sm, marginBottom: Layout.sm },
  profileDot: { width: 14, height: 14, borderRadius: Layout.radiusFull },
  profileText: { flex: 1 },
  addProfileRow: { flexDirection: 'row', alignItems: 'center', gap: Layout.sm, marginTop: Layout.xs },
  ageInput: {
    width: 84,
    height: 44,
    borderRadius: Layout.radiusMd,
    borderWidth: 1,
    paddingHorizontal: Layout.sm,
    fontSize: Layout.fontSm,
    textAlign: 'center',
  },
  sectionCard: {
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: Layout.sm,
    overflow: 'hidden',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.sm,
    padding: Layout.md,
  },
  sectionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderText: { flex: 1 },
  sectionCardTitle: { fontSize: Layout.fontMd, fontWeight: '700' },
  sectionCardSub: { fontSize: Layout.fontXs, marginTop: 2 },
  sectionBody: {
    padding: Layout.md,
    borderTopWidth: 1,
  },
  profileInput: {
    flex: 1,
    height: 46,
    borderWidth: 1,
    borderRadius: Layout.radiusMd,
    paddingHorizontal: Layout.md,
    fontSize: Layout.fontMd,
  },
  addProfileButton: { paddingHorizontal: Layout.md },

  renameSheet: {
    width: '100%',
    maxWidth: 420,
    borderRadius: Layout.radiusXl,
    padding: Layout.lg,
  },
  renameTitle: { fontSize: Layout.fontLg, fontWeight: '700', marginBottom: Layout.md },
  renameActions: { flexDirection: 'row', gap: Layout.sm, marginTop: Layout.md },
  renameButton: { flex: 1 },
});