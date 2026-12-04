import { useState } from 'react';

import { Linking, View } from 'react-native';

import { AppText } from '@/components/app-text';
import { Button } from '@/components/button';
import { FormScreen, errorMessage } from '@/components/form-screen';
import { useBilling } from '@/lib/billing';
import { PLAY_SUBSCRIPTIONS_URL } from '@/lib/play';
import { radius, space, useTheme } from '@/theme';
import { TextField } from '@/components/text-field';
import { useAuth } from '@/store/auth';

export default function DeleteAccount() {
  const deleteAccount = useAuth((s) => s.deleteAccount);
  const email = useAuth((s) => s.user?.email);
  // Accounts made with Google have no password: they confirm by typing DELETE.
  const hasPassword = useAuth((s) => s.user?.hasPassword !== false);
  const c = useTheme();
  const isPro = useBilling((s) => s.access?.tier === 'pro');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  return (
    <FormScreen
      title="Delete your account?"
      body={`This permanently erases ${email ?? 'your account'}, your plan, every log and all progress. It cannot be undone.`}
      cta="Delete forever"
      canSubmit={hasPassword ? password.length > 0 : password.trim().toUpperCase() === 'DELETE'}
      loading={loading}
      error={error}
      onSubmit={async () => {
        setLoading(true);
        setError(undefined);
        try {
          await deleteAccount(hasPassword ? { password } : { confirm: password });
        } catch (e) {
          setError(errorMessage(e));
          setLoading(false);
        }
      }}>
      {process.env.EXPO_OS === 'android' ? (
        // Google Play keeps billing a deleted account's subscription; say so before it is too late.
        <View style={{ gap: space.sm, padding: space.lg, borderRadius: radius.lg, backgroundColor: isPro ? c.errorContainer : c.surfaceContainer }}>
          <AppText variant="titleSmall">{isPro ? 'Cancel Kairo Pro first' : 'Have Kairo Pro?'}</AppText>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            Deleting your account does not stop Google Play billing. Cancel the subscription in Google Play, then come back here.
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
