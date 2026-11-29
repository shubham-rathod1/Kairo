import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip, ChipGroup } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { QuickPicks } from '@/components/quick-picks';
import { Segmented } from '@/components/segmented';
import { TextField } from '@/components/text-field';
import { confirm } from '@/lib/confirm';
import { leaveLogger } from '@/lib/nav';
import { money, num } from '@/lib/format';
import { lastCategoryFor, rankItems, searchItems, type SavedMoney } from '@/lib/items';
import { isExpenseQuest } from '@/lib/quests';
import { useGame } from '@/store/game';
import { useItems } from '@/store/items';
import { useLogs } from '@/store/logs';
import { toastSaved } from '@/store/toast';
import { decimalInput } from '@/lib/numbers';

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
  const saved = useItems((s) => s.money);
  const saveMoney = useItems((s) => s.saveMoney);
  const [now] = useState(() => Date.now());
  const [picked, setPicked] = useState<string | null>(null);
  const fmt = money(currency);
  // Entries you log often ("Rent ₹15,000 · Housing"), best first. Typing a note searches them.
  const options = useMemo(() => {
    const mine = Object.values(saved).filter((m) => m.type === type);
    return (picked || !note.trim() ? rankItems(mine, now) : searchItems(mine, note, (m) => `${m.note} ${m.category}`, now)).slice(0, 16);
  }, [saved, type, note, picked, now]);
  const label = (m: SavedMoney) => `${m.note} ${fmt.format(m.amount)} · ${m.category}`;
  const logEntry = (data: { type: 'expense' | 'income'; amount: number; category: string; note?: string }) => {
    if (editing) {
      update('transactions', existing.id, data);
      toastSaved('Entry updated', null);
    } else {
      add('transactions', data);
      // An entry with a note joins My items, so next time it is one tap.
      saveMoney({ type: data.type, amount: data.amount, category: data.category, note: data.note ?? '' });
      toastSaved(data.type === 'expense' ? 'Expense saved' : 'Income saved', data.type === 'expense' ? autoComplete(isExpenseQuest) : null);
    }
    leaveLogger(from);
  };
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
      onSubmit={() => logEntry({ type, amount: num(amount), category, note: note.trim() || undefined })}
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
          setPicked(null);
        }}
        options={[
          { value: 'expense', label: 'Expense', icon: 'expense' },
          { value: 'income', label: 'Income', icon: 'income' },
        ]}
      />
      {Object.values(saved).some((m) => m.type === type) && !editing ? (
        <QuickPicks
          title="My entries"
          manage="money"
          picks={options.map((m) => ({ key: m.key, label: label(m) }))}
          selected={picked ? [picked] : []}
          onPick={(key) => {
            const m = saved[key];
            if (!m) return;
            setPicked(key);
            setAmount(String(m.amount));
            setCategory(m.category);
            setNote(m.note);
          }}
          onRepeat={(key) => {
            const m = saved[key];
            if (m) logEntry({ type: m.type, amount: m.amount, category: m.category, note: m.note });
          }}
        />
      ) : null}
      <TextField label="Amount" value={amount} onChangeText={(v) => setAmount(decimalInput(v, { comma: 'thousands' }))} keyboardType="decimal-pad" suffix={currency} maxLength={12} />
      <AppText variant="labelSmall" color="onSurfaceVariant">
        Category
      </AppText>
      <ChipGroup>
        {categories.map((cat) => (
          <Chip key={cat} label={cat} selected={category === cat} onPress={() => setCategory(cat)} />
        ))}
      </ChipGroup>
      <TextField
        label="Note (optional)"
        value={note}
        onChangeText={(v) => {
          setNote(v);
          setPicked(null);
          // A note used before brings back its category ("Rent" -> Housing).
          const cat = lastCategoryFor(Object.values(saved), type, v);
          if (cat) setCategory(cat);
        }}
        placeholder="e.g. Rent, Netflix"
        autoCapitalize="sentences"
        maxLength={80}
      />
    </FormScreen>
  );
}
