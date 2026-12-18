const { withAndroidManifest } = require('expo/config-plugins');

/**
 * Expo config plugin to allow MedReminder's alarm screen to wake the display
 * and appear immediately over the Android lock screen via full-screen intents.
 */
module.exports = function withFullScreenAlarm(config) {
  return withAndroidManifest(config, (modConfig) => {
    const manifest = modConfig.modResults.manifest;

    // Ensure USE_FULL_SCREEN_INTENT and SYSTEM_ALERT_WINDOW permissions are declared.
    const permissions = manifest['uses-permission'] || [];
    const requiredPerms = [
      'android.permission.USE_FULL_SCREEN_INTENT',
      'android.permission.SYSTEM_ALERT_WINDOW',
    ];
    for (const perm of requiredPerms) {
      if (!permissions.some((p) => p.$?.['android:name'] === perm)) {
        permissions.push({ $: { 'android:name': perm } });
      }
    }
    manifest['uses-permission'] = permissions;

    // Mark MainActivity so Android wakes the screen and displays AlarmScreen over the lock screen.
    const app = manifest.application?.[0];
    const activities = app?.activity || [];
    const mainActivity = activities.find(
      (a) => a.$?.['android:name'] === '.MainActivity' || a.$?.['android:name']?.endsWith('.MainActivity')
    );
    if (mainActivity && mainActivity.$) {
      mainActivity.$['android:showWhenLocked'] = 'true';
      mainActivity.$['android:turnScreenOn'] = 'true';
    }

    return modConfig;
  });
};
