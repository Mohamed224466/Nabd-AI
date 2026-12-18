<div align="center">
  <img src="./docs/logo.png" alt="Nabd AI Logo" width="120" />
  <h1>Nabd AI — نبض AI</h1>
  <p><strong>Offline-first React Native &amp; Expo Medication Reminder &amp; Personal Health Assistant</strong></p>

  <p>
    <a href="https://mohamed224466.github.io/Nabd-AI/">
      <img src="https://img.shields.io/badge/Live_Demo-Try_Nabd_AI_Now-10B981?style=for-the-badge" alt="Live Interactive Demo" />
    </a>
    <img src="https://img.shields.io/badge/Version-1.0.1-0EA5E9?style=for-the-badge" alt="Version 1.0.1" />
    <img src="https://img.shields.io/badge/Expo-57-000020?style=for-the-badge&logo=expo&logoColor=white" alt="Expo" />
    <img src="https://img.shields.io/badge/React_Native-0.86-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React Native" />
    <img src="https://img.shields.io/badge/Platform-Android_%26_Web-3DDC84?style=for-the-badge&logo=android&logoColor=white" alt="Android & Web" />
  </p>

  <p>
    <a href="https://mohamed224466.github.io/Nabd-AI/"><strong>Try Live Interactive App</strong></a>
    &nbsp;&bull;&nbsp;
    <a href="#features">Features</a>
    &nbsp;&bull;&nbsp;
    <a href="#architecture">Architecture</a>
    &nbsp;&bull;&nbsp;
    <a href="#getting-started">Getting Started</a>
  </p>
</div>

---

## Overview

**Nabd AI (`نبض AI`)** is a privacy-first, offline-first mobile & web application built with **React Native** and **Expo** for reliable medication adherence and personal health tracking. Designed for standalone Android builds via **EAS** — and playable live right in your browser via **Expo Web** — it combines custom full-screen exact alarms over the lock screen, multi-language RTL/LTR support, vital signs tracking, a private medical archive, and an integrated AI health assistant.

---

## Features

- **Live Interactive Web Preview**
  - Test-drive the real Expo app directly in your browser at [mohamed224466.github.io/Nabd-AI](https://mohamed224466.github.io/Nabd-AI/) without installing an APK.
- **Full-Screen Over-Lockscreen Medication Alarms**
  - Custom Android Expo config plugin (`plugins/withAlarmActivity.js`) utilizing `SCHEDULE_EXACT_ALARM`, `USE_FULL_SCREEN_INTENT`, and `Notifee`.
  - Two-stage safety flow (`Alert` &rarr; `Standby`) with a 120-second re-alert countdown if a dose isn't confirmed as taken.
  - 5 bundled alarm tones (`calm_chime`, `classic_digital`, `gentle_alert`, `radar_pulse`, `soft_bells`) plus custom user audio uploads and spoken alerts (`expo-speech`).
- **Nabd AI Health Assistant**
  - Integrated in-app assistant (`AssistantScreen`) supporting voice, text, and prescription/lab image analysis with user-confirmed actions.
- **Vitals Tracking**
  - Log and monitor daily vital readings (blood pressure, blood glucose, temperature, SpO2, weight) in `VitalsScreen`.
- **Private Medical Archive & Doctor Notes**
  - Store medication photos, lab results, and doctor visit notes privately inside on-device app storage (`expo-file-system` + `AsyncStorage`) — your data never leaves your device.
- **10 Languages with Automatic RTL/LTR**
  - Supports Arabic (default), English, French, German, Turkish, Chinese, Russian, Spanish, Italian, and Hindi.
- **4 Clean Medical UI Themes**
  - Switch effortlessly between **Medical**, **Calm**, **Fresh**, and **Dark** themes.
- **In-App Update Checker & Clock Drift Protection**
  - Lightweight JSON update manifest (`update.json`) and optional network time verification (`TimeSyncService`).

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Framework** | Expo (`~57.0.21`), React Native (`0.86.3`), React (`19.2.3`), React Native Web |
| **Navigation** | React Navigation v7 (Native Stack & Bottom Tabs) |
| **Alarms & Audio** | `@notifee/react-native`, `expo-notifications` (patched via `patch-package`), `expo-audio`, `expo-speech`, Custom Android Config Plugin |
| **Storage & Media** | `@react-native-async-storage/async-storage`, `expo-file-system`, `expo-image-picker`, `expo-document-picker` |
| **Build & Distribution** | EAS Build (`eas.json`), GitHub Pages (`docs/` + live Expo Web app in `docs/app/`) |

---

## Architecture

```text
Nabd-AI/
├── App.js                   # Root providers (Theme, I18n, ErrorBoundary) & Navigation
├── index.js                 # Synchronous RTL setup & root registration
├── app.json / eas.json      # Expo manifest, Android permissions & EAS APK profiles
├── plugins/                 # Custom Expo config plugins for full-screen Android alarms
├── patches/                 # patch-package fixes applied automatically on postinstall
├── assets/                  # App icons & bundled .wav alarm tones
├── docs/                    # GitHub Pages interactive phone demo & APK download page
│   └── app/                 # Compiled live Expo Web build
└── src/
    ├── components/          # Reusable UI primitives (Card, Panel, Stepper, Modals)
    ├── constants/           # Themes, color tokens, layout & alarm sound registry
    ├── context/             # ThemeContext & global preferences
    ├── i18n/                # 10-language localization engine with RTL/LTR support
    ├── screens/             # Home, AddMedication, Alarm, Vitals, Archive, Assistant, DoctorNotes, Settings
    ├── services/            # Storage, SafeNotifications, NotificationService, Media, AI Assistant, TimeSync, Updates
    └── types/               # Medication, DoseLog, Profile, VitalReading, LabTest models
```

---

## Getting Started

### Prerequisites
- **Node.js** (v20+)
- **Expo CLI / EAS CLI**
- **Android Studio / SDK** (for native Android builds)

### Installation

```bash
# 1. Clone the repository
git clone https://github.com/Mohamed224466/Nabd-AI.git
cd Nabd-AI

# 2. Install dependencies (automatically applies patches via patch-package)
npm install

# 3. Start Expo development server (Android / Web)
npm start
```

### Build for Web or Android APK

```bash
# Export static interactive Web app to docs/app
npx expo export --platform web --output-dir docs/app

# Build standalone Android APK with EAS
eas build -p android --profile preview
```

---

## Author

Developed by **Mohamed Ibrahem**
- GitHub: [@Mohamed224466](https://github.com/Mohamed224466)
- Email: `mo6988676@gmail.com`

---

## License

This project is licensed under the [MIT License](./LICENSE).
