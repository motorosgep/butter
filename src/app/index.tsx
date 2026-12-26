import { Redirect } from 'expo-router';

import { useHub } from '@/lib/hub/store';
import { TV } from '@/lib/tv';

export default function Index() {
  const activeHubId = useHub((s) => s.activeHubId);
  return <Redirect href={activeHubId ? (TV ? '/overview' : '/(tabs)') : '/onboarding'} />;
}
