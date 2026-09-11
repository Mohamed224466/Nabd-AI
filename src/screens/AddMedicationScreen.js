import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useTheme } from '../context/ThemeContext';
import { useI18n, formatTimeLabel } from '../i18n';
import { Layout } from '../constants/Layout';
import Panel from '../components/Panel';
import AppButton from '../components/AppButton';
import { createMedication, FOOD_RELATIONS, MEDICATION_FORMS } from '../types';
import {
  cancelReminders,
  requestPermissions,
  scheduleDailyReminder,
} from '../services/NotificationService';
import { saveMedication } from '../services/StorageService';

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
  const [hour, setHour] = useState(8);
  const [minute, setMinute] = useState(0);
  const [foodRelation, setFoodRelation] = useState('none');
  const [waitAfterMins, setWaitAfterMins] = useState(defaultWaitBeforeMeal);
  const [mealDurationMins, setMealDurationMins] = useState(defaultMealDuration);
  const [mealExtendMins, setMealExtendMins] = useState(10);
  const [postMealWaitMins, setPostMealWaitMins] = useState(defaultWaitAfterMeal);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [nameError, setNameError] = useState(false);
  const [focusedInput, setFocusedInput] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!editing) return;
    setName(editing.name || '');
    setDosage(editing.dosage || '');
    setForm(editing.form || MEDICATION_FORMS[0]);
    if (editing.doseTime) {
      const [h, m] = editing.doseTime.split(':').map(Number);
      setHour(h);
      setMinute(m);
    }
    setFoodRelation(editing.foodRelation || 'none');
    setWaitAfterMins(editing.waitAfterMins ?? 30);
    setMealDurationMins(editing.mealDurationMins ?? 25);
    setMealExtendMins(editing.mealExtendMins ?? 10);
    setPostMealWaitMins(editing.postMealWaitMins ?? 15);
  }, [editing]);

  const doseTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  function handleTimeChange(event, date) {
    if (Platform.OS === 'android') setShowTimePicker(false);
    if (!date) return;
    setHour(date.getHours());
    setMinute(date.getMinutes());
  }

  async function handleSave() {
    if (!name.trim()) {
      setNameError(true);
      return;
    }
    setSaving(true);
    try {
      const medication = createMedication({
        ...(editing ? { id: editing.id, notificationIds: editing.notificationIds || [] } : {}),
        name: name.trim(),
        dosage: dosage.trim(),
        form,
        doseTime,
        foodRelation,
        waitAfterMins,
        mealDurationMins,
        mealExtendMins,
        postMealWaitMins,
      });
      await saveMedication(medication);

      try {
        const granted = await requestPermissions();
        if (granted) {
          await cancelReminders(medication.notificationIds);
          const nid = await scheduleDailyReminder({
            title: `${t('app.name')}: ${medication.name}`,
            body: `${medication.dosage || medication.form} — ${t(`relation.${medication.foodRelation}`)}`,
            hour,
            minute,
          });
          if (nid) {
            medication.notificationIds = [nid];
            await saveMedication(medication);
          }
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
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={styles.header}>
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
          <FieldLabel text={t('add.doseTimeLabel')} />
          <Pressable
            style={[styles.timeField, { backgroundColor: theme.surface, borderColor: focusedInput === 'time' ? theme.primary : theme.outlineVariant }]}
            onPress={() => setShowTimePicker(true)}
            onFocus={() => setFocusedInput('time')}
            onBlur={() => setFocusedInput(null)}
            accessibilityRole="button"
          >
            <MaterialCommunityIcons name="clock-outline" size={Layout.iconMd} color={theme.primary} />
            <Text style={[styles.timeText, { color: theme.onSurface }]}>{formatTimeLabel(hour, minute, t)}</Text>
            <MaterialCommunityIcons name="chevron-down" size={Layout.iconMd} color={theme.onSurfaceVariant} />
          </Pressable>
          {showTimePicker ? (
            <View>
              <DateTimePicker
                value={new Date(2000, 0, 1, hour, minute)}
                mode="time"
                is24Hour={false}
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={handleTimeChange}
                themeVariant={theme.key === 'dark' ? 'dark' : 'light'}
              />
              {Platform.OS === 'ios' ? (
                <AppButton
                  variant="neutral"
                  small
                  label={t('add.done')}
                  onPress={() => setShowTimePicker(false)}
                  style={styles.timeDone}
                />
              ) : null}
            </View>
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
          <AppButton
            variant="primary"
            icon={editing ? 'content-save-edit' : 'plus'}
            label={editing ? t('add.saveEdit') : t('add.save')}
            onPress={handleSave}
            style={styles.saveButton}
          />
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
    paddingHorizontal: Layout.md,
    paddingVertical: Layout.sm,
    borderRadius: Layout.radiusFull,
    borderWidth: 1,
  },
  chipLabel: { fontSize: Layout.fontSm, fontWeight: '600' },

  timeField: {
    height: 56,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Layout.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.sm,
  },
  timeText: { flex: 1, fontSize: Layout.fontMd, fontWeight: '600' },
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