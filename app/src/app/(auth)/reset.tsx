import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/button';
import { FormScreen, errorMessage } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { PASSWORD_HINT, passwordIssue } from '@/lib/password-rules';
import { hydrateFromServer } from '@/lib/sync';
import { useAuth } from '@/store/auth';

export default function Reset() {
  const { email = '' } = useLocalSearchParams<{ email: string }>();
  const resetPassword = useAuth((s) => s.resetPassword);
  const requestReset = useAuth((s) => s.requestReset);
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  // The server sends at most one code a minute, so the button waits too, then can be used again.
  const [wait, setWait] = useState(60);
  const [resent, setResent] = useState(false);
  const pwIssue = passwordIssue(password, email);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  return (
    <FormScreen
      title="Check your email"
      body={`Enter the code we sent to ${email} and choose a new password. You'll be signed out on other devices.`}
      cta="Set new password"
      canSubmit={/^\d{6}$/.test(code) && !pwIssue}
      loading={loading}
      error={error}
      onSubmit={async () => {
        setLoading(true);
        setError(undefined);
        try {
          await resetPassword(email, code, password);
          await hydrateFromServer().catch(() => {});
        } catch (e) {
          setError(errorMessage(e));
        } finally {
          setLoading(false);
        }
      }}
      footer={
        <Button
          label={wait > 0 ? `${resent ? 'New code sent. ' : ''}Send another in ${wait}s` : 'Send a new code'}
          variant="text"
          disabled={wait > 0}
          onPress={async () => {
            setWait(60);
            setResent(true);
            await requestReset(email).catch(() => {});
          }}
        />
      }>
      <TextField label="6-digit code" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" />
      <TextField label="New password" value={password} onChangeText={setPassword} password autoComplete="new-password" textContentType="newPassword" error={password ? pwIssue : undefined} hint={PASSWORD_HINT} />
    </FormScreen>
  );
}
