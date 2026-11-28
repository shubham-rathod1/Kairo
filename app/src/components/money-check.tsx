import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile, Pill } from '@/components/bits';
import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { Section, Surface } from '@/components/section';
import { useBilling } from '@/lib/billing';
import { spendingBasis } from '@/lib/ledger';
import type { Txn } from '@/store/logs';
import { useMoney } from '@/store/money';
import { STAT_COLORS, alpha, space, useTheme } from '@/theme';

const GOLD = STAT_COLORS.wealth;

/** "Check my spending": rules for everyone, AI-written during the trial and with Pro. */
export function MoneyCheck({ month, currency, income, saveTarget, txns }: { month: string; currency: string; income: number; saveTarget: number; txns: Txn[] }) {
  const c = useTheme();
  const latest = useMoney((s) => s.latest);
  const check = useMoney((s) => s.check);
  const tier = useBilling((s) => s.access?.tier);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const insight = latest?.month === month ? latest.insight : null;
  const expenses = txns.filter((t) => t.type === 'expense').length;
  // An entry was added, edited or deleted since this read: say so rather than show old numbers as today's.
  const stale = !!insight && latest?.basis !== spendingBasis({ income, saveTarget, txns });

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await check({ month, currency, income, saveTarget, txns });
    } catch {
      setError("Couldn't reach Kairo. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Spending check">
      <Surface tint={alpha(GOLD, 0.1)}>
        <View style={{ gap: space.md }}>
          {insight ? (
            <>
              {stale ? (
                <AppText variant="bodySmall" style={{ color: c.tertiary }}>
                  Your entries changed since this check. Check again to see the new numbers.
                </AppText>
              ) : null}
              <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap', opacity: stale ? 0.6 : 1 }}>
                <Pill label={insight.facts.onTrack ? 'On track' : 'Over pace'} color={insight.facts.onTrack ? c.success : c.tertiary} />
                {insight.source === 'ai' ? <Pill label="Read by Kairo AI" color={c.primary} icon="spark" /> : null}
              </View>
              <AppText variant="title">{insight.headline}</AppText>
              {insight.observations.map((o) => (
                <AppText key={o} variant="bodySmall" color="onSurfaceVariant">
                  {o}
                </AppText>
              ))}
              <View style={{ gap: space.sm, marginTop: space.xs }}>
                {insight.tips.map((t) => (
                  <View key={t} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' }}>
                    <Icon name="check" size={18} color={GOLD} />
                    <AppText variant="bodySmall" style={{ flex: 1 }}>
                      {t}
                    </AppText>
                  </View>
                ))}
              </View>
            </>
          ) : (
            <AppText color="onSurfaceVariant">
              {expenses ? `Kairo looks at this month's ${expenses} expense${expenses === 1 ? '' : 's'} and shows where to save.` : 'Log a few expenses, then Kairo shows where your money goes and where to save.'}
            </AppText>
          )}
          {error ? (
            <AppText variant="bodySmall" style={{ color: c.error }}>
              {error}
            </AppText>
          ) : null}
          <Button label={insight ? 'Check again' : 'Check my spending'} icon={insight ? 'refresh' : 'spark'} size="sm" variant={stale ? 'filled' : 'tonal'} loading={busy} disabled={!expenses} onPress={run} />
          {insight?.source === 'rules' && tier === 'free' ? (
            <Button label="Personal tips with Kairo Pro" variant="text" size="sm" icon="spark" onPress={() => router.push('/pro')} />
          ) : null}
        </View>
      </Surface>
    </Section>
  );
}

const BASICS: { icon: IconName; title: string; body: string }[] = [
  {
    icon: 'shield',
    title: 'Emergency fund first',
    body: 'Keep 3 to 6 months of expenses in a savings account you can reach any day. It stops a surprise bill from turning into debt. Build it before investing.',
  },
  {
    icon: 'savings',
    title: 'Pay yourself first',
    body: 'On payday, move your saving to a separate account before you spend anything. What is left is your budget. Automating it means you never have to decide.',
  },
  {
    icon: 'wealth',
    title: 'What is a mutual fund?',
    body: 'A mutual fund pools money from many people and invests it across many companies or bonds, so one bad company hurts less. Index funds simply copy a market index and usually charge the lowest fees.',
  },
  {
    icon: 'schedule',
    title: 'What is a SIP?',
    body: 'A Systematic Investment Plan puts a fixed amount into a mutual fund every month. Investing the same amount through ups and downs, for years, matters more than timing. Values can go down as well as up.',
  },
  {
    icon: 'lock',
    title: 'PPF and EPF',
    body: 'Government-backed, long-term savings with tax benefits. EPF comes through your salary; PPF you can open at a bank or post office. Money is locked in for years, so it suits long goals.',
  },
  {
    icon: 'expense',
    title: 'Clear costly debt',
    body: 'Credit card dues and personal loans often cost far more in interest than any saving earns. Pay the full card bill every month, and clear the highest-interest debt first.',
  },
];

/** Fixed, reviewed explainers: general education only, never a product recommendation. */
export function MoneyBasics() {
  const c = useTheme();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <Section title="Money basics">
      <Surface padded={false}>
        {BASICS.map((b, i) => {
          const on = open === b.title;
          return (
            <Pressable
              key={b.title}
              accessibilityRole="button"
              accessibilityState={{ expanded: on }}
              onPress={() => setOpen(on ? null : b.title)}
              android_ripple={{ color: c.ripple }}
              style={{ padding: space.lg, gap: space.sm, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <IconTile icon={b.icon} color={GOLD} size={36} />
                <AppText variant="titleSmall" style={{ flex: 1 }}>
                  {b.title}
                </AppText>
                <View style={{ transform: [{ rotate: on ? '180deg' : '0deg' }] }}>
                  <Icon name="expand" size={22} color={c.onSurfaceVariant} />
                </View>
              </View>
              {on ? (
                <AppText variant="bodySmall" color="onSurfaceVariant">
                  {b.body}
                </AppText>
              ) : null}
            </Pressable>
          );
        })}
        <AppText variant="bodySmall" color="onSurfaceVariant" style={{ padding: space.lg, paddingTop: space.sm }}>
          General information, not financial advice. For your own investments, talk to a SEBI-registered adviser.
        </AppText>
      </Surface>
    </Section>
  );
}
