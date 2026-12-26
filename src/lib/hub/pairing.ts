/**
 * Waiting for the user to press Allow on the hub.
 *
 * The apps ask the gateway for a token every two seconds themselves. In a browser that fails on
 * phones: the user switches to the hub console in another tab, and the browser pauses Butter's
 * page, so the requests stop and the hub never shows its dialog. So on the web the bridge that
 * serves Butter does the asking (`/butter/pair`), and the page collects the token when it is back.
 *
 * The browser may also throw the page away meanwhile and load it afresh. The hub gives the token to
 * one request only, so a fresh page must pick up the request it already has at the bridge: starting
 * another would leave the token with the first one, and the page waiting for good. Hence PENDING_KEY.
 */

import { CubeClient, CubeError, sleep } from '../cube/client';
import { pageOrigin } from './discovery';

const TIMEOUT_MS = 300_000;

/** The bridge's id for the request this browser is waiting on. */
const PENDING_KEY = 'butter.pairing';

/** Resolves with the hub token once Allow is pressed; `onSeconds` reports how long it has been waiting. */
export async function waitForHubToken(baseUrl: string, onSeconds: (s: number) => void, cancelled: () => boolean): Promise<string> {
  if (pageOrigin() === undefined) {
    return new CubeClient({ baseUrl, appName: 'Butter' }).waitForToken(TIMEOUT_MS, 2_000, (n) => onSeconds(n * 2));
  }
  const id = pendingPairing(baseUrl) ?? (await startPairing(baseUrl));
  const begun = Date.now();
  while (!cancelled()) {
    await sleep(2_000);
    onSeconds(Math.round((Date.now() - begun) / 1000));
    try {
      const status = await pairingStatus(baseUrl, id);
      if (status.state !== 'waiting') localStorage.removeItem(PENDING_KEY);
      if (status.state === 'done' && status.token) return status.token;
      if (status.state === 'failed') throw new CubeError(status.error ?? 'pairing failed');
    } catch (error) {
      if (error instanceof CubeError) throw error;
      // the bridge was unreachable for a moment (or the page just woke up); keep asking
    }
  }
  localStorage.removeItem(PENDING_KEY);
  void fetch(`${baseUrl}/butter/pair/${id}`, { method: 'DELETE' }).catch(() => undefined);
  throw new CubeError('cancelled');
}

interface PairingStatus {
  state: 'waiting' | 'done' | 'failed';
  token?: string;
  error?: string;
}

async function pairingStatus(baseUrl: string, id: string): Promise<PairingStatus> {
  const res = await fetch(`${baseUrl}/butter/pair/${id}`, { cache: 'no-store' });
  return (await res.json()) as PairingStatus;
}

/**
 * The request a previous load of this page left at the bridge, if it is still good. Asking for a
 * finished one's status would use up its token, so only the id is checked here, by age.
 */
function pendingPairing(baseUrl: string): string | undefined {
  try {
    const saved = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null') as { baseUrl: string; id: string; at: number } | null;
    if (saved?.baseUrl === baseUrl && Date.now() - saved.at < TIMEOUT_MS) return saved.id;
  } catch {
    // unreadable: start afresh
  }
  return undefined;
}

async function startPairing(baseUrl: string): Promise<string> {
  const start = await fetch(`${baseUrl}/butter/pair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ app_name: 'Butter' }),
  });
  const started = (await start.json()) as { id?: string; error?: string };
  if (!start.ok || !started.id) throw new CubeError(started.error ?? `the bridge answered ${start.status}`);
  localStorage.setItem(PENDING_KEY, JSON.stringify({ baseUrl, id: started.id, at: Date.now() }));
  return started.id;
}
