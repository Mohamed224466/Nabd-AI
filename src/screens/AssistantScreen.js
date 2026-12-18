import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
} from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../context/ThemeContext';
import { useI18n, formatTimeLabel } from '../i18n';
import { Layout } from '../constants/Layout';
import Panel from '../components/Panel';
import AppButton from '../components/AppButton';
import {
  clearChatHistory,
  getAiDialect,
  getChatHistory,
  getGeminiApiKey,
  getProfiles,
  saveChatHistory,
  setAiDialect,
  setGeminiApiKey,
} from '../services/StorageService';
import {
  confirmAssistantActions,
  describePendingAction,
  sendAssistantMessage,
} from '../services/AiAssistantService';
import { splitIntoSpeechChunks, synthesizeNeuralChunk } from '../services/SpeechTtsService';
import { persistPickedImage } from '../services/MediaService';
import { DEFAULT_PROFILE_ID, getMedicationDoseTimes, parseTimeParts } from '../types';

const GEMINI_KEY_URL = 'https://aistudio.google.com/apikey';

const DIALECTS = [
  { key: 'egyptian', labelKey: 'assistant.dialectEgyptian' },
  { key: 'gulf', labelKey: 'assistant.dialectGulf' },
  { key: 'levantine', labelKey: 'assistant.dialectLevantine' },
  { key: 'msa', labelKey: 'assistant.dialectMsa' },
];

export default function AssistantScreen() {
  const navigation = useNavigation();
  const { theme } = useTheme();
  const { t, lang } = useI18n();

  const [apiKey, setApiKeyState] = useState('');
  const [keyDraft, setKeyDraft] = useState('');
  const [dialect, setDialectState] = useState('egyptian');
  const [profiles, setProfiles] = useState([]);
  const [activeProfileId, setActiveProfileId] = useState(DEFAULT_PROFILE_ID);
  const [showKeyPanel, setShowKeyPanel] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [speakingId, setSpeakingId] = useState(null);
  const [input, setInput] = useState('');
  const [attachedImages, setAttachedImages] = useState([]);
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [recording, setRecording] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [messages, setMessages] = useState([
    {
      id: 'welcome',
      role: 'assistant',
      text: t('assistant.welcome'),
      actionSummaries: [],
    },
  ]);

  const scrollRef = useRef(null);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const ttsPlayer = useAudioPlayer(null);
  const { didJustFinish: ttsFinished } = useAudioPlayerStatus(ttsPlayer);
  const speakReqIdRef = useRef(0);
  const webAudioRef = useRef(null);
  const speechQueueRef = useRef({
    reqId: 0,
    chunks: [],
    index: 0,
    nextPromise: null,
  });

  async function playQueueChunk(reqId) {
    const q = speechQueueRef.current;
    if (speakReqIdRef.current !== reqId || q.reqId !== reqId) return;
    if (q.index >= q.chunks.length) {
      setSpeakingId(null);
      return;
    }

    const currentPromise =
      q.nextPromise || synthesizeNeuralChunk(q.chunks[q.index], { dialect, lang });
    q.nextPromise = null;

    // Only prefetch the next chunk on native (Edge TTS has no 3-RPM cap;
    // on Web Gemini TTS has a strict free-tier RPM limit, so avoid parallel calls).
    const nextIdx = q.index + 1;
    if (Platform.OS !== 'web' && nextIdx < q.chunks.length) {
      q.nextPromise = synthesizeNeuralChunk(q.chunks[nextIdx], { dialect, lang });
    }

    const result = await currentPromise;
    if (speakReqIdRef.current !== reqId || q.reqId !== reqId) return;

    const audioUri = result?.uri || null;
    if (!audioUri) {
      if (result?.error === 'missing_key') {
        setShowKeyPanel(true);
        setErrorMsg(t('assistant.missingKey'));
        setSpeakingId(null);
        return;
      }
      if (result?.error === 'rate_limit') {
        setErrorMsg(t('assistant.rateLimitError'));
        setSpeakingId(null);
        return;
      }
      if (result?.error === 'invalid_key') {
        setErrorMsg(t('assistant.invalidKey'));
        setSpeakingId(null);
        return;
      }
      q.index += 1;
      if (q.index < q.chunks.length) {
        playQueueChunk(reqId);
      } else {
        setSpeakingId(null);
      }
      return;
    }

    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.Audio === 'function') {
        const audio = webAudioRef.current || new window.Audio();
        webAudioRef.current = audio;
        audio.muted = false;
        audio.src = audioUri;
        q.index += 1;
        audio.onended = () => {
          if (audioUri.startsWith('blob:')) {
            try {
              URL.revokeObjectURL(audioUri);
            } catch {
              // ignore
            }
          }
          if (speechQueueRef.current.reqId === reqId && speechQueueRef.current.index < speechQueueRef.current.chunks.length) {
            playQueueChunk(reqId);
          } else if (speechQueueRef.current.reqId === reqId) {
            setSpeakingId(null);
          }
        };
        audio.onerror = () => {
          if (speechQueueRef.current.reqId === reqId) setSpeakingId(null);
        };
        await audio.play();
        return;
      }

      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      try {
        ttsPlayer.pause();
      } catch {
        // ignore
      }
      ttsPlayer.replace({ uri: audioUri });
      try {
        await ttsPlayer.seekTo(0);
      } catch {
        // ignore if seek not needed on fresh source
      }
      q.index += 1;
      ttsPlayer.play();
    } catch (err) {
      console.warn('[Assistant] Neural TTS playback failed', err);
      setSpeakingId(null);
    }
  }

  useEffect(() => {
    if (!ttsFinished) return;
    const q = speechQueueRef.current;
    if (q.reqId === speakReqIdRef.current && q.index < q.chunks.length) {
      playQueueChunk(q.reqId);
    } else {
      setSpeakingId(null);
    }
  }, [ttsFinished]);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    });
    return () => sub.remove();
  }, []);

  function stopAllSpeech() {
    speakReqIdRef.current += 1;
    speechQueueRef.current = { reqId: speakReqIdRef.current, chunks: [], index: 0, nextPromise: null };
    if (webAudioRef.current) {
      try {
        webAudioRef.current.pause();
        webAudioRef.current.src = '';
      } catch {
        // ignore
      }
      webAudioRef.current = null;
    }
    try {
      ttsPlayer.pause();
    } catch {
      // ignore if idle
    }
    setSpeakingId(null);
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([getGeminiApiKey(), getChatHistory(), getAiDialect(), getProfiles()]).then(
      ([savedKey, savedHistory, savedDialect, pList]) => {
        if (cancelled) return;
        setApiKeyState(savedKey);
        setKeyDraft(savedKey);
        setDialectState(savedDialect || 'egyptian');
        setProfiles(pList);
        setActiveProfileId(pList[0]?.id || DEFAULT_PROFILE_ID);
        if (!savedKey) setShowKeyPanel(true);
        if (savedHistory.length > 0) {
          setMessages(savedHistory);
        }
      }
    );
    return () => {
      cancelled = true;
      speakReqIdRef.current += 1;
      try {
        ttsPlayer.pause();
        ttsPlayer.remove();
      } catch {
        // ignore cleanup errors
      }
    };
  }, [ttsPlayer]);

  async function handleSelectDialect(next) {
    setDialectState(next);
    await setAiDialect(next);
  }

  async function speakText(msgId, text) {
    if (!text) return;
    if (speakingId === msgId) {
      stopAllSpeech();
      return;
    }
    stopAllSpeech();
    setErrorMsg(null);

    // On Web, unlock a reusable Audio element synchronously inside the user's
    // click gesture so browsers allow playback after the async TTS fetch resolves.
    if (Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.Audio === 'function') {
      try {
        const audio = webAudioRef.current || new window.Audio();
        webAudioRef.current = audio;
        audio.muted = true;
        audio.play().catch(() => {});
      } catch {
        // ignore
      }
    }

    // On Web, keep the message in a single Gemini TTS request to avoid hitting
    // Gemini's 3-RPM free-tier limit with multiple chunks.
    const cleanedFull = String(text || '').replace(/[*_`#]+/g, ' ').replace(/\s+/g, ' ').trim();
    const chunks = Platform.OS === 'web' ? (cleanedFull ? [cleanedFull] : []) : splitIntoSpeechChunks(text);
    if (chunks.length === 0) return;

    const reqId = speakReqIdRef.current;
    speechQueueRef.current = {
      reqId,
      chunks,
      index: 0,
      nextPromise: synthesizeNeuralChunk(chunks[0], { dialect, lang }),
    };
    setSpeakingId(msgId);
    await playQueueChunk(reqId);
  }

  function formatActionSummaries(actionResults = []) {
    return actionResults
      .map((res) => {
        if (!res?.applied) return null;
        const who = profiles.length > 1 && res.profileName ? `[${res.profileName}] ` : '';
        if (res.type === 'add_medication' || res.type === 'update_medication_time') {
          const med = res.medication;
          if (!med) return null;
          const times = getMedicationDoseTimes(med)
            .map((ts) => {
              const { hour, minute } = parseTimeParts(ts);
              return formatTimeLabel(hour, minute, t);
            })
            .join(' • ');
          const key =
            res.type === 'update_medication_time'
              ? 'assistant.actionUpdated'
              : 'assistant.actionAdded';
          return `${who}${t(key, { name: med.name, times })}`;
        }
        if (res.type === 'delete_medication' && res.medication) {
          return `${who}${t('assistant.actionDeleted', { name: res.medication.name })}`;
        }
        if (res.type === 'mark_dose_taken' && res.medication) {
          return `${who}${t('assistant.actionTaken', { name: res.medication.name })}`;
        }
        if (res.type === 'log_vital') {
          return `${who}${t('assistant.actionVital', {
            label: res.vitalLabel,
            value: res.valueText,
          })}`;
        }
        if (res.type === 'add_lab_test' && res.labTest) {
          return `${who}${t('assistant.actionLab', { name: res.labTest.name })}`;
        }
        if (res.type === 'add_doctor_note') {
          return `${who}${t('assistant.actionNote')}`;
        }
        if (res.type === 'delete_vital') {
          return `${who}${t('assistant.actionDeletedVital', { label: res.vitalLabel })}`;
        }
        if (res.type === 'delete_lab_test' && res.labTest) {
          return `${who}${t('assistant.actionDeletedLab', { name: res.labTest.name })}`;
        }
        if (res.type === 'delete_doctor_note') {
          return `${who}${t('assistant.actionDeletedNote')}`;
        }
        if (res.type === 'rename_profile' && res.profile) {
          return t('assistant.actionUpdatedProfile', { name: res.profile.name });
        }
        if (res.type === 'delete_profile' && res.profile) {
          return t('assistant.actionDeletedProfile', { name: res.profile.name });
        }
        if (res.type === 'add_profile' && res.profile) {
          return t('assistant.actionProfile', { name: res.profile.name });
        }
        if (res.type === 'remember_fact' && res.fact) {
          return t('assistant.actionRemembered', { fact: res.fact });
        }
        return null;
      })
      .filter(Boolean);
  }

  function handleClearChat() {
    Alert.alert(t('assistant.clearTitle'), t('assistant.clearBody'), [
      { text: t('alarm.cancel'), style: 'cancel' },
      {
        text: t('home.deleteMed'),
        style: 'destructive',
        onPress: async () => {
          Speech.stop();
          await clearChatHistory();
          setMessages([
            {
              id: 'welcome',
              role: 'assistant',
              text: t('assistant.welcome'),
              actionSummaries: [],
            },
          ]);
        },
      },
    ]);
  }

  async function handleSaveKey() {
    const saved = await setGeminiApiKey(keyDraft);
    setApiKeyState(saved);
    setErrorMsg(null);
    if (saved) setShowKeyPanel(false);
  }

  async function dispatchToAssistant({ text = '', audioUri = null, imageUris = [] }) {
    setErrorMsg(null);
    setSending(true);
    const historySnapshot = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({ role: m.role, text: m.text, imageSummary: m.imageSummary || null }));

    const pendingUserId = `u_${Date.now()}`;
    const hasImages = Array.isArray(imageUris) && imageUris.length > 0;
    if (text || hasImages) {
      setMessages((prev) => [
        ...prev,
        {
          id: pendingUserId,
          role: 'user',
          text: text || t('assistant.photoSent'),
          imageUris: hasImages ? imageUris : [],
        },
      ]);
    }

    try {
      const result = await sendAssistantMessage({
        text,
        audioUri,
        imageUris,
        history: historySnapshot,
        lang,
        activeProfileId,
        t,
      });

      const assistantId = `a_${Date.now()}`;
      const actionSummaries = formatActionSummaries(result.actionResults || []);

      setMessages((prev) => {
        const next = [...prev];
        if (!text && !hasImages && result.transcript) {
          next.push({ id: pendingUserId, role: 'user', text: result.transcript, isVoice: true });
        }
        next.push({
          id: assistantId,
          role: 'assistant',
          text: result.reply || t('assistant.emptyReply'),
          imageSummary: result.imageSummary || null,
          actionSummaries,
          pendingActions: result.pendingActions || [],
          confirmState: result.pendingActions?.length ? 'pending' : null,
        });
        saveChatHistory(next.filter((m) => m.id !== 'welcome'));
        return next;
      });

      if (autoSpeak && result.reply) {
        speakText(assistantId, result.reply);
      }
    } catch (error) {
      if (error.message === 'NO_API_KEY') {
        setShowKeyPanel(true);
        setErrorMsg(t('assistant.missingKey'));
      } else if (error.message === 'INVALID_API_KEY') {
        setShowKeyPanel(true);
        setErrorMsg(t('assistant.invalidKey'));
      } else if (error.message === 'RATE_LIMIT') {
        setErrorMsg(t('assistant.rateLimitError'));
      } else if (error.message === 'NETWORK_ERROR') {
        setErrorMsg(t('assistant.networkError'));
      } else {
        setErrorMsg(`${t('assistant.networkError')} (${error.message})`);
      }
    } finally {
      setSending(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 120);
    }
  }

  async function handleConfirmPending(msgId, pendingList) {
    try {
      const results = await confirmAssistantActions(pendingList, t, activeProfileId);
      const addedSummaries = formatActionSummaries(results);
      setMessages((prev) => {
        const next = prev.map((m) =>
          m.id === msgId
            ? {
                ...m,
                confirmState: 'confirmed',
                actionSummaries: [...(m.actionSummaries || []), ...addedSummaries],
              }
            : m
        );
        saveChatHistory(next.filter((m) => m.id !== 'welcome'));
        return next;
      });
    } catch (error) {
      console.warn('[Assistant] confirm pending failed', error);
    }
  }

  function handleCancelPending(msgId) {
    setMessages((prev) => {
      const next = prev.map((m) => (m.id === msgId ? { ...m, confirmState: 'canceled' } : m));
      saveChatHistory(next.filter((m) => m.id !== 'welcome'));
      return next;
    });
  }

  async function handleSendText() {
    const trimmed = input.trim();
    if ((!trimmed && attachedImages.length === 0) || sending) return;
    const imgs = [...attachedImages];
    setInput('');
    setAttachedImages([]);
    await dispatchToAssistant({ text: trimmed, imageUris: imgs });
  }

  function handlePickPhoto() {
    if (sending || recording) return;
    setPhotoSheetOpen(true);
  }

  async function pickFromSource(useCamera) {
    setPhotoSheetOpen(false);
    try {
      const perm = useCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setErrorMsg(t('photo.permissionDenied'));
        return;
      }
      const res = useCamera
        ? await ImagePicker.launchCameraAsync({ quality: 0.75 })
        : await ImagePicker.launchImageLibraryAsync({
            quality: 0.75,
            allowsMultipleSelection: true,
          });
      if (!res.canceled && Array.isArray(res.assets) && res.assets.length > 0) {
        const persisted = [];
        for (const asset of res.assets) {
          if (!asset?.uri) continue;
          const saved = await persistPickedImage(asset.uri, asset.fileName);
          persisted.push(saved || asset.uri);
        }
        if (persisted.length > 0) {
          setAttachedImages((prev) => [...prev, ...persisted]);
        }
      }
    } catch (error) {
      console.warn('[Assistant] photo pick failed', error);
      setErrorMsg(t('photo.failed'));
    }
  }

  async function handleToggleVoice() {
    if (sending) return;
    setErrorMsg(null);

    if (recording) {
      try {
        await recorder.stop();
        setRecording(false);
        const uri = recorder.uri;
        if (uri) {
          await dispatchToAssistant({ audioUri: uri });
        }
      } catch (error) {
        console.warn('[Assistant] stop recording failed', error);
        setRecording(false);
        setErrorMsg(t('assistant.micError'));
      }
      return;
    }

    try {
      stopAllSpeech();
      const perm = await requestRecordingPermissionsAsync();
      if (!perm.granted) {
        setErrorMsg(t('assistant.micDenied'));
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
    } catch (error) {
      console.warn('[Assistant] start recording failed', error);
      setRecording(false);
      setErrorMsg(t('assistant.micError'));
    }
  }

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: theme.background }]} edges={['top', 'bottom']}>
      {/* Header */}
      <View style={[styles.header, { borderBottomColor: theme.border, backgroundColor: theme.surface }]}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={[styles.iconBtn, { backgroundColor: theme.surfaceVariant }]}
          accessibilityRole="button"
          accessibilityLabel={t('about.close')}
          hitSlop={6}
        >
          <MaterialCommunityIcons name="arrow-right" size={22} color={theme.onSurface} />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={[styles.title, { color: theme.onSurface }]}>{t('assistant.title')}</Text>
          <Text style={[styles.subtitle, { color: theme.onSurfaceVariant }]}>{t('assistant.subtitle')}</Text>
        </View>

        <Pressable
          onPress={() => {
            if (autoSpeak) stopAllSpeech();
            setAutoSpeak((v) => !v);
          }}
          style={[
            styles.iconBtn,
            { backgroundColor: autoSpeak ? theme.primaryContainer : theme.surfaceVariant },
          ]}
          accessibilityRole="switch"
          accessibilityState={{ checked: autoSpeak }}
          accessibilityLabel={t('assistant.autoSpeak')}
          hitSlop={6}
        >
          <MaterialCommunityIcons
            name={autoSpeak ? 'volume-high' : 'volume-off'}
            size={20}
            color={autoSpeak ? theme.primary : theme.onSurfaceVariant}
          />
        </Pressable>

        <Pressable
          onPress={handleClearChat}
          style={[styles.iconBtn, { backgroundColor: theme.surfaceVariant }]}
          accessibilityRole="button"
          accessibilityLabel={t('assistant.clearTitle')}
          hitSlop={6}
        >
          <MaterialCommunityIcons name="trash-can-outline" size={20} color={theme.onSurfaceVariant} />
        </Pressable>

        <Pressable
          onPress={() => setShowKeyPanel((v) => !v)}
          style={[
            styles.iconBtn,
            { backgroundColor: apiKey ? theme.surfaceVariant : theme.warningContainer },
          ]}
          accessibilityRole="button"
          accessibilityLabel={t('assistant.apiKeyTitle')}
          hitSlop={6}
        >
          <MaterialCommunityIcons
            name="key-outline"
            size={20}
            color={apiKey ? theme.primary : theme.onWarningContainer}
          />
        </Pressable>
      </View>

      {/* Medical disclaimer — AI does not replace visiting a doctor */}
      <View style={[styles.disclaimerBar, { backgroundColor: theme.warningContainer, borderBottomColor: theme.border }]}>
        <MaterialCommunityIcons name="alert-circle-outline" size={16} color={theme.onWarningContainer} />
        <Text style={[styles.disclaimerText, { color: theme.onWarningContainer }]}>
          {t('assistant.medicalDisclaimer')}
        </Text>
      </View>

      {/* Dialect & Active Patient quick bar */}
      {lang === 'ar' || profiles.length > 1 ? (
        <View style={[styles.dialectBar, { backgroundColor: theme.surface, borderBottomColor: theme.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dialectRow}>
            {profiles.length > 1
              ? profiles.map((p) => {
                  const sel = activeProfileId === p.id;
                  return (
                    <Pressable
                      key={`p-${p.id}`}
                      onPress={() => setActiveProfileId(p.id)}
                      style={[
                        styles.dialectChip,
                        {
                          backgroundColor: sel ? theme.successContainer : theme.background,
                          borderColor: sel ? theme.success : theme.outlineVariant,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dialectChipText,
                          { color: sel ? theme.onSuccessContainer : theme.onSurfaceVariant },
                        ]}
                      >
                        👤 {p.name}
                      </Text>
                    </Pressable>
                  );
                })
              : null}
            {lang === 'ar'
              ? DIALECTS.map((d) => {
                  const sel = dialect === d.key;
                  return (
                    <Pressable
                      key={d.key}
                      onPress={() => handleSelectDialect(d.key)}
                      style={[
                        styles.dialectChip,
                        {
                          backgroundColor: sel ? theme.primaryContainer : theme.background,
                          borderColor: sel ? theme.primary : theme.outlineVariant,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.dialectChipText,
                          { color: sel ? theme.onPrimaryContainer : theme.onSurfaceVariant },
                        ]}
                      >
                        {t(d.labelKey)}
                      </Text>
                    </Pressable>
                  );
                })
              : null}
          </ScrollView>
        </View>
      ) : null}

      {/* Collapsible Free Gemini Key Setup */}
      {showKeyPanel ? (
        <Panel tone="surface" style={styles.keyPanel}>
          <Text style={[styles.keyTitle, { color: theme.onSurface }]}>{t('assistant.apiKeyTitle')}</Text>
          <Text style={[styles.keySub, { color: theme.onSurfaceVariant }]}>{t('assistant.apiKeyHint')}</Text>
          <TextInput
            value={keyDraft}
            onChangeText={setKeyDraft}
            placeholder="AIza..."
            placeholderTextColor={theme.onSurfaceVariant}
            autoCapitalize="none"
            autoCorrect={false}
            style={[
              styles.keyInput,
              {
                backgroundColor: theme.background,
                borderColor: theme.outlineVariant,
                color: theme.onSurface,
              },
            ]}
          />
          <View style={styles.keyActions}>
            <AppButton
              variant="primary"
              small
              label={t('add.done')}
              onPress={handleSaveKey}
              style={styles.keyBtn}
            />
            <AppButton
              variant="secondary"
              small
              icon="open-in-new"
              label={t('assistant.getFreeKey')}
              onPress={() => Linking.openURL(GEMINI_KEY_URL)}
              style={styles.keyBtn}
            />
          </View>
        </Panel>
      ) : null}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.chatList}
          contentContainerStyle={styles.chatContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.map((msg) => {
            const isUser = msg.role === 'user';
            const isSpeaking = speakingId === msg.id;
            return (
              <View
                key={msg.id}
                style={[
                  styles.bubbleWrap,
                  isUser ? styles.bubbleWrapUser : styles.bubbleWrapAssistant,
                ]}
              >
                <View
                  style={[
                    styles.bubble,
                    {
                      backgroundColor: isUser ? theme.primary : theme.surface,
                      borderColor: isUser ? theme.primary : theme.border,
                    },
                  ]}
                >
                  {(msg.imageUris || (msg.imageUri ? [msg.imageUri] : [])).length > 0 ? (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.bubbleImageRow}
                    >
                      {(msg.imageUris || (msg.imageUri ? [msg.imageUri] : [])).map((u, idx) => (
                        <Image
                          key={`${u}-${idx}`}
                          source={{ uri: u }}
                          style={styles.bubbleImage}
                          resizeMode="cover"
                        />
                      ))}
                    </ScrollView>
                  ) : null}
                  {msg.isVoice ? (
                    <View style={styles.voiceTag}>
                      <MaterialCommunityIcons name="microphone" size={13} color={theme.onPrimary} />
                      <Text style={[styles.voiceTagText, { color: theme.onPrimary }]}>
                        {t('assistant.voiceLabel')}
                      </Text>
                    </View>
                  ) : null}
                  <Text
                    style={[
                      styles.bubbleText,
                      { color: isUser ? theme.onPrimary : theme.onSurface },
                    ]}
                  >
                    {msg.text}
                  </Text>

                  {(msg.actionSummaries || (msg.actionSummary ? [msg.actionSummary] : [])).map(
                    (summary, sIdx) => (
                      <View
                        key={`act-${sIdx}`}
                        style={[styles.actionBadge, { backgroundColor: theme.successContainer }]}
                      >
                        <MaterialCommunityIcons
                          name="check-circle-outline"
                          size={16}
                          color={theme.onSuccessContainer}
                        />
                        <Text style={[styles.actionBadgeText, { color: theme.onSuccessContainer }]}>
                          {summary}
                        </Text>
                      </View>
                    )
                  )}

                  {msg.pendingActions?.length > 0 && msg.confirmState === 'pending' ? (
                    <View
                      style={[
                        styles.confirmCard,
                        { backgroundColor: theme.background, borderColor: theme.warning },
                      ]}
                    >
                      <Text style={[styles.confirmTitle, { color: theme.onSurface }]}>
                        {t('assistant.confirmTitle')}
                      </Text>
                      {msg.pendingActions.map((act, aIdx) => (
                        <Text
                          key={`pend-${aIdx}`}
                          style={[styles.confirmLine, { color: theme.onSurfaceVariant }]}
                        >
                          • {describePendingAction(act, t)}
                        </Text>
                      ))}
                      <View style={styles.confirmBtns}>
                        <AppButton
                          variant="primary"
                          small
                          icon="check"
                          label={t('assistant.confirmBtn')}
                          onPress={() => handleConfirmPending(msg.id, msg.pendingActions)}
                          style={styles.keyBtn}
                        />
                        <AppButton
                          variant="neutral"
                          small
                          label={t('alarm.cancel')}
                          onPress={() => handleCancelPending(msg.id)}
                          style={styles.keyBtn}
                        />
                      </View>
                    </View>
                  ) : null}

                  {msg.confirmState === 'canceled' ? (
                    <Text style={[styles.canceledNote, { color: theme.onSurfaceVariant }]}>
                      {t('assistant.canceledNote')}
                    </Text>
                  ) : null}

                  {!isUser ? (
                    <Pressable
                      onPress={() => speakText(msg.id, msg.text)}
                      style={[styles.speakBtn, { backgroundColor: theme.surfaceVariant }]}
                      accessibilityRole="button"
                      accessibilityLabel={t('assistant.readAloud')}
                      hitSlop={6}
                    >
                      <MaterialCommunityIcons
                        name={isSpeaking ? 'stop-circle-outline' : 'volume-high'}
                        size={16}
                        color={theme.primary}
                      />
                      <Text style={[styles.speakBtnText, { color: theme.primary }]}>
                        {isSpeaking ? t('assistant.stopReading') : t('assistant.readAloud')}
                      </Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            );
          })}

          {sending ? (
            <View style={[styles.thinkingRow, { backgroundColor: theme.surface, borderColor: theme.border }]}>
              <ActivityIndicator size="small" color={theme.primary} />
              <Text style={[styles.thinkingText, { color: theme.onSurfaceVariant }]}>
                {t('assistant.thinking')}
              </Text>
            </View>
          ) : null}
        </ScrollView>

        {errorMsg ? (
          <Text style={[styles.errorBar, { color: theme.error, backgroundColor: theme.errorContainer }]}>
            {errorMsg}
          </Text>
        ) : null}

        {recording ? (
          <View style={[styles.recordingBar, { backgroundColor: theme.errorContainer }]}>
            <MaterialCommunityIcons name="record-circle" size={18} color={theme.onErrorContainer} />
            <Text style={[styles.recordingText, { color: theme.onErrorContainer }]}>
              {t('assistant.recordingNow')}
            </Text>
          </View>
        ) : null}

        {attachedImages.length > 0 ? (
          <View style={[styles.attachPreviewBar, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.attachStrip}>
              {attachedImages.map((uri, idx) => (
                <View key={`${uri}-${idx}`} style={styles.attachThumbWrap}>
                  <Image source={{ uri }} style={styles.attachThumb} resizeMode="cover" />
                  <Pressable
                    onPress={() => setAttachedImages((prev) => prev.filter((_, i) => i !== idx))}
                    style={[styles.attachRemoveBadge, { backgroundColor: theme.error }]}
                    hitSlop={8}
                  >
                    <MaterialCommunityIcons name="close" size={14} color={theme.onError} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* Sleek Pill Composer */}
        <View style={[styles.composer, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
          <Pressable
            onPress={handleToggleVoice}
            disabled={sending}
            style={({ pressed }) => [
              styles.micBtn,
              {
                backgroundColor: recording ? theme.error : theme.primaryContainer,
                opacity: pressed || sending ? 0.8 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={recording ? t('assistant.stopRecording') : t('assistant.startRecording')}
          >
            <MaterialCommunityIcons
              name={recording ? 'stop' : 'microphone'}
              size={22}
              color={recording ? theme.onError : theme.primary}
            />
          </Pressable>

          <View
            style={[
              styles.inputPill,
              {
                backgroundColor: theme.background,
                borderColor: theme.outlineVariant,
              },
            ]}
          >
            <Pressable
              onPress={handlePickPhoto}
              disabled={sending || recording}
              style={({ pressed }) => [
                styles.inlineAttachBtn,
                { opacity: pressed || sending || recording ? 0.5 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={t('assistant.attachPhoto')}
              hitSlop={6}
            >
              <MaterialCommunityIcons name="image-plus" size={22} color={theme.primary} />
            </Pressable>

            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder={t('assistant.inputPlaceholder')}
              placeholderTextColor={theme.onSurfaceVariant}
              multiline
              style={[styles.inputInner, { color: theme.onSurface }]}
              editable={!sending && !recording}
            />
          </View>

          <Pressable
            onPress={handleSendText}
            disabled={(!input.trim() && attachedImages.length === 0) || sending || recording}
            style={({ pressed }) => [
              styles.sendBtn,
              {
                backgroundColor:
                  (input.trim() || attachedImages.length > 0) && !sending && !recording
                    ? theme.primary
                    : theme.surfaceVariant,
                opacity: pressed ? 0.8 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={t('assistant.send')}
          >
            <MaterialCommunityIcons
              name="send"
              size={20}
              color={
                (input.trim() || attachedImages.length > 0) && !sending && !recording
                  ? theme.onPrimary
                  : theme.onSurfaceVariant
              }
            />
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Modern Bottom Sheet for Photo / Prescription Attachment */}
      <Modal
        visible={photoSheetOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setPhotoSheetOpen(false)}
      >
        <View style={styles.sheetScrim}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setPhotoSheetOpen(false)} />
          <View style={[styles.photoSheet, { backgroundColor: theme.surface }]}>
            <View style={[styles.sheetHandle, { backgroundColor: theme.outlineVariant }]} />
            <Text style={[styles.sheetTitle, { color: theme.onSurface }]}>
              {t('assistant.attachPhoto')}
            </Text>
            <View style={styles.sheetGrid}>
              <Pressable
                onPress={() => pickFromSource(true)}
                style={({ pressed }) => [
                  styles.sheetTile,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.outlineVariant,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <View style={[styles.sheetTileIcon, { backgroundColor: theme.primaryContainer }]}>
                  <MaterialCommunityIcons name="camera-outline" size={28} color={theme.primary} />
                </View>
                <Text style={[styles.sheetTileLabel, { color: theme.onSurface }]}>
                  {t('photo.takePhoto')}
                </Text>
              </Pressable>

              <Pressable
                onPress={() => pickFromSource(false)}
                style={({ pressed }) => [
                  styles.sheetTile,
                  {
                    backgroundColor: theme.background,
                    borderColor: theme.outlineVariant,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <View style={[styles.sheetTileIcon, { backgroundColor: theme.primaryContainer }]}>
                  <MaterialCommunityIcons name="image-multiple-outline" size={28} color={theme.primary} />
                </View>
                <Text style={[styles.sheetTileLabel, { color: theme.onSurface }]}>
                  {t('photo.chooseFromGallery')}
                </Text>
              </Pressable>
            </View>
            <AppButton
              variant="neutral"
              label={t('alarm.cancel')}
              onPress={() => setPhotoSheetOpen(false)}
              style={styles.sheetCancelBtn}
            />
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.sm,
    paddingHorizontal: Layout.md,
    paddingVertical: Layout.sm,
    borderBottomWidth: 1,
  },
  headerCenter: { flex: 1 },
  title: { fontSize: Layout.fontMd, fontWeight: '700' },
  subtitle: { fontSize: Layout.fontXxs, marginTop: 1 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dialectBar: {
    borderBottomWidth: 1,
    paddingVertical: 8,
  },
  disclaimerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Layout.md,
    paddingVertical: 7,
    borderBottomWidth: 1,
  },
  disclaimerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 17,
  },
  confirmCard: {
    marginTop: Layout.sm,
    borderRadius: 12,
    borderWidth: 1,
    padding: Layout.sm,
    gap: 6,
  },
  confirmTitle: { fontSize: Layout.fontXs, fontWeight: '700' },
  confirmLine: { fontSize: Layout.fontXs, lineHeight: 18 },
  confirmBtns: { flexDirection: 'row', gap: Layout.xs, marginTop: 4 },
  canceledNote: { fontSize: 11, fontStyle: 'italic', marginTop: 6 },
  dialectRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: Layout.md,
  },
  dialectChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: Layout.radiusFull,
    borderWidth: 1,
  },
  dialectChipText: {
    fontSize: Layout.fontXs,
    fontWeight: '600',
  },
  keyPanel: {
    margin: Layout.md,
    marginBottom: 0,
  },
  keyTitle: { fontSize: Layout.fontSm, fontWeight: '700', marginBottom: 4 },
  keySub: { fontSize: Layout.fontXs, lineHeight: 18, marginBottom: Layout.sm },
  keyInput: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: Layout.sm,
    fontSize: Layout.fontSm,
    marginBottom: Layout.sm,
  },
  keyActions: { flexDirection: 'row', gap: Layout.sm },
  keyBtn: { flex: 1 },
  chatList: { flex: 1 },
  chatContent: { padding: Layout.md, paddingBottom: Layout.xl, gap: Layout.sm },
  bubbleWrap: { flexDirection: 'row' },
  bubbleWrapUser: { justifyContent: 'flex-end' },
  bubbleWrapAssistant: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '86%',
    borderRadius: 16,
    borderWidth: 1,
    padding: Layout.md,
  },
  bubbleImageRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: Layout.xs,
  },
  bubbleImage: {
    width: 150,
    height: 120,
    borderRadius: 10,
  },
  attachPreviewBar: {
    paddingHorizontal: Layout.md,
    paddingVertical: Layout.sm,
    borderTopWidth: 1,
  },
  attachStrip: { flexDirection: 'row', gap: Layout.sm, paddingTop: 4 },
  attachThumbWrap: { position: 'relative' },
  attachThumb: { width: 56, height: 56, borderRadius: 12 },
  attachRemoveBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachLabel: { flex: 1, fontSize: Layout.fontXs, fontWeight: '600' },
  voiceTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 4,
    opacity: 0.9,
  },
  voiceTagText: { fontSize: 11, fontWeight: '600' },
  bubbleText: { fontSize: Layout.fontSm, lineHeight: 22 },
  actionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    marginTop: Layout.sm,
  },
  actionBadgeText: { flex: 1, fontSize: Layout.fontXs, fontWeight: '700' },
  speakBtn: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: Layout.radiusFull,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: Layout.sm,
  },
  speakBtnText: { fontSize: Layout.fontXxs, fontWeight: '700' },
  thinkingRow: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Layout.sm,
    borderRadius: 14,
    borderWidth: 1,
    paddingHorizontal: Layout.md,
    paddingVertical: Layout.sm,
  },
  thinkingText: { fontSize: Layout.fontXs, fontWeight: '600' },
  errorBar: {
    fontSize: Layout.fontXs,
    fontWeight: '600',
    paddingHorizontal: Layout.md,
    paddingVertical: Layout.xs + 2,
    textAlign: 'center',
  },
  recordingBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Layout.xs + 2,
  },
  recordingText: { fontSize: Layout.fontXs, fontWeight: '700' },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Layout.sm,
    padding: Layout.sm,
    paddingHorizontal: Layout.md,
    borderTopWidth: 1,
  },
  micBtn: {
    width: 44,
    height: 44,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 46,
    maxHeight: 110,
    borderRadius: 23,
    borderWidth: 1,
    paddingHorizontal: 10,
    gap: 6,
  },
  inlineAttachBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputInner: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    fontSize: Layout.fontSm,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: Layout.radiusFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetScrim: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  photoSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: Layout.lg,
    paddingBottom: Layout.xl,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: Layout.md,
  },
  sheetTitle: {
    fontSize: Layout.fontMd,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: Layout.md,
  },
  sheetGrid: {
    flexDirection: 'row',
    gap: Layout.sm,
    marginBottom: Layout.md,
  },
  sheetTile: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1,
    paddingVertical: Layout.lg,
    paddingHorizontal: Layout.sm,
    alignItems: 'center',
    gap: Layout.sm,
  },
  sheetTileIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetTileLabel: {
    fontSize: Layout.fontSm,
    fontWeight: '700',
    textAlign: 'center',
  },
  sheetCancelBtn: {
    marginTop: Layout.xs,
  },
});
