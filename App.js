import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Platform, useEffect, useState, View } from 'react-native';

import { ThemeProvider, useTheme } from './src/context/ThemeContext';
import { I18nProvider, useI18n } from './src/i18n';
import { hasCompletedOnboarding } from './src/services/StorageService';
import ErrorBoundary from './src/components/ErrorBoundary';

import HomeScreen from './src/screens/HomeScreen';
import VitalsScreen from './src/screens/VitalsScreen';
import ArchiveScreen from './src/screens/ArchiveScreen';
import DoctorNotesScreen from './src/screens/DoctorNotesScreen';
import AddMedicationScreen from './src/screens/AddMedicationScreen';
import AlarmScreen from './src/screens/AlarmScreen';
import OnboardingScreen from './src/screens/OnboardingScreen';
import SettingsScreen from './src/screens/SettingsScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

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
            height: 64 + (Platform.OS === 'ios' ? 0 : 8),
            paddingTop: 8,
            backgroundColor: theme.surface,
            borderTopWidth: 1,
            borderTopColor: theme.border,
            elevation: 8,
            shadowColor: '#0F172A',
            shadowOffset: { width: 0, height: -2 },
            shadowOpacity: 0.05,
            shadowRadius: 8,
          },
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: '600',
          },
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name={iconKey} size={size} color={color} />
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
  const dark = theme.key === 'dark';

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
    <NavigationContainer theme={navTheme}>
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
      </Stack.Navigator>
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
