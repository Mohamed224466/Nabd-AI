import React, { useCallback, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  Share,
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
import { useI18n, formatTimeLabel } from '../i18n';
import { Colors } from '../constants/Colors';
import { Layout } from '../constants/Layout';
import {
  DEFAULT_PROFILE_ID,
  getDoseStatus,
  getMedicationDoseTimes,
  parseTimeParts,
  VITAL_TYPES,
} from '../types';
import {
  deleteDoctorNote,
  getDoctorNotes,
  getLabTests,
  getProfiles,
  getTodayMeds,
  getVitals,
  saveDoctorNote,
} from '../services/StorageService';

function formatVitalReading(reading) {
  const v = reading.value || {};
  switch (reading.type) {
    case 'bloodPressure':
      return `${v.systolic ?? '-'}/${v.diastolic ?? '-'} ${reading.unit || 'mmHg'}`;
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

export default function DoctorNotesScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();

  const [profiles, setProfiles] = useState([]);
  const [selectedProfileId, setSelectedProfileId] = useState(DEFAULT_PROFILE_ID);
  const [meds, setMeds] = useState([]);
  const [vitals, setVitals] = useState([]);
  const [labs, setLabs] = useState([]);
  const [notes, setNotes] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [doctorName, setDoctorName] = useState('');
  const [content, setContent] = useState('');

  const load = useCallback(async () => {
    const [pList, m, v, l, n] = await Promise.all([
      getProfiles(),
      getTodayMeds(),
      getVitals(),
      getLabTests(),
      getDoctorNotes(),
    ]);
    setProfiles(pList);
    setSelectedProfileId((cur) =>
      pList.some((p) => p.id === cur) ? cur : pList[0]?.id || DEFAULT_PROFILE_ID
    );
    setMeds(m);
    const sortedVitals = [...v].sort(
      (a, b) => new Date(b.measuredAt || 0).getTime() - new Date(a.measuredAt || 0).getTime()
    );
    setVitals(sortedVitals);
    setLabs(l);
    setNotes(n);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const activeProfile =
    profiles.find((p) => p.id === selectedProfileId) || profiles[0] || null;
  const activeProfileId = activeProfile?.id || DEFAULT_PROFILE_ID;

  // Filter every clinical record strictly to the selected patient
  const patientMeds = meds.filter(
    (m) => (m.profileId || DEFAULT_PROFILE_ID) === activeProfileId
  );
  const patientVitals = vitals.filter(
    (v) => (v.profileId || DEFAULT_PROFILE_ID) === activeProfileId
  );
  const patientLabs = labs.filter(
    (l) => (l.profileId || DEFAULT_PROFILE_ID) === activeProfileId
  );
  const patientNotes = notes.filter(
    (n) => (n.profileId || DEFAULT_PROFILE_ID) === activeProfileId
  );

  // Calculate today's adherence across all scheduled dose slots for this patient
  const allSlots = patientMeds.flatMap((med) =>
    getMedicationDoseTimes(med).map((time) => ({
      status: getDoseStatus(med, time),
    }))
  );
  const takenSlots = allSlots.filter((s) => s.status === 'taken').length;
  const adherencePct = allSlots.length > 0 ? Math.round((takenSlots / allSlots.length) * 100) : 0;

  // Latest reading per vital type for this patient
  const latestByType = [];
  const seenTypes = new Set();
  for (const r of patientVitals) {
    if (!seenTypes.has(r.type)) {
      seenTypes.add(r.type);
      latestByType.push(r);
    }
  }

  async function handleSave() {
    if (!content.trim()) return;
    await saveDoctorNote({
      doctorName: doctorName.trim() || t('doctor.heading'),
      content: content.trim(),
      profileId: activeProfileId,
    });
    setDoctorName('');
    setContent('');
    setModalOpen(false);
    await load();
  }

  function handleDelete(note) {
    Alert.alert(t('doctor.deleteTitle'), '', [
      { text: t('alarm.cancel'), style: 'cancel' },
      {
        text: t('home.deleteMed'),
        style: 'destructive',
        onPress: async () => {
          await deleteDoctorNote(note.id);
          await load();
        },
      },
    ]);
  }

  async function handleExportReport() {
    const patientLine = activeProfile
      ? `${activeProfile.name}${activeProfile.age ? ` — ${t('profile.yearsOld', { age: activeProfile.age })}` : ''}`
      : '';
    const lines = [
      `=== ${t('app.name')} — ${t('doctor.reportTitle')} ===`,
      ...(patientLine ? [patientLine] : []),
      `${new Date().toISOString().slice(0, 10)}`,
      `${t('doctor.adherenceLabel')}: ${adherencePct}% (${takenSlots}/${allSlots.length})`,
      '',
      `[${t('doctor.medsSection')}]`,
      ...(patientMeds.length
        ? patientMeds.map((m) => {
            const times = getMedicationDoseTimes(m)
              .map((ts) => {
                const { hour, minute } = parseTimeParts(ts);
                return formatTimeLabel(hour, minute, t);
              })
              .join('، ');
            return `- ${m.name} (${m.dosage || m.form}) | ${times} | ${t(`relation.${m.foodRelation}`)}`;
          })
        : ['- —']),
      '',
      `[${t('doctor.vitalsSection')}]`,
      ...(latestByType.length
        ? latestByType.map(
            (v) =>
              `- ${t(`vitals.${v.type}`) || v.type}: ${formatVitalReading(v)}${v.notes ? ` (${v.notes})` : ''} [${String(v.measuredAt || '').slice(0, 10)}]`
          )
        : ['- —']),
      '',
      `[${t('doctor.notesSection')}]`,
      ...(patientNotes.length
        ? patientNotes.map((n) => `- ${n.doctorName} (${n.visitDate}): ${n.content}`)
        : ['- —']),
    ];

    try {
      await Share.share({ message: lines.join('\n') });
    } catch (error) {
      console.warn('[DoctorNotes] share failed', error);
    }
  }

  function levelBadge(level) {
    if (level === 'critical') return { bg: theme.errorContainer, fg: theme.onErrorContainer };
    if (level === 'elevated') return { bg: theme.warningContainer, fg: theme.onWarningContainer };
    return { bg: theme.successContainer, fg: theme.onSuccessContainer };
  }

  return (
    <Screen title={t('doctor.title')}>
      {/* Patient Selector — prevents mixing different family members */}
      {profiles.length > 0 ? (
        <View style={styles.patientBar}>
          <Text style={[styles.patientBarLabel, { color: theme.onSurfaceVariant }]}>
            {t('doctor.selectPatient')}
          </Text>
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
                    {p.age ? ` (${p.age})` : ''}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Top Clinical Overview Header */}
      <Card style={styles.headerCard}>
        <View style={styles.headerRow}>
          <View style={[styles.avatarCircle, { backgroundColor: theme.primaryContainer }]}>
            <MaterialCommunityIcons name="stethoscope" size={Layout.iconLg} color={theme.onPrimaryContainer} />
          </View>
          <View style={styles.flex}>
            <Text style={[styles.heading, { color: theme.onSurface }]}>
              {activeProfile
                ? `${activeProfile.name}${activeProfile.age ? ` — ${t('profile.yearsOld', { age: activeProfile.age })}` : ''}`
                : t('doctor.overviewTitle')}
            </Text>
            <Text style={[styles.subheading, { color: theme.onSurfaceVariant }]}>
              {t('doctor.overviewSub')}
            </Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={[styles.statBox, { backgroundColor: theme.primaryContainer }]}>
            <Text style={[styles.statValue, { color: theme.onPrimaryContainer }]}>{adherencePct}%</Text>
            <Text style={[styles.statLabel, { color: theme.onPrimaryContainer }]} numberOfLines={1}>
              {t('doctor.adherenceLabel')}
            </Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: theme.surfaceVariant }]}>
            <Text style={[styles.statValue, { color: theme.onSurface }]}>{patientMeds.length}</Text>
            <Text style={[styles.statLabel, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
              {t('doctor.medsCount')}
            </Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: theme.surfaceVariant }]}>
            <Text style={[styles.statValue, { color: theme.onSurface }]}>{patientVitals.length}</Text>
            <Text style={[styles.statLabel, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
              {t('tab.vitals')}
            </Text>
          </View>
        </View>

        <View style={styles.actionRow}>
          <AppButton
            variant="primary"
            small
            icon="file-export-outline"
            label={t('doctor.exportReport')}
            onPress={handleExportReport}
            style={styles.flex}
          />
          <AppButton
            variant="secondary"
            small
            icon="note-plus-outline"
            label={t('doctor.addNote')}
            onPress={() => setModalOpen(true)}
            style={styles.flex}
          />
        </View>
      </Card>

      {/* 1. Patient's Current Medications & Adherence */}
      <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>{t('doctor.medsSection')}</Text>
      {patientMeds.length === 0 ? (
        <Card style={styles.emptyMini}>
          <Text style={[styles.emptyMiniText, { color: theme.onSurfaceVariant }]}>{t('home.emptyTitle')}</Text>
        </Card>
      ) : (
        <View style={styles.list}>
          {patientMeds.map((med) => {
            const times = getMedicationDoseTimes(med);
            const takenForMed = times.filter((ts) => getDoseStatus(med, ts) === 'taken').length;
            const allDone = takenForMed === times.length;
            const timeLabels = times
              .map((ts) => {
                const { hour, minute } = parseTimeParts(ts);
                return formatTimeLabel(hour, minute, t);
              })
              .join(' • ');
            return (
              <Card key={med.id} style={styles.itemCard}>
                <View style={styles.itemHeader}>
                  <View style={styles.flex}>
                    <Text style={[styles.itemTitle, { color: theme.onSurface }]}>{med.name}</Text>
                    <Text style={[styles.itemSub, { color: theme.onSurfaceVariant }]}>
                      {[med.dosage || med.form, t(`relation.${med.foodRelation}`)].filter(Boolean).join(' — ')}
                    </Text>
                    <Text style={[styles.itemTimes, { color: theme.primary }]}>{timeLabels}</Text>
                  </View>
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        backgroundColor: allDone ? theme.successContainer : theme.primaryContainer,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusBadgeText,
                        { color: allDone ? theme.onSuccessContainer : theme.onPrimaryContainer },
                      ]}
                    >
                      {takenForMed}/{times.length}
                    </Text>
                  </View>
                </View>
              </Card>
            );
          })}
        </View>
      )}

      {/* 2. Latest Vitals Summary */}
      <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>{t('doctor.vitalsSection')}</Text>
      {latestByType.length === 0 ? (
        <Card style={styles.emptyMini}>
          <Text style={[styles.emptyMiniText, { color: theme.onSurfaceVariant }]}>{t('vitals.emptyTitle')}</Text>
        </Card>
      ) : (
        <View style={styles.list}>
          {latestByType.map((reading) => {
            const meta = VITAL_TYPES.find((v) => v.key === reading.type) || VITAL_TYPES[0];
            const lb = levelBadge(reading.level);
            return (
              <Card key={reading.id} style={styles.itemCard}>
                <View style={styles.itemHeader}>
                  <View style={[styles.vitalIcon, { backgroundColor: lb.bg }]}>
                    <MaterialCommunityIcons name={meta.icon} size={20} color={lb.fg} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={[styles.itemTitle, { color: theme.onSurface }]}>
                      {t(`vitals.${reading.type}`) || meta.label}: {formatVitalReading(reading)}
                    </Text>
                    <Text style={[styles.itemSub, { color: theme.onSurfaceVariant }]}>
                      {[reading.notes, String(reading.measuredAt || '').slice(0, 10)].filter(Boolean).join(' • ')}
                    </Text>
                  </View>
                </View>
              </Card>
            );
          })}
        </View>
      )}

      {/* 3. Recent Archived Labs */}
      {patientLabs.length > 0 ? (
        <>
          <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>{t('tab.archive')}</Text>
          <View style={styles.list}>
            {patientLabs.slice(0, 4).map((lab) => (
              <Card key={lab.id} style={styles.itemCard}>
                <Text style={[styles.itemTitle, { color: theme.onSurface }]}>{lab.name}</Text>
                <Text style={[styles.itemSub, { color: theme.onSurfaceVariant }]}>
                  {[lab.category, lab.lab, lab.testedAt].filter(Boolean).join(' • ')}
                </Text>
              </Card>
            ))}
          </View>
        </>
      ) : null}

      {/* 4. Doctor Notes (Optional) */}
      <Text style={[styles.sectionTitle, { color: theme.onSurface }]}>{t('doctor.notesSection')}</Text>
      {patientNotes.length === 0 ? (
        <EmptyState
          icon="clipboard-text-outline"
          title={t('doctor.emptyTitle')}
          subtitle={t('doctor.prescriptionNotice')}
        />
      ) : (
        <View style={styles.list}>
          {patientNotes.map((note) => (
            <Card key={note.id} style={styles.itemCard}>
              <View style={styles.noteHeader}>
                <View style={styles.flex}>
                  <Text style={[styles.itemTitle, { color: theme.onSurface }]}>{note.doctorName}</Text>
                  <Text style={[styles.itemSub, { color: theme.onSurfaceVariant }]}>{note.visitDate}</Text>
                </View>
                <Pressable onPress={() => handleDelete(note)} hitSlop={8}>
                  <MaterialCommunityIcons name="trash-can-outline" size={20} color={theme.error} />
                </Pressable>
              </View>
              <Text style={[styles.noteBody, { color: theme.onSurface }]}>{note.content}</Text>
            </Card>
          ))}
        </View>
      )}

      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={styles.scrim}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalOpen(false)} />
          <View style={[styles.sheet, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sheetTitle, { color: theme.onSurface }]}>{t('doctor.addNote')}</Text>
            <TextInput
              value={doctorName}
              onChangeText={setDoctorName}
              placeholder={t('doctor.namePlaceholder')}
              placeholderTextColor={theme.onSurfaceVariant}
              style={[styles.input, { color: theme.onSurface, borderColor: theme.outlineVariant, backgroundColor: theme.background }]}
            />
            <TextInput
              value={content}
              onChangeText={setContent}
              placeholder={t('doctor.notePlaceholder')}
              placeholderTextColor={theme.onSurfaceVariant}
              multiline
              style={[styles.textarea, { color: theme.onSurface, borderColor: theme.outlineVariant, backgroundColor: theme.background }]}
            />
            <View style={styles.actionRow}>
              <AppButton variant="primary" label={t('add.done')} onPress={handleSave} style={styles.flex} />
              <AppButton variant="neutral" label={t('alarm.cancel')} onPress={() => setModalOpen(false)} style={styles.flex} />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  patientBar: { marginBottom: Layout.sm },
  patientBarLabel: { fontSize: Layout.fontXs, fontWeight: '600', marginBottom: 6 },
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
  headerCard: { marginBottom: Layout.md },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: Layout.md, marginBottom: Layout.md },
  avatarCircle: { width: 52, height: 52, borderRadius: Layout.radiusFull, alignItems: 'center', justifyContent: 'center' },
  heading: { fontSize: Layout.fontMd, fontWeight: '700' },
  subheading: { fontSize: Layout.fontXs, marginTop: 2, lineHeight: 18 },
  statsRow: { flexDirection: 'row', gap: Layout.xs, marginBottom: Layout.md },
  statBox: { flex: 1, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 8, alignItems: 'center' },
  statValue: { fontSize: Layout.fontLg, fontWeight: '800' },
  statLabel: { fontSize: 11, fontWeight: '600', marginTop: 2 },
  actionRow: { flexDirection: 'row', gap: Layout.sm },
  sectionTitle: { fontSize: Layout.fontMd, fontWeight: '700', marginTop: Layout.md, marginBottom: Layout.xs },
  emptyMini: { padding: Layout.md, alignItems: 'center', marginBottom: Layout.xs },
  emptyMiniText: { fontSize: Layout.fontXs },
  list: { gap: Layout.xs, marginBottom: Layout.sm },
  itemCard: { padding: Layout.md },
  itemHeader: { flexDirection: 'row', alignItems: 'center', gap: Layout.sm },
  itemTitle: { fontSize: Layout.fontSm, fontWeight: '700', flexShrink: 1 },
  itemSub: { fontSize: Layout.fontXs, marginTop: 2, flexShrink: 1 },
  itemTimes: { fontSize: Layout.fontXs, fontWeight: '600', marginTop: 4 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: Layout.radiusFull },
  statusBadgeText: { fontSize: Layout.fontXs, fontWeight: '700' },
  vitalIcon: { width: 38, height: 38, borderRadius: Layout.radiusFull, alignItems: 'center', justifyContent: 'center' },
  noteHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: Layout.xs },
  noteBody: { fontSize: Layout.fontSm, lineHeight: 21 },
  scrim: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: Layout.lg },
  sheetTitle: { fontSize: Layout.fontLg, fontWeight: '700', marginBottom: Layout.md },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Layout.md,
    fontSize: Layout.fontSm,
    marginBottom: Layout.sm,
  },
  textarea: {
    minHeight: 110,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Layout.md,
    paddingVertical: Layout.sm,
    fontSize: Layout.fontSm,
    textAlignVertical: 'top',
    marginBottom: Layout.md,
  },
});
