import { useMemo, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';


import { AppliancesTile } from '@/components/appliances-tile';
import { DeviceTile } from '@/components/device-tile';
import { HeatingTile } from '@/components/heating-tile';
import { HomeHeader } from '@/components/home-header';
import { NetworkTile } from '@/components/network-tile';
import { SolarTile } from '@/components/solar-tile';
import { StatusBanner } from '@/components/status-banner';
import { WeatherTile } from '@/components/weather-tile';
import { Body, Empty, Screen, useColors } from '@/components/ui';
import { pinnedAt } from '@/lib/cube/appearance';
import { isOn, roomOf } from '@/lib/cube/capabilities';
import type { Device } from '@/lib/cube/types';
import { selectActiveHub, useDeviceList, useHub } from '@/lib/hub/store';
import { TV } from '@/lib/tv';
import { Text } from '@/components/text';
import { TAB_BAR_SPACE } from '@/components/tab-bar';

const UNASSIGNED = 'Unassigned';
const COLUMNS = TV ? 3 : 2;

export default function Home() {
  const c = useColors();
  const hub = useHub(selectActiveHub);
  const devices = useDeviceList();
  const refresh = useHub((s) => s.refresh);
  const status = useHub((s) => s.status);
  const [refreshing, setRefreshing] = useState(false);

  const { favourites, sections } = useMemo(() => {
    const pinned = devices.filter((d) => pinnedAt(d) !== undefined).sort((a, b) => (pinnedAt(a) ?? 0) - (pinnedAt(b) ?? 0));
    const rest = devices.filter((d) => pinnedAt(d) === undefined);
    return { favourites: pinned, sections: groupByRoom(rest) };
  }, [devices]);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh().catch(() => undefined);
    setRefreshing(false);
  };

  const glance = (
    <>
      <HomeHeader hubName={hub?.name} devices={devices} status={status} />
      <StatusBanner />
      <WeatherTile />
      <AppliancesTile />
      <HeatingTile />
      <SolarTile />
      <NetworkTile />
    </>
  );
  const tiles = (
    <>
      {devices.length === 0 && status === 'online' ? (
        <Empty icon="home-search" title="No devices yet" body="Pair devices on the hub and they appear here automatically." />
      ) : null}
      {favourites.length ? (
        <View style={styles.section}>
          <RoomHeading title="Favourites" />
          {chunk(favourites, TV ? 2 : 1).map((row, i) => (
            <TileRow key={i} devices={row} columns={TV ? 2 : 1} wide />
          ))}
        </View>
      ) : null}
      <View style={TV ? styles.rooms : null}>
        {sections.map(([room, list]) => {
          // On a TV small rooms share a row; a room is as wide as its tiles need.
          const columns = TV ? Math.min(COLUMNS, list.length) : COLUMNS;
          return (
            <View key={room} style={TV ? [styles.roomTv, { width: `${(columns / COLUMNS) * 100}%` }] : styles.section}>
              <RoomHeading title={room} devices={list} />
              {chunk(list, columns).map((row, i) => (
                <TileRow key={i} devices={row} columns={columns} />
              ))}
            </View>
          );
        })}
      </View>
      {devices.length > 1 && favourites.length === 0 ? (
        <Body muted style={styles.hint}>
          {TV ? 'Open a device and press the star to pin it to Favourites.' : 'Long-press a tile to pin it to Favourites.'}
        </Body>
      ) : null}
    </>
  );

  // A TV is wide and short: the house at a glance stays on the left while the devices scroll on the right.
  if (TV) {
    return (
      <Screen>
        <View style={styles.panes}>
          <ScrollView style={styles.glancePane} contentContainerStyle={styles.pane} showsVerticalScrollIndicator={false}>
            {glance}
          </ScrollView>
          <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.pane} showsVerticalScrollIndicator={false}>
            {tiles}
          </ScrollView>
        </View>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} tintColor={c.textSecondary} />}>
        {glance}
        {tiles}
      </ScrollView>
    </Screen>
  );
}

/** One row of the grid; a short last row keeps its tiles the same width as the rest. */
function TileRow({ devices, columns, wide }: { devices: Device[]; columns: number; wide?: boolean }) {
  return (
    <View style={styles.gridRow}>
      {devices.map((device) => (
        <DeviceTile key={device.serial_number} device={device} wide={wide} />
      ))}
      {Array.from({ length: columns - devices.length }, (_, i) => (
        <View key={`gap-${i}`} style={{ flex: 1 }} />
      ))}
    </View>
  );
}

/** A room's name over its tiles, with how many of its switchable devices are on. */
function RoomHeading({ title, devices }: { title: string; devices?: Device[] }) {
  const c = useColors();
  const switchable = devices?.filter((d) => isOn(d) !== undefined) ?? [];
  const on = switchable.filter((d) => isOn(d)).length;
  return (
    <View style={styles.roomRow}>
      <Text style={[styles.room, { color: c.textSecondary }]}>{title}</Text>
      {switchable.length > 1 ? <Text style={[styles.roomCount, { color: c.textSecondary }]}>{`${on} of ${switchable.length} on`}</Text> : null}
    </View>
  );
}

function groupByRoom(devices: Device[]): [string, Device[]][] {
  const groups = new Map<string, Device[]>();
  for (const d of devices) {
    const room = roomOf(d) ?? UNASSIGNED;
    groups.set(room, [...(groups.get(room) ?? []), d]);
  }
  const rooms = [...groups.keys()].sort((a, b) => (a === UNASSIGNED ? 1 : b === UNASSIGNED ? -1 : a.localeCompare(b)));
  return rooms.map((room) => [room, (groups.get(room) ?? []).sort((a, b) => a.name.localeCompare(b.name))]);
}

function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

const styles = StyleSheet.create({
  content: { padding: 18, paddingBottom: TAB_BAR_SPACE },
  panes: { flex: 1, flexDirection: 'row', gap: 10 },
  glancePane: { flexGrow: 0, width: 276 },
  // Room for the focus ring, which the scroll view would otherwise cut off.
  pane: { padding: 8, paddingBottom: TAB_BAR_SPACE },
  rooms: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6 },
  roomTv: { paddingHorizontal: 6 },
  section: { marginBottom: 0 },
  roomRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 12, marginBottom: 10, marginHorizontal: 4 },
  room: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1 },
  roomCount: { fontSize: 12, fontWeight: '600' },
  gridRow: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  hint: { fontSize: 13, textAlign: 'center', marginTop: 6 },
});
