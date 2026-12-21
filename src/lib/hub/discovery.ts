/**
 * Find gateways on the local network.
 *
 * eWeLink CUBE gateways advertise `_ewelink._tcp` over mDNS with an instance
 * name like `ihost-0123456789`, as do eWeLink Wi-Fi devices in LAN mode, so each
 * service is probed and only gateways are listed. Discovery needs a native module, so in Expo Go
 * it degrades to "type the address" (the caller sees `available: false`).
 */

import { Platform } from 'react-native';

import { CubeClient } from '../cube/client';
import type { BridgeInfo } from '../cube/types';

export interface FoundHub {
  /** mDNS instance name, e.g. ihost-0123456789 */
  name: string;
  host: string;
  address: string;
  baseUrl: string;
  info?: BridgeInfo;
}

type ZeroconfLike = {
  on(event: 'resolved', cb: (service: { name: string; host: string; addresses: string[]; ipv4: string[]; port: number }) => void): void;
  on(event: 'error', cb: (error: unknown) => void): void;
  scan(options: { type: string; protocol?: string; domain?: string }): void;
  stop(): void;
  removeDeviceListeners?(): void;
};

function loadZeroconf(): (new () => ZeroconfLike) | undefined {
  // Browsers cannot browse mDNS; the web build is served by the bridge, which knows its hub.
  if (Platform.OS === 'web') return undefined;
  try {
    // Resolved at runtime so Expo Go (which lacks the native module) still runs the app.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const mod = require('react-native-zeroconf') as { default?: new () => ZeroconfLike } | (new () => ZeroconfLike);
    return (typeof mod === 'function' ? mod : mod.default) ?? undefined;
  } catch {
    return undefined;
  }
}

export function discoveryAvailable(): boolean {
  return loadZeroconf() !== undefined;
}

/**
 * Scan for `durationMs`, probing each resolved gateway for its bridge info.
 * Calls `onFound` as hubs appear and resolves with the final list.
 */
export async function scanForHubs(durationMs = 6_000, onFound?: (hub: FoundHub) => void): Promise<FoundHub[]> {
  const Zeroconf = loadZeroconf();
  if (!Zeroconf) return [];
  const zeroconf = new Zeroconf();
  const found = new Map<string, FoundHub>();

  const probed = new Set<string>();

  zeroconf.on('resolved', (service) => {
    const address = service.ipv4?.[0] ?? service.addresses?.find((a) => a.includes('.'));
    if (!address || probed.has(service.name)) return;
    probed.add(service.name);
    const hub: FoundHub = { name: service.name, host: service.host, address, baseUrl: `http://${address}` };
    // Plain eWeLink Wi-Fi devices in LAN mode advertise the same service type as
    // the gateway. Only a gateway answers the bridge endpoint, so list those.
    void new CubeClient({ baseUrl: hub.baseUrl, timeoutMs: 4_000 })
      .bridgeInfo()
      .then((info) => {
        hub.info = info;
        found.set(service.name, hub);
        onFound?.(hub);
      })
      .catch(() => undefined);
  });
  zeroconf.on('error', () => {
    /* keep scanning; a resolve timeout for one service is not fatal */
  });
  zeroconf.scan({ type: 'ewelink', protocol: 'tcp', domain: 'local.' });

  await new Promise((resolve) => setTimeout(resolve, durationMs));
  try {
    zeroconf.stop();
    zeroconf.removeDeviceListeners?.();
  } catch {
    // ignore
  }
  return [...found.values()];
}

/** Normalise what a user typed into a base URL. */
export function normaliseAddress(input: string): string {
  const trimmed = input.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  return /^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`;
}

/** Probe a base URL: resolves with the gateway's info or throws. */
export async function probeHub(baseUrl: string): Promise<BridgeInfo> {
  return new CubeClient({ baseUrl, timeoutMs: 5_000 }).bridgeInfo();
}

/**
 * On the web, Butter is served by ihost-bridge, which forwards `/open-api` to its hub:
 * the page's own origin is the hub's address (the gateway itself sends no CORS headers,
 * so a browser cannot call it from anywhere else). `undefined` in the apps.
 */
export function pageOrigin(): string | undefined {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return undefined;
  return window.location.origin;
}

/**
 * The hub's own web console, for the Allow step of pairing. On the web the hub address
 * is the bridge's Butter port, so the console is the same host on the default port.
 */
export function hubConsoleUrl(baseUrl: string): string {
  if (Platform.OS !== 'web') return baseUrl;
  try {
    const url = new URL(baseUrl);
    return `${url.protocol}//${url.hostname}`;
  } catch {
    return baseUrl;
  }
}
