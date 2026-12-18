import { registerRootComponent } from 'expo';
import { I18nManager, Platform } from 'react-native';
import Notifee, { isNotifeeAvailable } from './src/services/SafeNotifee';
import App from './App';

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);

if (Platform.OS === 'web' && typeof document !== 'undefined') {
  document.documentElement.dir = 'rtl';
  document.documentElement.lang = 'ar';
}

// Notifee requires a top-level background event handler on Android so
// lock-screen / full-screen alarm events and quick actions resolve cleanly.
if (isNotifeeAvailable()) {
  try {
    Notifee.onBackgroundEvent(async ({ detail }) => {
      const actionId = detail?.pressAction?.id;
      const notifId = detail?.notification?.id;
      if (actionId === 'stop_alarm' && notifId) {
        await Notifee.cancelNotification(notifId).catch(() => {});
      }
    });
  } catch (error) {
    console.warn('[index] Notifee.onBackgroundEvent registration failed', error);
  }
}

registerRootComponent(App);
