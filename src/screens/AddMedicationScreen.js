import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useRoute } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../context/ThemeContext';
import { useI18n, formatTimeLabel } from '../i18n';
import { Layout } from '../constants/Layout';
import Panel from '../components/Panel';
import AppButton from '../components/AppButton';
import {
  addMinutesToTime,
  createMedication,
  FOOD_RELATIONS,
  getMedicationDoseTimes,
  MEDICATION_FORMS,
  normalizeDoseTimes,
  parseTimeParts,
} from '../types';
import { DEFAULT_PROFILE_ID } from '../types/Profile';
import {
  cancelReminders,
  requestPermissions,
  scheduleMedicationReminders,
} from '../services/NotificationService';
import { deleteMediaFile, persistPickedImage } from '../services/MediaService';
import { deleteMedication, getProfiles, saveMedication } from '../services/StorageService';

const FREQUENCY_PRESETS = [
  { count: 1, key: 'add.freq1', times: ['08:00'] },
  { count: 2, key: 'add.freq2', times: ['08:00', '20:00'] },
  { count: 3, key: 'add.freq3', times: ['08:00', '14:00', '20:00'] },
  { count: 4, key: 'add.freq4', times: ['08:00', '12:00', '16:00', '20:00'] },
];

const MAX_DAILY_DOSES = 6;

const RELATION_ICONS = {
  before_meal: 'coffee-outline',
  after_meal: 'silverware-fork-knife',
  with_meal: 'food-apple',
  none: 'food-off',
};

/** Field label — simple readable caption above a form field. */
function FieldLabel({ text }) {
  const { theme } = useTheme();
  return <Text style={[styles.fieldLabel, { color: theme.onSurfaceVariant }]}>{text}</Text>;
}

/** Clean minute stepper — soft rounded card with minus/plus circular buttons. */
function RelationStepper({ label, value, min, max, step = 5, onChange }) {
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
        <Text style={[styles.stepperValue, { color: theme.onSurface, fontVariant: ['tabular-nums'] }]}>
          {String(value).padStart(2, '0')}
        </Text>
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

export default function AddMedicationScreen() {
  const navigation = useNavigation();
  const route = useRoute();
  const editing = route.params?.medication || null;

  const {
    theme,
    defaultMealDuration,
    defaultWaitBeforeMeal,
    defaultWaitAfterMeal,
  } = useTheme();
  const { t } = useI18n();

  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [form, setForm] = useState(MEDICATION_FORMS[0]);
  const [doseTimes, setDoseTimes] = useState(['08:00']);
  const [editingTimeIndex, setEditingTimeIndex] = useState(null);
  const [foodRelation, setFoodRelation] = useState('none');
  const [waitAfterMins, setWaitAfterMins] = useState(defaultWaitBeforeMeal);
  const [mealDurationMins, setMealDurationMins] = useState(defaultMealDuration);
  const [mealExtendMins, setMealExtendMins] = useState(10);
  const [postMealWaitMins, setPostMealWaitMins] = useState(defaultWaitAfterMeal);
  const [nameError, setNameError] = useState(false);
  const [focusedInput, setFocusedInput] = useState(null);
  const [saving, setSaving] = useState(false);
  const [imageUri, setImageUri] = useState(null);
  const [photoError, setPhotoError] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [profileId, setProfileId] = useState(DEFAULT_PROFILE_ID);

  useEffect(() => {
    let cancelled = false;
    getProfiles().then((list) => {
      if (cancelled) return;
      setProfiles(list);
      setProfileId((current) =>
        list.some((p) => p.id === current) ? current : DEFAULT_PROFILE_ID
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!editing) return;
    setName(editing.name || '');
    setDosage(editing.dosage || '');
    setForm(editing.form || MEDICATION_FORMS[0]);
    setDoseTimes(getMedicationDoseTimes(editing));
    setFoodRelation(editing.foodRelation || 'none');
    setWaitAfterMins(editing.waitAfterMins ?? 30);
    setMealDurationMins(editing.mealDurationMins ?? 25);
    setMealExtendMins(editing.mealExtendMins ?? 10);
    setPostMealWaitMins(editing.postMealWaitMins ?? 15);
    setImageUri(editing.imageUri || null);
    if (editing.profileId) setProfileId(editing.profileId);
  }, [editing]);

  async function applyPickedImage(pickedUri) {
    setPhotoError(null);
    const previous = imageUri;
    const persisted = await persistPickedImage(pickedUri);
    if (!persisted) {
      setPhotoError('photo.failed');
      return;
    }
    setImageUri(persisted);
    if (previous) deleteMediaFile(previous);
  }

  async function handleTakePhoto() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setPhotoError('photo.permissionDenied');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.5,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (result.canceled) return;
    await applyPickedImage(result.assets[0].uri);
  }

  async function handlePickFromGallery() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setPhotoError('photo.permissionDenied');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      quality: 0.5,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (result.canceled) return;
    await applyPickedImage(result.assets[0].uri);
  }

  function handleRemovePhoto() {
    if (imageUri) deleteMediaFile(imageUri);
    setImageUri(null);
    setPhotoError(null);
  }

  function handleSelectFrequency(preset) {
    setEditingTimeIndex(null);
    setDoseTimes([...preset.times]);
  }

  function handleAddDoseTime() {
    if (doseTimes.length >= MAX_DAILY_DOSES) return;
    const last = doseTimes[doseTimes.length - 1] || '08:00';
    const next = addMinutesToTime(last, 240);
    setDoseTimes((prev) => [...prev, next]);
  }

  function handleRemoveDoseTime(index) {
    if (doseTimes.length <= 1) return;
    setEditingTimeIndex(null);
    setDoseTimes((prev) => prev.filter((_, i) => i !== index));
  }

  function handleTimeChange(event, date) {
    const idx = editingTimeIndex;
    if (Platform.OS === 'android') setEditingTimeIndex(null);
    if (!date || idx == null) return;
    const formatted = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
    setDoseTimes((prev) => prev.map((tStr, i) => (i === idx ? formatted : tStr)));
  }

  function handleDeleteEditing() {
    if (!editing) return;
    Alert.alert(
      t('home.deleteConfirmTitle', { name: editing.name }),
      t('home.deleteConfirmBody'),
      [
        { text: t('alarm.cancel'), style: 'cancel' },
        {
          text: t('home.deleteMed'),
          style: 'destructive',
          onPress: async () => {
            await cancelReminders(editing.notificationIds || []);
            if (editing.imageUri) deleteMediaFile(editing.imageUri);
            await deleteMedication(editing.id);
            navigation.goBack();
          },
        },
      ]
    );
  }

  async function handleSave() {
    if (!name.trim()) {
      setNameError(true);
      return;
    }
    setSaving(true);
    try {
      const normalizedTimes = normalizeDoseTimes(doseTimes, '08:00');
      const medication = createMedication({
        ...(editing
          ? {
              id: editing.id,
              notificationIds: editing.notificationIds || [],
              status: editing.status,
              statusDate: editing.statusDate,
              doseStatuses: editing.doseStatuses,
              color: editing.color,
              stockCount: editing.stockCount,
              createdAt: editing.createdAt,
            }
          : {}),
        name: name.trim(),
        dosage: dosage.trim(),
        form,
        doseTime: normalizedTimes[0],
        doseTimes: normalizedTimes,
        foodRelation,
        waitAfterMins,
        mealDurationMins,
        mealExtendMins,
        postMealWaitMins,
        profileId,
        imageUri,
      });
      await saveMedication(medication);

      try {
        const granted = await requestPermissions();
        if (granted) {
          const scheduledIds = await scheduleMedicationReminders(medication, t);
          medication.notificationIds = scheduledIds;
          await saveMedication(medication);
        }
      } catch (error) {
        console.warn('[AddMedication] notification scheduling failed', error);
      }

      navigation.goBack();
    } catch (error) {
      console.warn('[AddMedication] save failed', error);
      setSaving(false);
    }
  }

  const inputBorderColor = (key) => {
    if (nameError && key === 'name') return theme.error;
    if (focusedInput === key) return theme.primary;
    return theme.outlineVariant;
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
      <View
        style={[
          styles.header,
          {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
            borderBottomWidth: 1,
            borderBottomColor: theme.border,
          },
        ]}
      >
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
            accessibilityLabel={t('alarm.cancel')}
            hitSlop={6}
          >
            <MaterialCommunityIcons name="arrow-right" size={20} color={theme.onSurface} />
          </Pressable>
        ) : null}
        <Text style={[styles.title, { color: theme.onBackground }]}>
          {editing ? t('add.editTitle') : t('add.title')}
        </Text>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.section}>
          <FieldLabel text={t('add.nameLabel')} />
          <TextInput
            style={[styles.input, { backgroundColor: theme.surface, borderColor: inputBorderColor('name'), color: theme.onSurface }]}
            value={name}
            onChangeText={(text) => {
              setName(text);
              if (nameError) setNameError(false);
            }}
            onFocus={() => setFocusedInput('name')}
            onBlur={() => setFocusedInput(null)}
            placeholder={t('add.namePlaceholder')}
            placeholderTextColor={theme.outline}
            autoCorrect={false}
          />
          {nameError ? (
            <Text style={[styles.errorText, { color: theme.error }]}>{t('add.nameRequired')}</Text>
          ) : null}
        </View>

        <View style={styles.section}>
          <FieldLabel text={t('add.doseLabel')} />
          <TextInput
            style={[styles.input, { backgroundColor: theme.surface, borderColor: inputBorderColor('dosage'), color: theme.onSurface }]}
            value={dosage}
            onChangeText={setDosage}
            onFocus={() => setFocusedInput('dosage')}
            onBlur={() => setFocusedInput(null)}
            placeholder={t('add.dosePlaceholder')}
            placeholderTextColor={theme.outline}
            autoCorrect={false}
          />
        </View>

        <View style={styles.section}>
          <FieldLabel text={t('add.formLabel')} />
          <View style={styles.chipWrap}>
            {MEDICATION_FORMS.map((item) => {
              const selected = form === item;
              return (
                <Pressable
                  key={item}
                  onPress={() => setForm(item)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? theme.primaryContainer : theme.surface,
                      borderColor: selected ? theme.primary : theme.outlineVariant,
                    },
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <Text
                    style={[
                      styles.chipLabel,
                      { color: selected ? theme.onPrimaryContainer : theme.onSurfaceVariant },
                    ]}
                  >
                    {t(`form.${item}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <FieldLabel text={t('profile.owner')} />
          <View style={styles.chipWrap}>
            {profiles.map((item) => {
              const selected = profileId === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setProfileId(item.id)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? theme.primaryContainer : theme.surface,
                      borderColor: selected ? theme.primary : theme.outlineVariant,
                    },
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  {item.isDefault ? (
                    <View style={[styles.chipDot, { backgroundColor: theme.primary }]} />
                  ) : null}
                  <Text
                    style={[
                      styles.chipLabel,
                      { color: selected ? theme.onPrimaryContainer : theme.onSurfaceVariant },
                    ]}
                  >
                    {item.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <FieldLabel text={t('photo.sectionTitle')} />

          {imageUri ? (
            <View style={styles.photoRow}>
              <Image
                source={{ uri: imageUri }}
                style={styles.photoPreview}
                resizeMode="cover"
                accessibilityRole="image"
                accessibilityLabel={t('photo.sectionTitle')}
              />
              <View style={styles.photoActions}>
                <AppButton
                  variant="secondary"
                  small
                  icon="camera-outline"
                  label={t('photo.changePhoto')}
                  onPress={handleTakePhoto}
                  style={styles.photoButton}
                />
                <AppButton
                  variant="neutral"
                  small
                  icon="trash-can-outline"
                  label={t('photo.removePhoto')}
                  onPress={handleRemovePhoto}
                  style={styles.photoButton}
                />
              </View>
            </View>
          ) : (
            <Pressable
              onPress={handleTakePhoto}
              style={[styles.photoEmpty, { borderColor: theme.outlineVariant }]}
              accessibilityRole="button"
              accessibilityLabel={t('photo.takePhoto')}
            >
              <MaterialCommunityIcons
                name="image-plus"
                size={Layout.iconLg}
                color={theme.primary}
              />
            </Pressable>
          )}

          <View style={styles.photoButtons}>
            <AppButton
              variant="primary"
              small
              icon="camera-outline"
              label={t('photo.takePhoto')}
              onPress={handleTakePhoto}
              style={styles.photoButton}
            />
            <AppButton
              variant="secondary"
              small
              icon="image-multiple-outline"
              label={t('photo.chooseFromGallery')}
              onPress={handlePickFromGallery}
              style={styles.photoButton}
            />
          </View>

          {photoError ? (
            <Text style={[styles.errorText, { color: theme.error }]}>{t(photoError)}</Text>
          ) : (
            <Text style={[styles.photoNote, { color: theme.onSurfaceVariant }]}>
              {t('photo.localNote')}
            </Text>
          )}
        </View>

        <View style={styles.section}>
          <FieldLabel text={t('add.frequencyLabel')} />
          <View style={styles.chipWrap}>
            {FREQUENCY_PRESETS.map((preset) => {
              const selected = doseTimes.length === preset.count;
              return (
                <Pressable
                  key={preset.count}
                  onPress={() => handleSelectFrequency(preset)}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: selected ? theme.primaryContainer : theme.surface,
                      borderColor: selected ? theme.primary : theme.outlineVariant,
                    },
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <Text
                    style={[
                      styles.chipLabel,
                      { color: selected ? theme.onPrimaryContainer : theme.onSurfaceVariant },
                    ]}
                  >
                    {t(preset.key)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.section}>
          <FieldLabel text={doseTimes.length > 1 ? t('add.doseTimesLabel') : t('add.doseTimeLabel')} />
          <View style={styles.doseTimeList}>
            {doseTimes.map((timeStr, idx) => {
              const { hour: slotHour, minute: slotMinute } = parseTimeParts(timeStr);
              const isOpen = editingTimeIndex === idx;
              return (
                <View key={`slot-${idx}`} style={styles.doseTimeItem}>
                  <View style={styles.doseTimeRow}>
                    <Pressable
                      style={[
                        styles.timeField,
                        styles.timeFieldFlex,
                        {
                          backgroundColor: theme.surface,
                          borderColor: isOpen ? theme.primary : theme.outlineVariant,
                        },
                      ]}
                      onPress={() => setEditingTimeIndex(isOpen ? null : idx)}
                      accessibilityRole="button"
                      accessibilityLabel={`${t('add.doseSlot', { index: idx + 1 })} ${formatTimeLabel(slotHour, slotMinute, t)}`}
                    >
                      <MaterialCommunityIcons name="clock-outline" size={Layout.iconMd} color={theme.primary} />
                      <View style={styles.timeTextWrap}>
                        {doseTimes.length > 1 ? (
                          <Text style={[styles.doseSlotCaption, { color: theme.onSurfaceVariant }]}>
                            {t('add.doseSlot', { index: idx + 1 })}
                          </Text>
                        ) : null}
                        <Text style={[styles.timeText, { color: theme.onSurface }]}>
                          {formatTimeLabel(slotHour, slotMinute, t)}
                        </Text>
                      </View>
                      <MaterialCommunityIcons name="chevron-down" size={Layout.iconMd} color={theme.onSurfaceVariant} />
                    </Pressable>
                    {doseTimes.length > 1 ? (
                      <Pressable
                        onPress={() => handleRemoveDoseTime(idx)}
                        style={({ pressed }) => [
                          styles.removeTimeBtn,
                          {
                            backgroundColor: theme.surfaceVariant,
                            borderColor: theme.outlineVariant,
                            opacity: pressed ? 0.8 : 1,
                          },
                        ]}
                        accessibilityRole="button"
                        accessibilityLabel={t('add.removeTime')}
                        hitSlop={6}
                      >
                        <MaterialCommunityIcons name="close" size={Layout.iconSm} color={theme.error} />
                      </Pressable>
                    ) : null}
                  </View>
                  {isOpen ? (
                    <View>
                      {Platform.OS === 'web' ? (
                        <View style={{ paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <input
                            type="time"
                            value={`${String(slotHour).padStart(2, '0')}:${String(slotMinute).padStart(2, '0')}`}
                            onChange={(e) => {
                              const [hh, mm] = String(e.target.value || '08:00').split(':').map(Number);
                              if (!Number.isNaN(hh) && !Number.isNaN(mm)) {
                                handleTimeChange({ type: 'set' }, new Date(2000, 0, 1, hh, mm));
                              }
                            }}
                            style={{
                              padding: '10px 14px',
                              borderRadius: 12,
                              border: `1px solid ${theme.border}`,
                              background: theme.surface,
                              color: theme.onSurface,
                              fontSize: 16,
                              fontWeight: 700,
                            }}
                          />
                          <AppButton
                            variant="neutral"
                            small
                            label={t('add.done')}
                            onPress={() => setEditingTimeIndex(null)}
                          />
                        </View>
                      ) : (
                        <>
                          <DateTimePicker
                            value={new Date(2000, 0, 1, slotHour, slotMinute)}
                            mode="time"
                            is24Hour={false}
                            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                            onChange={handleTimeChange}
                            themeVariant={theme.isDark || theme.key === 'dark' ? 'dark' : 'light'}
                          />
                          {Platform.OS === 'ios' ? (
                            <AppButton
                              variant="neutral"
                              small
                              label={t('add.done')}
                              onPress={() => setEditingTimeIndex(null)}
                              style={styles.timeDone}
                            />
                          ) : null}
                        </>
                      )}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
          {doseTimes.length < MAX_DAILY_DOSES ? (
            <AppButton
              variant="secondary"
              small
              icon="clock-plus-outline"
              label={t('add.addTime')}
              onPress={handleAddDoseTime}
              style={styles.addTimeBtn}
            />
          ) : null}
        </View>

        <View style={styles.section}>
          <FieldLabel text={t('add.relationLabel')} />
          <View style={styles.relationGrid}>
            {FOOD_RELATIONS.map((rel) => {
              const selected = foodRelation === rel.key;
              return (
                <Pressable
                  key={rel.key}
                  onPress={() => setFoodRelation(rel.key)}
                  style={[
                    styles.relationTile,
                    { backgroundColor: selected ? theme.primaryContainer : theme.surface, borderColor: selected ? theme.primary : theme.outlineVariant },
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <MaterialCommunityIcons
                    name={RELATION_ICONS[rel.key]}
                    size={Layout.iconMd}
                    color={selected ? theme.onPrimaryContainer : theme.onSurfaceVariant}
                  />
                  <Text
                    style={[
                      styles.relationLabel,
                      { color: selected ? theme.onPrimaryContainer : theme.onSurface },
                    ]}
                  >
                    {t(`relation.${rel.key}`)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {foodRelation === 'before_meal' ? (
          <View style={styles.section}>
            <RelationStepper
              label={t('add.beforeStepper')}
              value={waitAfterMins}
              min={5}
              max={120}
              step={5}
              onChange={setWaitAfterMins}
            />
            <Text style={[styles.helperText, { color: theme.onSurfaceVariant }]}>{t('add.beforeHelper')}</Text>
          </View>
        ) : null}

        {foodRelation === 'after_meal' ? (
          <View style={styles.section}>
            <RelationStepper
              label={t('add.mealDuration')}
              value={mealDurationMins}
              min={10}
              max={90}
              step={5}
              onChange={setMealDurationMins}
            />
            <RelationStepper
              label={t('add.mealExtend')}
              value={mealExtendMins}
              min={5}
              max={30}
              step={5}
              onChange={setMealExtendMins}
            />
            <RelationStepper
              label={t('add.postMeal')}
              value={postMealWaitMins}
              min={5}
              max={120}
              step={5}
              onChange={setPostMealWaitMins}
            />
            <Text style={[styles.helperText, { color: theme.onSurfaceVariant }]}>{t('add.afterHelper')}</Text>
          </View>
        ) : null}

        {foodRelation === 'with_meal' ? (
          <Panel tone="secondary" style={styles.infoCard}>
            <View style={[styles.infoIcon, { backgroundColor: theme.primaryContainer }]}>
              <MaterialCommunityIcons name="food-apple" size={Layout.iconMd} color={theme.primary} />
            </View>
            <Text style={[styles.infoText, { color: theme.onSurfaceVariant }]}>{t('add.withInfo')}</Text>
          </Panel>
        ) : null}

        {foodRelation === 'none' ? (
          <Panel tone="secondary" style={styles.infoCard}>
            <View style={[styles.infoIcon, { backgroundColor: theme.primaryContainer }]}>
              <MaterialCommunityIcons name="food-off" size={Layout.iconMd} color={theme.primary} />
            </View>
            <Text style={[styles.infoText, { color: theme.onSurfaceVariant }]}>{t('add.noneInfo')}</Text>
          </Panel>
        ) : null}

        {saving ? (
          <View style={[styles.saveWrapper, { backgroundColor: theme.surface, borderColor: theme.border }]}>
            <ActivityIndicator color={theme.primary} />
            <Text style={[styles.saveWrapperText, { color: theme.onSurfaceVariant }]}>{t('add.saving')}</Text>
          </View>
        ) : (
          <>
            <AppButton
              variant="primary"
              icon={editing ? 'content-save-edit' : 'plus'}
              label={editing ? t('add.saveEdit') : t('add.save')}
              onPress={handleSave}
              style={styles.saveButton}
            />
            {editing ? (
              <AppButton
                variant="danger"
                icon="trash-can-outline"
                label={t('add.deleteMed')}
                onPress={handleDeleteEditing}
                style={styles.deleteButton}
              />
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: { paddingHorizontal: Layout.md, paddingTop: Layout.md, paddingBottom: Layout.sm },
  title: { fontSize: Layout.fontXl, fontWeight: '700' },
  scroll: { flex: 1 },
  scrollContent: { padding: Layout.md, paddingBottom: Layout.xl * 2 },

  section: { marginBottom: Layout.lg },

  fieldLabel: {
    fontSize: Layout.fontSm,
    fontWeight: '600',
    marginBottom: Layout.sm,
  },

  input: {
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Layout.md,
    fontSize: Layout.fontMd,
    fontWeight: '500',
    ...Layout.elevation1,
  },
  errorText: { fontSize: Layout.fontXs, marginTop: Layout.xs, fontWeight: '600' },

  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Layout.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.xs,
    paddingHorizontal: Layout.md,
    paddingVertical: Layout.sm,
    borderRadius: Layout.radiusFull,
    borderWidth: 1,
  },
  chipLabel: { fontSize: Layout.fontSm, fontWeight: '600' },
  chipDot: { width: 6, height: 6, borderRadius: Layout.radiusFull },

  photoRow: { flexDirection: 'row', alignItems: 'center', gap: Layout.md },
  photoPreview: {
    width: 96,
    height: 96,
    borderRadius: Layout.radiusMd,
    backgroundColor: 'transparent',
  },
  photoActions: { flex: 1, gap: Layout.sm },
  photoButtons: { flexDirection: 'row', gap: Layout.sm, marginTop: Layout.sm },
  photoButton: { flex: 1 },
  photoEmpty: {
    height: 140,
    borderRadius: Layout.radiusMd,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoNote: { fontSize: Layout.fontXs, marginTop: Layout.xs, lineHeight: Layout.fontXs * 1.6 },

  doseTimeList: { gap: Layout.sm },
  doseTimeItem: { gap: Layout.xs },
  doseTimeRow: { flexDirection: 'row', alignItems: 'center', gap: Layout.sm },
  timeField: {
    minHeight: 56,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Layout.md,
    paddingVertical: Layout.xs,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.sm,
  },
  timeFieldFlex: { flex: 1 },
  timeTextWrap: { flex: 1 },
  doseSlotCaption: { fontSize: Layout.fontXs, fontWeight: '600' },
  timeText: { fontSize: Layout.fontMd, fontWeight: '600' },
  removeTimeBtn: {
    width: 44,
    height: 44,
    borderRadius: Layout.radiusFull,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addTimeBtn: { marginTop: Layout.sm, alignSelf: 'flex-start' },
  timeDone: { alignSelf: 'flex-start', marginTop: Layout.sm, minWidth: 96 },

  relationGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Layout.sm },
  relationTile: {
    width: '48%',
    borderRadius: Layout.radiusLg,
    borderWidth: 1,
    paddingVertical: Layout.md + 4,
    alignItems: 'center',
    gap: Layout.sm,
    ...Layout.elevation1,
  },
  relationLabel: { fontSize: Layout.fontSm, fontWeight: '700', textAlign: 'center' },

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
  stepperValue: { fontSize: Layout.fontLg, fontWeight: '700', minWidth: 64, textAlign: 'center' },
  opacityDim: { opacity: 0.4 },

  helperText: { fontSize: Layout.fontXs, lineHeight: 18, marginTop: Layout.xs },
  infoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.md,
    marginBottom: Layout.lg,
  },
  infoIcon: {
    width: 44,
    height: 44,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoText: { flex: 1, fontSize: Layout.fontSm, lineHeight: 20 },

  saveButton: { marginTop: Layout.xs },
  deleteButton: { marginTop: Layout.sm },
  saveWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Layout.sm,
    height: 52,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: Layout.xs,
  },
  saveWrapperText: { fontSize: Layout.fontMd, fontWeight: '600' },
});