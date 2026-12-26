/**
 * The TV and the appliances for the Appliances screen and the Home card: read
 * from the ihost-bridge add-on every quarter minute while mounted, and
 * controlled through it. The bridge follows the machines itself, so asking it
 * often costs nothing at the makers.
 */

import { useCallback, useEffect, useRef, useState } from 'react';

import { hubToken, selectActiveHub, useHub } from '../hub/store';
import { fetchHome, HomeUnavailable, sendAppliance, sendTv, type HomeDevices, type TvCommand } from './bridge';
import { demoAppliance, demoHome, demoTv } from './demo';

const EVERY = 15_000;

export interface HomeState {
  home?: HomeDevices;
  /** When `home` was read, in milliseconds; count down from this. */
  now: number;
  error?: string;
  /** No bridge, or one that cannot do this. */
  unavailable?: string;
  loading: boolean;
  bridgeUrl?: string;
  refresh(): Promise<void>;
  tv(command: TvCommand): Promise<void>;
  appliance(id: string, action: string, body?: { zone?: string; value?: number }): Promise<void>;
}

export function useHomeDevices(): HomeState {
  const hub = useHub(selectActiveHub);
  const history = useHub((s) => s.history);
  const historyStatus = useHub((s) => s.historyStatus);
  const demo = !!hub?.demo;
  const hubId = hub?.id;
  const bridgeUrl = !demo && history && /^https?:/.test(history.baseUrl) ? history.baseUrl : undefined;
  const [read, setRead] = useState<{ home: HomeDevices; now: number }>();
  const [error, setError] = useState<string>();
  const [unavailable, setUnavailable] = useState<string>();
  const [loading, setLoading] = useState(true);
  const live = useRef(true);
  // A read that was already on its way when a command went out would show the old state again.
  const commands = useRef(0);

  const token = useCallback(async () => {
    const t = hubId ? await hubToken(hubId) : null;
    if (!t) throw new HomeUnavailable('no hub token on this phone; pair the hub again');
    return t;
  }, [hubId]);

  const refresh = useCallback(async () => {
    if (demo) {
      setRead((r) => ({ home: r?.home ?? demoHome(Date.now()), now: Date.now() }));
      setLoading(false);
      return;
    }
    if (!bridgeUrl) return;
    const before = commands.current;
    try {
      const home = await fetchHome(bridgeUrl, await token());
      if (!live.current || before !== commands.current) return;
      setRead({ home, now: Date.now() });
      setError(undefined);
      setUnavailable(undefined);
    } catch (e) {
      if (!live.current) return;
      const message = e instanceof Error ? e.message : String(e);
      if (e instanceof HomeUnavailable) setUnavailable(message);
      else setError(message);
    } finally {
      if (live.current) setLoading(false);
    }
  }, [bridgeUrl, demo, token]);

  useEffect(() => {
    live.current = true;
    const first = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => void refresh(), EVERY);
    return () => {
      live.current = false;
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [refresh]);

  const tv = useCallback(
    async (command: TvCommand) => {
      commands.current += 1;
      if (demo) {
        setRead((r) => r && { ...r, home: demoTv(r.home, command) });
        return;
      }
      if (!bridgeUrl) throw new Error('no bridge');
      // Volume is pressed several times in a row: show it at once and let the TV correct it.
      if ('volume' in command) setRead((r) => r && { ...r, home: demoTv(r.home, command) });
      const next = await sendTv(bridgeUrl, await token(), command);
      if (live.current && !('volume' in command)) setRead((r) => r && { ...r, home: { ...r.home, tv: next } });
      // The TV reports the change a moment after it took the command.
      setTimeout(() => void refresh(), 1_500);
    },
    [bridgeUrl, demo, refresh, token],
  );

  const appliance = useCallback(
    async (id: string, action: string, body: { zone?: string; value?: number } = {}) => {
      commands.current += 1;
      if (demo) {
        setRead((r) => r && { ...r, home: demoAppliance(r.home, id, action, body, Date.now()) });
        return;
      }
      if (!bridgeUrl) throw new Error('no bridge');
      await sendAppliance(bridgeUrl, await token(), id, action, body);
      setTimeout(() => void refresh(), 6_000);
    },
    [bridgeUrl, demo, refresh, token],
  );

  const missing = !demo && !bridgeUrl && historyStatus !== 'checking' ? 'No ihost-bridge add-on found next to the hub.' : undefined;
  return { home: read?.home, now: read?.now ?? 0, error, unavailable: missing ?? unavailable, loading: missing ? false : loading, bridgeUrl, refresh, tv, appliance };
}
