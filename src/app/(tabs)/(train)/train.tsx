import { ScrollView } from 'react-native';

import { BigNumber, InfoRow } from '@/components/info-row';
import { Section, Surface } from '@/components/section';
import { useGame } from '@/store/game';
import { space } from '@/theme';

export default function TrainScreen() {
  const plan = useGame((s) => s.plan);
  const level = useGame((s) => s.profile?.trainingLevel);
  if (!plan) return null;
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.xxl }}>
      <Surface>
        <BigNumber label="Weekly split" value={`${plan.training.daysPerWeek} days`} hint={`Built for ${level ?? 'your'} level`} />
      </Surface>
      <Section title="Your week">
        <Surface padded={false}>
          {plan.training.split.map((day, i) => (
            <InfoRow key={`${day}-${i}`} icon={day.toLowerCase().includes('walk') ? 'run' : 'train'} title={`Day ${i + 1}`} body={day} divider={i > 0} />
          ))}
        </Surface>
      </Section>
    </ScrollView>
  );
}
