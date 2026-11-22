import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { InfoRow } from '@/components/info-row';
import { EmptyRow, LogRow } from '@/components/log-row';
import { Section, Surface } from '@/components/section';
import { XpBar } from '@/components/xp-bar';
import { dayLabel, money, monthKey } from '@/lib/format';
import { dayKey } from '@/lib/progress';
import { useGame } from '@/store/game';
import { useLogs, visible } from '@/store/logs';
import { space, useTheme } from '@/theme';

export default function WealthScreen() {
  const c = useTheme();
  const plan = useGame((s) => s.plan);
  const profile = useGame((s) => s.profile);
  const table = useLogs((s) => s.transactions);
  const remove = useLogs((s) => s.remove);
  if (!plan || !profile) return null;

  const fmt = money(profile.currency);
  const month = monthKey(dayKey());
  const txns = visible(table);
  const thisMonth = txns.filter((t) => monthKey(t.day) === month);
  const spent = thisMonth.filter((t) => t.type === 'expense').reduce((n, t) => n + t.amount, 0);
  const extraIncome = thisMonth.filter((t) => t.type === 'income').reduce((n, t) => n + t.amount, 0);
  const budget = Math.max(0, profile.monthlyIncome + extraIncome - plan.money.monthlySaveTarget);
  const left = budget - spent;

  return (
    <ScrollView contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: space.lg, gap: space.xxl, paddingBottom: space.xxxl }}>
      <Surface>
        <View style={{ gap: space.lg }}>
          <View style={{ gap: space.xs }}>
            <AppText variant="labelSmall" color="onSurfaceVariant">
              Left to spend this month
            </AppText>
            <AppText variant="displaySmall" style={{ color: left < 0 ? c.error : c.onSurface }}>
              {fmt.format(left)}
            </AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              {fmt.format(spent)} spent of {fmt.format(budget)} · saving {fmt.format(plan.money.monthlySaveTarget)} ({plan.money.saveTargetPct}%)
            </AppText>
          </View>
          <XpBar progress={budget ? spent / budget : 0} color={left < 0 ? c.error : c.secondary} />
          <Button label="Add transaction" icon="add" onPress={() => router.push('/log-money')} />
        </View>
      </Surface>

      <Section title="Recent">
        <Surface padded={false}>
          {txns.length === 0 ? <EmptyRow text="Log every expense for a week and you'll see exactly where your money goes." /> : null}
          {txns.slice(0, 30).map((t, i) => (
            <LogRow
              key={t.id}
              icon={t.type === 'income' ? 'income' : 'expense'}
              title={t.note || t.category}
              body={`${t.category} · ${dayLabel(t.day)}`}
              value={`${t.type === 'income' ? '+' : '−'}${fmt.format(t.amount)}`}
              valueColor={t.type === 'income' ? 'success' : 'onSurface'}
              onDelete={() => remove('transactions', t.id)}
              divider={i > 0}
            />
          ))}
        </Surface>
      </Section>

      <Section title="Money moves">
        <Surface padded={false}>
          {plan.money.steps.map((s, i) => (
            <InfoRow key={s} icon={i === 0 ? 'savings' : 'wealth'} title={s} divider={i > 0} />
          ))}
        </Surface>
      </Section>

      <Section title="Dreams">
        <Surface padded={false}>
          {plan.dreams.map((d, i) => (
            <InfoRow key={d.dream} icon="flag" title={d.dream} body={d.milestones.join(' → ')} divider={i > 0} />
          ))}
        </Surface>
      </Section>
    </ScrollView>
  );
}
