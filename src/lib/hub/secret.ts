/** Hub tokens on iOS and Android: the system keychain / keystore. The web version is `secret.web.ts`. */

import * as SecureStore from 'expo-secure-store';

export const getSecret = (key: string): Promise<string | null> => SecureStore.getItemAsync(key);
export const setSecret = (key: string, value: string): Promise<void> => SecureStore.setItemAsync(key, value);
export const deleteSecret = (key: string): Promise<void> => SecureStore.deleteItemAsync(key);
