import { useEffect, useState } from 'react';

import { Linking, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { FormScreen, errorMessage } from '@/components/form-screen';
import { Icon, type IconName } from '@/components/icon';
import { loadRenewal, useBilling } from '@/lib/billing';
import { PLAY_SUBSCRIPTIONS_URL } from '@/lib/play';
import { radius, space, useTheme } from '@/theme';
import { TextField } from '@/components/text-field';
import { useAuth } from '@/store/auth';

/** What goes, in the user's words. Matches the "What is deleted" section of the deletion page (lib/legal.ts). */
const GONE: { icon: IconName; text: string }[] = [
  { icon: 'person', text: 'Your account, sign-in and every signed-in device' },
  { icon: 'flag', text: 'Your answers, plan, dreams and goals' },
  { icon: 'bolt', text: 'Quests, XP, level and streaks' },
  { icon: 'train', text: 'Workouts, meals, water and saved items' },
  { icon: 'wallet', text: 'Money entries, budget and fixed bills' },
  { icon: 'spark', text: 'Journal and Kairo AI chats' },
];

export default function DeleteAccount() {
  const deleteAccount = useAuth((s) => s.deleteAccount);
  const email = useAuth((s) => s.user?.email);
  // Accounts made with Google have no password: they confirm by typing DELETE.
  const hasPassword = useAuth((s) => s.user?.hasPassword !== false);
  const c = useTheme();
  const isPro = useBilling((s) => s.access?.tier === 'pro');
  const fromStore = useBilling((s) => Boolean(s.access?.store));
  // Already cancelled in Google Play: nothing left to stop, so no red warning.
  const [cancelled, setCancelled] = useState(false);
  useEffect(() => {
    if (isPro && fromStore) void loadRenewal().then((r) => setCancelled(r !== null && !r.willRenew));
  }, [isPro, fromStore]);
  const mustCancel = isPro && fromStore && !cancelled;
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  return (
    <FormScreen
      title="Delete your account?"
      body={`Everything in ${email ?? 'your account'} is permanently deleted from our servers and this phone. It cannot be undone or recovered.`}
      cta="Delete everything"
      destructive
      canSubmit={hasPassword ? password.length > 0 : password.trim().toUpperCase() === 'DELETE'}
      loading={loading}
      error={error}
      onSubmit={async () => {
        setLoading(true);
        setError(undefined);
        try {
          // On success the app signs out and says the account was deleted.
          await deleteAccount(hasPassword ? { password } : { confirm: password });
        } catch (e) {
          setError(errorMessage(e));
          setLoading(false);
        }
      }}>
      <View style={{ gap: space.md, padding: space.lg, borderRadius: radius.lg, backgroundColor: c.surfaceContainer }}>
        <AppText variant="titleSmall">This deletes</AppText>
        {GONE.map((g) => (
          <View key={g.text} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <Icon name={g.icon} size={18} color={c.error} />
            <AppText variant="bodySmall" style={{ flex: 1 }}>
              {g.text}
            </AppText>
          </View>
        ))}
        <AppText variant="bodySmall" color="onSurfaceVariant">
          We keep no copy. Backups are erased within 30 days.
        </AppText>
      </View>
      {process.env.EXPO_OS === 'android' ? (
        // Google Play keeps billing a deleted account's subscription; say so before it is too late.
        <View style={{ gap: space.sm, padding: space.lg, borderRadius: radius.lg, backgroundColor: mustCancel ? c.errorContainer : c.surfaceContainer }}>
          <AppText variant="titleSmall">{mustCancel ? 'Cancel Kairo Pro first' : cancelled ? 'Kairo Pro is already cancelled' : 'Have Kairo Pro?'}</AppText>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            {cancelled
              ? "Google Play won't charge you again. Deleting your account ends the Pro time you have left."
              : 'Deleting your account does not stop Google Play billing. Cancel the subscription in Google Play, then come back here.'}
          </AppText>
          <View style={{ alignItems: 'flex-start' }}>
            <Button label="Open Google Play subscriptions" variant="tonal" size="sm" onPress={() => void Linking.openURL(PLAY_SUBSCRIPTIONS_URL)} />
          </View>
        </View>
      ) : null}
      {hasPassword ? (
        <TextField label="Password to confirm" value={password} onChangeText={setPassword} password autoComplete="current-password" />
      ) : (
        <TextField label="Type DELETE to confirm" value={password} onChangeText={setPassword} autoCapitalize="characters" autoCorrect={false} />
      )}
    </FormScreen>
  );
}
