/**
 * Hub tokens in the browser. There is no keychain on the web, so the token sits in
 * this origin's localStorage: the page is served by the bridge on the home network,
 * and anyone who can open it there could also pair a new token at the hub.
 */

const storage = (): Storage | undefined => (typeof localStorage === 'undefined' ? undefined : localStorage);

export async function getSecret(key: string): Promise<string | null> {
  return storage()?.getItem(key) ?? null;
}

export async function setSecret(key: string, value: string): Promise<void> {
  storage()?.setItem(key, value);
}

export async function deleteSecret(key: string): Promise<void> {
  storage()?.removeItem(key);
}
