import React, { useCallback, useEffect, useRef, useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import {
  NavigationContainer,
  DefaultTheme,
  DarkTheme,
  createNavigationContainerRef,
} from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Alert, AppState, Platform, View } from 'react-native';

import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { I18nProvider, useI18n } from './src/i18n';
import Notifications from './src/services/SafeNotifications';
import Notifee, { NotifeeEnums, isNotifeeAvailable } from './src/services/SafeNotifee';
import { cancelDisplayedAlarm, requestPermissions } from './src/services/NotificationService';
import { checkAndSyncTimezoneChange } from './src/services/TimeSyncService';
import {
  checkForAppUpdate,
  notifyAppUpdateAvailable,
  openUpdateDownload,
} from './src/services/UpdateService';
import {
  getMedicationById,
  hasCompletedOnboarding,
  hasPromptedAlarmPermissions,
  markAlarmPermissionsPrompted,
} from './src/services/StorageService';
import ErrorBoundary from './src/components/ErrorBoundary';
import AlarmPermissionsModal from './src/components/AlarmPermissionsModal';
import UpdateModal from './src/components/UpdateModal';

import HomeScreen from './src/screens/HomeScreen';
import VitalsScreen from './src/screens/VitalsScreen';
import ArchiveScreen from './src/screens/ArchiveScreen';
import DoctorNotesScreen from './src/screens/DoctorNotesScreen';
import AddMedicationScreen from './src/screens/AddMedicationScreen';
import AlarmScreen from './src/screens/AlarmScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import AssistantScreen from './src/screens/AssistantScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();
const navigationRef = createNavigationContainerRef();

/** Route name → MaterialCommunityIcons key (same icon for focused/unfocused). */
const TAB_ICONS = {
  Today: 'pill',
  Vitals: 'heart-pulse',
  Archive: 'file-document-outline',
  Doctor: 'doctor',
};

const TAB_KEYS = {
  Today: 'tab.today',
  Vitals: 'tab.vitals',
  Archive: 'tab.archive',
  Doctor: 'tab.doctor',
};

/* -------------------------------------------------------------------------- */
/* Tab bar — calm Medical UI: white surface, 1px top border, soft shadow      */
/* -------------------------------------------------------------------------- */

function MainTabs() {
  const { theme } = useTheme();
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'android' ? 10 : 0);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => {
        const iconKey = TAB_ICONS[route.name] || 'circle-outline';
        return {
          headerShown: false,
          tabBarActiveTintColor: theme.primary,
          tabBarInactiveTintColor: theme.onSurfaceVariant,
          tabBarHideOnKeyboard: true,
          tabBarStyle: {
            height: 68 + bottomInset,
            paddingTop: 8,
            paddingBottom: bottomInset,
            backgroundColor: theme.surface,
            borderTopWidth: 1,
            borderTopColor: theme.border,
            elevation: 10,
            shadowColor: '#0F172A',
            shadowOffset: { width: 0, height: -3 },
            shadowOpacity: 0.06,
            shadowRadius: 10,
          },
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: '700',
            marginTop: 2,
          },
          tabBarIcon: ({ color, size, focused }) => (
            <View
              style={{
                width: 54,
                height: 30,
                borderRadius: 15,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: focused ? theme.primaryContainer : 'transparent',
              }}
            >
              <MaterialCommunityIcons name={iconKey} size={focused ? size : size - 1} color={color} />
            </View>
          ),
        };
      }}
    >
      <Tab.Screen
        name="Today"
        component={HomeScreen}
        options={{ title: t(TAB_KEYS.Today) }}
      />
      <Tab.Screen
        name="Vitals"
        component={VitalsScreen}
        options={{ title: t(TAB_KEYS.Vitals) }}
      />
      <Tab.Screen
        name="Archive"
        component={ArchiveScreen}
        options={{ title: t(TAB_KEYS.Archive) }}
      />
      <Tab.Screen
        name="Doctor"
        component={DoctorNotesScreen}
        options={{ title: t(TAB_KEYS.Doctor) }}
      />
    </Tab.Navigator>
  );
}

/* -------------------------------------------------------------------------- */
/* Root navigator                                                              */
/* -------------------------------------------------------------------------- */

function RootNavigator() {
  const { theme } = useTheme();
  const { t } = useI18n();
  const dark = Boolean(theme.isDark || theme.key === 'dark');
  const lastHandledIdRef = useRef(null);
  const dismissedUpdateRef = useRef(false);
  const [showAlarmPerms, setShowAlarmPerms] = useState(false);
  const [pendingUpdate, setPendingUpdate] = useState(null);

  const runUpdateCheck = useCallback(async () => {
    const upd = await checkForAppUpdate();
    if (upd.status !== 'update_available') return;

    notifyAppUpdateAvailable(upd, {
      title: t('update.availableTitle', { version: upd.latestVersion }),
      body: upd.notes || t('update.availableBody'),
    }).catch(() => {});

    if (!dismissedUpdateRef.current) {
      setPendingUpdate(upd);
    }
  }, [t]);

  const syncTimezoneIfNeeded = useCallback(async () => {
    const result = await checkAndSyncTimezoneChange(t);
    if (result.changed && result.rescheduledCount > 0) {
      Alert.alert(
        t('timeSync.title'),
        t('timeSync.body', { count: result.rescheduledCount })
      );
    }
  }, [t]);

  const openAlarmFromData = useCallback(async (data, notificationId = null) => {
    if (!data) return;
    if (data.type === 'app-update') {
      if (notificationId && lastHandledIdRef.current === notificationId) return;
      if (notificationId) lastHandledIdRef.current = notificationId;
      openUpdateDownload(data.downloadUrl);
      return;
    }
    if (data.type !== 'medication-reminder') return;
    if (notificationId && lastHandledIdRef.current === notificationId) return;
    if (!navigationRef.isReady()) return;

    const isTest = data.testAlarm === true || data.testAlarm === 'true';

    if (data.medicationId) {
      const med = await getMedicationById(data.medicationId);
      if (med && navigationRef.isReady()) {
        if (notificationId) lastHandledIdRef.current = notificationId;
        cancelDisplayedAlarm(notificationId).catch(() => {});
        navigationRef.navigate('Alarm', {
          medication: med,
          doseTime: data.doseTime || med.doseTime,
          notificationId,
        });
      }
    } else if (isTest) {
      if (notificationId) lastHandledIdRef.current = notificationId;
      cancelDisplayedAlarm(notificationId).catch(() => {});
      navigationRef.navigate('Alarm', { testAlarm: true, notificationId });
    }
  }, []);

  const checkInitialNotification = useCallback(() => {
    if (isNotifeeAvailable()) {
      Notifee.getInitialNotification()
        .then((initial) => {
          if (!initial?.notification) return;
          openAlarmFromData(initial.notification.data, initial.notification.id);
        })
        .catch((error) => {
          console.warn('[App] Notifee.getInitialNotification failed', error);
        });

      // Also check currently displayed alarm notifications (handles warm-start
      // fullScreenAction where Android brings MainActivity to the foreground).
      if (typeof Notifee.getDisplayedNotifications === 'function') {
        Notifee.getDisplayedNotifications()
          .then((displayed) => {
            if (!Array.isArray(displayed) || displayed.length === 0) return;
            const activeAlarm = displayed.find(
              (item) => item?.notification?.data?.type === 'medication-reminder'
            );
            if (activeAlarm?.notification) {
              openAlarmFromData(activeAlarm.notification.data, activeAlarm.notification.id);
            }
          })
          .catch((error) => {
            console.warn('[App] Notifee.getDisplayedNotifications failed', error);
          });
      }
    }
    if (typeof Notifications.getLastNotificationResponseAsync !== 'function') return;
    Notifications.getLastNotificationResponseAsync()
      .then((response) => {
        if (!response) return;
        const req = response.notification?.request;
        openAlarmFromData(req?.content?.data, req?.identifier);
      })
      .catch((error) => {
        console.warn('[App] getLastNotificationResponseAsync failed', error);
      });
  }, [openAlarmFromData]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await requestPermissions();
      } catch (error) {
        console.warn('[App] requestPermissions failed', error);
      }
      if (!cancelled) {
        await syncTimezoneIfNeeded();
        runUpdateCheck();
      }
      if (Platform.OS !== 'android') return;
      const alreadyPrompted = await hasPromptedAlarmPermissions();
      if (!cancelled && !alreadyPrompted) {
        setShowAlarmPerms(true);
      }
    })();

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        syncTimezoneIfNeeded();
        runUpdateCheck();
        checkInitialNotification();
      }
    });

    return () => {
      cancelled = true;
      appStateSub.remove();
    };
  }, [syncTimezoneIfNeeded, runUpdateCheck, checkInitialNotification]);

  const handleDismissAlarmPerms = useCallback(() => {
    setShowAlarmPerms(false);
    markAlarmPermissionsPrompted();
  }, []);

  useEffect(() => {
    let notifeeUnsub = null;
    let receivedSub = null;
    let responseSub = null;

    try {
      if (isNotifeeAvailable()) {
        const { EventType } = NotifeeEnums;
        notifeeUnsub = Notifee.onForegroundEvent(({ type, detail }) => {
          if (
            type === EventType.DELIVERED ||
            type === EventType.PRESS ||
            type === EventType.ACTION_PRESS
          ) {
            const notif = detail?.notification;
            if (notif) {
              openAlarmFromData(notif.data, notif.id);
            }
          }
        });
      }
    } catch (error) {
      console.warn('[App] Notifee.onForegroundEvent unavailable', error);
    }

    try {
      if (typeof Notifications.addNotificationReceivedListener === 'function') {
        receivedSub = Notifications.addNotificationReceivedListener((notification) => {
          const req = notification?.request;
          openAlarmFromData(req?.content?.data, req?.identifier);
        });
      }
      if (typeof Notifications.addNotificationResponseReceivedListener === 'function') {
        responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
          const req = response?.notification?.request;
          openAlarmFromData(req?.content?.data, req?.identifier);
        });
      }
    } catch (error) {
      console.warn('[App] notification listeners unavailable', error);
    }
    return () => {
      if (typeof notifeeUnsub === 'function') notifeeUnsub();
      if (receivedSub) receivedSub.remove();
      if (responseSub) responseSub.remove();
    };
  }, [openAlarmFromData]);

  const baseTheme = dark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...baseTheme,
    dark,
    colors: {
      ...baseTheme.colors,
      primary: theme.primary,
      background: theme.background,
      card: theme.surface,
      text: theme.onSurface,
      border: theme.border,
      notification: theme.error,
    },
  };

  return (
    <NavigationContainer ref={navigationRef} theme={navTheme} onReady={checkInitialNotification}>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: theme.background },
        }}
      >
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen name="AddMedication" component={AddMedicationScreen} />
        <Stack.Screen name="Alarm" component={AlarmScreen} />
        <Stack.Screen name="Settings" component={SettingsScreen} />
        <Stack.Screen name="Assistant" component={AssistantScreen} />
      </Stack.Navigator>
      <AlarmPermissionsModal visible={showAlarmPerms} onDismiss={handleDismissAlarmPerms} />
      <UpdateModal
        visible={Boolean(pendingUpdate)}
        updateInfo={pendingUpdate}
        onUpdateNow={() => {
          const url = pendingUpdate?.downloadUrl;
          dismissedUpdateRef.current = true;
          setPendingUpdate(null);
          openUpdateDownload(url);
        }}
        onLater={() => {
          dismissedUpdateRef.current = true;
          setPendingUpdate(null);
        }}
      />
    </NavigationContainer>
  );
}

/* -------------------------------------------------------------------------- */
/* App                                                                        */
/* -------------------------------------------------------------------------- */

/* -------------------------------------------------------------------------- */
/* Onboarding gate                                                             */
/* -------------------------------------------------------------------------- */

// Must stay inside the providers (the screen needs their hooks) and outside
// NavigationContainer (onboarding is not a navigation screen).
function AppContent() {
  const { theme } = useTheme();
  const [onboarded, setOnboarded] = useState(null);

  useEffect(() => {
    let cancelled = false;
    hasCompletedOnboarding()
      .then((done) => {
        if (!cancelled) setOnboarded(done);
      })
      .catch((error) => {
        // Never let a storage failure strand the app on the blank loading
        // view: fall through to onboarding, which is the safe default.
        console.warn('[App] could not read onboarding state', error);
        if (!cancelled) setOnboarded(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (onboarded === null) {
    return <View style={{ flex: 1, backgroundColor: theme.background }} />;
  }

  if (!onboarded) {
    return <OnboardingScreen onComplete={() => setOnboarded(true)} />;
  }

  return <RootNavigator />;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <I18nProvider>
          <ErrorBoundary>
            <AppContent />
          </ErrorBoundary>
        </I18nProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
