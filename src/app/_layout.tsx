import { Archivo_500Medium, Archivo_700Bold, Archivo_800ExtraBold, Archivo_900Black } from '@expo-google-fonts/archivo';
import {
  PlusJakartaSans_300Light,
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/plus-jakarta-sans';
import { Stack, usePathname } from 'expo-router';
import { useEffect } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { useColors } from '@/components/ui';
import { useHub } from '@/lib/hub/store';
import { TV, TV_EDGE } from '@/lib/tv';
import { useIdleOverview } from '@/lib/tv-idle';
import { useAppearance, useSyncSystemScheme } from '@/theme';

export default function RootLayout() {
  const c = useColors();
  const hydrated = useHub((s) => s.hydrated);
  const hydrate = useHub((s) => s.hydrate);
  const lookHydrated = useAppearance((s) => s.hydrated);
  const hydrateLook = useAppearance((s) => s.hydrate);
  useSyncSystemScheme();
  useIdleOverview();
  // The overview turns the whole panel black at rest, so it keeps clear of the edges itself.
  const fullBleed = usePathname() === '/overview';
  // The themes' typefaces (Plus Jakarta Sans for Butter, Archivo for Bold Blocks). If a file fails to load, screens fall back to the system font rather than wait.
  const [fontsLoaded, fontError] = useFonts({
    Archivo_500Medium,
    Archivo_700Bold,
    Archivo_800ExtraBold,
    Archivo_900Black,
    PlusJakartaSans_300Light,
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useEffect(() => {
    void hydrate();
    void hydrateLook();
  }, [hydrate, hydrateLook]);

  if (!hydrated || !lookHydrated || (!fontsLoaded && !fontError)) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.background }}>
        <ActivityIndicator />
      </View>
    );
  }

  const stack = (
    <Stack
      screenOptions={{
        headerTintColor: c.text,
        headerStyle: { backgroundColor: c.background },
        contentStyle: { backgroundColor: c.background },
      }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Home' }} />
      <Stack.Screen name="overview" options={{ headerShown: false, animation: 'fade' }} />
      <Stack.Screen name="onboarding/index" options={{ title: 'Add a hub' }} />
      <Stack.Screen name="onboarding/pair" options={{ title: 'Pair' }} />
      <Stack.Screen name="onboarding/console" options={{ title: 'Hub console', presentation: 'modal' }} />
      <Stack.Screen name="device/[serial]" options={{ title: '' }} />
      <Stack.Screen name="weather" options={{ title: 'Weather' }} />
      <Stack.Screen name="measurements" options={{ title: 'Measurements' }} />
      <Stack.Screen name="solar" options={{ title: 'Solar' }} />
      <Stack.Screen name="traffic" options={{ title: 'Traffic' }} />
      <Stack.Screen name="heating" options={{ title: 'Heating' }} />
      <Stack.Screen name="appliances" options={{ title: 'Appliances' }} />
      <Stack.Screen name="appearance" options={{ title: 'Appearance' }} />
      <Stack.Screen name="outside-sensor" options={{ title: 'Outside sensor' }} />
    </Stack>
  );
  if (!TV) return stack;
  return <View style={{ flex: 1, paddingHorizontal: fullBleed ? 0 : TV_EDGE.horizontal, paddingVertical: fullBleed ? 0 : TV_EDGE.vertical, backgroundColor: c.background }}>{stack}</View>;
}
