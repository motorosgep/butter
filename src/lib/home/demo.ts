/** The demo home's TV and appliances: changes stay in memory. */

import type { HomeDevices, TvCommand } from './bridge';

const base = { online: true, phase: null, program: null, ends_at: null, progress: null, door: null, temperatures: [], notices: [], actions: [], model: '' };

export function demoHome(now: number): HomeDevices {
  return {
    errors: {},
    tv: {
      configured: true, name: 'Living room TV', model: 'OLED55C1', on: true, can_wake: true, volume: 14, muted: false, app: 'hdmi1', showing: 'Streamer',
      inputs: [{ id: 'HDMI_1', app: 'hdmi1', label: 'Streamer', connected: true }, { id: 'HDMI_2', app: 'hdmi2', label: 'Console', connected: true }],
      apps: [{ id: 'netflix', title: 'Netflix' }, { id: 'youtube', title: 'YouTube' }, { id: 'browser', title: 'Web browser' }],
    },
    appliances: [
      { ...base, id: 'dw', source: 'homeconnect', kind: 'dishwasher', name: 'Dishwasher', brand: 'Bosch', state: 'running', program: 'Eco 50', ends_at: now / 1000 + 4_800, progress: 62, door: 'closed', notices: ['Salt is low'], actions: ['stop'] },
      { ...base, id: 'wt:washer', source: 'thinq', kind: 'washer', name: 'WashTower washer', brand: 'LG', state: 'finished', actions: [] },
      { ...base, id: 'wt:dryer', source: 'thinq', kind: 'dryer', name: 'WashTower dryer', brand: 'LG', state: 'ready', actions: ['start'] },
      {
        ...base, id: 'fr', source: 'thinq', kind: 'fridge', name: 'Fridge', brand: 'LG', state: 'running', door: 'closed',
        temperatures: [{ zone: 'fridge', target: 3, minimum: 1, maximum: 7, step: 1 }, { zone: 'freezer', target: -18, minimum: -23, maximum: -15, step: 1 }],
      },
    ],
  };
}

export function demoTv(home: HomeDevices, command: TvCommand): HomeDevices {
  const tv = home.tv;
  if (!tv) return home;
  const next = { ...tv };
  if ('power' in command) next.on = command.power;
  if ('volume' in command) next.volume = command.volume;
  if ('mute' in command) next.muted = command.mute;
  const input = 'input' in command ? tv.inputs?.find((i) => i.id === command.input) : undefined;
  const app = 'app' in command ? tv.apps?.find((a) => a.id === command.app) : undefined;
  if (input) Object.assign(next, { app: input.app, showing: input.label });
  if (app) Object.assign(next, { app: app.id, showing: app.title });
  return { ...home, tv: next };
}

export function demoAppliance(home: HomeDevices, id: string, action: string, body: { zone?: string; value?: number }, now: number): HomeDevices {
  return {
    ...home,
    appliances: home.appliances.map((a) => {
      if (a.id !== id) return a;
      if (action === 'temperature') return { ...a, temperatures: a.temperatures.map((t) => (t.zone === body.zone ? { ...t, target: body.value ?? t.target } : t)) };
      return action === 'start' ? { ...a, state: 'running', ends_at: now / 1000 + 5_400, progress: 1, actions: ['stop'] } : { ...a, state: 'ready', ends_at: null, progress: null, actions: ['start'] };
    }),
  };
}
