const fs = require('fs');
const path = require('path');
const {
  withAndroidManifest,
  withDangerousMod,
  withMainActivity,
  withProjectBuildGradle,
} = require('expo/config-plugins');

const REQUIRED_PERMISSIONS = [
  'android.permission.USE_FULL_SCREEN_INTENT',
  'android.permission.WAKE_LOCK',
  'android.permission.SCHEDULE_EXACT_ALARM',
  'android.permission.USE_EXACT_ALARM',
  'android.permission.POST_NOTIFICATIONS',
  'android.permission.SYSTEM_ALERT_WINDOW',
  'android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS',
];

/**
 * Expo config plugin for true Android full-screen looping alarms via Notifee:
 * 1. Declares full-screen, wake-lock, exact-alarm, and notification permissions.
 * 2. Marks MainActivity with showWhenLocked="true" and turnScreenOn="true".
 * 3. Copies assets/sounds/*.wav into android/app/src/main/res/raw/.
 * 4. Adds Notifee's bundled local Maven repository to android/build.gradle.
 */
module.exports = function withAlarmActivity(config) {
  // 1 & 2. AndroidManifest.xml permissions + MainActivity lock-screen flags
  config = withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;

    const permissions = manifest['uses-permission'] || [];
    for (const perm of REQUIRED_PERMISSIONS) {
      if (!permissions.some((p) => p.$?.['android:name'] === perm)) {
        permissions.push({ $: { 'android:name': perm } });
      }
    }
    manifest['uses-permission'] = permissions;

    const app = manifest.application?.[0];
    const activities = app?.activity || [];
    const mainActivity = activities.find(
      (a) =>
        a.$?.['android:name'] === '.MainActivity' ||
        a.$?.['android:name']?.endsWith('.MainActivity')
    );
    if (mainActivity && mainActivity.$) {
      mainActivity.$['android:showWhenLocked'] = 'true';
      mainActivity.$['android:turnScreenOn'] = 'true';
    }

    return modConfig;
  });

  // 3. Copy bundled .wav alarm tones into android/app/src/main/res/raw/
  config = withDangerousMod(config, [
    'android',
    async (modConfig) => {
      const projectRoot = modConfig.modRequest.projectRoot;
      const soundsDir = path.join(projectRoot, 'assets', 'sounds');
      const rawDir = path.join(
        modConfig.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'res',
        'raw'
      );

      if (fs.existsSync(soundsDir)) {
        fs.mkdirSync(rawDir, { recursive: true });
        const files = fs.readdirSync(soundsDir);
        for (const file of files) {
          if (!/\.(wav|mp3|ogg)$/i.test(file)) continue;
          const safeName = file.toLowerCase().replace(/[^a-z0-9_.]/g, '_');
          fs.copyFileSync(path.join(soundsDir, file), path.join(rawDir, safeName));
        }
      }
      return modConfig;
    },
  ]);

  // 4. Register Notifee's local Maven libs directory in android/build.gradle
  config = withProjectBuildGradle(config, (modConfig) => {
    const mavenSnippet = `maven { url "$rootDir/../node_modules/@notifee/react-native/android/libs" }`;
    if (
      modConfig.modResults.language === 'groovy' &&
      !modConfig.modResults.contents.includes('@notifee/react-native/android/libs')
    ) {
      modConfig.modResults.contents = modConfig.modResults.contents.replace(
        /allprojects\s*\{\s*repositories\s*\{/,
        (match) => `${match}\n    ${mavenSnippet}`
      );
    }
    return modConfig;
  });

  // 5. Programmatically enable setShowWhenLocked(true) & setTurnScreenOn(true)
  // in MainActivity.kt (required on Android 8.1+ / 14+ OEMs like Samsung/Xiaomi)
  config = withMainActivity(config, (modConfig) => {
    let contents = modConfig.modResults.contents;
    if (modConfig.modResults.language === 'kt' && !contents.includes('setShowWhenLocked')) {
      if (!contents.includes('import android.os.Build')) {
        contents = contents.replace(
          'import android.os.Bundle',
          'import android.os.Build\nimport android.os.Bundle'
        );
      }
      if (!contents.includes('import android.view.WindowManager')) {
        contents = contents.replace(
          'import android.os.Bundle',
          'import android.os.Bundle\nimport android.view.WindowManager'
        );
      }
      const lockScreenSnippet = [
        '    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {',
        '      setShowWhenLocked(true)',
        '      setTurnScreenOn(true)',
        '    } else {',
        '      @Suppress("DEPRECATION")',
        '      window.addFlags(',
        '        WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED or',
        '        WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON',
        '      )',
        '    }',
        '    window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)',
      ].join('\n');

      contents = contents.replace(
        /super\.onCreate\([^\)]*\)/,
        (match) => `${match}\n${lockScreenSnippet}`
      );
      modConfig.modResults.contents = contents;
    }
    return modConfig;
  });

  return config;
};
