import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { BasketPicker } from '@/components/basket-picker';
import { Button } from '@/components/button';
import { Chip, ChipGroup } from '@/components/chip';
import { FormScreen } from '@/components/form-screen';
import { Icon } from '@/components/icon';
import { QuickPicks } from '@/components/quick-picks';
import { Segmented } from '@/components/segmented';
import { TextField } from '@/components/text-field';
import { billPayment, currentBills } from '@/lib/bill-actions';
import { editMoneyEntry, logMoneyEntry } from '@/lib/log-entry';
import { confirm } from '@/lib/confirm';
import { leaveLogger, swapLogger, useBackToQuests } from '@/lib/nav';
import { money, num } from '@/lib/format';
import { basketOf } from '@/lib/ledger';
import { lastCategoryFor, orderItems, searchItems, type SavedMoney } from '@/lib/items';
import { isExpenseQuest } from '@/lib/quests';
import { qtyOf } from '@/lib/repeat';
import { QtyStepper } from '@/components/qty-stepper';
import { useGame } from '@/store/game';
import { useItems } from '@/store/items';
import { useLogs, visible } from '@/store/logs';
import { toastSaved } from '@/store/toast';
import { decimalInput } from '@/lib/numbers';
import { radius, space, useTheme } from '@/theme';

const CATEGORIES = {
  expense: ['Food', 'Groceries', 'Rent', 'Transport', 'Bills', 'Shopping', 'Health', 'Fun', 'Learning', 'Other'],
  income: ['Salary', 'Freelance', 'Business', 'Investments', 'Gift', 'Other'],
};

export default function LogMoney() {
  const c = useTheme();
  const currency = useGame((s) => s.profile?.currency ?? 'INR');
  const autoComplete = useGame((s) => s.autoComplete);
  const add = useLogs((s) => s.add);
  const remove = useLogs((s) => s.remove);
  // With an id this screen edits that entry; without one it adds a new one.
  // billId: paying a bill whose amount changes each month; this screen asks for the real amount.
  // basket: opened from a basket on Wealth, so the new entry goes into it.
  const { id, from, billId, basket: basketParam } = useLocalSearchParams<{ id?: string; from?: string; billId?: string; basket?: string }>();
  useBackToQuests(from);
  const [payRow] = useState(() => (billId ? (currentBills().rows.find((r) => r.bill.id === billId && !r.payment) ?? null) : null));
  const paying = payRow?.bill ?? null;
  const existing = useLogs((s) => (id ? s.transactions[id] : undefined));
  const editing = !!existing && !existing.deleted;
  const baskets = useLogs((s) => s.baskets);
  const [preset] = useState(() => (basketParam && !id && !billId ? (visible(baskets).find((b) => b.id === basketParam) ?? null) : null));
  const [type, setType] = useState<'expense' | 'income'>(existing?.type ?? preset?.type ?? 'expense');
  // The basket it goes in (only a tag: the budget is the same either way). A deleted basket shows as none.
  const [basket, setBasket] = useState<string | null>(() => (existing ? (basketOf(visible(baskets), existing)?.id ?? null) : (preset?.id ?? null)));
  const basketName = basket ? (baskets[basket]?.name ?? null) : null;
  const [amount, setAmount] = useState(existing ? String(existing.amount) : paying ? String(paying.amount) : '');
  const [category, setCategory] = useState(existing?.category ?? paying?.category ?? 'Food');
  const [note, setNote] = useState(existing?.note ?? paying?.name ?? '');
  // An entry logged more than once today ("Coffee ×2") shows a count; the amount is the total.
  const [qty, setQty] = useState(existing ? qtyOf(existing) : 1);
  const showQty = !!existing && qtyOf(existing) > 1;
  const changeQty = (n: number) => {
    const next = Math.max(1, n);
    setAmount((a) => String(Math.round((num(a) / qty) * next * 100) / 100));
    setQty(next);
  };
  const saved = useItems((s) => s.money);
  const [now] = useState(() => Date.now());
  const [picked, setPicked] = useState<string | null>(null);
  // Entries logged on this visit with "Save and add another".
  const [loggedNow, setLoggedNow] = useState<string[]>([]);
  const fmt = money(currency);
  // Entries you log often ("Rent ₹15,000 · Housing"), best first. Typing a note searches them.
  const options = useMemo(() => {
    const mine = Object.values(saved).filter((m) => m.type === type);
    return (picked || !note.trim() ? orderItems(mine, now) : searchItems(mine, note, (m) => `${m.note} ${m.category}`, now)).slice(0, 16);
  }, [saved, type, note, picked, now]);
  const label = (m: SavedMoney) => `${m.note} ${fmt.format(m.amount)} · ${m.category}`;
  const logEntry = (data: { type: 'expense' | 'income'; amount: number; category: string; note?: string; qty?: number; basketId?: string }, stay = false) => {
    let what = data.note || data.category;
    if (editing) {
      // Changed to match another entry that day, it joins that row instead of leaving two.
      editMoneyEntry(existing.id, data);
      toastSaved('Entry updated', null);
    } else if (paying && payRow) {
      add('transactions', { ...billPayment(paying, data.amount, currentBills().month), ...(data.note ? { note: data.note } : {}) });
      toastSaved(`${paying.name} paid`, autoComplete(isExpenseQuest));
    } else {
      // One path for every log (lib/log-entry): "Rent" while the Rent bill is unpaid pays that bill, and the
      // same entry again today counts on the first row ("Coffee ×2") instead of a new one.
      const res = logMoneyEntry({ type: data.type, amount: data.amount, category: data.category, ...(data.note ? { note: data.note } : {}), ...(data.basketId ? { basketId: data.basketId } : {}) });
      if (res.bill) what = res.bill;
      const times = qtyOf(res.row);
      const saved = basketName ? `Saved to ${basketName}` : data.type === 'expense' ? 'Expense saved' : 'Income saved';
      toastSaved(res.bill ? `${res.bill} marked paid` : times > 1 ? `${what} ×${times} today` : saved, res.cleared);
    }
    if (stay) {
      setLoggedNow((l) => [...l, what]);
      setAmount('');
      setNote('');
      setPicked(null);
      return;
    }
    leaveLogger(from);
  };
  // basketId is always set on an edit (undefined takes the entry out of its basket); bill payments have none.
  const entry = () => ({ type, amount: num(amount), category, note: note.trim() || undefined, ...(showQty ? { qty } : {}), ...(paying || existing?.billId ? {} : { basketId: basket ?? undefined }) });
  const ready = num(amount) > 0 && !!category;
  // Categories from older versions or other phones still show, so editing never drops them.
  const categories = CATEGORIES[type].includes(category) ? CATEGORIES[type] : [category, ...CATEGORIES[type]];

  if ((id && !editing) || (billId && !paying)) {
    return (
      <FormScreen title="Entry Not Found" body="It was deleted, maybe on another phone." cta="Close" canSubmit onSubmit={() => router.back()}>
        {null}
      </FormScreen>
    );
  }

  return (
    <FormScreen
      title={editing ? (type === 'expense' ? 'Edit Expense' : 'Edit Income') : paying ? `Pay ${paying.name}` : type === 'expense' ? 'Where did it go?' : 'Money In'}
      body={
        editing
          ? existing.billId
            ? 'This is a fixed bill payment. Delete it to mark the bill not paid.'
            : 'Your budget and spending check use the new numbers as soon as you save.'
          : paying
            ? 'This bill changes each month. Enter what you actually paid.'
            : undefined
      }
      cta={editing ? 'Save changes' : paying ? 'Mark paid' : loggedNow.length && !ready ? 'Done' : 'Save'}
      canSubmit={ready || loggedNow.length > 0}
      missing="Enter an amount"
      onSubmit={() => (ready ? logEntry(entry()) : leaveLogger(from))}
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
        ) : paying ? null : (
          <Button label="Save and add another" variant="tonal" icon="add" disabled={!ready} onPress={() => logEntry(entry(), true)} />
        )
      }>
      {editing ? <Stack.Screen options={{ title: 'Edit Transaction' }} /> : null}
      {loggedNow.length ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radius.md, backgroundColor: c.accentSoft }}>
          <Icon name="checkCircle" size={20} color={c.accentText} />
          <AppText variant="bodySmall" style={{ flex: 1, color: c.accentText }} numberOfLines={2}>
            Logged {loggedNow.length === 1 ? `“${loggedNow[0]}”` : `${loggedNow.length}: ${loggedNow.join(', ')}`}. Add the next one, or tap Done.
          </AppText>
        </View>
      ) : null}
      {paying ? null : (
      <Segmented
        value={type}
        onChange={(v) => {
          setType(v);
          setCategory(CATEGORIES[v][0]!);
          setPicked(null);
          // Spend baskets and income baskets are separate.
          if (v !== type) setBasket(null);
        }}
        options={[
          { value: 'expense', label: 'Expense', icon: 'expense' },
          { value: 'income', label: 'Income', icon: 'income' },
        ]}
      />
      )}
      {type === 'expense' && !editing && !paying ? (
        <View style={{ gap: space.sm }}>
          <AppText variant="labelSmall" color="onSurfaceVariant">
            Kind
          </AppText>
          <Segmented
            value="daily"
            onChange={(v) => {
              if (v === 'fixed') swapLogger(() => router.push({ pathname: '/bill-edit', params: { amount: amount.replace(/,/g, ''), name: note.trim() } }));
            }}
            options={[
              { value: 'daily', label: 'Daily', icon: 'cart' },
              { value: 'fixed', label: 'Fixed every month', icon: 'calendar' },
            ]}
          />
          <AppText variant="bodySmall" color="onSurfaceVariant">
            Daily comes off Left to spend now. Fixed bills (rent, EMI, SIP) are ticked off each month on Wealth.
          </AppText>
        </View>
      ) : null}
      {Object.values(saved).some((m) => m.type === type) && !editing && !paying ? (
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
            if (m) logEntry({ type: m.type, amount: m.amount, category: m.category, note: m.note, ...(basket && m.type === type ? { basketId: basket } : {}) });
          }}
        />
      ) : null}
      <TextField label="Amount" value={amount} onChangeText={(v) => setAmount(decimalInput(v, { comma: 'thousands' }))} keyboardType="decimal-pad" suffix={currency} maxLength={12} />
      {showQty ? <QtyStepper label="Times today" value={qty} onChange={changeQty} hint="The amount above is the total." /> : null}
      <AppText variant="labelSmall" color="onSurfaceVariant">
        Category
      </AppText>
      <ChipGroup>
        {categories.map((cat) => (
          <Chip key={cat} label={cat} selected={category === cat} onPress={() => setCategory(cat)} />
        ))}
      </ChipGroup>
      {paying || existing?.billId ? null : <BasketPicker type={type} value={basket} onChange={setBasket} />}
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
