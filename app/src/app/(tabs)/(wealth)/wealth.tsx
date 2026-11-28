import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile, Row, RoundAction, StatTile } from '@/components/bits';
import { Button } from '@/components/button';
import { Icon } from '@/components/icon';
import { InfoRow } from '@/components/info-row';
import { MoneyBasics, MoneyCheck } from '@/components/money-check';
import { EmptyRow, LogRow } from '@/components/log-row';
import { TabScreen } from '@/components/screen';
import { TabHint } from '@/components/tab-hint';
import { Section, Surface } from '@/components/section';
import { XpBar } from '@/components/xp-bar';
import { confirm } from '@/lib/confirm';
import { dayLabel, money, monthKey } from '@/lib/format';
import { monthShare, monthSummary, startDay } from '@/lib/ledger';
import { dayKey } from '@/lib/progress';
import { useAuth } from '@/store/auth';
import { useGame } from '@/store/game';
import { useLogs, visible } from '@/store/logs';
import { HERO, STAT_COLORS, alpha, radius, space, useTheme } from '@/theme';

const GOLD = STAT_COLORS.wealth;

export default function WealthScreen() {
  const c = useTheme();
  const plan = useGame((s) => s.plan);
  const profile = useGame((s) => s.profile);
  const table = useLogs((s) => s.transactions);
  const planCreatedAt = useGame((s) => s.planCreatedAt);
  const accountCreatedAt = useAuth((s) => s.user?.createdAt);
  const remove = useLogs((s) => s.remove);
  if (!plan || !profile) return null;

  const fmt = money(profile.currency);
  const month = monthKey(dayKey());
  const txns = visible(table);
  // The month the user joined only gets the days they were here for; every month after is a full one.
  const firstTxnDay = txns.length ? txns.reduce((d, t) => (t.day < d ? t.day : d), txns[0]!.day) : null;
  const start = startDay([planCreatedAt ? dayKey(new Date(planCreatedAt)) : null, accountCreatedAt ? dayKey(new Date(accountCreatedAt)) : null, firstTxnDay], dayKey());
  const share = monthShare(month, start);
  const { inMonth: thisMonth, spent, extraIncome, budget, left, expenses } = monthSummary(txns, month, profile.monthlyIncome, plan.money.monthlySaveTarget, share);
  const saveThisMonth = Math.round(plan.money.monthlySaveTarget * share);
  const over = left < 0;
  const now = new Date();
  const daysLeft = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate() - now.getDate() + 1;
  const monthName = now.toLocaleDateString(undefined, { month: 'long' });
  const addTxn = () => router.push('/log-money');

  return (
    <TabScreen eyebrow={`${monthName} · ${daysLeft} days left`} title="Wealth" glow={GOLD} accessory={<RoundAction icon="add" label="Add transaction" onPress={addTxn} colors={HERO.wealth} />}>
      <TabHint tab="wealth" />

      <Surface tint={alpha(over ? c.error : GOLD, 0.13)}>
        <View style={{ gap: space.md }}>
          <AppText variant="labelSmall" color="onSurfaceVariant">
            Left to spend
          </AppText>
          <AppText variant="hero" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 48, lineHeight: 54, color: over ? c.error : c.onSurface }}>
            {fmt.format(left)}
          </AppText>
          <XpBar progress={budget ? spent / budget : 0} height={10} colors={over ? [c.error, c.error] : HERO.wealth} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              {fmt.format(spent)} spent
            </AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              of {fmt.format(budget)}
            </AppText>
          </View>
          {share < 1 ? (
            <AppText variant="bodySmall" color="onSurfaceVariant" style={{ marginTop: -space.sm, opacity: 0.8 }}>
              This month counts from the day you joined.
            </AppText>
          ) : null}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Monthly income ${fmt.format(profile.monthlyIncome)}. Edit`}
            onPress={() => router.push({ pathname: '/plan/[section]', params: { section: 'money' } })}
            hitSlop={8}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, alignSelf: 'flex-start', minHeight: 32 }}>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              Monthly income {fmt.format(profile.monthlyIncome)}
            </AppText>
            <Icon name="edit" size={14} color={c.primary} />
            <AppText variant="label" color="primary" style={{ fontSize: 13 }}>
              Edit
            </AppText>
          </Pressable>
          <View style={{ marginTop: space.xs }}>
            <Button label="Add transaction" icon="forward" fullWidth onPress={addTxn} colors={HERO.wealth} />
          </View>
        </View>
      </Surface>

      <Row>
        <StatTile
          label="Saving"
          value={fmt.format(share < 1 ? saveThisMonth : plan.money.monthlySaveTarget)}
          hint={share < 1 ? `This month. Then ${fmt.format(plan.money.monthlySaveTarget)} a month` : `${plan.money.saveTargetPct}% of income, every month`}
          icon="savings"
          color={c.success}
        />
        {expenses >= 3 ? (
          <StatTile label="Per day" value={fmt.format(Math.max(0, left) / Math.max(1, daysLeft))} hint="Safe to spend daily" icon="wallet" color={c.secondary} />
        ) : (
          <StatTile label="Per day" value="—" hint={`Shows after 3 expenses (${expenses} of 3)`} icon="wallet" color={c.secondary} />
        )}
      </Row>

      <MoneyCheck month={month} currency={profile.currency} income={Math.round(profile.monthlyIncome * share) + extraIncome} saveTarget={saveThisMonth} txns={thisMonth} />

      <Section title="Dreams">
        <View style={{ gap: space.sm }}>
          {plan.dreams.map((d) => (
            <Surface key={d.dream} tint={alpha(c.primary, 0.08)}>
              <View style={{ gap: space.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <IconTile icon="flag" color={c.primary} size={38} />
                  <AppText variant="title" style={{ flex: 1 }}>
                    {d.dream}
                  </AppText>
                </View>
                <View style={{ gap: space.sm, paddingLeft: space.xs }}>
                  {d.milestones.map((m, i) => (
                    <View key={m} style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
                      <View style={{ alignItems: 'center', width: 28 }}>
                        <View style={{ width: 22, height: 22, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(c.primary, 0.16), borderWidth: 1, borderColor: alpha(c.primary, 0.35) }}>
                          <AppText variant="labelSmall" style={{ color: c.primary, letterSpacing: 0, fontSize: 10.5 }}>
                            {i + 1}
                          </AppText>
                        </View>
                      </View>
                      <AppText variant="bodySmall" color="onSurfaceVariant" style={{ flex: 1, paddingTop: 2 }}>
                        {m}
                      </AppText>
                    </View>
                  ))}
                </View>
              </View>
            </Surface>
          ))}
        </View>
      </Section>

      <Section title="Recent">
        <Surface padded={false}>
          {txns.length === 0 ? <EmptyRow icon="wallet" text="Log every expense for a week and you'll see exactly where your money goes. Tap an entry later to fix or delete it." /> : null}
          {txns.slice(0, 30).map((t, i) => (
            <LogRow
              key={t.id}
              icon={t.type === 'income' ? 'income' : 'expense'}
              tint={t.type === 'income' ? c.success : GOLD}
              title={t.note || t.category}
              body={`${t.category} · ${dayLabel(t.day)}`}
              value={`${t.type === 'income' ? '+' : '−'}${fmt.format(t.amount)}`}
              valueColor={t.type === 'income' ? 'success' : 'onSurface'}
              onPress={() => router.push({ pathname: '/log-money', params: { id: t.id } })}
              onDelete={() =>
                confirm(`Delete this ${t.type}?`, `${fmt.format(t.amount)} · ${t.note || t.category}. Your budget and spending check update straight away.`, 'Delete', () => remove('transactions', t.id))
              }
              divider={i > 0}
            />
          ))}
        </Surface>
      </Section>

      <Section title="Money moves">
        <Surface padded={false}>
          {plan.money.steps.map((s, i) => (
            <InfoRow key={s} icon={i === 0 ? 'savings' : 'wealth'} tint={GOLD} title={s} divider={i > 0} />
          ))}
        </Surface>
      </Section>

      <MoneyBasics />
    </TabScreen>
  );
}
