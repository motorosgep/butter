/**
 * React Native's `Pressable`, plus a ring around whichever one the TV remote is on. Use it
 * instead of React Native's own everywhere, or a control is impossible to find on a TV.
 * On phones and in the browser it is exactly the original.
 */

import { useState } from 'react';
import { Pressable as RNPressable, type PressableProps } from 'react-native';

import { TV } from '@/lib/tv';
import { noteActivity } from '@/lib/tv-idle';
import { useTheme } from '@/theme';

interface Props extends PressableProps {
  /** `false` for a control that fills the screen, where a ring would only be in the way. */
  ring?: boolean;
}

export const Pressable: React.ComponentType<Props> = TV ? TvPressable : PlainPressable;

function PlainPressable({ ring: _ring, ...props }: Props) {
  return <RNPressable {...props} />;
}

function TvPressable({ ring = true, style, onFocus, onBlur, onPress, ...props }: Props) {
  const c = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <RNPressable
      {...props}
      onPress={(e) => {
        noteActivity();
        onPress?.(e);
      }}
      onFocus={(e) => {
        noteActivity();
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={(state) => [
        typeof style === 'function' ? style(state) : style,
        focused && ring ? { outlineColor: c.text, outlineStyle: 'solid', outlineWidth: 3, outlineOffset: 2 } : { outlineWidth: 0 },
      ]}
    />
  );
}
