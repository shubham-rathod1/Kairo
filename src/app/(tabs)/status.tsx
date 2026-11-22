import { Card, Screen } from '@/components/screen';
import { levelFromXp, STATS, tierForLevel } from '@/lib/ranks';

export default function StatusScreen() {
  const { level, intoLevel, needed } = levelFromXp(0);
  const tier = tierForLevel(level);
  return (
    <Screen title="Status" subtitle={`Level ${level} · ${tier.name} tier`}>
      <Card title="XP" body={`${intoLevel} / ${needed} to next level`} />
      <Card title="Stats" body={STATS.join(' · ')} />
    </Screen>
  );
}
