/**
 * The hub's web console in the browser version, for the Allow step of pairing.
 *
 * Shown in an iframe rather than a new tab: phone browsers pause background tabs,
 * which would stop the token polling, and the hub only shows its dialog while
 * requests keep arriving.
 */

import { router, Stack, useLocalSearchParams } from 'expo-router';
import { createElement, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Button, useColors } from '@/components/ui';
import { hubConsoleUrl } from '@/lib/hub/discovery';

export default function ConsoleScreen() {
  const c = useColors();
  const { baseUrl } = useLocalSearchParams<{ baseUrl: string }>();
  const [loading, setLoading] = useState(true);

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Stack.Screen
        options={{
          title: 'Hub console',
          presentation: 'modal',
          headerRight: () => <Button title="Done" variant="secondary" onPress={() => router.back()} />,
        }}
      />
      {createElement('iframe', {
        src: hubConsoleUrl(baseUrl),
        title: 'Hub console',
        onLoad: () => setLoading(false),
        style: { flex: 1, border: 'none', width: '100%', height: '100%', backgroundColor: c.background },
      })}
      {loading ? (
        <View style={[styles.center, StyleSheet.absoluteFill]} pointerEvents="none">
          <ActivityIndicator />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
});
