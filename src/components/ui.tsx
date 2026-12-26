/** Small, themed building blocks shared by every screen. */

import { MaterialCommunityIcons } from '@expo/vector-icons';
import createIconSet from '@expo/vector-icons/createIconSet';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, Switch, View, type PressableProps, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import { SafeAreaView } from 'react-native-safe-area-context';

import { TV } from '@/lib/tv';
import { useTheme, type ResolvedTheme } from '@/theme';

import { Pressable } from './pressable';
import { lucideFor } from './icons';
import lucideGlyphs from './lucide-glyphs.json';
import { Text } from './text';

export { BUTTER, BUTTER_DARK } from '@/theme';

/** The current theme's colours for the current scheme. Same as `useTheme()`; kept for the many screens that call it. */
export function useColors() {
  return useTheme();
}

/**
 * The outline and shadow the theme gives cards and tiles; empty for a flat
 * theme. A hard offset shadow lifts only what is `lifted` (coloured blocks),
 * so idle tiles in such a theme sit flat.
 */
export function cardChrome(c: ResolvedTheme, lifted = true): ViewStyle {
  const { borderWidth, shadow } = c.shape;
  return {
    ...(borderWidth ? { borderWidth, borderColor: c.line } : c.cardOutline ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.cardOutline } : null),
    ...(shadow === 'offset' ? (lifted ? { boxShadow: `4px 4px 0px ${c.line}` } : null) : shadow === 'soft' ? { boxShadow: `0px 1px 2px ${c.shadow}, 0px 6px 18px ${c.shadow}` } : null),
  };
}

/** Text transform for short labels: capitals in themes that shout. */
export function caps(c: ResolvedTheme): TextStyle {
  return c.type.caps ? { textTransform: 'uppercase' } : {};
}

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** The outline variant of an icon when the set has one, to match the line-drawn tiles. */
export function outlineIcon(name: string): string {
  const outline = `${name}-outline`;
  return outline in MaterialCommunityIcons.glyphMap ? outline : name;
}

/** Lucide line icons, from the bundled font (see icons.ts). */
const Lucide = createIconSet(lucideGlyphs as Record<string, number>, 'lucide', require('../../assets/fonts/lucide.ttf'));

/**
 * An icon by its Material Community name, drawn as the matching Lucide line
 * icon when there is one, so every screen shares the designs' thin strokes.
 */
export function Icon({ name, size = 22, color }: { name: string; size?: number; color?: string }) {
  const c = useColors();
  const lucide = lucideFor(name);
  if (lucide) return <Lucide name={lucide} size={size} color={color ?? c.text} />;
  return <MaterialCommunityIcons name={name as IconName} size={size} color={color ?? c.text} />;
}

export function Screen({ children, style, edges }: { children: ReactNode; style?: StyleProp<ViewStyle>; edges?: ('top' | 'bottom' | 'left' | 'right')[] }) {
  const c = useColors();
  return (
    <SafeAreaView edges={edges ?? ['top', 'left', 'right']} style={[styles.screen, { backgroundColor: c.background }, style]}>
      {children}
    </SafeAreaView>
  );
}

export function Title({ children, style }: { children: ReactNode; style?: StyleProp<TextStyle> }) {
  const c = useColors();
  return <Text style={[styles.title, { color: c.text, fontWeight: c.type.title }, style]}>{children}</Text>;
}

export function Heading({ children, style, numberOfLines }: { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const c = useColors();
  return (
    <Text numberOfLines={numberOfLines} style={[styles.heading, { color: c.text }, style]}>
      {children}
    </Text>
  );
}

export function Body({ children, muted, style, numberOfLines }: { children: ReactNode; muted?: boolean; style?: StyleProp<TextStyle>; numberOfLines?: number }) {
  const c = useColors();
  return (
    <Text numberOfLines={numberOfLines} style={[styles.body, { color: muted ? c.textSecondary : c.text }, style]}>
      {children}
    </Text>
  );
}

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  const c = useColors();
  const base = [styles.card, { backgroundColor: c.backgroundElement, borderRadius: c.shape.cardRadius }, cardChrome(c), style];
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [...base, pressed && { opacity: 0.75 }]}>
        {children}
      </Pressable>
    );
  }
  return <View style={base}>{children}</View>;
}

/** A card with a switch at its right. On a TV the whole card is the switch, so the focus ring is easy to see. */
export function SwitchCard({ children, value, disabled, onChange }: { children: ReactNode; value: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  const c = useColors();
  const row = (control: ReactNode) => (
    <Row between>
      <View style={{ flex: 1 }}>{children}</View>
      {control}
    </Row>
  );
  if (!TV) return <Card>{row(<Switch value={value} disabled={disabled} onValueChange={onChange} trackColor={{ true: c.accent }} />)}</Card>;
  return (
    <Card onPress={() => !disabled && onChange(!value)}>
      {row(
        <View style={[styles.pill, { backgroundColor: value ? c.accent : c.backgroundSelected, opacity: disabled ? 0.5 : 1 }]}>
          <Text style={[styles.chipText, { color: value ? c.onAccent : c.text }]}>{value ? 'On' : 'Off'}</Text>
        </View>,
      )}
    </Card>
  );
}

export function Row({ children, style, between }: { children: ReactNode; style?: StyleProp<ViewStyle>; between?: boolean }) {
  return <View style={[styles.row, between && styles.between, style]}>{children}</View>;
}

export function Button({
  title,
  variant = 'primary',
  icon,
  busy,
  style,
  ...props
}: PressableProps & { title: string; variant?: 'primary' | 'secondary' | 'danger'; icon?: string; busy?: boolean; style?: StyleProp<ViewStyle> }) {
  const c = useColors();
  const bg = variant === 'primary' ? c.accent : variant === 'danger' ? c.danger : c.backgroundElement;
  const fg = variant === 'secondary' ? c.text : c.onAccent;
  const textColor = variant === 'danger' ? c.onDanger : fg;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={busy || props.disabled}
      {...props}
      style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: pressed || props.disabled ? 0.6 : 1 }, style]}>
      {busy ? <ActivityIndicator color={textColor} /> : null}
      {!busy && icon ? <Icon name={icon} size={18} color={textColor} /> : null}
      <Text style={[styles.buttonText, { color: textColor }]}>{title}</Text>
    </Pressable>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected?: boolean; onPress?: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={({ pressed }) => [
        styles.chip,
        { backgroundColor: selected ? c.accent : c.backgroundSelected, opacity: pressed ? 0.7 : 1 },
      ]}>
      <Text style={[styles.chipText, { color: selected ? c.onAccent : c.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Empty({ icon, title, body }: { icon: string; title: string; body?: string }) {
  const c = useColors();
  return (
    <View style={styles.empty}>
      <Icon name={icon} size={44} color={c.textSecondary} />
      <Heading style={{ marginTop: 12, textAlign: 'center' }}>{title}</Heading>
      {body ? (
        <Body muted style={{ textAlign: 'center', marginTop: 6 }}>
          {body}
        </Body>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  title: { fontSize: 30, fontWeight: '700', letterSpacing: -0.5 },
  heading: { fontSize: 17, fontWeight: '600' },
  body: { fontSize: 15, lineHeight: 21 },
  card: { borderRadius: 16, padding: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  between: { justifyContent: 'space-between' },
  button: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 12, paddingHorizontal: 18, borderRadius: 12 },
  buttonText: { fontSize: 15, fontWeight: '600' },
  chip: { paddingVertical: 7, paddingHorizontal: 13, borderRadius: 999 },
  pill: { minWidth: 56, alignItems: 'center', paddingVertical: 7, paddingHorizontal: 13, borderRadius: 999 },
  chipText: { fontSize: 14, fontWeight: '500' },
  empty: { alignItems: 'center', paddingVertical: 48, paddingHorizontal: 32 },
});
