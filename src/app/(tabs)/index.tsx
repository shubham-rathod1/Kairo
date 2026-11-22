import { Link } from 'expo-router';
import { Text } from 'react-native';

import { Card, Screen } from '@/components/screen';
import { usePalette } from '@/lib/use-palette';

export default function QuestsScreen() {
  const c = usePalette();
  return (
    <Screen title="Daily Quests" subtitle="Clear them all to keep your streak alive.">
      <Card title="Habits" body="Your daily habit quests land here once your plan is generated." accent={c.primary} />
      <Link href="/onboarding" style={{ color: c.glow, fontWeight: '700' }}>
        <Text>Start your awakening →</Text>
      </Link>
    </Screen>
  );
}
