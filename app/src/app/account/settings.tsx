import { router } from 'expo-router';
import { ScrollView } from 'react-native';

import { ActionRow } from '@/components/action-row';
import { Section, Surface } from '@/components/section';
import { confirm } from '@/lib/confirm';
import { useAuth } from '@/store/auth';
import { useGame } from '@/store/game';
import { useLogs } from '@/store/logs';
import { useReminders } from '@/store/reminders';
import { space, useTheme } from '@/theme';

/** Account housekeeping, behind the gear on Status. */
export default function Settings() {
  const c = useTheme();
  const email = useAuth((s) => s.user?.email);
  const signOut = useAuth((s) => s.signOut);
  const redoPlan = useGame((s) => s.redoPlan);
  const progressDirty = useGame((s) => s.progressDirty);
  const pending = useLogs((s) => Object.values(s.workouts).concat(Object.values(s.meals) as never, Object.values(s.transactions) as never).filter((r) => r.dirty).length);
  const remindersOn = useReminders((s) => s.enabled);
  const unsynced = pending + (progressDirty ? 1 : 0);

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl, gap: space.xl }} contentInsetAdjustmentBehavior="automatic">
      <Section title="Account">
        <Surface padded={false}>
          <ActionRow icon="mail" title={email ?? 'Signed in'} body={unsynced ? `${unsynced} change${unsynced > 1 ? 's' : ''} waiting to sync` : 'Everything is backed up'} trailingIcon={unsynced ? 'cloudOff' : 'cloud'} tint={unsynced ? c.tertiary : c.success} />
          <ActionRow icon="schedule" title="Reminders" body={remindersOn ? 'On' : 'Off'} onPress={() => router.push('/account/reminders')} divider />
          <ActionRow icon="refresh" title="Redo my plan" body="Answer the questions again. XP and history stay." onPress={redoPlan} divider />
          <ActionRow icon="lock" title="Change password" onPress={() => router.push('/account/password')} divider />
        </Surface>
      </Section>

      <Surface padded={false}>
        <ActionRow
          icon="logout"
          title="Sign out"
          onPress={() =>
            confirm('Sign out?', unsynced ? 'Some changes have not synced yet and will be lost on this device.' : 'Your progress is saved to your account.', 'Sign out', () => void signOut())
          }
        />
        <ActionRow icon="delete" title="Delete account" danger onPress={() => router.push('/account/delete')} divider />
      </Surface>
    </ScrollView>
  );
}
