import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Screen from '../components/Screen';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import AppButton from '../components/AppButton';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { Colors } from '../constants/Colors';
import { Layout } from '../constants/Layout';
import { createVitalReading, DEFAULT_PROFILE_ID, VITAL_TYPES } from '../types';
import {
  deleteVitalReading,
  getProfiles,
  getVitals,
  saveVitalReading,
} from '../services/StorageService';

const REST_SECONDS = 300; // 5-minute pre-measurement rest timer

const DEVICE_OPTIONS = [
  'vitals.deviceSmartwatch',
  'vitals.deviceArm',
  'vitals.deviceWrist',
  'vitals.deviceMercury',
  'vitals.deviceGlucometer',
  'vitals.deviceThermometer',
];

function formatTimer(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function classifyLevel(type, value) {
  if (type === 'bloodPressure') {
    const sys = Number(value.systolic) || 0;
    const dia = Number(value.diastolic) || 0;
    if (sys >= 160 || dia >= 100 || (sys > 0 && sys < 85)) return 'critical';
    if (sys >= 130 || dia >= 85) return 'elevated';
    return 'normal';
  }
  if (type === 'bloodGlucose') {
    const g = Number(value.mgdl) || 0;
    if (g >= 250 || (g > 0 && g < 65)) return 'critical';
    if (g >= 140) return 'elevated';
    return 'normal';
  }
  if (type === 'temperature') {
    const c = Number(value.celsius) || 0;
    if (c >= 39 || (c > 0 && c < 35.5)) return 'critical';
    if (c >= 37.6) return 'elevated';
    return 'normal';
  }
  if (type === 'heartRate') {
    const bpm = Number(value.bpm) || 0;
    if (bpm >= 120 || (bpm > 0 && bpm < 50)) return 'critical';
    if (bpm >= 100) return 'elevated';
    return 'normal';
  }
  if (type === 'spo2') {
    const pct = Number(value.percent) || 0;
    if (pct > 0 && pct < 90) return 'critical';
    if (pct > 0 && pct < 95) return 'elevated';
    return 'normal';
  }
  return 'normal';
}

function formatReadingValue(reading) {
  const v = reading.value || {};
  switch (reading.type) {
    case 'bloodPressure':
      return `${v.systolic ?? '-'} / ${v.diastolic ?? '-'} ${reading.unit || 'mmHg'}`;
    case 'heartRate':
      return `${v.bpm ?? '-'} ${reading.unit || 'bpm'}`;
    case 'bloodGlucose':
      return `${v.mgdl ?? '-'} ${reading.unit || 'mg/dL'}`;
    case 'temperature':
      return `${v.celsius ?? '-'} ${reading.unit || '°C'}`;
    case 'weight':
      return `${v.kg ?? '-'} ${reading.unit || 'kg'}`;
    case 'spo2':
      return `${v.percent ?? '-'} ${reading.unit || '%'}`;
    case 'respiratoryRate':
      return `${v.breathsPerMin ?? '-'} ${reading.unit || '/min'}`;
    default:
      return reading.unit || '';
  }
}

export default function VitalsScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();

  const [profiles, setProfiles] = useState([]);
  const [selectedProfileId, setSelectedProfileId] = useState(DEFAULT_PROFILE_ID);
  const [readings, setReadings] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [vitalType, setVitalType] = useState('bloodPressure');
  const [val1, setVal1] = useState('');
  const [val2, setVal2] = useState('');
  const [deviceKey, setDeviceKey] = useState(DEVICE_OPTIONS[0]);
  const [notes, setNotes] = useState('');

  // 5-minute rest timer
  const [restLeft, setRestLeft] = useState(REST_SECONDS);
  const [restRunning, setRestRunning] = useState(false);
  const restTimerRef = useRef(null);

  const load = useCallback(async () => {
    const [pList, list] = await Promise.all([getProfiles(), getVitals()]);
    setProfiles(pList);
    setSelectedProfileId((cur) =>
      pList.some((p) => p.id === cur) ? cur : pList[0]?.id || DEFAULT_PROFILE_ID
    );
    const sorted = [...list].sort(
      (a, b) => new Date(b.measuredAt || 0).getTime() - new Date(a.measuredAt || 0).getTime()
    );
    setReadings(sorted);
  }, []);

  const activeProfileId =
    profiles.find((p) => p.id === selectedProfileId)?.id ||
    profiles[0]?.id ||
    DEFAULT_PROFILE_ID;

  const visibleReadings = readings.filter(
    (r) => (r.profileId || DEFAULT_PROFILE_ID) === activeProfileId
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    if (!restRunning) return;
    restTimerRef.current = setInterval(() => {
      setRestLeft((prev) => {
        if (prev <= 1) {
          clearInterval(restTimerRef.current);
          setRestRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(restTimerRef.current);
  }, [restRunning]);

  function openAddModal(typeKey = 'bloodPressure') {
    setVitalType(typeKey);
    setVal1('');
    setVal2('');
    setNotes('');
    setModalOpen(true);
  }

  async function handleSaveReading() {
    const n1 = parseFloat(val1.replace(',', '.'));
    if (!Number.isFinite(n1) || n1 <= 0) return;

    let value = {};
    if (vitalType === 'bloodPressure') {
      const n2 = parseFloat(val2.replace(',', '.'));
      if (!Number.isFinite(n2) || n2 <= 0) return;
      value = { systolic: Math.round(n1), diastolic: Math.round(n2) };
    } else if (vitalType === 'heartRate') {
      value = { bpm: Math.round(n1) };
    } else if (vitalType === 'bloodGlucose') {
      value = { mgdl: Math.round(n1) };
    } else if (vitalType === 'temperature') {
      value = { celsius: Number(n1.toFixed(1)) };
    } else if (vitalType === 'weight') {
      value = { kg: Number(n1.toFixed(1)) };
    } else if (vitalType === 'spo2') {
      value = { percent: Math.round(n1) };
    } else {
      value = { breathsPerMin: Math.round(n1) };
    }

    const meta = VITAL_TYPES.find((v) => v.key === vitalType);
    const deviceLabel = t(deviceKey);
    const combinedNotes = [deviceLabel, notes.trim()].filter(Boolean).join(' — ');

    const reading = createVitalReading({
      type: vitalType,
      value,
      unit: meta?.unit || '',
      level: classifyLevel(vitalType, value),
      notes: combinedNotes,
      profileId: activeProfileId,
    });
    await saveVitalReading(reading);
    setModalOpen(false);
    await load();
  }

  function handleDelete(reading) {
    Alert.alert(t('vitals.deleteTitle'), '', [
      { text: t('alarm.cancel'), style: 'cancel' },
      {
        text: t('home.deleteMed'),
        style: 'destructive',
        onPress: async () => {
          await deleteVitalReading(reading.id);
          await load();
        },
      },
    ]);
  }

  function levelColors(level) {
    if (level === 'critical') return { bg: theme.errorContainer, fg: theme.onErrorContainer };
    if (level === 'elevated') return { bg: theme.warningContainer, fg: theme.onWarningContainer };
    return { bg: theme.successContainer, fg: theme.onSuccessContainer };
  }

  return (
    <Screen title={t('vitals.title')}>
      {/* Patient Selector */}
      {profiles.length > 1 ? (
        <View style={styles.patientBar}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.patientChips}>
            {profiles.map((p) => {
              const sel = p.id === activeProfileId;
              return (
                <Pressable
                  key={p.id}
                  onPress={() => setSelectedProfileId(p.id)}
                  style={[
                    styles.patientChip,
                    {
                      backgroundColor: sel ? theme.primaryContainer : theme.surface,
                      borderColor: sel ? theme.primary : theme.outlineVariant,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.patientDot,
                      { backgroundColor: Colors.medAccents[p.color] || theme.primary },
                    ]}
                  />
                  <Text
                    style={[
                      styles.patientChipText,
                      { color: sel ? theme.onPrimaryContainer : theme.onSurface },
                    ]}
                  >
                    {p.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* 5-Minute Rest Timer */}
      <Card style={styles.timerCard}>
        <View style={styles.timerHeader}>
          <View style={[styles.timerIcon, { backgroundColor: theme.primaryContainer }]}>
            <MaterialCommunityIcons name="timer-sand" size={22} color={theme.primary} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.timerTitle, { color: theme.onSurface }]}>{t('vitals.restTimerTitle')}</Text>
            <Text style={[styles.timerSub, { color: theme.onSurfaceVariant }]}>{t('vitals.restTimerSub')}</Text>
          </View>
          <Text style={[styles.timerValue, { color: theme.primary, fontVariant: ['tabular-nums'] }]}>
            {formatTimer(restLeft)}
          </Text>
        </View>
        <View style={styles.timerBtns}>
          <AppButton
            variant={restRunning ? 'neutral' : 'primary'}
            small
            icon={restRunning ? 'pause' : 'play'}
            label={restRunning ? t('vitals.pauseTimer') : t('vitals.startTimer')}
            onPress={() => {
              if (restLeft === 0) setRestLeft(REST_SECONDS);
              setRestRunning((r) => !r);
            }}
            style={styles.flex}
          />
          <AppButton
            variant="secondary"
            small
            icon="refresh"
            label={t('vitals.resetTimer')}
            onPress={() => {
              setRestRunning(false);
              setRestLeft(REST_SECONDS);
            }}
            style={styles.flex}
          />
        </View>
      </Card>

      {/* Quick-add buttons */}
      <View style={styles.quickGrid}>
        {VITAL_TYPES.slice(0, 4).map((item) => (
          <Pressable
            key={item.key}
            style={({ pressed }) => [styles.quickWrap, { opacity: pressed ? 0.85 : 1 }]}
            onPress={() => openAddModal(item.key)}
            accessibilityRole="button"
          >
            <Card style={styles.quickCard}>
              <MaterialCommunityIcons name={item.icon} size={Layout.iconLg} color={theme.primary} />
              <Text style={[styles.quickLabel, { color: theme.onSurface }]} numberOfLines={1}>
                {t(`vitals.${item.key}`)}
              </Text>
            </Card>
          </Pressable>
        ))}
      </View>

      <AppButton
        variant="primary"
        icon="plus"
        label={t('vitals.addReading')}
        onPress={() => openAddModal('bloodPressure')}
        style={styles.addBtn}
      />

      {/* Readings list */}
      {visibleReadings.length === 0 ? (
        <EmptyState
          icon="heart-pulse"
          title={t('vitals.emptyTitle')}
          subtitle={t('vitals.emptySubtitle')}
        />
      ) : (
        <View style={styles.list}>
          {visibleReadings.map((item) => {
            const meta = VITAL_TYPES.find((v) => v.key === item.type) || VITAL_TYPES[0];
            const lc = levelColors(item.level);
            const dateStr = item.measuredAt ? String(item.measuredAt).slice(0, 16).replace('T', ' ') : '';
            return (
              <Card key={item.id} style={styles.readingCard}>
                <View style={styles.readingRow}>
                  <View style={[styles.readingIcon, { backgroundColor: lc.bg }]}>
                    <MaterialCommunityIcons name={meta.icon} size={22} color={lc.fg} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={[styles.readingType, { color: theme.onSurfaceVariant }]}>
                      {t(`vitals.${item.type}`) || meta.label}
                    </Text>
                    <Text style={[styles.readingValue, { color: theme.onSurface }]}>
                      {formatReadingValue(item)}
                    </Text>
                    {item.notes ? (
                      <Text style={[styles.readingNote, { color: theme.onSurfaceVariant }]}>
                        {item.notes}
                      </Text>
                    ) : null}
                    <Text style={[styles.readingDate, { color: theme.onSurfaceVariant }]}>{dateStr}</Text>
                  </View>
                  <Pressable onPress={() => handleDelete(item)} hitSlop={8}>
                    <MaterialCommunityIcons name="trash-can-outline" size={20} color={theme.error} />
                  </Pressable>
                </View>
              </Card>
            );
          })}
        </View>
      )}

      {/* Add Reading Modal */}
      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={styles.scrim}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalOpen(false)} />
          <View style={[styles.sheet, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sheetTitle, { color: theme.onSurface }]}>{t('vitals.addReading')}</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={styles.chipWrap}>
                {VITAL_TYPES.slice(0, 6).map((item) => {
                  const sel = vitalType === item.key;
                  return (
                    <Pressable
                      key={item.key}
                      onPress={() => setVitalType(item.key)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: sel ? theme.primaryContainer : theme.background,
                          borderColor: sel ? theme.primary : theme.outlineVariant,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: sel ? theme.onPrimaryContainer : theme.onSurface }]}>
                        {t(`vitals.${item.key}`) || item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {vitalType === 'bloodPressure' ? (
                <View style={styles.bpRow}>
                  <TextInput
                    value={val1}
                    onChangeText={setVal1}
                    keyboardType="numeric"
                    placeholder={t('vitals.systolicPlaceholder')}
                    placeholderTextColor={theme.onSurfaceVariant}
                    style={[styles.input, styles.flex, { color: theme.onSurface, borderColor: theme.outlineVariant, backgroundColor: theme.background }]}
                  />
                  <TextInput
                    value={val2}
                    onChangeText={setVal2}
                    keyboardType="numeric"
                    placeholder={t('vitals.diastolicPlaceholder')}
                    placeholderTextColor={theme.onSurfaceVariant}
                    style={[styles.input, styles.flex, { color: theme.onSurface, borderColor: theme.outlineVariant, backgroundColor: theme.background }]}
                  />
                </View>
              ) : (
                <TextInput
                  value={val1}
                  onChangeText={setVal1}
                  keyboardType="decimal-pad"
                  placeholder={t('vitals.valuePlaceholder')}
                  placeholderTextColor={theme.onSurfaceVariant}
                  style={[styles.input, { color: theme.onSurface, borderColor: theme.outlineVariant, backgroundColor: theme.background }]}
                />
              )}

              <Text style={[styles.fieldLabel, { color: theme.onSurfaceVariant }]}>{t('vitals.deviceLabel')}</Text>
              <View style={styles.chipWrap}>
                {DEVICE_OPTIONS.map((key) => {
                  const sel = deviceKey === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => setDeviceKey(key)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: sel ? theme.primaryContainer : theme.background,
                          borderColor: sel ? theme.primary : theme.outlineVariant,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: sel ? theme.onPrimaryContainer : theme.onSurface }]}>
                        {t(key)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder={t('vitals.notesPlaceholder')}
                placeholderTextColor={theme.onSurfaceVariant}
                style={[styles.input, { color: theme.onSurface, borderColor: theme.outlineVariant, backgroundColor: theme.background }]}
              />

              <View style={styles.sheetActions}>
                <AppButton variant="primary" label={t('add.done')} onPress={handleSaveReading} style={styles.flex} />
                <AppButton variant="neutral" label={t('alarm.cancel')} onPress={() => setModalOpen(false)} style={styles.flex} />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  patientBar: { marginBottom: Layout.sm },
  patientChips: { flexDirection: 'row', gap: Layout.xs },
  patientChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Layout.radiusFull,
    borderWidth: 1,
  },
  patientDot: { width: 8, height: 8, borderRadius: 4 },
  patientChipText: { fontSize: Layout.fontSm, fontWeight: '700' },
  timerCard: { marginBottom: Layout.md },
  timerHeader: { flexDirection: 'row', alignItems: 'center', gap: Layout.sm, marginBottom: Layout.sm },
  timerIcon: { width: 42, height: 42, borderRadius: Layout.radiusFull, alignItems: 'center', justifyContent: 'center' },
  timerTitle: { fontSize: Layout.fontSm, fontWeight: '700' },
  timerSub: { fontSize: Layout.fontXxs, marginTop: 2 },
  timerValue: { fontSize: Layout.fontXl, fontWeight: '800' },
  timerBtns: { flexDirection: 'row', gap: Layout.sm },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Layout.sm, marginBottom: Layout.md },
  quickWrap: { width: '48%' },
  quickCard: { alignItems: 'center', gap: Layout.xs, paddingVertical: Layout.md },
  quickLabel: { fontSize: Layout.fontSm, fontWeight: '600' },
  addBtn: { marginBottom: Layout.md },
  list: { gap: Layout.sm, paddingBottom: Layout.xl },
  readingCard: { padding: Layout.md },
  readingRow: { flexDirection: 'row', alignItems: 'center', gap: Layout.sm },
  readingIcon: { width: 42, height: 42, borderRadius: Layout.radiusFull, alignItems: 'center', justifyContent: 'center' },
  readingType: { fontSize: Layout.fontXs, fontWeight: '600' },
  readingValue: { fontSize: Layout.fontMd, fontWeight: '800', marginTop: 2 },
  readingNote: { fontSize: Layout.fontXs, marginTop: 2 },
  readingDate: { fontSize: 11, marginTop: 2 },
  scrim: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: Layout.lg, maxHeight: '85%' },
  sheetTitle: { fontSize: Layout.fontLg, fontWeight: '700', marginBottom: Layout.md },
  fieldLabel: { fontSize: Layout.fontXs, fontWeight: '600', marginBottom: Layout.xs, marginTop: Layout.xs },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Layout.xs, marginBottom: Layout.md },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: Layout.radiusFull, borderWidth: 1 },
  chipText: { fontSize: Layout.fontXs, fontWeight: '600' },
  bpRow: { flexDirection: 'row', gap: Layout.sm },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Layout.md,
    fontSize: Layout.fontSm,
    marginBottom: Layout.sm,
  },
  sheetActions: { flexDirection: 'row', gap: Layout.sm, marginTop: Layout.sm },
});
