import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/button';
import { FormScreen, errorMessage } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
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
  const [resent, setResent] = useState(false);

  return (
    <FormScreen
      title="Check your email"
      body={`Enter the code we sent to ${email} and choose a new password. You'll be signed out on other devices.`}
      cta="Set new password"
      canSubmit={/^\d{6}$/.test(code) && password.length >= 8}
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
          label={resent ? 'Code sent again' : 'Send a new code'}
          variant="text"
          disabled={resent}
          onPress={async () => {
            await requestReset(email).catch(() => {});
            setResent(true);
          }}
        />
      }>
      <TextField label="6-digit code" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" autoComplete="one-time-code" textContentType="oneTimeCode" />
      <TextField label="New password" value={password} onChangeText={setPassword} password autoComplete="new-password" error={password && password.length < 8 ? 'At least 8 characters' : undefined} />
    </FormScreen>
  );
}
