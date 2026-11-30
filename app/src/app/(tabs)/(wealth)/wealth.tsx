import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { ChatIconButton } from '@/components/chat-button';
import { IconTile, Row, StatTile } from '@/components/bits';
import { Button } from '@/components/button';
import { InfoRow } from '@/components/info-row';
import { MoneyBasics, MoneyCheck } from '@/components/money-check';
import { ShowMore } from '@/components/fold';
import { EmptyRow, LogRow } from '@/components/log-row';
import { TabScreen } from '@/components/screen';
import { TabHint } from '@/components/tab-hint';
import { HeroCard, Section, Surface } from '@/components/section';
import { confirm } from '@/lib/confirm';
import { dayLabel } from '@/lib/format';
import { PAGE } from '@/lib/list-view';
import { useGame } from '@/store/game';
import { useLogs } from '@/store/logs';
import { useMonthMoney } from '@/store/month-money';
import { STAT_COLORS, alpha, radius, space, useTheme } from '@/theme';

const GOLD = STAT_COLORS.wealth;

export default function WealthScreen() {
  const c = useTheme();
  const plan = useGame((s) => s.plan);
  const profile = useGame((s) => s.profile);
  const remove = useLogs((s) => s.remove);
  const m = useMonthMoney();
  const [shown, setShown] = useState(PAGE);
  if (!plan || !profile || !m) return null;

  const { fmt, month, txns, share, inMonth: thisMonth, spent, extraIncome, budget, left, expenses, saveThisMonth, daysLeft } = m;
  const over = left < 0;
  const now = new Date();
  const monthName = now.toLocaleDateString(undefined, { month: 'long' });
  const addTxn = () => router.push('/log-money');
  const fg = over ? c.error : c.onWealthContainer;

  return (
    <TabScreen eyebrow={`${monthName} · ${daysLeft} days left`} title="Wealth" accessory={<ChatIconButton />}>
      <TabHint tab="wealth" />

      <HeroCard bg={over ? c.errorContainer : c.wealthContainer}>
        <View style={{ gap: space.md }}>
          <AppText variant="labelSmall" style={{ color: fg }}>
            {over ? 'Over budget' : 'Left to spend'}
          </AppText>
          <AppText variant="hero" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 52, lineHeight: 58, color: over ? c.error : fg }}>
            {fmt.format(left)}
          </AppText>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: alpha(fg, 0.18), overflow: 'hidden' }}>
            <View style={{ width: `${Math.min(100, Math.round((budget ? spent / budget : 0) * 100))}%`, height: 10, borderRadius: 5, backgroundColor: over ? c.error : c.wealth }} />
          </View>
          <AppText variant="bodySmall" style={{ color: fg }}>
            {fmt.format(spent)} spent of {fmt.format(budget)}
            {share < 1 ? ' · counted from the day you joined' : ''}
          </AppText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.md, paddingVertical: space.md, paddingHorizontal: space.lg, borderRadius: radius.lg, backgroundColor: alpha(fg, 0.1) }}>
          <AppText variant="bodySmall" style={{ color: fg, fontWeight: '500' }}>
            Safe to spend per day
          </AppText>
          {expenses >= 3 ? (
            <AppText variant="number" style={{ color: fg, fontSize: 20 }}>
              {fmt.format(Math.max(0, left) / Math.max(1, daysLeft))}
            </AppText>
          ) : (
            <AppText variant="bodySmall" style={{ color: fg, opacity: 0.8 }}>
              After {3 - expenses} more expense{3 - expenses === 1 ? '' : 's'}
            </AppText>
          )}
        </View>
        <Button label="Add transaction" icon="forward" fullWidth onPress={addTxn} tone={{ bg: c.wealth, fg: c.onWealth }} />
      </HeroCard>

      <Row>
        <StatTile
          label="Saving"
          value={fmt.format(share < 1 ? saveThisMonth : plan.money.monthlySaveTarget)}
          hint={share < 1 ? `This month. Then ${fmt.format(plan.money.monthlySaveTarget)} a month` : `${plan.money.saveTargetPct}% of income, every month`}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Monthly income ${fmt.format(profile.monthlyIncome)}. Edit`}
          onPress={() => router.push({ pathname: '/plan/[section]', params: { section: 'money' } })}
          style={{ flex: 1 }}>
          <StatTile label="Income" value={fmt.format(profile.monthlyIncome)} hint="A month · tap to edit" />
        </Pressable>
      </Row>

      <MoneyCheck month={month} currency={profile.currency} income={Math.round(profile.monthlyIncome * share) + extraIncome} saveTarget={saveThisMonth} txns={thisMonth} />

      <Section title="Dreams">
        <View style={{ gap: space.sm }}>
          {plan.dreams.map((d) => (
            <Surface key={d.dream}>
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
                        <View style={{ width: 22, height: 22, borderRadius: radius.full, alignItems: 'center', justifyContent: 'center', backgroundColor: alpha(c.primary, 0.16) }}>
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
          {txns.slice(0, shown).map((t, i) => (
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
        <ShowMore total={txns.length} shown={Math.min(shown, txns.length)} onMore={() => setShown((n) => n + PAGE)} />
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
