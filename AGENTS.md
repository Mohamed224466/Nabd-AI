# MedReminder — Agent Guidelines

Offline-first React Native / Expo medication reminder app targeting standalone Android APKs. Default locale is Arabic (RTL, 🇪🇬) with 10 bundled languages.

- **Version:** `1.0.1`
- **Android Package:** `com.mohamedibrahim224466.MedReminder`
- **Developer Credit:** `تطوير: محمد إبراهيم` / `Developed by: Mohamed Ibrahim`

---

## Tech Stack & Exact Versions

| Layer | Package / Version | Notes |
| --- | --- | --- |
| Core | `expo ~57.0.21`, `react 19.2.3`, `react-native 0.86.3` | Offline-first; standalone Android APK via `eas.json` (`preview` profile) |
| Navigation | `@react-navigation/native ^7.3.18`, `@react-navigation/bottom-tabs ^7.18.18`, `@react-navigation/native-stack ^7.18.10` | Paired with `react-native-safe-area-context ~5.7.0`, `react-native-screens ~4.26.0` |
| Audio | `expo-audio ~57.0.4` | **Never** use deprecated `expo-av` |
| Notifications | `expo-notifications ~57.0.17` | Wrapped via `src/services/SafeNotifications.js`; **do not bump** without updating `patches/expo-notifications+57.0.17.patch` (`patch-package ^8.0.1` runs on `postinstall`) |
| Storage & Media | `@react-native-async-storage/async-storage 2.2.0`, `expo-file-system ~57.0.7`, `expo-image-picker ~57.0.20`, `expo-document-picker ~57.0.2` | Picked images/sounds are copied into private app storage |
| UI & Utilities | `@expo/vector-icons ^15.0.2`, `@react-native-community/datetimepicker 9.1.0`, `expo-asset ~57.0.18`, `expo-font ~57.0.4`, `expo-status-bar ~57.0.1` | — |

---

## Project Structure

- `index.js` — App entry point (enables RTL and calls `registerRootComponent(App)`).
- `App.js` — Providers (`SafeAreaProvider`, `ThemeProvider`, `I18nProvider`, `ErrorBoundary`), onboarding gate, and root stack + 4-tab navigator (`Today`, `Vitals`, `Archive`, `Doctor`).
- `app.json` / `eas.json` — Expo config, notification sound assets, Android permissions (`SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`, etc.), and EAS APK build profile.
- `patches/expo-notifications+57.0.17.patch` — Required patch for `expo-notifications`.
- `assets/sounds/` — 5 bundled alarm tones (`calm_chime.wav`, `classic_digital.wav`, `gentle_alert.wav`, `radar_pulse.wav`, `soft_bells.wav`) registered in `app.json`, plus legacy `alarm.wav`.
- `src/components/` — Reusable UI primitives (`AppButton`, `Card`, `EmptyState`, `ErrorBoundary`, `Panel`, `Screen`, `Stepper`).
- `src/constants/` — `AlarmSounds.js`, `Themes.js`, `Theme.js`, `Colors.js`, `Layout.js`.
- `src/screens/` — `HomeScreen`, `AddMedicationScreen`, `AlarmScreen`, `VitalsScreen`, `ArchiveScreen`, `DoctorNotesScreen`, `OnboardingScreen`, `SettingsScreen`.
- `src/types/` — Domain models (`Medication`, `DoseLog`, `Profile`, `VitalReading`, `LabTest`).

### Key Services & Contexts

- **`src/services/StorageService.js`** — Single persistence layer over `AsyncStorage` (medications, dose logs, vitals, lab tests, settings, alarm sound preference, custom sounds, profiles, onboarding completion).
- **`src/services/SafeNotifications.js`** — Lazy-loading `Proxy` over `expo-notifications` that serves safe in-memory mocks inside Expo Go (SDK 53+ stripped native bindings) and loads the real module only in standalone/dev builds. Never import `expo-notifications` directly.
- **`src/services/NotificationService.js`** — Local reminders only (never add remote push APIs). Manages per-sound Android notification channels, scheduling/canceling, and resolving active alarm audio sources for `expo-audio`.
- **`src/services/MediaService.js`** — Manages private `medreminder-media` directory in `Paths.document` via `expo-file-system` so picked photos and custom sounds survive OS cache cleanup.
- **`src/context/ThemeContext.js`** — Exposes `useTheme()` with the 4 Clean Medical UI themes (`medical`, `calm`, `fresh`, `dark`), alarm sound/vibration toggles, and default meal-timing preferences.
- **`src/i18n/index.js` & `src/i18n/locales/`** — Lightweight `useI18n()` / `t(key, params)` / `formatTimeLabel()` context supporting 10 locales (`ar`, `en`, `fr`, `de`, `tr`, `zh`, `ru`, `es`, `it`, `hi`) with automatic RTL/LTR switching.

---

## Critical Rules

1. **Synchronous root registration:** `index.js` must call `registerRootComponent(App)` synchronously at top level.
2. **React Navigation v7 theme shape:** `App.js` must spread `DefaultTheme` or `DarkTheme` into `NavigationContainer`'s `theme` prop (v7 requires `fonts`).
3. **Zero hardcoded UI strings:** Always use `useI18n()` and `t(...)` for all user-visible text, and keep all 10 locale files in sync. Keep the Arabic locale flag as `🇪🇬`.
4. **Theming:** Follow the Clean Medical UI design language using the 4 themes (`medical`, `calm`, `fresh`, `dark`) via `useTheme()`; never hardcode screen colors outside theme tokens.
5. **Alarm UX:** Enforce the strict 2-state alert flow in `AlarmScreen.js`:
   - **State A (`alert`):** Mute + Snooze (sound/vibration active).
   - **State B (`standby`):** Taken + Snooze + 120-second countdown that re-alerts if not confirmed.
   - Use per-sound Android `MAX` importance / `ALARM` audio-usage channels (`medreminder-alarm-<soundId>`) because Android freezes channel sounds at creation time.
6. **Audio & Notifications hygiene:** Use `expo-audio` (never `expo-av`), route all notification calls through `SafeNotifications`, keep notifications strictly local, and do not upgrade `expo-notifications` without updating its patch.
7. **Developer credit:** Preserve `"تطوير: محمد إبراهيم"` / `"Developed by: Mohamed Ibrahim"` and version `1.0.0`.

---

## Upcoming Roadmap

- **Vitals Screen:** Blood pressure, blood glucose, and temperature logging + device type selector + 5-minute rest timer before measurement.
- **Medical Archive:** Organized storage and viewing for lab results and medical scans.
- **Doctor Notes + PDF Export:** Visit notes management with exportable PDF summary.
- **Optional Online Time Verification:** Opt-in network time check to detect device clock drift for critical medication schedules.
