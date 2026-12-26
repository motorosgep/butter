/**
 * On a TV nobody "leaves" a screen; they put the remote down. After a few
 * quiet minutes Butter goes back to the overview by itself, like a screensaver.
 * Every move of the focus and every press counts as somebody being there.
 */

import { router, usePathname } from 'expo-router';
import { useEffect } from 'react';

import { useHub } from './hub/store';
import { TV } from './tv';

const IDLE_MS = 3 * 60_000;

let last = Date.now();

export function noteActivity(): void {
  last = Date.now();
}

/** Mounted once, in the root layout. */
export function useIdleOverview(): void {
  const path = usePathname();
  const paired = useHub((s) => !!s.activeHubId);
  // Pairing waits for someone who is busy at another screen.
  const applies = TV && paired && path !== '/overview' && !path.startsWith('/onboarding');
  useEffect(() => {
    if (!applies) return;
    noteActivity();
    const timer = setInterval(() => {
      if (Date.now() - last > IDLE_MS) router.dismissTo('/overview');
    }, 10_000);
    return () => clearInterval(timer);
  }, [applies, path]);
}
