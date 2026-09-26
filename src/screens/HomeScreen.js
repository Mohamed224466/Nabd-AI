import React, { useCallback, useEffect, useState } from 'react';
import { Image, Pressable, RefreshControl, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Notifications from '../services/SafeNotifications';
import { useTheme } from '../context/ThemeContext';
import { useI18n, formatTimeLabel } from '../i18n';
import { Colors } from '../constants/Colors';
import { Layout } from '../constants/Layout';
import Panel from '../components/Panel';
import AppButton from '../components/AppButton';
import { getMedicationById, getProfiles, getTodayMeds } from '../services/StorageService';
import { FOOD_RELATIONS, parseTimeParts } from '../types';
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

function MedCard({ med, profile, onTest }) {
  const { theme } = useTheme();
  const { t } = useI18n();
  const { hour, minute } = parseTimeParts(med.doseTime);
  const accent = Colors.medAccents[med.color] || theme.primary;
  const statusLabel = t(`status.${med.status}`) || t('status.active');
  const isTaken = med.status === 'taken';
  const isSnoozed = med.status === 'snoozed';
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

      <AppButton
        variant="secondary"
        small
        icon="alarm"
        label={t('home.testAlarm')}
        onPress={onTest}
        style={styles.testButton}
        accessibilityLabel={`${t('home.testAlarm')} ${med.name}`}
      />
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

  useEffect(() => {
    let sub = null;
    try {
      sub = Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data || {};
        if (data.type === 'medication-reminder' && data.medicationId) {
          getMedicationById(data.medicationId).then((med) => {
            if (med) navigation.navigate('Alarm', { medication: med });
          });
        }
      });
    } catch (error) {
      console.warn('[HomeScreen] addNotificationResponseReceivedListener unavailable', error);
    }
    return () => {
      if (sub) sub.remove();
    };
  }, [navigation]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }, [load]);

  const visibleMedications =
    activeProfileId === ALL_PROFILES
      ? medications
      : medications.filter((med) => (med.profileId || DEFAULT_PROFILE_ID) === activeProfileId);
  const total = visibleMedications.length;
  const takenCount = visibleMedications.filter((med) => med.status === 'taken').length;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: theme.background }]} edges={['top']}>
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <View style={styles.headerText}>
            <Text style={[styles.title, { color: theme.onBackground }]}>{t('home.title')}</Text>
            <Text style={[styles.date, { color: theme.onSurfaceVariant }]}>{todayLabel(lang)}</Text>
          </View>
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
        {/* Summary — today's progress card */}
        <Panel tone="surface" style={styles.summaryCard}>
          <View style={styles.summaryRow}>
            <View style={styles.summaryText}>
              <Text style={[styles.summaryCount, { color: theme.primary }]}>
                {takenCount} {t('home.of')} {total}
              </Text>
              <Text style={[styles.summarySubtitle, { color: theme.onSurfaceVariant }]}>
                {t('home.summarySubtitle')}
              </Text>
            </View>
          </View>
          {total > 0 ? (
            <View style={styles.progressRow}>
              {visibleMedications.map((med) => (
                <View
                  key={med.id}
                  style={[
                    styles.progressBlock,
                    {
                      backgroundColor: med.status === 'taken' ? theme.success : theme.surfaceVariant,
                    },
                  ]}
                />
              ))}
            </View>
          ) : null}
        </Panel>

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
          visibleMedications.map((med, index) => {
            const showHeader =
              index === 0 || visibleMedications[index - 1].doseTime !== med.doseTime;
            const { hour, minute } = parseTimeParts(med.doseTime);
            return (
              <View key={med.id}>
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
                  med={med}
                  profile={profiles.find((item) => item.id === (med.profileId || DEFAULT_PROFILE_ID))}
                  onTest={() => navigation.navigate('Alarm', { medication: med })}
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
    width: 44,
    height: 44,
    borderRadius: Layout.radiusFull,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    ...Layout.elevation1,
  },
  list: { flex: 1 },
  listContent: { padding: Layout.md, paddingBottom: 120 },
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
  testButton: { marginTop: 4 },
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