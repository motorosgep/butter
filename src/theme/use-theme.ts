/** The theme in effect right now, with light or dark already resolved. */

import { createContext, useContext, useMemo } from 'react';

import { useColorScheme } from '@/hooks/use-color-scheme';

import { useAppearance } from './preferences';
import { DEFAULT_THEME, THEMES } from './themes';
import type { ResolvedTheme, Scheme } from './types';

/** Fixes light or dark for the screens inside it, whatever the phone or the user chose. */
export const FixedScheme = createContext<Scheme | undefined>(undefined);

export function useTheme(): ResolvedTheme {
  const id = useAppearance((s) => s.theme);
  const mode = useAppearance((s) => s.mode);
  const phone = useColorScheme();
  const fixed = useContext(FixedScheme);
  const scheme: Scheme = fixed ?? (mode === 'system' ? (phone === 'dark' ? 'dark' : 'light') : mode);
  const theme = THEMES[id] ?? THEMES[DEFAULT_THEME];
  return useMemo(() => ({ ...theme.schemes[scheme], scheme, theme, shape: theme.shape, fonts: theme.fonts, type: theme.type }), [theme, scheme]);
}
