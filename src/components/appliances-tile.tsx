/**
 * The TV and the appliances at a glance, as a card on Home: a line for each
 * that is on, busy, done or asking for something, and a single quiet line when
 * none is. Hidden while the bridge has none set up. Tapping opens the
 * Appliances screen.
 */

import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { APPLIANCE_ICONS, isActive, stateText, timeLeft, type Appliance } from '@/lib/home/bridge';
import { useHomeDevices } from '@/lib/home/store';

import { Text } from './text';
import { Card, Icon, useColors } from './ui';

export function AppliancesTile() {
  const c = useColors();
  const { home, now } = useHomeDevices();
  if (!home || (!home.tv && !home.appliances.length)) return null;
  const active = home.appliances.filter(isActive);
  const tvOn = home.tv?.on;

  return (
    <Card onPress={() => router.push('/appliances')} style={styles.card}>
      {tvOn ? <Line icon="television" name={home.tv?.name ?? 'TV'} detail={home.tv?.showing ?? undefined} value="On" color={c.accent} /> : null}
      {active.map((a) => (
        <Line key={a.id} icon={APPLIANCE_ICONS[a.kind]} name={a.name} detail={lineDetail(a)} value={timeLeft(a, now) ?? stateText(a)} color={a.state === 'attention' || a.state === 'error' ? c.danger : a.state === 'finished' ? c.ok : c.accent} />
      ))}
      {!tvOn && !active.length ? <Line icon="washing-machine" name="Appliances" value="All quiet" color={c.textSecondary} /> : null}
    </Card>
  );
}

function lineDetail(a: Appliance): string | undefined {
  if (a.notices.length) return a.notices.join(', ');
  // The time left takes the value's place, so what it is doing goes here.
  return a.ends_at ? [a.program, a.phase].filter(Boolean).join(' · ') || undefined : (a.program ?? undefined);
}

function Line({ icon, name, detail, value, color }: { icon: string; name: string; detail?: string; value: string; color: string }) {
  const c = useColors();
  return (
    <View style={styles.row}>
      <Icon name={icon} size={22} color={color} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={[styles.name, { color: c.text }]}>
          {name}
        </Text>
        {detail ? (
          <Text numberOfLines={1} style={[styles.detail, { color: c.textSecondary }]}>
            {detail}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.value, { color: c.text }]}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 12, paddingHorizontal: 16, marginBottom: 12, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { fontSize: 14, fontWeight: '700' },
  detail: { fontSize: 12, marginTop: 1 },
  value: { fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
