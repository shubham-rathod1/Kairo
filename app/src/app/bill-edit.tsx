import { Host, Switch } from '@expo/ui';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { Chip, ChipGroup } from '@/components/chip';
import { ClockDialog } from '@/components/clock-dialog';
import { FormScreen } from '@/components/form-screen';
import { Icon } from '@/components/icon';
import { Surface } from '@/components/section';
import { TextField } from '@/components/text-field';
import { billPayment, currentBills } from '@/lib/bill-actions';
import { addMonths, BILL_CATEGORIES, daysInMonth, newBillId, ordinal, REMIND_OPTIONS, type Bill } from '@/lib/bills';
import { confirm } from '@/lib/confirm';
import { money, num } from '@/lib/format';
import { decimalInput } from '@/lib/numbers';
import { dayKey } from '@/lib/progress';
import { clock } from '@/lib/quest-alarms';
import { requestReminderPermission } from '@/lib/reminders';
import { billsOf, useGame } from '@/store/game';
import { useLogs } from '@/store/logs';
import { toastSaved } from '@/store/toast';
import { alpha, radius, space, useTheme } from '@/theme';

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

/**
 * Add or edit a fixed monthly bill: name, amount, category, due day, reminder (with the clock dial),
 * whether the amount changes, already paid this month (new bills), and how many payments are left (EMIs).
 */
export default function BillEdit() {
  const c = useTheme();
  const params = useLocalSearchParams<{ id?: string; amount?: string; name?: string }>();
  const currency = useGame((s) => s.profile?.currency ?? 'INR');
  const setup = useGame((s) => s.moneySetup);
  const saveBill = useGame((s) => s.saveBill);
  const removeBill = useGame((s) => s.removeBill);
  const month = dayKey().slice(0, 7);
  const existing = params.id ? billsOf(setup, month).find((b) => b.id === params.id) : undefined;
  const editing = !!existing;
  const [name, setName] = useState(existing?.name ?? params.name ?? '');
  const [amount, setAmount] = useState(existing ? String(existing.amount) : (params.amount ?? ''));
  const [category, setCategory] = useState(existing?.category ?? guessCategory(params.name ?? ''));
  const [day, setDay] = useState(existing?.day ?? Number(dayKey().slice(8, 10)));
  const [varies, setVaries] = useState(existing?.varies ?? false);
  const [remind, setRemind] = useState<number | null>(existing ? existing.remind : 1);
  const [remindAt, setRemindAt] = useState(existing?.remindAt ?? 9 * 60);
  const [paidNow, setPaidNow] = useState(false);
  const [left, setLeft] = useState(existing?.until ? String(monthsBetween(month, existing.until) + 1) : '');
  const [dial, setDial] = useState(false);
  const fmt = money(currency);

  if (params.id && !existing) {
    return (
      <FormScreen title="Bill Not Found" body="It was removed, maybe on another phone." cta="Close" canSubmit onSubmit={() => router.back()}>
        {null}
      </FormScreen>
    );
  }

  const value = num(amount);
  const ready = name.trim().length > 0 && value > 0;
  const lastDay = daysInMonth(month);
  const payments = Math.floor(num(left));
  const remindDay = remind == null ? null : remind === 0 ? 'on the due day' : remind === 1 ? 'the day before' : `${remind} days before`;

  const save = () => {
    const bill: Bill = {
      id: existing?.id ?? newBillId(),
      name: name.trim().slice(0, 40),
      amount: Math.round(value * 100) / 100,
      category,
      day,
      ...(varies ? { varies: true } : {}),
      remind,
      remindAt,
      from: existing?.from ?? month,
      ...(payments > 0 ? { until: addMonths(month, payments - 1) } : {}),
    };
    saveBill(bill);
    if (!editing && paidNow) {
      useLogs.getState().add('transactions', billPayment(bill, bill.amount, currentBills().month));
      toastSaved(`${bill.name} saved and paid for this month`, null);
    } else {
      toastSaved(editing ? 'Bill updated' : `${bill.name} added to your bills`, null);
    }
    // Leave straight away; the permission prompt (first bill with a reminder only) can follow.
    router.back();
    if (remind != null) void requestReminderPermission();
  };

  return (
    <FormScreen
      title={editing ? 'Edit Fixed Bill' : 'Add Fixed Bill'}
      body={editing ? undefined : 'A bill that comes every month. Tick it on Wealth when you pay, and the exact amount comes off Left to spend.'}
      cta={editing ? 'Save changes' : 'Save bill'}
      canSubmit={ready}
      missing={!name.trim() ? 'Give the bill a name' : 'Enter the amount'}
      onSubmit={save}
      footer={
        editing ? (
          <Button
            label="Remove this bill"
            variant="danger"
            icon="delete"
            onPress={() =>
              confirm(`Remove ${existing.name}?`, 'It leaves your bills from now on. Payments you already logged stay in your history.', 'Remove', () => {
                removeBill(existing.id);
                router.back();
              })
            }
          />
        ) : null
      }>
      <TextField label="Name" value={name} onChangeText={(v) => { setName(v); if (!editing) setCategory(guessCategory(v)); }} placeholder="e.g. Rent, Bike EMI, Netflix" autoCapitalize="sentences" maxLength={40} />
      <TextField label={varies ? 'Usual amount' : 'Amount'} value={amount} onChangeText={(v) => setAmount(decimalInput(v, { comma: 'thousands' }))} keyboardType="decimal-pad" suffix={currency} maxLength={12} />

      <View style={{ gap: space.sm }}>
        <AppText variant="labelSmall" color="onSurfaceVariant">
          Category
        </AppText>
        <ChipGroup>
          {BILL_CATEGORIES.map((cat) => (
            <Chip key={cat} label={cat} selected={category === cat} onPress={() => setCategory(cat)} />
          ))}
        </ChipGroup>
      </View>

      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <AppText variant="labelSmall" color="onSurfaceVariant">
            Due every month on
          </AppText>
          <AppText variant="label" style={{ color: c.accentText }}>
            {day <= 0 ? 'The last day' : `The ${ordinal(day)}`}
          </AppText>
        </View>
        <Surface>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {DAYS.map((d) => (
              <DayCell key={d} label={String(d)} selected={day === d} onPress={() => setDay(d)} />
            ))}
            <DayCell label="Last day" wide selected={day <= 0} onPress={() => setDay(0)} />
          </View>
        </Surface>
        {day > 28 ? (
          <AppText variant="bodySmall" color="onSurfaceVariant">
            In shorter months it moves to the last day{day > lastDay ? ` (the ${ordinal(lastDay)} this month)` : ''}.
          </AppText>
        ) : null}
      </View>

      <View style={{ gap: space.sm }}>
        <AppText variant="labelSmall" color="onSurfaceVariant">
          Remind me
        </AppText>
        <ChipGroup>
          {REMIND_OPTIONS.map((o) => (
            <Chip key={o.label} label={o.label} selected={remind === o.value} onPress={() => setRemind(o.value)} />
          ))}
        </ChipGroup>
        {remind != null ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Reminder time ${clock(remindAt)}. Change`}
            onPress={() => setDial(true)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
              paddingHorizontal: space.lg,
              minHeight: 56,
              borderRadius: radius.lg,
              borderCurve: 'continuous',
              backgroundColor: pressed ? alpha(c.accent, 0.24) : c.accentSoft,
            })}>
            <Icon name="clock" size={22} color={c.accentText} />
            <AppText variant="titleSmall" style={{ color: c.accentText, flex: 1 }}>
              {clock(remindAt)}, {remindDay}
            </AppText>
            <AppText variant="label" style={{ color: c.accentText }}>
              Change
            </AppText>
          </Pressable>
        ) : null}
        {remind != null ? (
          <AppText variant="bodySmall" color="onSurfaceVariant">
            The alert has a Mark paid button. Once it is paid, no more alerts that month.
          </AppText>
        ) : null}
      </View>

      <Surface>
        <View style={{ gap: space.lg }}>
          <SwitchRow title="Amount changes each month" body="For electricity or gas. Ticking it asks what you actually paid." value={varies} onChange={setVaries} />
          {!editing ? (
            <SwitchRow
              title="Already paid this month"
              body={paidNow ? `${fmt.format(value || 0)} comes off Left to spend now.` : 'Ticks it now, so Left to spend is right from today.'}
              value={paidNow}
              onChange={setPaidNow}
            />
          ) : null}
        </View>
      </Surface>

      <TextField
        label="Payments left (optional)"
        value={left}
        onChangeText={(v) => setLeft(v.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        maxLength={3}
        placeholder="For an EMI. Empty: every month"
      />
      {payments > 0 ? (
        <AppText variant="bodySmall" color="onSurfaceVariant" style={{ marginTop: -space.sm }}>
          Last payment in {monthName(addMonths(month, payments - 1))}, counting this month.
        </AppText>
      ) : null}

      <ClockDialog open={dial} minutes={remindAt} onPick={setRemindAt} onClose={() => setDial(false)} />
    </FormScreen>
  );
}

function DayCell({ label, selected, onPress, wide }: { label: string; selected: boolean; onPress: () => void; wide?: boolean }) {
  const c = useTheme();
  return (
    <View style={{ width: wide ? `${(100 / 7) * 4}%` : `${100 / 7}%`, padding: 2 }}>
      <Pressable
        accessibilityRole="radio"
        accessibilityState={{ selected }}
        accessibilityLabel={wide ? 'Last day of the month' : `Day ${label}`}
        onPress={onPress}
        style={{ height: 40, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: selected ? c.accent : wide ? c.surfaceContainerHigh : 'transparent' }}>
        <AppText variant="label" style={{ color: selected ? c.onAccent : c.onSurface, fontWeight: selected ? '700' : '500' }}>
          {label}
        </AppText>
      </Pressable>
    </View>
  );
}

function SwitchRow({ title, body, value, onChange }: { title: string; body: string; value: boolean; onChange: (v: boolean) => void }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
      <View style={{ flex: 1, gap: space.xxs }}>
        <AppText variant="titleSmall">{title}</AppText>
        <AppText variant="bodySmall" color="onSurfaceVariant">
          {body}
        </AppText>
      </View>
      <Host matchContents seedColor={c.primary}>
        <Switch value={value} onValueChange={onChange} />
      </Host>
    </View>
  );
}

/** A first guess at the category from the name the user types. */
function guessCategory(name: string): string {
  const n = name.toLowerCase();
  if (/rent|house|flat|pg|hostel|maintenance/.test(n)) return 'Housing';
  if (/emi|loan/.test(n)) return 'Loan / EMI';
  if (/sip|saving|mutual|fd|rd|ppf|nps/.test(n)) return 'Saving / SIP';
  if (/insurance|policy|lic|premium/.test(n)) return 'Insurance';
  if (/netflix|prime|spotify|hotstar|youtube|subscription|gym|ott/.test(n)) return 'Subscription';
  if (/electric|power|water|gas|wifi|wi-fi|internet|broadband|mobile|phone|recharge|bill/.test(n)) return 'Bills';
  return 'Other';
}

function monthsBetween(a: string, b: string): number {
  const [ay, am] = a.split('-').map(Number) as [number, number];
  const [by, bm] = b.split('-').map(Number) as [number, number];
  return Math.max(0, (by - ay) * 12 + (bm - am));
}

function monthName(month: string): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}
