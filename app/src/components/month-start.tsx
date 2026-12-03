import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile } from '@/components/bits';
import { Button } from '@/components/button';
import { Surface } from '@/components/section';
import { addMonths } from '@/lib/bills';
import { monthSummary } from '@/lib/ledger';
import { useGuide } from '@/store/guide';
import { useMonthMoney } from '@/store/month-money';
import { space, useTheme } from '@/theme';

/**
 * Shown on Wealth the first time it opens in a new month (not in the user's first month): Left to spend is
 * back to the full salary, what the fixed bills come to, and what was left of last month.
 */
export function MonthStart() {
  const c = useTheme();
  const m = useMonthMoney();
  const seen = useGuide((s) => s.noticesSeen);
  const dismiss = useGuide((s) => s.dismissNotice);
  if (!m || m.share < 1) return null;
  const key = `month-${m.month}`;
  const prev = addMonths(m.month, -1);
  const hadLastMonth = m.txns.some((t) => t.day.slice(0, 7) === prev);
  if (seen[key] || !hadLastMonth) return null;
  const last = monthSummary(m.txns, prev, m.budget - (m.rules.addIncome ? m.extraIncome : 0), 0, 1, { addIncome: m.rules.addIncome });
  const name = new Date(Number(m.month.slice(0, 4)), Number(m.month.slice(5, 7)) - 1, 1).toLocaleDateString(undefined, { month: 'long' });
  return (
    <Surface>
      <View style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <IconTile icon="calendar" color={c.accentText} size={40} />
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="titleSmall">{name} starts</AppText>
            <AppText variant="bodySmall" color="onSurfaceVariant">
              Left to spend is back to {m.fmt.format(m.budget)}.
            </AppText>
          </View>
        </View>
        <AppText variant="bodySmall" color="onSurfaceVariant">
          {m.bills.count
            ? `${m.bills.count} fixed bill${m.bills.count === 1 ? '' : 's'} this month, ${m.fmt.format(m.bills.total)} in all. `
            : 'Add rent, EMIs and SIPs on the Bills tab to see what is free after them. '}
          {last.left >= 0 ? `Last month you had ${m.fmt.format(last.left)} left.` : `Last month went ${m.fmt.format(-last.left)} over.`}
        </AppText>
        <Button label={`Start ${name}`} variant="tonal" onPress={() => dismiss(key)} />
      </View>
    </Surface>
  );
}
