import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';

import { AppText } from '@/components/app-text';
import { Row, StatTile } from '@/components/bits';
import { Section, Surface } from '@/components/section';
import { XpBar } from '@/components/xp-bar';
import { lastDays, monthToDate, periodReport } from '@/lib/period-report';
import { dayKey } from '@/lib/progress';
import { useGame, useToday } from '@/store/game';
import { moodOf, useJournal } from '@/store/journal';
import { useLogs, visible } from '@/store/logs';
import { useMonthMoney } from '@/store/month-money';
import { STAT_COLORS, alpha, radius, space, useTheme } from '@/theme';

/** XP per day as simple bars, today on the right. */
function XpBars({ data }: { data: { day: string; xp: number }[] }) {
  const c = useTheme();
  const w = 320;
  const h = 96;
  const max = Math.max(10, ...data.map((d) => d.xp));
  const gap = data.length > 10 ? 2 : 6;
  const bw = (w - gap * (data.length - 1)) / data.length;
  return (
    <View style={{ gap: space.xs }}>
      <Svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
        {data.map((d, i) => {
          const bh = d.xp ? Math.max(4, (d.xp / max) * (h - 4)) : 3;
          return <Rect key={d.day} x={i * (bw + gap)} y={h - bh} width={bw} height={bh} rx={Math.min(4, bw / 2)} fill={d.xp ? c.tertiary : alpha(c.onSurfaceVariant, 0.25)} />;
        })}
      </Svg>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <AppText variant="bodySmall" color="onSurfaceVariant" style={{ fontSize: 11 }}>
          {label(data[0]?.day)}
        </AppText>
        <AppText variant="bodySmall" color="onSurfaceVariant" style={{ fontSize: 11 }}>
          Today
        </AppText>
      </View>
    </View>
  );
}

const label = (day?: string) => (day ? new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '');

/** The Week and Month tabs of Reports, worked out on the phone from what is logged. */
export function PeriodReportPanel({ range }: { range: 'weekly' | 'monthly' }) {
  const c = useTheme();
  const { quests } = useToday();
  const done = useGame((s) => s.done);
  const activeDays = useGame((s) => s.activeDays);
  const plan = useGame((s) => s.plan);
  const workouts = useLogs((s) => s.workouts);
  const meals = useLogs((s) => s.meals);
  const entries = useJournal((s) => s.entries);
  const m = useMonthMoney();

  const r = useMemo(() => {
    if (!plan || !m) return null;
    const today = dayKey();
    const days = range === 'weekly' ? lastDays(today, 7) : monthToDate(today);
    const daysInMonth = new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 0).getDate();
    return periodReport({
      days,
      quests: quests.filter((q) => q.cadence === 'daily').map((q) => ({ id: q.id, xp: q.xp })),
      done,
      activeDays,
      workouts: visible(workouts),
      trainingPerWeek: plan.training.daysPerWeek,
      meals: visible(meals),
      proteinTarget: plan.diet.dailyProteinG,
      txns: m.txns,
      budget: range === 'weekly' ? (m.budget * 7) / daysInMonth : m.budget,
      journal: Object.values(entries).map((e) => ({ day: e.day, mood: e.insight?.mood ?? e.mood ?? null })),
    });
  }, [range, quests, done, activeDays, plan, workouts, meals, entries, m]);

  if (!r || !m) return null;
  const fmt = m.fmt;
  const period = range === 'weekly' ? 'this week' : 'this month';
  const topSpend = r.byCategory[0]?.total ?? 0;

  return (
    <View style={{ gap: space.xl }}>
      <Surface>
        <View style={{ gap: space.md }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <AppText variant="labelSmall" color="onSurfaceVariant">
              XP per day
            </AppText>
            <AppText variant="number" style={{ color: c.tertiary }}>
              {r.totalXp} XP
            </AppText>
          </View>
          <XpBars data={r.perDay} />
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {r.bestDay ? `Best day: ${label(r.bestDay.day)} with ${r.bestDay.xp} XP. ` : 'No quests cleared yet. '}
            {r.questsCleared} quest{r.questsCleared === 1 ? '' : 's'} cleared {period}.
          </AppText>
        </View>
      </Surface>

      <Row>
        <StatTile label="Streak" value={`${r.bestStreak}`} unit="days" hint={`Best run ${period} · ${r.activeDays} active days`} icon="flame" color={c.tertiary} />
        <StatTile label="Workouts" value={`${r.workouts}/${r.workoutTarget}`} hint={r.workouts >= r.workoutTarget ? 'Target met' : `Target ${period}`} icon="train" color={STAT_COLORS.strength} />
      </Row>
      <Row>
        <StatTile
          label="Protein"
          value={r.avgProtein === null ? '—' : `${r.avgProtein}`}
          unit={r.avgProtein === null ? undefined : 'g/day'}
          hint={r.avgProtein === null ? 'Log meals to see this' : `${r.proteinDaysHit} day${r.proteinDaysHit === 1 ? '' : 's'} on target`}
          icon="fuel"
          color={STAT_COLORS.vitality}
        />
        <StatTile
          label="Mood"
          value={r.avgMood === null ? '—' : `${moodOf(Math.round(r.avgMood))?.label ?? r.avgMood}`}
          hint={r.mood.length ? `From ${r.mood.length} journal read${r.mood.length === 1 ? '' : 's'}` : 'Journal to see your mood'}
          icon="book"
          color={STAT_COLORS.charisma}
        />
      </Row>

      <Section title={`Spending ${period}`}>
        <Surface>
          <View style={{ gap: space.md }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <AppText variant="number">{fmt.format(r.spent)}</AppText>
              <AppText variant="bodySmall" color="onSurfaceVariant">
                of {fmt.format(r.budget)} budget
              </AppText>
            </View>
            <XpBar progress={r.budget ? r.spent / r.budget : 0} height={8} colors={r.spent > r.budget ? [c.error, c.error] : [STAT_COLORS.wealth, alpha(STAT_COLORS.wealth, 0.6)]} />
            {r.byCategory.length ? (
              <View style={{ gap: space.sm, marginTop: space.xs }}>
                {r.byCategory.slice(0, 6).map((cat) => (
                  <View key={cat.name} style={{ gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <AppText variant="bodySmall">{cat.name}</AppText>
                      <AppText variant="bodySmall" color="onSurfaceVariant">
                        {fmt.format(cat.total)}
                      </AppText>
                    </View>
                    <View style={{ height: 4, borderRadius: radius.full, backgroundColor: c.surfaceContainerHighest, overflow: 'hidden' }}>
                      <View style={{ width: `${(cat.total / topSpend) * 100}%`, height: 4, backgroundColor: STAT_COLORS.wealth }} />
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <AppText variant="bodySmall" color="onSurfaceVariant">
                No expenses logged {period}.
              </AppText>
            )}
          </View>
        </Surface>
      </Section>

      {r.mood.length > 1 ? (
        <Section title="Mood trend">
          <Surface>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.xs, height: 64 }}>
              {r.mood.map((x) => {
                const md = moodOf(x.mood);
                return <View key={x.day} style={{ flex: 1, height: 12 + x.mood * 10, borderRadius: radius.xs, backgroundColor: md?.color ?? c.primary }} accessibilityLabel={`${label(x.day)}: ${md?.label ?? x.mood}`} />;
              })}
            </View>
          </Surface>
        </Section>
      ) : null}
    </View>
  );
}
