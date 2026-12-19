import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, ScrollView, View } from 'react-native';

import { ActionRow } from '@/components/action-row';
import { Section, Surface } from '@/components/section';
import { Segmented } from '@/components/segmented';
import { updateLabel, useAppUpdate } from '@/lib/app-update';
import { confirm } from '@/lib/confirm';
import { QUESTS_HREF } from '@/lib/nav';
import { flushBeforeSignOut, syncNow } from '@/lib/sync';
import { LEGAL_CONTACT } from '@/lib/legal';
import { useAppearance, type AppearancePref } from '@/store/appearance';
import { useAuth } from '@/store/auth';
import { useGame } from '@/store/game';
import { useGuide } from '@/store/guide';
import { useItems } from '@/store/items';
import { useJournal } from '@/store/journal';
import { useLogs } from '@/store/logs';
import { useReminders } from '@/store/reminders';
import { space, useTheme } from '@/theme';

/** Account housekeeping, behind the gear on Status. */
export default function Settings() {
  const c = useTheme();
  const email = useAuth((s) => s.user?.email);
  const hasPassword = useAuth((s) => s.user?.hasPassword !== false);
  const signOut = useAuth((s) => s.signOut);
  const [signingOut, setSigningOut] = useState(false);
  const progressDirty = useGame((s) => s.progressDirty);
  const itemsDirty = useItems((s) => s.dirty);
  const pending = useLogs((s) => Object.values(s.workouts).concat(Object.values(s.meals) as never, Object.values(s.transactions) as never, Object.values(s.baskets) as never).filter((r) => r.dirty).length);
  const remindersOn = useReminders((s) => s.enabled);
  // Same count as sign-out uses: log rows, progress and quick picks, and journal entries or deletes.
  const journalPending = useJournal((s) => Object.values(s.entries).filter((e) => e.pending).length + s.deletions.length);
  const unsynced = pending + journalPending + (progressDirty || itemsDirty ? 1 : 0);
  const [syncing, setSyncing] = useState(false);
  const syncAll = () => {
    setSyncing(true);
    void syncNow()
      .then(() => useJournal.getState().refresh())
      .finally(() => setSyncing(false));
  };
  const replayGuide = useGuide((s) => s.replay);
  const appearance = useAppearance((s) => s.pref);
  const setAppearance = useAppearance((s) => s.setPref);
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
          <ActionRow
            icon="mail"
            title={email ?? 'Signed in'}
            body={syncing ? 'Syncing…' : unsynced ? `${unsynced} change${unsynced > 1 ? 's' : ''} waiting to sync · tap to sync now` : 'Everything is backed up'}
            trailingIcon={unsynced ? 'cloudOff' : 'cloud'}
            tint={unsynced ? c.tertiary : c.success}
            onPress={unsynced && !syncing ? syncAll : undefined}
          />
          <ActionRow icon="schedule" title="Reminders" body={remindersOn ? 'On' : 'Off'} onPress={() => router.push('/account/reminders')} divider />
          <ActionRow icon="edit" title="Edit My Plan" body="Change your income, body, diet, habits or dreams" onPress={() => router.push('/plan')} divider />
          <ActionRow icon="star" title="Quick Picks" body="Meals, exercises and money entries saved for one-tap logging" onPress={() => router.push('/my-items')} divider />
          <ActionRow icon="lock" title={hasPassword ? 'Change password' : 'Set a password'} onPress={() => router.push('/account/password')} divider />
        </Surface>
      </Section>

      <Section title="Appearance">
        <View>
          <Segmented<AppearancePref>
            value={appearance}
            onChange={setAppearance}
            options={[
              { value: 'light', label: 'Light' },
              { value: 'dark', label: 'Dark' },
              { value: 'system', label: 'System' },
            ]}
          />
        </View>
      </Section>

      <Section title="App">
        <Surface padded={false}>
          <ActionRow
            icon="flag"
            title="Replay the guide"
            body="Walk through the home screen and the tab tips again"
            onPress={() => {
              replayGuide();
              router.navigate(QUESTS_HREF);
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

      <Section title="Help and legal">
        <Surface padded={false}>
          <ActionRow
            icon="mail"
            title="Send feedback"
            body="Report a bug or tell us what to build next"
            onPress={() => void Linking.openURL(`mailto:${LEGAL_CONTACT.email}?subject=${encodeURIComponent(`Kairo feedback (${updateLabel()})`)}`)}
          />
          <ActionRow icon="lock" title="Privacy Policy" onPress={() => router.push('/legal/privacy')} divider />
          <ActionRow icon="book" title="Terms of Use" onPress={() => router.push('/legal/terms')} divider />
        </Surface>
      </Section>

      <Surface padded={false}>
        <ActionRow
          icon="logout"
          title="Sign out"
          body={signingOut ? 'Saving your latest changes…' : undefined}
          onPress={
            signingOut
              ? undefined
              : () => {
                  // Try to push unsynced changes first, so signing out only loses what truly could not go up.
                  setSigningOut(true);
                  void flushBeforeSignOut().then((left) => {
                    setSigningOut(false);
                    confirm(
                      'Sign out?',
                      left ? `${left} change${left === 1 ? ' has' : 's have'} not reached your account yet (no connection?). Signing out deletes ${left === 1 ? 'it' : 'them'} from this phone. Stay signed in and try again online to keep ${left === 1 ? 'it' : 'them'}.` : 'Your progress is saved to your account.',
                      'Sign out',
                      () => void signOut(),
                    );
                  });
                }
          }
        />
        <ActionRow icon="delete" title="Delete account" danger onPress={() => router.push('/account/delete')} divider />
      </Surface>
    </ScrollView>
  );
}
