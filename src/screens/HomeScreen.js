import React, { useCallback, useState } from 'react';
import { Alert, Image, Platform, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useTheme } from '../context/ThemeContext';
import { useI18n, formatTimeLabel } from '../i18n';
import { Colors } from '../constants/Colors';
import { Layout } from '../constants/Layout';
import Panel from '../components/Panel';
import AppGuideModal from '../components/AppGuideModal';
import SkyHeroBackdrop, { getSkyHeroColor, getSkyPhase } from '../components/SkyHeroBackdrop';
import { deleteMedication, getProfiles, getTodayMeds } from '../services/StorageService';
import { cancelReminders } from '../services/NotificationService';
import { deleteMediaFile } from '../services/MediaService';
import {
  FOOD_RELATIONS,
  getDoseStatus,
  getMedicationDoseTimes,
  parseTimeParts,
  parseTimeToMinutes,
} from '../types';
import { DEFAULT_PROFILE_ID } from '../types/Profile';

/** lang code → BCP47 locale for localized date labels. */
const ALL_PROFILES = '__all__';

const DATE_LOCALES = {
  ar: 'ar-EG',
  en: 'en-US',
  fr: 'fr-FR',
  de: 'de-DE',
  tr: 'tr-TR',
  zh: 'zh-CN',
  ru: 'ru-RU',
  es: 'es-ES',
  it: 'it-IT',
  hi: 'hi-IN',
};

function todayLabel(lang) {
  try {
    return new Date().toLocaleDateString(DATE_LOCALES[lang] || 'ar-EG', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch (error) {
    return new Date().toISOString().slice(0, 10);
  }
}

/** Clean status/relation pill — soft background, rounded, icon + label. */
function Pill({ bg, color, icon, label }) {
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      {icon ? <MaterialCommunityIcons name={icon} size={Layout.iconXs} color={color} /> : null}
      <Text style={[styles.pillText, { color }]}>{label}</Text>
    </View>
  );
}

function MedCard({ med, doseTime, doseStatus, doseCount, profile, onEdit, onDelete }) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const { hour, minute } = parseTimeParts(doseTime);
  const accent = Colors.medAccents[med.color] || theme.primary;
  const statusLabel = t(`status.${doseStatus}`) || t('status.active');
  const isTaken = doseStatus === 'taken';
  const isSnoozed = doseStatus === 'snoozed';
  const relation = FOOD_RELATIONS.find((rel) => rel.key === med.foodRelation);
  const lowStock = typeof med.stockCount === 'number' && med.stockCount <= 3 && med.stockCount >= 0;

  const statusCfg = isTaken
    ? { bg: theme.successContainer, color: theme.onSuccessContainer, icon: 'check-circle' }
    : isSnoozed
      ? { bg: theme.warningContainer, color: theme.onWarningContainer, icon: 'alarm-snooze' }
      : { bg: theme.primaryContainer, color: theme.onPrimaryContainer, icon: 'clock-outline' };

  return (
    <Panel tone="surface" style={styles.medCard}>
      <View style={styles.medRow}>
        <View style={[styles.accentBar, { backgroundColor: accent }]} />
        {med.imageUri ? (
          <Image
            source={{ uri: med.imageUri }}
            style={styles.medThumb}
            resizeMode="cover"
            accessibilityRole="image"
            accessibilityLabel={`${t('photo.sectionTitle')}: ${med.name}`}
          />
        ) : (
          <View style={[styles.medThumbFallback, { backgroundColor: theme.surfaceVariant }]}>
            <MaterialCommunityIcons name="pill" size={Layout.iconSm} color={accent} />
          </View>
        )}
        <View style={styles.medText}>
          <Text style={[styles.medName, { color: theme.onSurface }]}>{med.name}</Text>
          <Text style={[styles.medDose, { color: theme.onSurfaceVariant }]}>
            {med.dosage ? `${med.dosage} ${med.form}` : med.form}
          </Text>
        </View>
        <View style={[styles.timePill, { backgroundColor: theme.primaryContainer }]}>
          <MaterialCommunityIcons name="clock-outline" size={Layout.iconXs} color={theme.onPrimaryContainer} />
          <Text style={[styles.timePillText, { color: theme.onPrimaryContainer }]}>
            {formatTimeLabel(hour, minute, t)}
          </Text>
        </View>
      </View>

      <View style={styles.chipRow}>
        <Pill bg={statusCfg.bg} color={statusCfg.color} icon={statusCfg.icon} label={statusLabel} />
        {doseCount > 1 ? (
          <Pill
            bg={theme.surfaceVariant}
            color={theme.onSurfaceVariant}
            icon="repeat"
            label={`${doseCount}×`}
          />
        ) : null}
        {relation && relation.key !== 'none' ? (
          <Pill bg={theme.surfaceVariant} color={theme.onSurfaceVariant} icon="food" label={t(`relation.${relation.key}`)} />
        ) : null}
        {profile && profile.id !== DEFAULT_PROFILE_ID ? (
          <Pill
            bg={theme.surfaceVariant}
            color={theme.onSurfaceVariant}
            label={profile.name}
          />
        ) : null}
      </View>

      {lowStock ? (
        <View style={[styles.stockRow, { backgroundColor: theme.errorContainer }]}>
          <MaterialCommunityIcons name="alert-outline" size={Layout.iconSm} color={theme.onErrorContainer} />
          <Text style={[styles.stockText, { color: theme.onErrorContainer }]}>
            {med.stockCount === 0 ? t('home.stockEmpty') : t('home.stockLow', { count: med.stockCount })}
          </Text>
        </View>
      ) : null}

      <View style={[styles.cardActions, { borderTopColor: theme.border }]}>
        <Pressable
          onPress={onEdit}
          style={({ pressed }) => [
            styles.cardActionBtn,
            { backgroundColor: theme.surfaceVariant, opacity: pressed ? 0.78 : 1 },
          ]}
          accessibilityRole="button"
          accessibilityLabel={`${t('home.editMed')} ${med.name}`}
          hitSlop={4}
        >
          <MaterialCommunityIcons name="pencil-outline" size={Layout.iconXs} color={theme.primary} />
          <Text style={[styles.cardActionText, { color: theme.primary }]}>{t('home.editMed')}</Text>
        </Pressable>

        <Pressable
          onPress={onDelete}
          style={({ pressed }) => [
            styles.cardActionBtn,
            { backgroundColor: theme.errorContainer, opacity: pressed ? 0.78 : 1 },
          ]}
          accessibilityRole="button"
          accessibilityLabel={`${t('home.deleteMed')} ${med.name}`}
          hitSlop={4}
        >
          <MaterialCommunityIcons name="trash-can-outline" size={Layout.iconXs} color={theme.onErrorContainer} />
          <Text style={[styles.cardActionText, { color: theme.onErrorContainer }]}>{t('home.deleteMed')}</Text>
        </Pressable>
      </View>
    </Panel>
  );
}

export default function HomeScreen() {
  const navigation = useNavigation();
  const { theme } = useTheme();
  const { t, lang } = useI18n();
  const [medications, setMedications] = useState([]);
  const [profiles, setProfiles] = useState([]);
  const [activeProfileId, setActiveProfileId] = useState(ALL_PROFILES);
  const [refreshing, setRefreshing] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [currentHour, setCurrentHour] = useState(() => new Date().getHours());

  React.useEffect(() => {
    const id = setInterval(() => {
      const h = new Date().getHours();
      setCurrentHour((prev) => (prev === h ? prev : h));
    }, 60000);
    return () => clearInterval(id);
  }, []);

  const load = useCallback(async () => {
    const [meds, list] = await Promise.all([getTodayMeds(), getProfiles()]);
    setMedications(meds);
    setProfiles(list);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const handleDeleteMedication = useCallback(
    (med) => {
      const doDelete = async () => {
        await cancelReminders(med.notificationIds || []);
        if (med.imageUri) deleteMediaFile(med.imageUri);
        await deleteMedication(med.id);
        await load();
      };
      if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.confirm === 'function') {
        if (window.confirm(`${t('home.deleteConfirmTitle', { name: med.name })}\n${t('home.deleteConfirmBody')}`)) {
          doDelete();
        }
        return;
      }
      Alert.alert(
        t('home.deleteConfirmTitle', { name: med.name }),
        t('home.deleteConfirmBody'),
        [
          { text: t('alarm.cancel'), style: 'cancel' },
          {
            text: t('home.deleteMed'),
            style: 'destructive',
            onPress: doDelete,
          },
        ]
      );
    },
    [load, t]
  );

  const visibleMedications =
    activeProfileId === ALL_PROFILES
      ? medications
      : medications.filter((med) => (med.profileId || DEFAULT_PROFILE_ID) === activeProfileId);

  const visibleSlots = visibleMedications
    .flatMap((med) => {
      const times = getMedicationDoseTimes(med);
      return times.map((time) => ({
        key: `${med.id}__${time}`,
        med,
        doseTime: time,
        doseStatus: getDoseStatus(med, time),
        doseCount: times.length,
      }));
    })
    .sort((a, b) => parseTimeToMinutes(a.doseTime) - parseTimeToMinutes(b.doseTime));

  const total = visibleSlots.length;
  const takenCount = visibleSlots.filter((slot) => slot.doseStatus === 'taken').length;
  const progressPct = total > 0 ? Math.round((takenCount / total) * 100) : 0;

  const skyPhase = getSkyPhase(currentHour);
  const heroBgColor = getSkyHeroColor(skyPhase, theme.primary);
  const greetingKey =
    currentHour < 12
      ? 'home.greetingMorning'
      : currentHour < 18
        ? 'home.greetingAfternoon'
        : 'home.greetingEvening';

  const activeProfile =
    activeProfileId !== ALL_PROFILES
      ? profiles.find((p) => p.id === activeProfileId)
      : profiles.find((p) => p.isDefault) || profiles[0];

  const nowMins = new Date().getHours() * 60 + new Date().getMinutes();
  const pendingSlots = visibleSlots.filter((slot) => slot.doseStatus !== 'taken');
  const nextSlot =
    pendingSlots.find((slot) => parseTimeToMinutes(slot.doseTime) >= nowMins) ||
    pendingSlots[0] ||
    null;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: theme.onBackground }]} numberOfLines={1} adjustsFontSizeToFit>
              {t('home.title')}
            </Text>
            <Text style={[styles.date, { color: theme.onSurfaceVariant }]} numberOfLines={1}>
              {todayLabel(lang)}
            </Text>
          </View>
          <Pressable
            style={({ pressed }) => [
              styles.aiPillBtn,
              {
                backgroundColor: theme.primary,
                opacity: pressed ? 0.88 : 1,
              },
            ]}
            onPress={() => navigation.navigate('Assistant')}
            accessibilityRole="button"
            accessibilityLabel={t('assistant.title')}
            hitSlop={4}
          >
            <MaterialCommunityIcons name="robot-happy-outline" size={20} color={theme.onPrimary} />
            <Text style={[styles.aiPillLabel, { color: theme.onPrimary }]} numberOfLines={1}>
              {t('home.aiShortLabel')}
            </Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.gear,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
            onPress={() => setGuideOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('guide.openButton')}
            hitSlop={6}
          >
            <MaterialCommunityIcons name="help-circle-outline" size={22} color={theme.primary} />
          </Pressable>
          <Pressable
            style={({ pressed }) => [
              styles.gear,
              {
                backgroundColor: theme.surface,
                borderColor: theme.border,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
            onPress={() => navigation.navigate('Settings')}
            accessibilityRole="button"
            accessibilityLabel={t('settings.title')}
            hitSlop={6}
          >
            <MaterialCommunityIcons name="cog" size={22} color={theme.primary} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.primary}
            colors={[theme.primary]}
          />
        }
      >
        {/* Hero Summary — dynamic sky-animated progress card */}
        <View style={[styles.heroCard, { backgroundColor: heroBgColor }]}>
          <SkyHeroBackdrop phase={skyPhase} />

          <View style={styles.heroTopRow}>
            <View style={styles.summaryText}>
              <Text style={[styles.heroGreeting, { color: theme.onPrimary }]}>
                {t(greetingKey)}
                {activeProfile?.name ? `، ${activeProfile.name}` : ''}
              </Text>
              <Text style={[styles.heroCount, { color: theme.onPrimary }]}>
                {takenCount} {t('home.of')} {total}
              </Text>
            </View>
            <View style={styles.heroPctBadge}>
              <Text style={[styles.heroPctText, { color: theme.onPrimary }]}>{progressPct}%</Text>
            </View>
          </View>

          <View style={styles.heroBarTrack}>
            <View
              style={[
                styles.heroBarFill,
                {
                  width: `${progressPct}%`,
                  backgroundColor: theme.onPrimary,
                },
              ]}
            />
          </View>

          {nextSlot ? (
            <View style={styles.heroNextPill}>
              <MaterialCommunityIcons name="clock-outline" size={15} color={theme.onPrimary} />
              <Text style={[styles.heroNextText, { color: theme.onPrimary }]} numberOfLines={1}>
                {(() => {
                  const { hour, minute } = parseTimeParts(nextSlot.doseTime);
                  return t('home.nextDose', {
                    name: nextSlot.med.name,
                    time: formatTimeLabel(hour, minute, t),
                  });
                })()}
              </Text>
            </View>
          ) : (
            <Text style={[styles.heroSubtext, { color: theme.onPrimary }]}>
              {t('home.summarySubtitle')}
            </Text>
          )}
        </View>

        {profiles.length > 1 ? (
          <View style={styles.filterWrap}>
            <Pressable
              onPress={() => setActiveProfileId(ALL_PROFILES)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: activeProfileId === ALL_PROFILES ? theme.primaryContainer : theme.surface,
                  borderColor: activeProfileId === ALL_PROFILES ? theme.primary : theme.outlineVariant,
                },
              ]}
              accessibilityRole="radio"
              accessibilityState={{ selected: activeProfileId === ALL_PROFILES }}
            >
              <Text
                style={[
                  styles.filterChipLabel,
                  {
                    color:
                      activeProfileId === ALL_PROFILES ? theme.onPrimaryContainer : theme.onSurfaceVariant,
                  },
                ]}
              >
                {t('profile.all')}
              </Text>
            </Pressable>
            {profiles.map((item) => {
              const selected = activeProfileId === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => setActiveProfileId(item.id)}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: selected ? theme.primaryContainer : theme.surface,
                      borderColor: selected ? theme.primary : theme.outlineVariant,
                    },
                  ]}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                >
                  <View style={[styles.filterDot, { backgroundColor: Colors.medAccents[item.color] || theme.primary }]} />
                  <Text
                    style={[
                      styles.filterChipLabel,
                      { color: selected ? theme.onPrimaryContainer : theme.onSurfaceVariant },
                    ]}
                  >
                    {item.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        {total === 0 ? (
          <Panel tone="surface" style={styles.emptyPanel}>
            <View style={[styles.emptyIconCircle, { backgroundColor: theme.primaryContainer }]}>
              <MaterialCommunityIcons name="pill" size={Layout.iconXl} color={theme.onPrimaryContainer} />
            </View>
            <Text style={[styles.emptyTitle, { color: theme.onSurface }]}>{t('home.emptyTitle')}</Text>
            <Text style={[styles.emptySubtitle, { color: theme.onSurfaceVariant }]}>{t('home.emptySubtitle')}</Text>
          </Panel>
        ) : (
          visibleSlots.map((slot, index) => {
            const showHeader =
              index === 0 || visibleSlots[index - 1].doseTime !== slot.doseTime;
            const { hour, minute } = parseTimeParts(slot.doseTime);
            return (
              <View key={slot.key}>
                {showHeader ? (
                  <View style={styles.timeHeader}>
                    <MaterialCommunityIcons name="clock-outline" size={Layout.iconXs} color={theme.onSurfaceVariant} />
                    <Text style={[styles.timeHeaderText, { color: theme.onSurfaceVariant }]}>
                      {formatTimeLabel(hour, minute, t)}
                    </Text>
                    <View style={[styles.timeRule, { backgroundColor: theme.border }]} />
                  </View>
                ) : null}
                <MedCard
                  med={slot.med}
                  doseTime={slot.doseTime}
                  doseStatus={slot.doseStatus}
                  doseCount={slot.doseCount}
                  profile={profiles.find((item) => item.id === (slot.med.profileId || DEFAULT_PROFILE_ID))}
                  onEdit={() => navigation.navigate('AddMedication', { medication: slot.med })}
                  onDelete={() => handleDeleteMedication(slot.med)}
                />
              </View>
            );
          })
        )}
      </ScrollView>

      {/* FAB — soft floating add button */}
      <Pressable
        style={({ pressed }) => [
          styles.fab,
          { backgroundColor: pressed ? theme.primaryContainer : theme.primary, opacity: pressed ? 0.92 : 1 },
        ]}
        onPress={() => navigation.navigate('AddMedication')}
        accessibilityRole="button"
        accessibilityLabel={t('home.addMed')}
        accessibilityHint={t('home.addMedHint')}
      >
        <MaterialCommunityIcons name="plus" size={28} color={theme.onPrimary} />
      </Pressable>
      <AppGuideModal visible={guideOpen} onClose={() => setGuideOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  header: {
    paddingHorizontal: Layout.md,
    paddingTop: Layout.md,
    paddingBottom: Layout.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.md,
  },
  headerText: { flex: 1 },
  title: { fontSize: Layout.fontXl, fontWeight: '700' },
  date: { fontSize: Layout.fontSm, marginTop: 2 },
  gear: {
    width: 42,
    height: 42,
    borderRadius: Layout.radiusFull,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...Layout.elevation1,
  },
  aiPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 42,
    paddingHorizontal: 14,
    borderRadius: Layout.radiusFull,
    ...Layout.elevation1,
  },
  aiPillLabel: {
    fontSize: Layout.fontXs,
    fontWeight: '700',
  },
  list: { flex: 1 },
  listContent: { padding: Layout.md, paddingBottom: 120 },
  heroCard: {
    borderRadius: 24,
    padding: Layout.lg,
    marginBottom: Layout.md,
    overflow: 'hidden',
    ...Layout.elevation2,
  },
  heroDecorCircleA: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: 'rgba(255,255,255,0.10)',
    top: -40,
    left: -30,
  },
  heroDecorCircleB: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: 'rgba(255,255,255,0.08)',
    bottom: -30,
    right: -18,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Layout.md,
    marginBottom: Layout.md,
  },
  heroGreeting: {
    fontSize: Layout.fontSm,
    fontWeight: '600',
    opacity: 0.92,
  },
  heroCount: {
    fontSize: 30,
    fontWeight: '800',
    marginTop: 2,
  },
  heroPctBadge: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Layout.radiusFull,
    backgroundColor: 'rgba(255,255,255,0.20)',
  },
  heroPctText: {
    fontSize: Layout.fontMd,
    fontWeight: '800',
  },
  heroBarTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.25)',
    overflow: 'hidden',
    marginBottom: Layout.sm,
  },
  heroBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  heroNextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Layout.radiusFull,
    backgroundColor: 'rgba(255,255,255,0.18)',
    marginTop: 2,
  },
  heroNextText: {
    fontSize: Layout.fontXs,
    fontWeight: '700',
  },
  heroSubtext: {
    fontSize: Layout.fontXs,
    opacity: 0.9,
    marginTop: 2,
  },
  summaryCard: { marginBottom: Layout.md },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.md,
    marginBottom: Layout.md,
  },
  summaryText: { flex: 1 },
  summaryCount: { fontSize: Layout.fontXl, fontWeight: '700' },
  summarySubtitle: { fontSize: Layout.fontXs, marginTop: 2 },
  progressRow: { flexDirection: 'row', gap: 6 },

  filterWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Layout.sm,
    marginBottom: Layout.md,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.xs,
    paddingHorizontal: Layout.md,
    paddingVertical: Layout.sm,
    borderRadius: Layout.radiusFull,
    borderWidth: 1,
  },
  filterChipLabel: { fontSize: Layout.fontSm, fontWeight: '600' },
  filterDot: { width: 8, height: 8, borderRadius: Layout.radiusFull },
  progressBlock: {
    flex: 1,
    height: 10,
    borderRadius: 5,
  },
  timeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.xs,
    marginTop: Layout.md,
    marginBottom: Layout.sm,
    paddingHorizontal: Layout.xs,
  },
  timeHeaderText: { fontSize: Layout.fontSm, fontWeight: '700' },
  timeRule: { flex: 1, height: 1, borderRadius: 1 },
  medCard: { marginBottom: Layout.sm },
  medRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.sm,
    marginBottom: Layout.sm,
  },
  accentBar: { width: 4, height: 36, borderRadius: 2 },
  medThumb: {
    width: 40,
    height: 40,
    borderRadius: Layout.radiusSm,
  },
  medThumbFallback: {
    width: 40,
    height: 40,
    borderRadius: Layout.radiusSm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  medText: { flex: 1 },
  medName: { fontSize: Layout.fontMd, fontWeight: '700' },
  medDose: { fontSize: Layout.fontSm, marginTop: 2 },
  timePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: Layout.radiusFull,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  timePillText: { fontSize: Layout.fontXs, fontWeight: '700' },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Layout.xs,
    marginBottom: Layout.sm,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: Layout.radiusFull,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  pillText: { fontSize: Layout.fontXxs, fontWeight: '600' },
  stockRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.xs,
    borderRadius: 12,
    padding: Layout.sm,
    paddingHorizontal: Layout.sm + 2,
    marginBottom: Layout.sm,
  },
  stockText: { flex: 1, fontSize: Layout.fontXs, fontWeight: '600' },
  cardActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.sm,
    paddingTop: Layout.sm,
    borderTopWidth: 1,
  },
  cardActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    borderRadius: 12,
  },
  cardActionText: { fontSize: Layout.fontXs, fontWeight: '700' },
  emptyPanel: { alignItems: 'center', paddingVertical: Layout.xl, marginTop: Layout.sm },
  emptyIconCircle: {
    width: 88,
    height: 88,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Layout.md,
  },
  emptyTitle: { fontSize: Layout.fontLg, fontWeight: '700', textAlign: 'center', marginBottom: Layout.sm },
  emptySubtitle: { fontSize: Layout.fontSm, textAlign: 'center', lineHeight: 20 },
  fab: {
    position: 'absolute',
    right: Layout.md,
    bottom: Layout.lg,
    width: 56,
    height: 56,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
    ...Layout.elevation2,
  },
});