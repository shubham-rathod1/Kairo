import { router } from 'expo-router';
import { ScrollView } from 'react-native';

import { ActionRow } from '@/components/action-row';
import { Section, Surface } from '@/components/section';
import { updateLabel, useAppUpdate } from '@/lib/app-update';
import { confirm } from '@/lib/confirm';
import { useAuth } from '@/store/auth';
import { useGame } from '@/store/game';
import { useGuide } from '@/store/guide';
import { useItems } from '@/store/items';
import { useLogs } from '@/store/logs';
import { useReminders } from '@/store/reminders';
import { space, useTheme } from '@/theme';

/** Account housekeeping, behind the gear on Status. */
export default function Settings() {
  const c = useTheme();
  const email = useAuth((s) => s.user?.email);
  const signOut = useAuth((s) => s.signOut);
  const progressDirty = useGame((s) => s.progressDirty);
  const itemsDirty = useItems((s) => s.dirty);
  const pending = useLogs((s) => Object.values(s.workouts).concat(Object.values(s.meals) as never, Object.values(s.transactions) as never).filter((r) => r.dirty).length);
  const remindersOn = useReminders((s) => s.enabled);
  const unsynced = pending + (progressDirty || itemsDirty ? 1 : 0);
  const replayGuide = useGuide((s) => s.replay);
  const updateStatus = useAppUpdate((s) => s.status);
  const checkUpdate = useAppUpdate((s) => s.check);
  const restart = useAppUpdate((s) => s.restart);
  const updateBody =
    updateStatus === 'checking'
      ? 'Checking…'
      : updateStatus === 'ready'
        ? 'Update downloaded. Tap to restart and apply it.'
        : updateStatus === 'none'
          ? "You're up to date"
          : updateStatus === 'error'
            ? "Couldn't check. Try again when you're online."
            : updateStatus === 'unavailable'
              ? 'Updates are off in development builds'
              : updateLabel();

  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.background }} contentContainerStyle={{ padding: space.lg, paddingBottom: space.xxxl, gap: space.xl }} contentInsetAdjustmentBehavior="automatic">
      <Section title="Account">
        <Surface padded={false}>
          <ActionRow icon="mail" title={email ?? 'Signed in'} body={unsynced ? `${unsynced} change${unsynced > 1 ? 's' : ''} waiting to sync` : 'Everything is backed up'} trailingIcon={unsynced ? 'cloudOff' : 'cloud'} tint={unsynced ? c.tertiary : c.success} />
          <ActionRow icon="schedule" title="Reminders" body={remindersOn ? 'On' : 'Off'} onPress={() => router.push('/account/reminders')} divider />
          <ActionRow icon="edit" title="Edit my plan" body="Change your income, body, diet, habits or dreams" onPress={() => router.push('/plan')} divider />
          <ActionRow icon="star" title="My items" body="Meals, exercises and money entries saved for one-tap logging" onPress={() => router.push('/my-items')} divider />
          <ActionRow icon="lock" title="Change password" onPress={() => router.push('/account/password')} divider />
        </Surface>
      </Section>

      <Section title="App">
        <Surface padded={false}>
          <ActionRow
            icon="flag"
            title="Replay the guide"
            body="Walk through the home screen and the tab tips again"
            onPress={() => {
              replayGuide();
              router.navigate('/');
            }}
          />
          <ActionRow
            icon="refresh"
            divider
            title={updateStatus === 'ready' ? 'Restart to update' : 'Check for updates'}
            body={updateBody}
            onPress={updateStatus === 'ready' ? () => void restart() : updateStatus === 'unavailable' || updateStatus === 'checking' ? undefined : () => void checkUpdate()}
          />
          <ActionRow icon="spark" title="Version" body={updateLabel()} divider />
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
