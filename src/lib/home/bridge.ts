/**
 * Household appliances and the LG TV as the ihost-bridge add-on serves them: it
 * keeps the makers' sign-ins, follows their clouds (Home Connect, LG ThinQ) and
 * the TV on the home network, and hands every machine over in one shape. The
 * routes answer only apps paired with the hub, so every request carries the
 * hub's access token.
 */

export type ApplianceKind = 'dishwasher' | 'washer' | 'dryer' | 'fridge' | 'other';
export type ApplianceState = 'off' | 'ready' | 'scheduled' | 'running' | 'paused' | 'finished' | 'attention' | 'error' | 'unknown';

export interface ZoneTemperature {
  /** "fridge", "freezer" … */
  zone: string;
  /** °C */
  target: number | null;
  /** With `maximum`: the target can be changed. */
  minimum: number | null;
  maximum: number | null;
  step: number;
}

export interface Appliance {
  id: string;
  source: 'homeconnect' | 'thinq';
  kind: ApplianceKind;
  name: string;
  brand: string;
  model: string;
  online: boolean;
  state: ApplianceState;
  /** The maker's finer word for what it is doing: "Rinsing". */
  phase: string | null;
  program: string | null;
  /** Epoch seconds. */
  ends_at: number | null;
  progress: number | null;
  door: 'open' | 'closed' | null;
  temperatures: ZoneTemperature[];
  notices: string[];
  /** What can be asked of it right now. */
  actions: ('start' | 'stop')[];
}

export interface Tv {
  configured: boolean;
  name?: string | null;
  model?: string | null;
  on?: boolean;
  /** Asked to switch on, not answering yet. */
  starting?: boolean;
  can_wake?: boolean;
  error?: string | null;
  volume?: number | null;
  muted?: boolean | null;
  /** The app or input on screen. */
  app?: string | null;
  showing?: string | null;
  inputs?: { id: string; app: string; label: string; connected: boolean }[];
  apps?: { id: string; title: string }[];
}

export type TvCommand = { power: boolean } | { volume: number } | { mute: boolean } | { app: string } | { input: string } | { media: 'play' | 'pause' };

export interface HomeDevices {
  appliances: Appliance[];
  /** By maker: why its machines may be out of date. */
  errors: Record<string, string>;
  tv?: Tv;
}

/** The bridge answered, but is too old for this or did not take the token. */
export class HomeUnavailable extends Error {}

async function call<T>(url: string, token: string, body?: unknown): Promise<T> {
  const signal = typeof AbortSignal !== 'undefined' && 'timeout' in AbortSignal ? AbortSignal.timeout(25_000) : undefined;
  const res = await fetch(url, {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  const reply = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.status === 401 || res.status === 403) throw new HomeUnavailable(reply.error ?? 'the bridge did not accept the hub token');
  if (res.status === 404 && !reply.error) throw new HomeUnavailable('the bridge on the hub is too old for appliances; update the add-on');
  if (!res.ok) throw new Error(reply.error ?? `the bridge answered ${res.status}`);
  return reply;
}

export async function fetchHome(baseUrl: string, token: string): Promise<HomeDevices> {
  const [home, tv] = await Promise.all([
    call<{ appliances: Appliance[]; errors: Record<string, string> }>(`${baseUrl}/api/appliances`, token),
    call<Tv>(`${baseUrl}/api/tv`, token),
  ]);
  return { appliances: home.appliances, errors: home.errors, tv: tv.configured ? tv : undefined };
}

export function sendTv(baseUrl: string, token: string, command: TvCommand): Promise<Tv> {
  return call(`${baseUrl}/api/tv`, token, command);
}

export function sendAppliance(baseUrl: string, token: string, id: string, action: string, body: object = {}): Promise<{ appliances: Appliance[]; errors: Record<string, string> }> {
  return call(`${baseUrl}/api/appliances/${encodeURIComponent(id)}/${action}`, token, body);
}

const STATE_WORDS: Record<ApplianceState, string> = {
  off: 'Off',
  ready: 'Ready',
  scheduled: 'Scheduled',
  running: 'Running',
  paused: 'Paused',
  finished: 'Finished',
  attention: 'Needs you',
  error: 'Error',
  unknown: 'No reading yet',
};

export function stateText(a: Appliance): string {
  if (!a.online) return 'Offline';
  if (a.kind === 'fridge') return a.door === 'open' ? 'Door open' : 'Door closed';
  return a.phase ?? STATE_WORDS[a.state];
}

/** "1 h 20 min", or undefined when it is not counting down. `now` in milliseconds. */
export function timeLeft(a: Appliance, now: number): string | undefined {
  if (!a.ends_at) return undefined;
  const minutes = Math.max(1, Math.round((a.ends_at * 1000 - now) / 60_000));
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ''}`;
}

/** Worth a line on Home: busy, done, or asking for something. */
export function isActive(a: Appliance): boolean {
  if (!a.online) return false;
  if (a.notices.length) return true;
  if (a.kind === 'fridge') return a.door === 'open';
  return ['scheduled', 'running', 'paused', 'finished', 'attention', 'error'].includes(a.state);
}

export const APPLIANCE_ICONS: Record<ApplianceKind, string> = {
  dishwasher: 'dishwasher',
  washer: 'washing-machine',
  dryer: 'tumble-dryer',
  fridge: 'fridge-outline',
  other: 'home-automation',
};
