import { router } from 'expo-router';
import { ScrollView } from 'react-native';

import { ActionRow } from '@/components/action-row';
import { AppText } from '@/components/app-text';
import { Section, Surface } from '@/components/section';
import { confirm } from '@/lib/confirm';
import { money } from '@/lib/format';
import { PLAN_SECTIONS, sectionSummary } from '@/lib/plan-sections';
import { useGame } from '@/store/game';
import { space, useTheme } from '@/theme';

const ICONS = { you: 'person', money: 'wallet', body: 'train', diet: 'fuel', habits: 'shield', dreams: 'flag' } as const;

/** Edit my plan: each onboarding answer, tap to change it. Saving rebuilds the plan; XP and history stay. */
export default function EditPlan() {
  const c = useTheme();
  const profile = useGame((s) => s.profile);
  const redoPlan = useGame((s) => s.redoPlan);
  if (!profile) return null;
  const fmt = money(profile.currency);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl, gap: space.xl }} contentInsetAdjustmentBehavior="automatic">
      <AppText variant="bodySmall" color="onSurfaceVariant" style={{ paddingHorizontal: space.xs }}>
        Change any answer and Kairo rebuilds your plan. Your XP, streak, history and added quests stay.
      </AppText>
      <Section title="Your answers">
        <Surface padded={false}>
          {PLAN_SECTIONS.map((s, i) => (
            <ActionRow key={s.id} icon={ICONS[s.id]} title={s.title} body={sectionSummary(s.id, profile, (n) => fmt.format(n))} onPress={() => router.push({ pathname: '/plan/[section]', params: { section: s.id } })} divider={i > 0} />
          ))}
        </Surface>
      </Section>
      <Surface padded={false}>
        <ActionRow
          icon="refresh"
          title="Start over"
          body="Answer every question again from the start. XP and history stay."
          onPress={() => confirm('Start over?', 'You will go through every question again. XP and history stay.', 'Start over', redoPlan)}
        />
      </Surface>
    </ScrollView>
  );
}
