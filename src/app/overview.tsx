/**
 * The whole house on one screen, for a TV: made to be read from the sofa and
 * left on, so nothing scrolls and nothing needs the remote. OK opens the
 * devices. Butter starts here on a TV and comes back after a few idle minutes
 * (tv-idle.ts).
 *
 * It keeps the TV's own screensaver away for a while, and is kind to OLED
 * panels: the picture shifts a few pixels every minute and dims at night.
 */

import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, type ReactNode } from 'react';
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
import { attention, roomReadings, runningAppliances, switchedOn } from '@/lib/overview';
import { useHomeSolar } from '@/lib/solar/store';
import { useForecast } from '@/lib/weather/forecast';
import { describeCode, localHour } from '@/lib/weather/open-meteo';
import { outdoorReading, useNow } from '@/lib/weather/outdoor';

const AWAKE = 'overview';
/** After this long the TV's own screensaver and sleep timer may have it. */
const AWAKE_MS = 2 * 3600_000;
const SHIFT: [number, number][] = [[0, 0], [5, 0], [5, 4], [0, 4], [-5, 4], [-5, 0], [-5, -4], [0, -4], [5, -4]];
const MAX_ROOMS = 6;
const LINES = 3;

export default function Overview() {
  const c = useColors();
  const now = useNow(5_000);
  const hub = useHub(selectActiveHub);
  const status = useHub((s) => s.status);
  const devices = useDeviceList();
  const { home, now: homeAt } = useHomeDevices();

  useFocusEffect(
    useCallback(() => {
      void activateKeepAwakeAsync(AWAKE).catch(() => undefined);
      const release = setTimeout(() => void deactivateKeepAwake(AWAKE).catch(() => undefined), AWAKE_MS);
      return () => {
        clearTimeout(release);
        void deactivateKeepAwake(AWAKE).catch(() => undefined);
      };
    }, []),
  );

  const date = new Date(now);
  const hour = date.getHours();
  const [dx, dy] = SHIFT[Math.floor(now / 60_000) % SHIFT.length];
  const rooms = roomReadings(devices, hub?.outsideSensor, pinnedAt).slice(0, MAX_ROOMS);
  const alerts = attention(devices, home);
  if (status !== 'online' && status !== 'connecting') alerts.unshift('The hub is not answering');
  const on = switchedOn(devices);
  const running = runningAppliances(home);

  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Open the devices" onPress={() => router.push('/(tabs)')} ring={false} style={styles.screen}>
      <View style={[styles.page, { transform: [{ translateX: dx }, { translateY: dy }], opacity: hour >= 23 || hour < 6 ? 0.45 : 1 }]}>
        <View style={styles.top}>
          <View>
            <Text style={[styles.clock, { color: c.text, fontWeight: c.type.hero }]}>{date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</Text>
            <Text style={[styles.date, { color: legibleOn(c.accent, c.readingShade) }]}>{date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
          </View>
          <Weather outside={outdoorReading(devices, hub?.outsideSensor, now)} />
        </View>

        {rooms.length ? (
          <View style={styles.row}>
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

        <View style={[styles.row, styles.bottom]}>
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
        <Text style={[styles.hint, { color: c.textSecondary }]}>OK for the devices</Text>
      </View>
    </Pressable>
  );
}

function Panel({ children, style }: { children: ReactNode; style: StyleProp<ViewStyle> }) {
  const c = useColors();
  return <View style={[styles.panel, { backgroundColor: c.backgroundElement, borderRadius: c.shape.cardRadius }, cardChrome(c, false), style]}>{children}</View>;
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

function Weather({ outside }: { outside?: number }) {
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
    <View style={styles.weather}>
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
  page: { flex: 1, justifyContent: 'space-between', paddingHorizontal: 10, paddingVertical: 8 },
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
  hint: { fontSize: 12, textAlign: 'center', opacity: 0.7 },
});
