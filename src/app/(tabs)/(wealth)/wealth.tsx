import { ScrollView } from 'react-native';

import { BigNumber, InfoRow } from '@/components/info-row';
import { Section, Surface } from '@/components/section';
import { useGame } from '@/store/game';
import { space } from '@/theme';

export default function WealthScreen() {
  const plan = useGame((s) => s.plan);
  const profile = useGame((s) => s.profile);
  if (!plan || !profile) return null;
  const fmt = new Intl.NumberFormat(undefined, { style: 'currency', currency: profile.currency, maximumFractionDigits: 0 });
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.xxl }}>
      <Surface>
        <BigNumber label="Save every month" value={fmt.format(plan.money.monthlySaveTarget)} hint={`${plan.money.saveTargetPct}% of ${fmt.format(profile.monthlyIncome)}`} />
      </Surface>
      <Section title="Money moves">
        <Surface padded={false}>
          {plan.money.steps.map((s, i) => (
            <InfoRow key={s} icon={i === 0 ? 'savings' : 'wealth'} title={s} divider={i > 0} />
          ))}
        </Surface>
      </Section>
      <Section title="Dreams">
        <Surface padded={false}>
          {plan.dreams.map((d, i) => (
            <InfoRow key={d.dream} icon="flag" title={d.dream} body={d.milestones.join(' → ')} divider={i > 0} />
          ))}
        </Surface>
      </Section>
    </ScrollView>
  );
}
