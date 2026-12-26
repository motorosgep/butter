/**
 * Running on a television (Android TV / Google TV), where the only input is a remote:
 * arrows move a focus from one control to the next and OK presses it. React Native passes
 * focus and OK on to a `Pressable`, but not a long press or a drag, so anything that needs
 * those has another way in on a TV.
 *
 * `EXPO_PUBLIC_TV=1 npx expo start --web` shows the TV layout in a browser; make the window
 * 960 x 540, which is what a 1080p TV gives an app.
 */

import { Platform } from 'react-native';

export const TV: boolean = Platform.isTV || process.env.EXPO_PUBLIC_TV === '1';

/** Space kept clear at the edges of a TV, where some sets cut the picture off. */
export const TV_EDGE = { horizontal: 28, vertical: 14 } as const;
