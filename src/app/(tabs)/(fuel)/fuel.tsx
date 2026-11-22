import { ScrollView } from 'react-native';

import { BigNumber, InfoRow } from '@/components/info-row';
import { Section, Surface } from '@/components/section';
import { useGame } from '@/store/game';
import { space } from '@/theme';

const DIET_LABEL: Record<string, string> = {
  any: 'No restrictions',
  vegetarian: 'Vegetarian',
  vegan: 'Vegan',
  eggetarian: 'Eggetarian',
  jain: 'Jain',
  halal: 'Halal',
  kosher: 'Kosher',
  keto: 'Keto',
  pescatarian: 'Pescatarian',
};

export default function FuelScreen() {
  const plan = useGame((s) => s.plan);
  if (!plan) return null;
  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.xxl }}>
      <Surface>
        <BigNumber
          label="Daily protein"
          value={plan.diet.dailyProteinG ? `${plan.diet.dailyProteinG} g` : 'Add your weight'}
          hint={`${DIET_LABEL[plan.diet.style] ?? plan.diet.style} plan`}
        />
      </Surface>
      <Section title="How to hit it">
        <Surface padded={false}>
          {plan.diet.notes.map((n, i) => (
            <InfoRow key={n} icon="fuel" title={n} divider={i > 0} />
          ))}
          <InfoRow icon="water" title="Water" body="Aim for about 3 litres a day" divider />
        </Surface>
      </Section>
    </ScrollView>
  );
}
