import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

/** True only during Expo Router's Node-based web rendering pass. */
export const isWebServer =
  Platform.OS === 'web' && typeof window === 'undefined';

const serverStorage: KeyValueStorage = {
  getItem: async () => null,
  setItem: async () => undefined,
  removeItem: async () => undefined,
};

/**
 * AsyncStorage on native and in the browser, with an inert adapter during SSR.
 * Server renders must not read or mutate a particular user's local state.
 */
export const persistentStorage: KeyValueStorage = isWebServer
  ? serverStorage
  : AsyncStorage;
