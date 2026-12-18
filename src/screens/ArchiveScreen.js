import React, { useCallback, useState } from 'react';
import {
  Alert,
  Image,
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
import * as ImagePicker from 'expo-image-picker';
import Screen from '../components/Screen';
import Card from '../components/Card';
import EmptyState from '../components/EmptyState';
import AppButton from '../components/AppButton';
import { useTheme } from '../context/ThemeContext';
import { useI18n } from '../i18n';
import { Colors } from '../constants/Colors';
import { Layout } from '../constants/Layout';
import { createLabTest, DEFAULT_PROFILE_ID, LAB_CATEGORIES } from '../types';
import { deleteLabTest, getLabTests, getProfiles, saveLabTest } from '../services/StorageService';
import { deleteMediaFile, persistPickedImage } from '../services/MediaService';

export default function ArchiveScreen() {
  const { theme } = useTheme();
  const { t } = useI18n();

  const [profiles, setProfiles] = useState([]);
  const [selectedProfileId, setSelectedProfileId] = useState(DEFAULT_PROFILE_ID);
  const [tests, setTests] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [viewerState, setViewerState] = useState(null); // { uris: string[], index: number }
  const [name, setName] = useState('');
  const [category, setCategory] = useState(LAB_CATEGORIES[0]);
  const [lab, setLab] = useState('');
  const [notes, setNotes] = useState('');
  const [photoUris, setPhotoUris] = useState([]);

  const load = useCallback(async () => {
    const [pList, list] = await Promise.all([getProfiles(), getLabTests()]);
    setProfiles(pList);
    setSelectedProfileId((cur) =>
      pList.some((p) => p.id === cur) ? cur : pList[0]?.id || DEFAULT_PROFILE_ID
    );
    const sorted = [...list].sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
    setTests(sorted);
  }, []);

  const activeProfileId =
    profiles.find((p) => p.id === selectedProfileId)?.id ||
    profiles[0]?.id ||
    DEFAULT_PROFILE_ID;

  const visibleTests = tests.filter(
    (item) => (item.profileId || DEFAULT_PROFILE_ID) === activeProfileId
  );

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function pickPhoto(useCamera) {
    const perm = useCamera
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) return;
    const res = useCamera
      ? await ImagePicker.launchCameraAsync({ quality: 0.75 })
      : await ImagePicker.launchImageLibraryAsync({
          quality: 0.75,
          allowsMultipleSelection: true,
        });
    if (res.canceled || !Array.isArray(res.assets) || res.assets.length === 0) return;

    const newlySaved = [];
    for (const asset of res.assets) {
      if (!asset?.uri) continue;
      const savedUri = await persistPickedImage(asset.uri, asset.fileName);
      if (savedUri) newlySaved.push(savedUri);
    }
    if (newlySaved.length > 0) {
      setPhotoUris((prev) => [...prev, ...newlySaved]);
    }
  }

  function removeDraftPhoto(uri) {
    deleteMediaFile(uri);
    setPhotoUris((prev) => prev.filter((item) => item !== uri));
  }

  async function handleSave() {
    const trimmed = name.trim();
    if (!trimmed) return;
    const entry = createLabTest({
      name: trimmed,
      category,
      lab: lab.trim(),
      notes: notes.trim(),
      attachments: photoUris,
      profileId: activeProfileId,
    });
    await saveLabTest(entry);
    setName('');
    setLab('');
    setNotes('');
    setPhotoUris([]);
    setModalOpen(false);
    await load();
  }

  function handleDelete(item) {
    Alert.alert(t('archive.deleteTitle', { name: item.name }), '', [
      { text: t('alarm.cancel'), style: 'cancel' },
      {
        text: t('home.deleteMed'),
        style: 'destructive',
        onPress: async () => {
          (item.attachments || []).forEach((uri) => deleteMediaFile(uri));
          await deleteLabTest(item.id);
          await load();
        },
      },
    ]);
  }

  return (
    <Screen title={t('archive.title')}>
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

      <AppButton
        variant="primary"
        icon="file-plus-outline"
        label={t('archive.addTest')}
        onPress={() => setModalOpen(true)}
        style={styles.addBtn}
      />

      {visibleTests.length === 0 ? (
        <EmptyState
          icon="archive-outline"
          title={t('archive.emptyTitle')}
          subtitle={t('archive.emptySubtitle')}
        />
      ) : (
        <View style={styles.list}>
          {visibleTests.map((item) => {
            const pages = Array.isArray(item.attachments) ? item.attachments : [];
            const thumb = pages[0] || null;
            return (
              <Card key={item.id} style={styles.testCard}>
                <View style={styles.testRow}>
                  {thumb ? (
                    <Pressable
                      onPress={() => setViewerState({ uris: pages, index: 0 })}
                      style={styles.thumbWrap}
                    >
                      <Image source={{ uri: thumb }} style={styles.thumb} resizeMode="cover" />
                      {pages.length > 1 ? (
                        <View style={[styles.pageCountBadge, { backgroundColor: theme.primary }]}>
                          <Text style={[styles.pageCountText, { color: theme.onPrimary }]}>
                            {pages.length}
                          </Text>
                        </View>
                      ) : null}
                    </Pressable>
                  ) : (
                    <View style={[styles.thumbFallback, { backgroundColor: theme.primaryContainer }]}>
                      <MaterialCommunityIcons name="file-document-outline" size={24} color={theme.primary} />
                    </View>
                  )}
                  <View style={styles.flex}>
                    <Text style={[styles.testName, { color: theme.onSurface }]}>{item.name}</Text>
                    <Text style={[styles.testMeta, { color: theme.onSurfaceVariant }]}>
                      {[item.category, item.lab, item.testedAt].filter(Boolean).join(' • ')}
                    </Text>
                    {item.notes ? (
                      <Text style={[styles.testNotes, { color: theme.onSurfaceVariant }]} numberOfLines={2}>
                        {item.notes}
                      </Text>
                    ) : null}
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

      {/* Add Lab/Scan Modal */}
      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={styles.scrim}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalOpen(false)} />
          <View style={[styles.sheet, { backgroundColor: theme.surface }]}>
            <Text style={[styles.sheetTitle, { color: theme.onSurface }]}>{t('archive.addTest')}</Text>
            <ScrollView showsVerticalScrollIndicator={false}>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder={t('archive.namePlaceholder')}
                placeholderTextColor={theme.onSurfaceVariant}
                style={[styles.input, { color: theme.onSurface, borderColor: theme.outlineVariant, backgroundColor: theme.background }]}
              />

              <View style={styles.chipWrap}>
                {LAB_CATEGORIES.map((cat) => {
                  const sel = category === cat;
                  return (
                    <Pressable
                      key={cat}
                      onPress={() => setCategory(cat)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: sel ? theme.primaryContainer : theme.background,
                          borderColor: sel ? theme.primary : theme.outlineVariant,
                        },
                      ]}
                    >
                      <Text style={[styles.chipText, { color: sel ? theme.onPrimaryContainer : theme.onSurface }]}>
                        {cat}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                value={lab}
                onChangeText={setLab}
                placeholder={t('archive.labPlaceholder')}
                placeholderTextColor={theme.onSurfaceVariant}
                style={[styles.input, { color: theme.onSurface, borderColor: theme.outlineVariant, backgroundColor: theme.background }]}
              />
              <TextInput
                value={notes}
                onChangeText={setNotes}
                placeholder={t('vitals.notesPlaceholder')}
                placeholderTextColor={theme.onSurfaceVariant}
                style={[styles.input, { color: theme.onSurface, borderColor: theme.outlineVariant, backgroundColor: theme.background }]}
              />

              {photoUris.length > 0 ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.draftStrip}
                >
                  {photoUris.map((uri, idx) => (
                    <View key={`${uri}-${idx}`} style={styles.draftThumbWrap}>
                      <Image source={{ uri }} style={styles.draftThumb} resizeMode="cover" />
                      <Pressable
                        onPress={() => removeDraftPhoto(uri)}
                        style={[styles.draftRemoveBtn, { backgroundColor: theme.error }]}
                        hitSlop={6}
                      >
                        <MaterialCommunityIcons name="close" size={14} color={theme.onError} />
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              ) : null}

              <View style={styles.rowBtns}>
                <AppButton
                  variant="secondary"
                  small
                  icon="camera-outline"
                  label={t('photo.takePhoto')}
                  onPress={() => pickPhoto(true)}
                  style={styles.flex}
                />
                <AppButton
                  variant="secondary"
                  small
                  icon="image-multiple-outline"
                  label={t('photo.chooseFromGallery')}
                  onPress={() => pickPhoto(false)}
                  style={styles.flex}
                />
              </View>

              <View style={[styles.rowBtns, { marginTop: Layout.md }]}>
                <AppButton variant="primary" label={t('add.done')} onPress={handleSave} style={styles.flex} />
                <AppButton variant="neutral" label={t('alarm.cancel')} onPress={() => setModalOpen(false)} style={styles.flex} />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Full-screen multi-page image viewer */}
      <Modal
        visible={Boolean(viewerState)}
        transparent
        animationType="fade"
        onRequestClose={() => setViewerState(null)}
      >
        <View style={styles.viewerScrim}>
          <Pressable style={styles.viewerClose} onPress={() => setViewerState(null)} hitSlop={10}>
            <MaterialCommunityIcons name="close-circle" size={34} color="#FFFFFF" />
          </Pressable>
          {viewerState && viewerState.uris[viewerState.index] ? (
            <>
              <Image
                source={{ uri: viewerState.uris[viewerState.index] }}
                style={styles.viewerImg}
                resizeMode="contain"
              />
              {viewerState.uris.length > 1 ? (
                <View style={styles.viewerNav}>
                  <Pressable
                    onPress={() =>
                      setViewerState((s) =>
                        s && s.index > 0 ? { ...s, index: s.index - 1 } : s
                      )
                    }
                    disabled={viewerState.index === 0}
                    style={[
                      styles.viewerNavBtn,
                      { opacity: viewerState.index === 0 ? 0.35 : 1 },
                    ]}
                  >
                    <MaterialCommunityIcons name="chevron-right" size={28} color="#FFFFFF" />
                  </Pressable>
                  <Text style={styles.viewerCounter}>
                    {viewerState.index + 1} / {viewerState.uris.length}
                  </Text>
                  <Pressable
                    onPress={() =>
                      setViewerState((s) =>
                        s && s.index < s.uris.length - 1 ? { ...s, index: s.index + 1 } : s
                      )
                    }
                    disabled={viewerState.index === viewerState.uris.length - 1}
                    style={[
                      styles.viewerNavBtn,
                      { opacity: viewerState.index === viewerState.uris.length - 1 ? 0.35 : 1 },
                    ]}
                  >
                    <MaterialCommunityIcons name="chevron-left" size={28} color="#FFFFFF" />
                  </Pressable>
                </View>
              ) : null}
            </>
          ) : null}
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
  addBtn: { marginBottom: Layout.md },
  list: { gap: Layout.sm, paddingBottom: Layout.xl },
  testCard: { padding: Layout.md },
  testRow: { flexDirection: 'row', alignItems: 'center', gap: Layout.sm },
  thumbWrap: { position: 'relative' },
  thumb: { width: 54, height: 54, borderRadius: Layout.radiusSm },
  pageCountBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pageCountText: { fontSize: 11, fontWeight: '800' },
  thumbFallback: { width: 54, height: 54, borderRadius: Layout.radiusSm, alignItems: 'center', justifyContent: 'center' },
  testName: { fontSize: Layout.fontMd, fontWeight: '700' },
  testMeta: { fontSize: Layout.fontXs, marginTop: 2 },
  testNotes: { fontSize: Layout.fontXs, marginTop: 3 },
  scrim: { flex: 1, backgroundColor: 'rgba(15,23,42,0.5)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: Layout.lg, maxHeight: '85%' },
  sheetTitle: { fontSize: Layout.fontLg, fontWeight: '700', marginBottom: Layout.md },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Layout.xs, marginBottom: Layout.sm },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: Layout.radiusFull, borderWidth: 1 },
  chipText: { fontSize: Layout.fontXs, fontWeight: '600' },
  input: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: Layout.md,
    fontSize: Layout.fontSm,
    marginBottom: Layout.sm,
  },
  draftStrip: { flexDirection: 'row', gap: Layout.sm, paddingVertical: Layout.xs, marginBottom: Layout.sm },
  draftThumbWrap: { position: 'relative' },
  draftThumb: { width: 84, height: 84, borderRadius: 12 },
  draftRemoveBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBtns: { flexDirection: 'row', gap: Layout.sm },
  viewerScrim: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', justifyContent: 'center', alignItems: 'center' },
  viewerClose: { position: 'absolute', top: 48, right: 20, zIndex: 10 },
  viewerImg: { width: '94%', height: '76%' },
  viewerNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 24,
    marginTop: 16,
  },
  viewerNavBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerCounter: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
});
