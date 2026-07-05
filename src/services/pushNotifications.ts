import * as Device from 'expo-device';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { apiClient } from '../api/client';

// expo-notifications remote push was removed from Expo Go in SDK 53.
// We guard the import so the module doesn't crash at load time when running in Expo Go.
let Notifications: typeof import('expo-notifications') | null = null;
try {
  Notifications = require('expo-notifications');
  // Configure foreground notifications (only if the module is available)
  if (Notifications) Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch (e) {
  console.log('[Push] expo-notifications not available in this environment (expected in Expo Go SDK 53+):', e);
}

export async function registerForPushNotificationsAsync() {
  if (!Notifications) {
    console.log('[Push] expo-notifications unavailable — skipping push registration.');
    return null;
  }

  if (!Device.isDevice) {
    console.log('[Push] Must use physical device for Push Notifications');
    return null;
  }

  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('[Push] Permission not granted for push notifications');
      return null;
    }

    // Get Expo Push Token
    const projectId = Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId;
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId,
    });

    const token = tokenData.data;
    console.log('[Push] Push token:', token);

    // Setup channel for Android
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#fa0395',
      });
    }

    // Register token with backend
    await apiClient.post('/notifications/fcm-token', { token });
    console.log('[Push] Token successfully registered with backend');
    return token;
  } catch (error: any) {
    console.warn('[Push] Error setting up notifications:', error?.message || error);
    return null;
  }
}

// Safe re-export of notification listener helpers so _layout.tsx doesn't need
// to import expo-notifications directly.
export function addNotificationReceivedListener(
  handler: (notification: any) => void,
): { remove: () => void } {
  if (!Notifications) return { remove: () => {} };
  return Notifications.addNotificationReceivedListener(handler);
}

export function addNotificationResponseReceivedListener(
  handler: (response: any) => void,
): { remove: () => void } {
  if (!Notifications) return { remove: () => {} };
  return Notifications.addNotificationResponseReceivedListener(handler);
}
