import { isRunningInExpoGo } from 'expo';
import { Platform } from 'react-native';

/** Avoid even importing notifications where its push-token listener is unsupported. */
export async function loadPushNotifications() {
  if (Platform.OS === 'web' || isRunningInExpoGo()) return null;
  return import('expo-notifications');
}
