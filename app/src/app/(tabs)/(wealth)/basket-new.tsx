import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Chip, ChipGroup } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Segmented } from '@/components/segmented';
import { TextField } from '@/components/text-field';
import { addBasket, BASKET_NAME_MAX } from '@/lib/baskets';
import { sameBasket } from '@/lib/ledger';
import { useLogs, visible } from '@/store/logs';
import { toastSaved } from '@/store/toast';

const IDEAS = {
  expense: ['Trip', 'Wedding', 'Home setup', 'Gifts', 'Car'],
  income: ['Freelance', 'Side hustle', 'Rent income', 'Dividends'],
};

/** Make a basket: spends or income, and a name. It opens on the basket so the first entry is one tap away. */
export default function NewBasket() {
  const params = useLocalSearchParams<{ type?: string }>();
  const [type, setType] = useState<'expense' | 'income'>(params.type === 'income' ? 'income' : 'expense');
  const [name, setName] = useState('');
  const baskets = useLogs((s) => s.baskets);
  const ready = name.trim().length > 0;

  return (
    <FormScreen
      title="New Basket"
      body="Group entries like a trip or freelance work and see the total. It only groups them: your budget stays the same."
      cta="Create basket"
      canSubmit={ready}
      missing="Give it a name"
      onSubmit={() => {
        const known = sameBasket(visible(baskets), name, type);
        const id = addBasket(name, type);
        if (!id) return;
        toastSaved(known ? `You already have ${known.name}` : `${name.trim()} basket ready`, null);
        router.replace({ pathname: '/basket', params: { id } });
      }}>
      <Segmented
        value={type}
        onChange={setType}
        options={[
          { value: 'expense', label: 'Spends', icon: 'expense' },
          { value: 'income', label: 'Income', icon: 'income' },
        ]}
      />
      <TextField label="Name" value={name} onChangeText={setName} placeholder={type === 'expense' ? 'e.g. Goa trip' : 'e.g. Freelance'} autoCapitalize="words" maxLength={BASKET_NAME_MAX} />
      <AppText variant="labelSmall" color="onSurfaceVariant">
        Ideas
      </AppText>
      <ChipGroup>
        {IDEAS[type].map((idea) => (
          <Chip key={idea} label={idea} selected={name.trim() === idea} onPress={() => setName(idea)} />
        ))}
      </ChipGroup>
    </FormScreen>
  );
}
