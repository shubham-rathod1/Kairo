import { Redirect } from 'expo-router';

import AppTabs from '@/components/app-tabs';
import { useGame } from '@/store/game';

export default function TabsLayout() {
  const onboarded = useGame((s) => s.profile !== null);
  if (!onboarded) return <Redirect href="/onboarding" />;
  return <AppTabs />;
}
