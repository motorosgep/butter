/**
 * The whole house on one screen, for a TV: made to be read from the sofa and
 * left on, so nothing scrolls and nothing needs the remote. OK opens the
 * devices. Butter starts here on a TV and comes back after a few idle minutes
 * (tv-idle.ts).
 *
 * OLED panels wear where a picture stays bright and still. So after a few
 * minutes the overview rests: black behind dimmed text, no cards, and its
 * blocks change places every so often. The picture also drifts a little every
 * minute from the start, and after half an hour the TV's own screensaver may
 * have the screen.
 */

import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, useFocusEffect } from 'expo-router';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Pressable } from '@/components/pressable';
import { Text } from '@/components/text';
import { Icon, cardChrome, useColors } from '@/components/ui';
import { activeAccent, legibleOn, pinnedAt, temperatureColor } from '@/lib/cube/appearance';
import { capitalise } from '@/lib/cube/capabilities';
import { useClimate } from '@/lib/climate/store';
import { APPLIANCE_ICONS, stateText, timeLeft } from '@/lib/home/bridge';
import { useHomeDevices } from '@/lib/home/store';
import { selectActiveHub, useDeviceList, useHub } from '@/lib/hub/store';
import { TV_EDGE } from '@/lib/tv';
import { attention, roomReadings, runningAppliances, switchedOn } from '@/lib/overview';
import { useHomeSolar } from '@/lib/solar/store';
import { useForecast } from '@/lib/weather/forecast';
import { describeCode, localHour } from '@/lib/weather/open-meteo';
import { outdoorReading, useNow } from '@/lib/weather/outdoor';
import { FixedScheme } from '@/theme';

const AWAKE = 'overview';
/** After this long the TV's own screensaver and sleep timer may have it. */
const AWAKE_MS = 30 * 60_000;
const REST_AFTER = 5 * 60_000;
/** At rest the blocks change places this often. */
const MOVE_EVERY = 8 * 60_000;
/** Drift per minute, in steps; kept within the empty edge around the page. */
const DRIFT: [number, number][] = [[0, 0], [8, 3], [16, 6], [10, 10], [2, 6], [-6, 9], [-14, 4], [-16, -3], [-8, -9], [0, -5], [8, -10], [14, -4]];

/** Whether the overview is resting, for the panels in it. */
const Resting = createContext(false);
const MAX_ROOMS = 6;
const LINES = 3;

/** Always dark: a bright screen in the corner of the eye is no overview, and wears the panel. */
export default function OverviewScreen() {
  return (
    <FixedScheme.Provider value="dark">
      <Overview />
    </FixedScheme.Provider>
  );
}

function Overview() {
  const c = useColors();
  const now = useNow(5_000);
  const hub = useHub(selectActiveHub);
  const status = useHub((s) => s.status);
  const devices = useDeviceList();
  const { home, now: homeAt } = useHomeDevices();

  // When somebody last came to this screen.
  const [since, setSince] = useState(() => Date.now());
  useFocusEffect(
    useCallback(() => {
      const arrive = setTimeout(() => setSince(Date.now()), 0);
      void activateKeepAwakeAsync(AWAKE).catch(() => undefined);
      const release = setTimeout(() => void deactivateKeepAwake(AWAKE).catch(() => undefined), AWAKE_MS);
      return () => {
        clearTimeout(arrive);
        clearTimeout(release);
        void deactivateKeepAwake(AWAKE).catch(() => undefined);
      };
    }, []),
  );

  const date = new Date(now);
  const hour = date.getHours();
  const night = hour >= 23 || hour < 6;
  const [dx, dy] = DRIFT[Math.floor(now / 60_000) % DRIFT.length];
  const resting = now - since > REST_AFTER;
  const place = resting ? Math.floor((now - since) / MOVE_EVERY) % 4 : 0;
  const mirrored = place % 2 === 1;
  const upsideDown = place >= 2;
  const rooms = roomReadings(devices, hub?.outsideSensor, pinnedAt).slice(0, MAX_ROOMS);
  const alerts = attention(devices, home);
  if (status !== 'online' && status !== 'connecting') alerts.unshift('The hub is not answering');
  const on = switchedOn(devices);
  const running = runningAppliances(home);

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Open the devices" onPress={() => router.push('/(tabs)')} ring={false} style={[styles.screen, { backgroundColor: resting || night ? '#000000' : c.background }]}>
      <Resting.Provider value={resting || night}>
      <View style={[styles.page, { transform: [{ translateX: dx }, { translateY: dy }], opacity: night ? 0.4 : resting ? 0.6 : 1 }, upsideDown && { flexDirection: 'column-reverse' }]}>
        <View style={[styles.top, mirrored && { flexDirection: 'row-reverse' }]}>
          <View>
            <Text style={[styles.clock, { color: c.text, fontWeight: c.type.hero }]}>{date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</Text>
            <Text style={[styles.date, { color: legibleOn(c.accent, c.readingShade) }]}>{date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
          </View>
          <Weather outside={outdoorReading(devices, hub?.outsideSensor, now)} left={mirrored} />
        </View>

        {rooms.length ? (
          <View style={[styles.row, mirrored && { flexDirection: 'row-reverse' }]}>
            {rooms.map((r) => (
              <Panel key={r.key} style={styles.room}>
                <Text numberOfLines={1} style={[styles.label, { color: c.textSecondary }]}>
                  {r.name}
                </Text>
                <Text style={[styles.reading, { color: legibleOn(temperatureColor(r.temperature, c.readings.temperature), c.readingShade), fontWeight: c.type.hero }]}>{`${r.temperature.toFixed(1)}°`}</Text>
                <Text style={[styles.sub, { color: c.textSecondary }]}>{r.humidity === undefined ? ' ' : `${Math.round(r.humidity)}% humidity`}</Text>
              </Panel>
            ))}
          </View>
        ) : null}

        <View style={[styles.row, styles.bottom, mirrored && { flexDirection: 'row-reverse' }]}>
          <Energy />
          <Panel style={styles.block}>
            <Text style={[styles.label, { color: c.textSecondary }]}>{on.length || home?.tv?.on ? 'On now' : 'Everything is off'}</Text>
            {home?.tv?.on ? <Line icon="television" text={home.tv.name ?? 'TV'} color={c.accent} /> : null}
            <Lines items={on} room={LINES - (home?.tv?.on ? 1 : 0)} more="on" render={(d) => <Line key={d.serial_number} dot={c.state[activeAccent(d)?.tone ?? 'on']} text={d.name} />} />
          </Panel>
          {running.length ? (
            <Panel style={[styles.block, styles.wider]}>
              <Text style={[styles.label, { color: c.textSecondary }]}>Appliances</Text>
              <Lines items={running} room={LINES} more="running" render={(a) => <Line key={a.id} icon={APPLIANCE_ICONS[a.kind]} color={a.state === 'finished' ? c.ok : c.accent} text={a.kind === 'other' ? a.name : capitalise(a.kind)} value={timeLeft(a, Math.max(now, homeAt)) ?? stateText(a)} />} />
            </Panel>
          ) : null}
          <Panel style={styles.block}>
            <Text style={[styles.label, { color: c.textSecondary }]}>{alerts.length ? 'Worth a look' : 'All is well'}</Text>
            {alerts.length ? <Lines items={alerts} room={LINES} more="things" render={(text) => <Line key={text} dot={c.danger} text={text} />} /> : <Line icon="check-circle-outline" color={c.ok} text={`${devices.length} devices live`} />}
          </Panel>
        </View>
        <Text style={[styles.hint, { color: c.textSecondary, opacity: resting ? 0 : 0.7 }]}>OK for the devices</Text>
      </View>
      </Resting.Provider>
    </Pressable>
  );
}

function Panel({ children, style }: { children: ReactNode; style: StyleProp<ViewStyle> }) {
  const c = useColors();
  const resting = useContext(Resting);
  return <View style={[styles.panel, resting ? null : [{ backgroundColor: c.backgroundElement, borderRadius: c.shape.cardRadius }, cardChrome(c, false)], style]}>{children}</View>;
}

/** As many lines as fit, and how many were left out. */
function Lines<T>({ items, room, more, render }: { items: T[]; room: number; more: string; render: (item: T) => ReactNode }) {
  const c = useColors();
  const shown = items.length > room ? room - 1 : items.length;
  return (
    <>
      {items.slice(0, shown).map(render)}
      {items.length > shown ? <Text style={[styles.more, { color: c.textSecondary }]}>{shown ? `and ${items.length - shown} more` : `${items.length} ${more}`}</Text> : null}
    </>
  );
}

function Line({ icon, dot, color, text, value }: { icon?: string; dot?: string; color?: string; text: string; value?: string }) {
  const c = useColors();
  return (
    <View style={styles.line}>
      {icon ? <Icon name={icon} size={18} color={color} /> : <View style={[styles.dot, { backgroundColor: dot }]} />}
      <Text numberOfLines={1} style={[styles.lineText, { color: c.text }]}>
        {text}
      </Text>
      {value ? <Text style={[styles.lineText, styles.value, { color: c.text }]}>{value}</Text> : null}
    </View>
  );
}

function Weather({ outside, left }: { outside?: number; left: boolean }) {
  const c = useColors();
  const place = useHub(selectActiveHub)?.place;
  const { forecast } = useForecast(place);
  if (!forecast) {
    return outside === undefined ? null : <Text style={[styles.outside, { color: c.text, fontWeight: c.type.hero }]}>{`${outside.toFixed(1)}°`}</Text>;
  }
  const { current, daily, hourly, utcOffset } = forecast;
  const condition = describeCode(current.code, current.isDay);
  const today = daily[0];
  const hours = hourly.filter((h) => h.time > current.time).filter((_, i) => i % 2 === 0).slice(0, 5);
  return (
    <View style={[styles.weather, left && { alignItems: 'flex-start' }]}>
      <View style={styles.weatherNow}>
        <Icon name={condition.icon} size={56} color={condition.icon === 'weather-sunny' ? c.sky.sun : c.text} />
        <Text style={[styles.outside, { color: c.text, fontWeight: c.type.hero }]}>{`${Math.round(outside ?? current.temperature)}°`}</Text>
        <View style={{ maxWidth: 150 }}>
          <Text numberOfLines={2} style={[styles.condition, { color: c.text }]}>
            {condition.label}
          </Text>
          {today ? <Text style={[styles.sub, { color: c.textSecondary }]}>{`${Math.round(today.max)}° / ${Math.round(today.min)}°`}</Text> : null}
        </View>
      </View>
      <View style={styles.hours}>
        {hours.map((h) => (
          <View key={h.time} style={styles.hour}>
            <Text style={[styles.sub, { color: c.textSecondary }]}>{String(localHour(h.time, utcOffset)).padStart(2, '0')}</Text>
            <Icon name={describeCode(h.code, h.isDay).icon} size={22} color={h.rainChance >= 30 ? c.rain : c.text} />
            <Text style={[styles.hourTemperature, { color: c.text }]}>{`${Math.round(h.temperature)}°`}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Heating and solar, whichever the home has. */
function Energy() {
  const c = useColors();
  const { climate } = useClimate();
  const { solar } = useHomeSolar();
  const heating = climate?.settings.enabled ? climate : undefined;
  if (!heating && !solar) return null;
  return (
    <Panel style={[styles.block, styles.wider]}>
      <Text style={[styles.label, { color: c.textSecondary }]}>{heating && solar ? 'Heating and solar' : heating ? 'Heating' : 'Solar'}</Text>
      {heating ? <Line icon={heating.heating ? 'fire' : 'thermostat'} color={heating.heating ? c.accent : c.textSecondary} text="Heating" value={`${heating.room !== null ? heating.room.toFixed(1) : '—'} → ${heating.settings.target.toFixed(1)}°`} /> : null}
      {solar ? <Line icon="solar-power-variant" color={solar.power > 0 ? c.accent : c.textSecondary} text="Solar now" value={`${solar.power.toFixed(2)} kW`} /> : null}
      {solar ? <Line icon="weather-sunny" color={c.textSecondary} text="Today" value={`${solar.today.toFixed(1)} kWh`} /> : null}
    </Panel>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  page: { flex: 1, justifyContent: 'space-between', paddingHorizontal: TV_EDGE.horizontal + 10, paddingVertical: TV_EDGE.vertical + 8 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  clock: { fontSize: 104, lineHeight: 108, letterSpacing: -4, fontVariant: ['tabular-nums'] },
  date: { fontSize: 20, fontWeight: '600', marginLeft: 4 },
  weather: { alignItems: 'flex-end', gap: 10, marginTop: 8 },
  weatherNow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  outside: { fontSize: 64, lineHeight: 70, letterSpacing: -2, fontVariant: ['tabular-nums'] },
  condition: { fontSize: 18, fontWeight: '700' },
  hours: { flexDirection: 'row', gap: 22 },
  hour: { alignItems: 'center', gap: 4, minWidth: 34 },
  hourTemperature: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', gap: 12 },
  bottom: { minHeight: 142 },
  panel: { padding: 14 },
  room: { flex: 1, minWidth: 0, maxWidth: 230 },
  block: { flex: 1, minWidth: 0, gap: 8 },
  wider: { flex: 1.15 },
  label: { fontSize: 14, fontWeight: '700' },
  reading: { fontSize: 40, lineHeight: 48, letterSpacing: -1.5, marginTop: 4, fontVariant: ['tabular-nums'] },
  sub: { fontSize: 14, fontVariant: ['tabular-nums'] },
  line: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  dot: { width: 9, height: 9, borderRadius: 5, marginHorizontal: 4 },
  lineText: { fontSize: 16, fontWeight: '600', flexShrink: 1 },
  value: { marginLeft: 'auto', flexShrink: 0, fontVariant: ['tabular-nums'] },
  more: { fontSize: 14, fontWeight: '600', marginLeft: 26 },
  hint: { fontSize: 12, textAlign: 'center' },
});
