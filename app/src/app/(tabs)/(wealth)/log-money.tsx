import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip, ChipGroup } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Segmented } from '@/components/segmented';
import { TextField } from '@/components/text-field';
import { confirm } from '@/lib/confirm';
import { leaveLogger } from '@/lib/nav';
import { money, num } from '@/lib/format';
import { isExpenseQuest } from '@/lib/quests';
import { useGame } from '@/store/game';
import { useLogs } from '@/store/logs';
import { toastSaved } from '@/store/toast';

const CATEGORIES = {
  expense: ['Food', 'Groceries', 'Rent', 'Transport', 'Bills', 'Shopping', 'Health', 'Fun', 'Learning', 'Other'],
  income: ['Salary', 'Freelance', 'Business', 'Investments', 'Gift', 'Other'],
};

export default function LogMoney() {
  const currency = useGame((s) => s.profile?.currency ?? 'INR');
  const autoComplete = useGame((s) => s.autoComplete);
  const add = useLogs((s) => s.add);
  const update = useLogs((s) => s.update);
  const remove = useLogs((s) => s.remove);
  // With an id this screen edits that entry; without one it adds a new one.
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const existing = useLogs((s) => (id ? s.transactions[id] : undefined));
  const editing = !!existing && !existing.deleted;
  const [type, setType] = useState<'expense' | 'income'>(existing?.type ?? 'expense');
  const [amount, setAmount] = useState(existing ? String(existing.amount) : '');
  const [category, setCategory] = useState(existing?.category ?? 'Food');
  const [note, setNote] = useState(existing?.note ?? '');
  // Categories from older versions or other phones still show, so editing never drops them.
  const categories = CATEGORIES[type].includes(category) ? CATEGORIES[type] : [category, ...CATEGORIES[type]];

  if (id && !editing) {
    return (
      <FormScreen title="Entry not found" body="It was deleted, maybe on another phone." cta="Close" canSubmit onSubmit={() => router.back()}>
        {null}
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title={editing ? (type === 'expense' ? 'Edit expense' : 'Edit income') : type === 'expense' ? 'Where did it go?' : 'Money in'}
      body={editing ? 'Your budget and spending check use the new numbers as soon as you save.' : undefined}
      cta={editing ? 'Save changes' : 'Save'}
      canSubmit={num(amount) > 0 && !!category}
      onSubmit={() => {
        const data = { type, amount: num(amount), category, note: note.trim() || undefined };
        if (editing) {
          update('transactions', existing.id, data);
          toastSaved('Entry updated', null);
        } else {
          add('transactions', data);
          toastSaved(type === 'expense' ? 'Expense saved' : 'Income saved', type === 'expense' ? autoComplete(isExpenseQuest) : null);
        }
        leaveLogger(from);
      }}
      footer={
        editing ? (
          <Button
            label={`Delete this ${existing.type}`}
            variant="danger"
            icon="delete"
            onPress={() =>
              confirm(`Delete this ${existing.type}?`, `${money(currency).format(existing.amount)} · ${existing.note || existing.category}. It is removed from this phone and your other devices.`, 'Delete', () => {
                router.back();
                remove('transactions', existing.id);
              })
            }
          />
        ) : undefined
      }>
      {editing ? <Stack.Screen options={{ title: 'Edit transaction' }} /> : null}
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
        {categories.map((cat) => (
          <Chip key={cat} label={cat} selected={category === cat} onPress={() => setCategory(cat)} />
        ))}
      </ChipGroup>
      <TextField label="Note (optional)" value={note} onChangeText={setNote} autoCapitalize="sentences" maxLength={80} />
    </FormScreen>
  );
}
