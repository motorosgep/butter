/**
 * The TV and the appliances, through the ihost-bridge add-on: what each is
 * doing and when it finishes, and the few things that can be asked of it. A
 * machine starts from here only while its own remote start is switched on, so
 * the button appears just then.
 */

import * as Linking from 'expo-linking';
import { useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { Slider } from '@/components/slider';
import { Text } from '@/components/text';
import { Body, Button, Card, Chip, Empty, Heading, Icon, Row, Screen, SwitchCard, useColors } from '@/components/ui';
import { APPLIANCE_ICONS, stateText, timeLeft, type Appliance, type Tv, type ZoneTemperature } from '@/lib/home/bridge';
import { useHomeDevices, type HomeState } from '@/lib/home/store';

const MAKERS: Record<string, string> = { homeconnect: 'Home Connect', thinq: 'LG ThinQ' };

export default function AppliancesScreen() {
  const c = useColors();
  const state = useHomeDevices();
  const { home, unavailable, error, loading, refresh, bridgeUrl } = state;
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  let body;
  if (unavailable) body = <Empty icon="lan-disconnect" title="Appliances not available" body={unavailable} />;
  else if (!home) body = loading ? <ActivityIndicator style={{ marginTop: 40 }} /> : <Empty icon="alert-circle-outline" title="Could not read the appliances" body={error} />;
  else if (!home.tv && !home.appliances.length && !Object.keys(home.errors).length) {
    body = (
      <>
        <Empty icon="washing-machine" title="Nothing set up yet" body="Add an LG TV, LG ThinQ or Home Connect (Bosch, Siemens, Neff) on the ihost-bridge add-on's web page. They then show here." />
        {bridgeUrl ? <Button title="Open the bridge" variant="secondary" icon="open-in-new" onPress={() => void Linking.openURL(bridgeUrl)} /> : null}
      </>
    );
  } else {
    body = (
      <View style={{ gap: 12 }}>
        {[error, ...Object.entries(home.errors).map(([maker, text]) => `${MAKERS[maker] ?? maker}: ${text}`)].filter(Boolean).map((text) => (
          <Card key={text}>
            <Row>
              <Icon name="alert-circle-outline" size={20} color={c.danger} />
              <Body style={{ flex: 1 }}>{text}</Body>
            </Row>
          </Card>
        ))}
        {home.tv ? <TvCards tv={home.tv} state={state} /> : null}
        {home.appliances.map((a) => (
          <ApplianceCard key={a.id} a={a} state={state} />
        ))}
      </View>
    );
  }

  return (
    <Screen edges={['left', 'right', 'bottom']}>
      <ScrollView contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}>
        {body}
      </ScrollView>
    </Screen>
  );
}

function useAsk() {
  const [busy, setBusy] = useState(false);
  const ask = (work: Promise<void>) => {
    setBusy(true);
    work.catch((e: unknown) => Alert.alert('That did not work', e instanceof Error ? e.message : String(e))).finally(() => setBusy(false));
  };
  return { busy, ask };
}

function TvCards({ tv, state }: { tv: Tv; state: HomeState }) {
  const c = useColors();
  const { busy, ask } = useAsk();
  const [drag, setDrag] = useState<number>();
  const volume = tv.volume ?? undefined;
  const status = tv.error ?? (tv.on ? (tv.showing ?? 'On') : tv.starting ? 'Starting…' : tv.can_wake ? 'Off' : 'Off; it can only be switched on at the TV');
  const inputs = tv.inputs?.filter((i) => i.connected || i.app === tv.app) ?? [];

  return (
    <>
      <SwitchCard value={!!tv.on} disabled={busy || (!tv.on && !tv.can_wake)} onChange={(on) => ask(state.tv({ power: on }))}>
        <Row>
          <Icon name="television" size={24} color={tv.on ? c.accent : c.textSecondary} />
          <View style={{ flex: 1 }}>
            <Heading>{tv.name || 'LG TV'}</Heading>
            <Body muted>{status}</Body>
          </View>
        </Row>
      </SwitchCard>
      {tv.on ? (
        <Card>
          {volume !== undefined ? (
            <>
              <Row between>
                <Heading>Volume</Heading>
                <Text style={[styles.volume, { color: tv.muted ? c.textSecondary : c.text }]}>{tv.muted ? 'Muted' : (drag ?? volume)}</Text>
              </Row>
              <Slider
                value={volume}
                min={0}
                max={100}
                nudge={2}
                onChange={setDrag}
                onRelease={(v) => {
                  setDrag(undefined);
                  ask(state.tv({ volume: v }));
                }}
              />
            </>
          ) : null}
          <Row style={styles.wrap}>
            <Button title={tv.muted ? 'Unmute' : 'Mute'} icon={tv.muted ? 'volume-high' : 'volume-off'} variant="secondary" onPress={() => ask(state.tv({ mute: !tv.muted }))} />
            <Button title="Play" icon="play" variant="secondary" onPress={() => ask(state.tv({ media: 'play' }))} />
            <Button title="Pause" icon="pause" variant="secondary" onPress={() => ask(state.tv({ media: 'pause' }))} />
          </Row>
          {inputs.length ? <Heading style={styles.group}>Inputs</Heading> : null}
          <Row style={styles.wrap}>
            {inputs.map((i) => (
              <Chip key={i.id} label={i.label} selected={i.app === tv.app} onPress={() => ask(state.tv({ input: i.id }))} />
            ))}
          </Row>
          {tv.apps?.length ? <Heading style={styles.group}>Apps</Heading> : null}
          <Row style={styles.wrap}>
            {tv.apps?.map((a) => <Chip key={a.id} label={a.title} selected={a.id === tv.app} onPress={() => ask(state.tv({ app: a.id }))} />)}
          </Row>
        </Card>
      ) : null}
    </>
  );
}

function ApplianceCard({ a, state }: { a: Appliance; state: HomeState }) {
  const c = useColors();
  const { busy, ask } = useAsk();
  const left = timeLeft(a, state.now);
  const alarming = a.state === 'attention' || a.state === 'error';
  const color = !a.online || a.state === 'off' ? c.textSecondary : alarming ? c.danger : a.state === 'finished' ? c.ok : c.accent;
  const door = a.kind !== 'fridge' && a.door === 'open' ? 'door open' : undefined;

  const stop = () =>
    Alert.alert(`Stop the ${a.name}?`, 'The program ends where it is and cannot be picked up again.', [
      { text: 'Keep running', style: 'cancel' },
      { text: 'Stop', style: 'destructive', onPress: () => ask(state.appliance(a.id, 'stop')) },
    ]);
  const start = () =>
    Alert.alert(`Start the ${a.name}?`, a.program ? `It runs ${a.program}, as set on the machine.` : 'It runs the program set on the machine.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Start', onPress: () => ask(state.appliance(a.id, 'start')) },
    ]);

  return (
    <Card>
      <Row>
        <Icon name={APPLIANCE_ICONS[a.kind]} size={26} color={color} />
        <View style={{ flex: 1 }}>
          <Heading>{a.name}</Heading>
          <Body muted>{[stateText(a), a.program, door].filter(Boolean).join(' · ')}</Body>
        </View>
        {left && a.ends_at ? (
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={[styles.left, { color: c.text }]}>{left}</Text>
            <Body muted style={{ fontSize: 13 }}>{`done ${new Date(a.ends_at * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}</Body>
          </View>
        ) : null}
      </Row>
      {a.progress !== null ? (
        <View style={[styles.track, { backgroundColor: c.backgroundSelected }]}>
          <View style={[styles.fill, { width: `${a.progress}%`, backgroundColor: color }]} />
        </View>
      ) : null}
      {a.temperatures.map((t) => (
        <Zone key={t.zone} zone={t} busy={busy} onSet={(value) => ask(state.appliance(a.id, 'temperature', { zone: t.zone, value }))} />
      ))}
      {a.notices.map((n) => (
        <Row key={n} style={{ marginTop: 10 }}>
          <Icon name="alert-circle-outline" size={18} color={c.danger} />
          <Body>{n}</Body>
        </Row>
      ))}
      {a.actions.length ? (
        <Row style={styles.wrap}>
          {a.actions.includes('start') ? <Button title="Start" icon="play" busy={busy} onPress={start} /> : null}
          {a.actions.includes('stop') ? <Button title="Stop" icon="stop" variant="secondary" busy={busy} onPress={stop} /> : null}
        </Row>
      ) : null}
    </Card>
  );
}

function Zone({ zone, busy, onSet }: { zone: ZoneTemperature; busy: boolean; onSet: (value: number) => void }) {
  const c = useColors();
  const { target, minimum, maximum, step } = zone;
  const settable = target !== null && minimum !== null && maximum !== null;
  return (
    <Row between style={{ marginTop: 12 }}>
      <Body>{zone.zone.charAt(0).toUpperCase() + zone.zone.slice(1)}</Body>
      <Row>
        {settable ? <Button title="" accessibilityLabel={`Colder ${zone.zone}`} icon="minus" variant="secondary" disabled={busy || target - step < minimum} onPress={() => onSet(target - step)} /> : null}
        <Text style={[styles.degrees, { color: c.text }]}>{target === null ? '—' : `${target}°`}</Text>
        {settable ? <Button title="" accessibilityLabel={`Warmer ${zone.zone}`} icon="plus" variant="secondary" disabled={busy || target + step > maximum} onPress={() => onSet(target + step)} /> : null}
      </Row>
    </Row>
  );
}

const styles = StyleSheet.create({
  content: { padding: 16, paddingBottom: 40 },
  wrap: { flexWrap: 'wrap', marginTop: 12 },
  group: { fontSize: 15, marginTop: 18 },
  volume: { fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] },
  left: { fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] },
  degrees: { fontSize: 20, fontWeight: '700', minWidth: 52, textAlign: 'center', fontVariant: ['tabular-nums'] },
  track: { height: 6, borderRadius: 3, marginTop: 12, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
