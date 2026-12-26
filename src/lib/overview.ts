/** What the TV overview says about the house, worked out from the hub's devices. */

import { activeAccent } from './cube/appearance';
import { isOn, stateValue, toggleChannels } from './cube/capabilities';
import type { Device } from './cube/types';
import { stateText, type Appliance, type HomeDevices } from './home/bridge';
import { temperatureSensors } from './weather/outdoor';

/** Readings that are not a room's: pipes, and sensors outside that no outdoor room gives away. */
const NOT_A_ROOM = /out(side|door)|flow|return|tank|boiler|water|freezer|fridge/i;
const ROOM_SENSORS = ['temperatureSensor', 'temperatureAndHumiditySensor'];

export interface RoomReading {
  key: string;
  name: string;
  temperature: number;
  humidity?: number;
}

/** Room sensors that answer, favourites first. */
export function roomReadings(devices: Device[], outside: string | undefined, pinned: (d: Device) => number | undefined): RoomReading[] {
  return temperatureSensors(devices)
    .filter(({ device, outdoor }) => device.online && !outdoor && device.serial_number !== outside && ROOM_SENSORS.includes(device.display_category) && !NOT_A_ROOM.test(device.name))
    .sort((a, b) => (pinned(a.device) ?? Infinity) - (pinned(b.device) ?? Infinity))
    .map(({ device, value }) => {
      const humidity = stateValue(device.state, 'humidity', 'humidity');
      return { key: device.serial_number, name: device.name, temperature: value, humidity: typeof humidity === 'number' ? humidity : undefined };
    });
}

/** Things somebody should know about, the most pressing first. */
export function attention(devices: Device[], home: HomeDevices | undefined): string[] {
  const out: string[] = [];
  const live = devices.filter((d) => d.online);
  for (const d of live) if (activeAccent(d)?.tone === 'alert') out.push(`${d.name}: ${d.display_category === 'smokeDetector' ? 'smoke!' : d.display_category === 'waterLeakDetector' ? 'water!' : 'alert!'}`);
  const open = live.filter((d) => d.display_category === 'contactSensor' && activeAccent(d));
  if (open.length) out.push(open.length === 1 ? `${open[0].name} open` : `${open.length} doors or windows open`);
  for (const a of home?.appliances ?? []) {
    if (!a.online) continue;
    if (a.state === 'attention' || a.state === 'error') out.push(`${a.name}: ${stateText(a).toLowerCase()}`);
    if (a.kind === 'fridge' && a.door === 'open') out.push(`${a.name} door open`);
    for (const n of a.notices) out.push(`${a.name}: ${n.toLowerCase()}`);
  }
  for (const d of live) {
    const battery = stateValue(d.state, 'battery', 'battery');
    if (typeof battery === 'number' && battery >= 0 && battery <= 10) out.push(`${d.name}: battery ${battery}%`);
  }
  const offline = devices.length - live.length;
  if (offline) out.push(`${offline} device${offline === 1 ? '' : 's'} offline`);
  return out;
}

/** Lights, plugs, climate and fans that are on. */
export function switchedOn(devices: Device[]): Device[] {
  // A motion sensor that sees somebody is "active" too, but nobody left it on.
  return devices.filter((d) => activeAccent(d) && (isOn(d) !== undefined || toggleChannels(d).length > 0));
}

/** Machines that are at it, or done and waiting to be emptied. */
export function runningAppliances(home: HomeDevices | undefined): Appliance[] {
  return (home?.appliances ?? []).filter((a) => a.online && a.kind !== 'fridge' && ['scheduled', 'running', 'paused', 'finished'].includes(a.state));
}
