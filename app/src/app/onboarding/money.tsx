import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Chip, ChipGroup } from '@/components/chip';
import { useStepNext } from '@/components/step-flow';
import { StepScreen } from '@/components/step-screen';
import { TextField } from '@/components/text-field';
import { useGame } from '@/store/game';

const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD'];

export default function Money() {
  const next = useStepNext();
  const draft = useGame((s) => s.draft);
  const setDraft = useGame((s) => s.setDraft);
  const [income, setIncome] = useState(draft.monthlyIncome != null ? String(draft.monthlyIncome) : '');
  const [currency, setCurrency] = useState(draft.currency ?? 'INR');

  return (
    <StepScreen
      step={2}
      title="What do you earn?"
      body="Monthly take-home. It sets your saving target and is saved privately to your account. Only you can see it."
      canContinue={income.length > 0}
      onContinue={() => {
        setDraft({ monthlyIncome: Number(income), currency });
        return next('/onboarding/body');
      }}>
      <TextField label="Monthly income" value={income} onChangeText={(t) => setIncome(t.replace(/[^0-9]/g, ''))} keyboardType="number-pad" suffix={currency} />
      <AppText variant="labelSmall" color="onSurfaceVariant">
        Currency
      </AppText>
      <ChipGroup>
        {CURRENCIES.map((cur) => (
          <Chip key={cur} label={cur} selected={currency === cur} onPress={() => setCurrency(cur)} />
        ))}
      </ChipGroup>
    </StepScreen>
  );
}
