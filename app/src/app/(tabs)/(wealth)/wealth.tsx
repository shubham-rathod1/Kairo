import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ChatIconButton } from '@/components/chat-button';
import { IconTile, Row, StatTile } from '@/components/bits';
import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { InfoRow } from '@/components/info-row';
import { MoneyBasics, MoneyCheck } from '@/components/money-check';
import { MonthStart } from '@/components/month-start';
import { ShowMore } from '@/components/fold';
import { CountRow } from '@/components/count-row';
import { EmptyRow } from '@/components/log-row';
import { AddQuestRow } from '@/components/quest-row';
import { TabScreen } from '@/components/screen';
import { Segmented } from '@/components/segmented';
import { TabHint } from '@/components/tab-hint';
import { PhotoChip, PhotoHero, Section, Surface } from '@/components/section';
import { payBill, unpayBill } from '@/lib/bill-actions';
import { useBasketNames, useBaskets } from '@/lib/baskets';
import { ordinal, remindLabel, stateLabel, type BillRowView } from '@/lib/bills';
import { PHOTOS } from '@/lib/photos';
import { confirm } from '@/lib/confirm';
import { dayLabel } from '@/lib/format';
import { PAGE } from '@/lib/list-view';
import { useGame } from '@/store/game';
import { countLess, countMore } from '@/lib/log-entry';
import { qtyOf } from '@/lib/repeat';
import { useLogs } from '@/store/logs';
import { toastSaved, toastUndo } from '@/store/toast';
import { useMonthMoney } from '@/store/month-money';
import { STAT_COLORS, alpha, radius, space, useTheme } from '@/theme';

const GOLD = STAT_COLORS.wealth;
type Tab = 'bills' | 'daily' | 'baskets' | 'insights';

const BILL_ICONS: Record<string, IconName> = {
  Housing: 'home',
  'Loan / EMI': 'bank',
  Bills: 'receipt',
  Subscription: 'play',
  'Saving / SIP': 'savings',
  Insurance: 'shield',
};

export default function WealthScreen() {
  const c = useTheme();
  const plan = useGame((s) => s.plan);
  const profile = useGame((s) => s.profile);
  const remove = useLogs((s) => s.remove);
  const restore = useLogs((s) => s.restore);
  const m = useMonthMoney();
  const [tab, setTab] = useState<Tab>('bills');
  const [shown, setShown] = useState(PAGE);
  const basketNames = useBasketNames();
  const baskets = useBaskets();
  if (!plan || !profile || !m) return null;

  const { fmt, month, txns, inMonth: thisMonth, budget, left, expenses, saveThisMonth, daysLeft, rules, incomeThisMonth, bills, free, daily } = m;
  const over = left < 0;
  const monthName = new Date().toLocaleDateString(undefined, { month: 'long' });
  const fg = c.onPhoto;
  const addExpense = () => router.push('/log-money');
  const addBill = () => router.push('/bill-edit');
  const setupBudget = () => router.push('/money-setup');
  // Daily: everything logged that is not a bill payment (bill payments live on the Bills tab).
  const dailyTxns = txns.filter((t) => !t.billId);
  const spentPct = budget ? Math.min(100, ((budget - Math.max(0, left)) / budget) * 100) : 0;

  const tick = (r: BillRowView) => {
    if (r.payment) {
      Haptics.selectionAsync().catch(() => {});
      confirm(`Mark ${r.bill.name} not paid?`, `${fmt.format(r.amount)} goes back to Left to spend.`, 'Not paid', () => unpayBill(r.bill.id));
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    payBill(r.bill.id);
  };

  const attention = bills.rows.filter((r) => r.state === 'late' || r.state === 'today' || r.state === 'soon');
  const later = bills.rows.filter((r) => r.state === 'later');
  const paid = bills.rows.filter((r) => r.state === 'paid');

  return (
    <TabScreen eyebrow={`${monthName} · ${daysLeft} days left`} title="Wealth" accessory={<ChatIconButton />}>
      <TabHint tab="wealth" />
      <MonthStart />

      <PhotoHero
        source={PHOTOS.plant}
        height={250}
        top={
          <>
            <PhotoChip label={over ? 'Over budget' : 'Left to spend'} />
            <Pressable accessibilityRole="button" accessibilityLabel="Budget setup" onPress={setupBudget} hitSlop={10}>
              <PhotoChip icon={<Icon name="settings" size={14} color={fg} />} label="Set up" />
            </Pressable>
          </>
        }>
        <View style={{ gap: space.xs }}>
          <AppText variant="hero" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 46, lineHeight: 52, color: fg }}>
            {fmt.format(left)}
          </AppText>
          <AppText variant="bodySmall" style={{ color: fg, opacity: 0.9 }}>
            of {fmt.format(budget)} · back to full on the 1st
          </AppText>
        </View>
        <View style={{ height: 6, borderRadius: 3, backgroundColor: alpha(fg, 0.24), overflow: 'hidden' }}>
          <View style={{ width: `${spentPct}%`, height: 6, borderRadius: 3, backgroundColor: over ? c.error : c.accent }} />
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <GlassTile label="Bills to pay" value={fmt.format(bills.toPay)} />
          <GlassTile label="Free after bills" value={fmt.format(free)} warn={free < 0} />
        </View>
        <Button label="Add expense" icon="add" fullWidth onPress={addExpense} tone={{ bg: c.onPhoto, fg: c.photoInk }} />
      </PhotoHero>

      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'bills', label: 'Bills' },
          { value: 'daily', label: 'Daily' },
          { value: 'baskets', label: 'Baskets' },
          { value: 'insights', label: 'Insights' },
        ]}
      />

      {tab === 'bills' ? (
        <View style={{ gap: space.lg }}>
          {bills.count ? (
            <Surface>
              <View style={{ gap: space.sm }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <AppText variant="titleSmall">{fmt.format(bills.paid)} paid</AppText>
                  <AppText variant="bodySmall" color="onSurfaceVariant">
                    {bills.paidCount} of {bills.count} bills
                  </AppText>
                </View>
                <View style={{ height: 8, borderRadius: 4, backgroundColor: c.surfaceContainerHigh, overflow: 'hidden' }}>
                  <View style={{ width: `${bills.total ? (bills.paid / bills.total) * 100 : 0}%`, height: 8, borderRadius: 4, backgroundColor: c.accent }} />
                </View>
                <AppText variant="bodySmall" color="onSurfaceVariant">
                  Fixed bills total {fmt.format(bills.total)} a month
                </AppText>
              </View>
            </Surface>
          ) : (
            <Surface padded={false}>
              <EmptyRow icon="calendar" text="Add rent, EMIs, SIPs and subscriptions. Tick each one when you pay it, and get a reminder before it is due." />
            </Surface>
          )}
          <BillGroup title="Needs attention" danger={attention.some((r) => r.state === 'late')} rows={attention} onTick={tick} fmt={fmt.format} />
          <BillGroup title="Later this month" rows={later} onTick={tick} fmt={fmt.format} />
          <BillGroup title="Paid" rows={paid} onTick={tick} fmt={fmt.format} />
          <AddQuestRow label="Add fixed bill" text="Add fixed bill" onPress={addBill} />
        </View>
      ) : null}

      {tab === 'daily' ? (
        <View style={{ gap: space.md }}>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {fmt.format(daily)} spent this month
            {expenses >= 3 ? ` · safe per day ${fmt.format(Math.max(0, free) / Math.max(1, daysLeft))}` : ''}
          </AppText>
          <Surface padded={false}>
            {dailyTxns.length === 0 ? <EmptyRow icon="wallet" text="Log every expense for a week and you'll see exactly where your money goes. Tap an entry to fix it, swipe left to delete it." /> : null}
            {dailyTxns.slice(0, shown).map((t, i) => (
              <CountRow
                key={t.id}
                icon={t.type === 'income' ? 'income' : 'expense'}
                unit="time"
                tint={t.type === 'income' ? c.success : GOLD}
                title={t.note || t.category}
                body={[t.category, t.basketId && basketNames[t.basketId]?.type === t.type ? basketNames[t.basketId]!.name : null, dayLabel(t.day)].filter(Boolean).join(' · ')}
                value={`${t.type === 'income' ? '+' : '−'}${fmt.format(t.amount)}`}
                valueColor={t.type === 'income' ? 'success' : 'onSurface'}
                qty={qtyOf(t)}
                divider={i > 0}
                onPress={() => router.push({ pathname: '/log-money', params: { id: t.id } })}
                // The same counter as Fuel's meals: "Coffee" again is ×2 with the amount added.
                onAdd={() => {
                  const r = countMore('transactions', t.id);
                  if (r.cleared) toastSaved(`${t.note || t.category} ×${r.qty}`, r.cleared);
                }}
                onLess={() => countLess('transactions', t.id)}
                onDelete={() => {
                  remove('transactions', t.id);
                  toastUndo(`${t.note || t.category} deleted`, () => restore('transactions', t.id));
                }}
              />
            ))}
          </Surface>
          <ShowMore total={dailyTxns.length} shown={Math.min(shown, dailyTxns.length)} onMore={() => setShown((n) => n + PAGE)} />
          {dailyTxns.length ? (
            <AppText variant="bodySmall" color="onSurfaceVariant">
              Swipe left on an entry to delete it. At 1, the minus becomes a bin.
            </AppText>
          ) : null}
        </View>
      ) : null}

      {tab === 'baskets' ? (
        <View style={{ gap: space.lg }}>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            Group entries like a trip or freelance work and see the total. Baskets only group entries: your budget and Left to spend stay the same.
          </AppText>
          {baskets.length === 0 ? (
            <Surface padded={false}>
              <EmptyRow icon="basket" text="Make a basket like “Goa trip” or “Freelance”, then pick it when you log. Its total shows here." />
            </Surface>
          ) : null}
          <BasketGroup title="Spends" rows={baskets.filter((b) => b.basket.type === 'expense')} fmt={fmt.format} />
          <BasketGroup title="Income" rows={baskets.filter((b) => b.basket.type === 'income')} fmt={fmt.format} />
          <AddQuestRow label="New basket" text="New basket" onPress={() => router.push('/basket-new')} />
        </View>
      ) : null}

      {tab === 'insights' ? (
        <View style={{ gap: space.xl }}>
          <Row>
            <Pressable accessibilityRole="button" accessibilityLabel={`Saving goal ${fmt.format(rules.saveTarget)} a month. Budget setup`} onPress={setupBudget} style={{ flex: 1 }}>
              <StatTile label="Saving goal" value={fmt.format(rules.saveTarget)} hint={`${rules.savePct}% · add a SIP bill to set it aside`} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Monthly income ${fmt.format(profile.monthlyIncome)}. Edit`}
              onPress={() => router.push({ pathname: '/plan/[section]', params: { section: 'money' } })}
              style={{ flex: 1 }}>
              <StatTile label="Salary" value={fmt.format(profile.monthlyIncome)} hint="A month · tap to edit" />
            </Pressable>
          </Row>
          <MoneyCheck month={month} currency={profile.currency} income={incomeThisMonth} saveTarget={saveThisMonth} txns={thisMonth} />
          <Section title="Money moves">
            <Surface padded={false}>
              {plan.money.steps.map((s, i) => (
                <InfoRow key={s} icon={i === 0 ? 'savings' : 'wealth'} tint={GOLD} title={s} divider={i > 0} />
              ))}
            </Surface>
          </Section>
          <MoneyBasics />
        </View>
      ) : null}
    </TabScreen>
  );
}

function GlassTile({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  const c = useTheme();
  return (
    <View style={{ flex: 1, paddingVertical: space.sm, paddingHorizontal: space.md, borderRadius: radius.lg, backgroundColor: c.photoGlass, gap: 2 }}>
      <AppText variant="bodySmall" numberOfLines={1} style={{ color: c.onPhoto, opacity: 0.85 }}>
        {label}
      </AppText>
      <AppText variant="number" numberOfLines={1} adjustsFontSizeToFit style={{ color: warn ? c.accent : c.onPhoto, fontSize: 18, lineHeight: 22 }}>
        {value}
      </AppText>
    </View>
  );
}

type BasketView = ReturnType<typeof useBaskets>[number];

function BasketGroup({ title, rows, fmt }: { title: string; rows: BasketView[]; fmt: (n: number) => string }) {
  const c = useTheme();
  if (!rows.length) return null;
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="labelSmall" style={{ color: c.onSurfaceVariant, letterSpacing: 0.8, paddingLeft: space.xs }}>
        {title.toUpperCase()}
      </AppText>
      <Surface padded={false}>
        {rows.map((r, i) => {
          const income = r.basket.type === 'income';
          const body = r.count ? `${r.count} ${r.count === 1 ? 'entry' : 'entries'} · ${fmt(r.thisMonth)} this month` : 'Nothing logged yet';
          return (
            <Pressable
              key={r.basket.id}
              accessibilityRole="button"
              accessibilityLabel={`${r.basket.name}, ${fmt(r.total)} ${income ? 'earned' : 'spent'}, ${body}. Open`}
              onPress={() => router.push({ pathname: '/basket', params: { id: r.basket.id } })}
              android_ripple={{ color: c.ripple }}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, minHeight: 68, borderTopWidth: i > 0 ? 1 : 0, borderTopColor: c.hairline }}>
              <IconTile icon="basket" color={income ? c.success : GOLD} size={38} />
              <View style={{ flex: 1, gap: space.xxs, paddingVertical: space.md }}>
                <AppText variant="titleSmall" numberOfLines={1}>
                  {r.basket.name}
                </AppText>
                <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
                  {body}
                </AppText>
              </View>
              <AppText variant="number" color={income ? 'success' : 'onSurface'} style={{ fontSize: 16, lineHeight: 20 }}>
                {`${income ? '+' : ''}${fmt(r.total)}`}
              </AppText>
              <Icon name="chevron" size={20} color={c.outline} />
            </Pressable>
          );
        })}
      </Surface>
    </View>
  );
}

function BillGroup({ title, rows, danger, onTick, fmt }: { title: string; rows: BillRowView[]; danger?: boolean; onTick: (r: BillRowView) => void; fmt: (n: number) => string }) {
  const c = useTheme();
  if (!rows.length) return null;
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="labelSmall" style={{ color: danger ? c.error : c.onSurfaceVariant, letterSpacing: 0.8, paddingLeft: space.xs }}>
        {title.toUpperCase()}
      </AppText>
      <Surface padded={false}>
        {rows.map((r, i) => (
          <BillRow key={r.bill.id} r={r} onTick={() => onTick(r)} fmt={fmt} divider={i > 0} />
        ))}
      </Surface>
    </View>
  );
}

/** A fixed bill: icon, name, due state and reminder, amount, and a round tick like a quest's. */
function BillRow({ r, onTick, fmt, divider }: { r: BillRowView; onTick: () => void; fmt: (n: number) => string; divider: boolean }) {
  const c = useTheme();
  const isPaid = !!r.payment;
  const late = r.state === 'late';
  const urgent = r.state === 'today' || r.state === 'soon';
  const sub = isPaid ? `Paid · due on the ${ordinal(r.due)}` : stateLabel(r);
  const bell = !isPaid && r.bill.remind != null;
  const amount = `${!isPaid && r.bill.varies ? '~' : ''}${fmt(r.amount)}`;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', borderTopWidth: divider ? 1 : 0, borderTopColor: c.hairline }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${r.bill.name}, ${amount}, ${sub}${bell ? `, reminder ${remindLabel(r.bill.remind).toLowerCase()}` : ''}. Edit`}
        onPress={() => router.push({ pathname: '/bill-edit', params: { id: r.bill.id } })}
        android_ripple={{ color: c.ripple }}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, paddingRight: space.sm, minHeight: 68 }}>
        <IconTile icon={BILL_ICONS[r.bill.category] ?? 'receipt'} color={late ? c.error : isPaid ? c.outline : GOLD} size={38} />
        <View style={{ flex: 1, gap: space.xxs, paddingVertical: space.md }}>
          <AppText variant="titleSmall" numberOfLines={1} color={isPaid ? 'onSurfaceVariant' : 'onSurface'}>
            {r.bill.name}
          </AppText>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs }}>
            <AppText variant="bodySmall" numberOfLines={1} style={{ color: late ? c.error : urgent ? c.accentText : c.onSurfaceVariant, fontWeight: late || urgent ? '600' : '400' }}>
              {sub}
            </AppText>
            {bell ? <Icon name="bell" size={13} color={c.onSurfaceVariant} /> : null}
          </View>
        </View>
        <AppText variant="number" color={isPaid ? 'onSurfaceVariant' : 'onSurface'} style={{ fontSize: 16, lineHeight: 20 }}>
          {amount}
        </AppText>
      </Pressable>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isPaid }}
        accessibilityLabel={`Mark ${r.bill.name} ${isPaid ? 'not paid' : 'paid'}`}
        onPress={onTick}
        hitSlop={8}
        style={{ paddingLeft: space.xs, paddingRight: space.lg, alignSelf: 'stretch', justifyContent: 'center' }}>
        <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: isPaid ? c.accent : 'transparent', borderWidth: isPaid ? 0 : 2, borderColor: late ? c.error : c.outlineVariant }}>
          {isPaid ? <Icon name="check" size={17} color={c.onAccent} /> : null}
        </View>
      </Pressable>
    </View>
  );
}
