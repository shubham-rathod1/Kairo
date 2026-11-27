import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Chip, ChipGroup } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Segmented } from '@/components/segmented';
import { TextField } from '@/components/text-field';
import { num } from '@/lib/format';
import { useGame } from '@/store/game';
import { useLogs } from '@/store/logs';

const CATEGORIES = {
  expense: ['Food', 'Groceries', 'Rent', 'Transport', 'Bills', 'Shopping', 'Health', 'Fun', 'Learning', 'Other'],
  income: ['Salary', 'Freelance', 'Business', 'Investments', 'Gift', 'Other'],
};

export default function LogMoney() {
  const currency = useGame((s) => s.profile?.currency ?? 'INR');
  const autoComplete = useGame((s) => s.autoComplete);
  const add = useLogs((s) => s.add);
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [note, setNote] = useState('');

  return (
    <FormScreen
      title={type === 'expense' ? 'Where did it go?' : 'Money in'}
      cta="Save"
      canSubmit={num(amount) > 0 && !!category}
      onSubmit={() => {
        add('transactions', { type, amount: num(amount), category, note: note.trim() || undefined });
        if (type === 'expense') autoComplete((q) => q.stat === 'wealth' && q.title.toLowerCase().includes('expense'));
        router.back();
      }}>
      <Segmented
        value={type}
        onChange={(v) => {
          setType(v);
          setCategory(CATEGORIES[v][0]!);
        }}
        options={[
          { value: 'expense', label: 'Expense', icon: 'expense' },
          { value: 'income', label: 'Income', icon: 'income' },
        ]}
      />
      <TextField label="Amount" value={amount} onChangeText={(v) => setAmount(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" suffix={currency} maxLength={12} />
      <AppText variant="labelSmall" color="onSurfaceVariant">
        Category
      </AppText>
      <ChipGroup>
        {CATEGORIES[type].map((cat) => (
          <Chip key={cat} label={cat} selected={category === cat} onPress={() => setCategory(cat)} />
        ))}
      </ChipGroup>
      <TextField label="Note (optional)" value={note} onChangeText={setNote} autoCapitalize="sentences" maxLength={80} />
    </FormScreen>
  );
}
