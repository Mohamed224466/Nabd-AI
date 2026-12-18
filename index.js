import { registerRootComponent } from 'expo';
import { I18nManager } from 'react-native';
import Notifee, { isNotifeeAvailable } from './src/services/SafeNotifee';
import App from './App';

I18nManager.allowRTL(true);
I18nManager.forceRTL(true);

// Notifee requires a top-level background event handler on Android so
// lock-screen / full-screen alarm events resolve cleanly without headless warnings.
if (isNotifeeAvailable()) {
  try {
    Notifee.onBackgroundEvent(async () => {});
  } catch (error) {
    console.warn('[index] Notifee.onBackgroundEvent registration failed', error);
  }
}

registerRootComponent(App);
