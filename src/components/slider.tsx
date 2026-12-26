/**
 * A drag slider with no native dependency, for levels such as brightness.
 * The value is committed when the finger lifts, so the hub is not flooded.
 * A TV remote cannot drag, so there it is a bar between − and + buttons.
 */

import { useRef, useState } from 'react';
import { StyleSheet, View, type GestureResponderEvent } from 'react-native';

import { TV } from '@/lib/tv';

import { Pressable } from './pressable';
import { Icon, useColors } from './ui';

const THUMB = 28;
const TRACK = 8;

interface SliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  /** How far one press of − or + goes on a TV; a tenth of the range by default. */
  nudge?: number;
  /** Fill and thumb colour; the accent by default. */
  color?: string;
  trackColor?: string;
  /** Called while dragging, for a live readout. */
  onChange?: (value: number) => void;
  /** Called once when the finger lifts. */
  onRelease: (value: number) => void;
}

export const Slider: (props: SliderProps) => React.ReactElement = TV ? StepSlider : DragSlider;

/** A tenth of the range per press of − or +, each sent straight away. */
function StepSlider({ value, min, max, step = 1, nudge, disabled, color, trackColor, onRelease }: SliderProps) {
  const c = useColors();
  const stride = nudge ?? Math.max(step, Math.round((max - min) / 10 / step) * step);
  const ratio = max > min ? (Math.min(max, Math.max(min, value)) - min) / (max - min) : 0;
  const button = (dir: -1 | 1) => {
    const next = Math.min(max, Math.max(min, value + dir * stride));
    const stuck = disabled || next === value;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dir < 0 ? 'Lower' : 'Raise'}
        onPress={() => !stuck && onRelease(next)}
        style={[styles.stepButton, { backgroundColor: c.backgroundSelected, opacity: stuck ? 0.4 : 1 }]}>
        <Icon name={dir < 0 ? 'minus' : 'plus'} size={22} />
      </Pressable>
    );
  };
  return (
    <View style={styles.stepRow}>
      {button(-1)}
      <View style={[styles.stepTrack, { backgroundColor: trackColor ?? c.backgroundSelected }]}>
        <View style={{ height: TRACK, width: `${ratio * 100}%`, borderRadius: TRACK / 2, backgroundColor: color ?? c.accent }} />
      </View>
      {button(1)}
    </View>
  );
}

function DragSlider({ value, min, max, step = 1, disabled, color, trackColor, onChange, onRelease }: SliderProps) {
  const c = useColors();
  const fill = color ?? c.accent;
  const [width, setWidth] = useState(0);
  const [dragging, setDragging] = useState<number | undefined>();
  const widthRef = useRef(0);
  const latest = useRef(value);

  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n / step) * step));
  const valueAt = (e: GestureResponderEvent) =>
    clamp(min + ((e.nativeEvent.locationX - THUMB / 2) / Math.max(1, widthRef.current - THUMB)) * (max - min));

  const grant = (e: GestureResponderEvent) => {
    const v = valueAt(e);
    latest.current = v;
    setDragging(v);
    onChange?.(v);
  };
  const move = (e: GestureResponderEvent) => {
    const v = valueAt(e);
    if (v === latest.current) return;
    latest.current = v;
    setDragging(v);
    onChange?.(v);
  };
  const release = () => {
    setDragging(undefined);
    onRelease(latest.current);
  };

  const shown = dragging ?? value;
  const ratio = max > min ? (Math.min(max, Math.max(min, shown)) - min) / (max - min) : 0;
  const x = ratio * Math.max(0, width - THUMB);

  return (
    <View
      style={[styles.hit, { opacity: disabled ? 0.4 : 1 }]}
      onLayout={(e) => {
        widthRef.current = e.nativeEvent.layout.width;
        setWidth(e.nativeEvent.layout.width);
      }}
      onStartShouldSetResponder={() => !disabled}
      onMoveShouldSetResponder={() => !disabled}
      onResponderTerminationRequest={() => false}
      onResponderGrant={grant}
      onResponderMove={move}
      onResponderRelease={release}
      onResponderTerminate={() => setDragging(undefined)}
      accessibilityRole="adjustable"
      accessibilityValue={{ min, max, now: shown }}>
      {/* children never take the touch, so locationX stays relative to the whole track */}
      <View pointerEvents="none" style={[styles.track, { backgroundColor: trackColor ?? c.backgroundSelected }]} />
      <View pointerEvents="none" style={[styles.track, styles.fill, { backgroundColor: fill, width: x + THUMB / 2 }]} />
      <View pointerEvents="none" style={[styles.thumb, { left: x, backgroundColor: dragging !== undefined ? fill : c.thumb, borderColor: fill }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  stepRow: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 10 },
  stepButton: { width: 56, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  stepTrack: { flex: 1, height: TRACK, borderRadius: TRACK / 2, overflow: 'hidden' },
  hit: { height: 44, justifyContent: 'center' },
  track: { position: 'absolute', left: THUMB / 2, right: THUMB / 2, height: TRACK, borderRadius: TRACK / 2 },
  fill: { right: undefined },
  thumb: { position: 'absolute', width: THUMB, height: THUMB, borderRadius: THUMB / 2, borderWidth: 3, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 3 },
});
