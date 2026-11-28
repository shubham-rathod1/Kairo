import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { IconTile, Pill } from '@/components/bits';
import { Button } from '@/components/button';
import { Icon, type IconName } from '@/components/icon';
import { ProgressRing } from '@/components/progress-ring';
import { Surface } from '@/components/section';
import { ApiError } from '@/lib/api';
import { useBilling } from '@/lib/billing';
import { useDayInput, useReport, type DailyReport } from '@/store/report';
import { STAT_COLORS, alpha, radius, space, useTheme } from '@/theme';

const AREA_ICON: Record<string, IconName> = { quests: 'bolt', training: 'train', protein: 'fuel', water: 'water', money: 'wallet', journal: 'book' };
const AREA_COLOR: Record<string, string> = {
  quests: STAT_COLORS.discipline,
  training: STAT_COLORS.strength,
  protein: STAT_COLORS.vitality,
  water: STAT_COLORS.intellect,
  money: STAT_COLORS.wealth,
  journal: STAT_COLORS.charisma,
};

/** Today's report, or the button to make it. Used by the Daily tab of Reports. */
export function DailyReportPanel() {
  const c = useTheme();
  const input = useDayInput();
  const latest = useReport((s) => s.latest);
  const fetch = useReport((s) => s.fetch);
  const free = useBilling((s) => s.access?.tier === 'free');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!input) return null;
  const report = latest?.day === input.day ? latest.report : null;

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      await fetch(input);
    } catch (e) {
      setError(e instanceof ApiError && e.code === 'network' ? "Couldn't reach Kairo. Try again when you're online." : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: space.lg }}>
      {report ? <ReportView report={report} /> : null}
      {error ? (
        <AppText variant="bodySmall" color="error">
          {error}
        </AppText>
      ) : null}
      <Button label={report ? 'Update today’s report' : 'Get today’s report'} variant={report ? 'tonal' : 'filled'} icon="refresh" loading={busy} onPress={() => void run()} fullWidth />
      <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center' }}>
        {free ? 'The numbers are free. Kairo Pro adds a few lines of AI feedback.' : 'Numbers come from what you logged. The AI only writes the words around them.'}
      </AppText>
      {!report ? (
        <Surface tint={alpha(c.primary, 0.08)}>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            One read of your whole day: quests, training, protein and calories, water, spending and your journal mood, with one thing to focus on tomorrow.
          </AppText>
        </Surface>
      ) : null}
    </View>
  );
}

export function ReportView({ report }: { report: DailyReport }) {
  const c = useTheme();
  return (
    <View style={{ gap: space.lg }}>
      <Surface tint={alpha(c.primary, 0.1)}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
          <ProgressRing progress={report.score / 100} size={64} stroke={7} colors={[c.success, c.secondary]}>
            <AppText variant="number" style={{ fontSize: 17 }}>
              {report.score}
            </AppText>
          </ProgressRing>
          <View style={{ flex: 1, gap: space.xs }}>
            <AppText variant="title">{report.headline}</AppText>
            {report.source === 'ai' ? <Pill label="AI feedback" color={c.secondary} icon="spark" /> : null}
          </View>
        </View>
      </Surface>

      <Surface padded={false}>
        {report.facts.map((f, i) => (
          <View key={f.area} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, borderTopWidth: i ? 1 : 0, borderTopColor: c.hairline }}>
            <IconTile icon={AREA_ICON[f.area] ?? 'spark'} color={AREA_COLOR[f.area] ?? c.primary} size={34} />
            <View style={{ flex: 1, gap: 1 }}>
              <AppText variant="titleSmall">{f.label}</AppText>
              <AppText variant="bodySmall" color="onSurfaceVariant">
                {f.value}
              </AppText>
            </View>
            {f.status === 'none' ? null : <Icon name={f.status === 'good' ? 'checkCircle' : 'circle'} size={20} color={f.status === 'good' ? c.success : c.outline} />}
          </View>
        ))}
      </Surface>

      <Surface>
        <View style={{ gap: space.sm }}>
          {report.feedback.map((line) => (
            <AppText key={line} color="onSurface">
              {line}
            </AppText>
          ))}
        </View>
      </Surface>

      <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', padding: space.lg, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: alpha(c.tertiary, 0.12), borderWidth: 1, borderColor: alpha(c.tertiary, 0.3) }}>
        <Icon name="flag" size={20} color={c.tertiary} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="labelSmall" color="tertiary">
            Focus for tomorrow
          </AppText>
          <AppText variant="titleSmall">{report.focus}</AppText>
        </View>
      </View>
    </View>
  );
}

/** The evening card on Quests: one row that opens today's report. */
export function DailyReportCard() {
  const c = useTheme();
  const latest = useReport((s) => s.latest);
  const input = useDayInput();
  if (!input) return null;
  const report = latest?.day === input.day ? latest.report : null;
  return (
    <Pressable
      onPress={() => router.push('/reports')}
      accessibilityRole="button"
      accessibilityLabel={report ? `Today's report: ${report.headline}` : "Open today's report"}
      android_ripple={{ color: c.ripple }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.md,
        padding: space.md,
        borderRadius: radius.lg,
        borderCurve: 'continuous',
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: alpha(c.primary, 0.3),
        backgroundColor: pressed && process.env.EXPO_OS !== 'android' ? c.surfaceContainerHigh : alpha(c.primary, 0.1),
      })}>
      {report ? (
        <ProgressRing progress={report.score / 100} size={40} stroke={4} colors={[c.success, c.secondary]}>
          <AppText variant="number" style={{ fontSize: 12, lineHeight: 14 }}>
            {report.score}
          </AppText>
        </ProgressRing>
      ) : (
        <IconTile icon="trophy" color={c.primary} size={40} />
      )}
      <View style={{ flex: 1, gap: 1 }}>
        <AppText variant="labelSmall" style={{ color: c.primary, fontSize: 10.5 }}>
          Today&apos;s report
        </AppText>
        <AppText variant="titleSmall" numberOfLines={1}>
          {report ? report.headline : 'Your day in one read'}
        </AppText>
        <AppText variant="bodySmall" color="onSurfaceVariant" numberOfLines={1}>
          {report ? `Tomorrow: ${report.focus}` : 'Quests, training, food, water, money and mood'}
        </AppText>
      </View>
      <Icon name="chevron" size={20} color={c.outline} />
    </Pressable>
  );
}
