/**
 * Waiting for the user to press Allow on the hub.
 *
 * The apps ask the gateway for a token every two seconds themselves. In a browser that fails on
 * phones: the user switches to the hub console in another tab, and the browser pauses Butter's
 * page, so the requests stop and the hub never shows its dialog. So on the web the bridge that
 * serves Butter does the asking (`/butter/pair`), and the page collects the token when it is back.
 */

import { CubeClient, CubeError, sleep } from '../cube/client';
import { pageOrigin } from './discovery';

const TIMEOUT_MS = 300_000;

/** Resolves with the hub token once Allow is pressed; `onSeconds` reports how long it has been waiting. */
export async function waitForHubToken(baseUrl: string, onSeconds: (s: number) => void, cancelled: () => boolean): Promise<string> {
  if (pageOrigin() === undefined) {
    return new CubeClient({ baseUrl, appName: 'Butter' }).waitForToken(TIMEOUT_MS, 2_000, (n) => onSeconds(n * 2));
  }
  const start = await fetch(`${baseUrl}/butter/pair`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ app_name: 'Butter' }),
  });
  const started = (await start.json()) as { id?: string; error?: string };
  if (!start.ok || !started.id) throw new CubeError(started.error ?? `the bridge answered ${start.status}`);
  const begun = Date.now();
  while (!cancelled()) {
    await sleep(2_000);
    onSeconds(Math.round((Date.now() - begun) / 1000));
    try {
      const res = await fetch(`${baseUrl}/butter/pair/${started.id}`, { cache: 'no-store' });
      const status = (await res.json()) as { state: 'waiting' | 'done' | 'failed'; token?: string; error?: string };
      if (status.state === 'done' && status.token) return status.token;
      if (status.state === 'failed') throw new CubeError(status.error ?? 'pairing failed');
    } catch (error) {
      if (error instanceof CubeError) throw error;
      // the bridge was unreachable for a moment (or the page just woke up); keep asking
    }
  }
  void fetch(`${baseUrl}/butter/pair/${started.id}`, { method: 'DELETE' }).catch(() => undefined);
  throw new CubeError('cancelled');
}
