import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import { FormScreen, errorMessage, isEmail } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { useAuth } from '@/store/auth';

export default function Forgot() {
  const params = useLocalSearchParams<{ email?: string }>();
  const requestReset = useAuth((s) => s.requestReset);
  const [email, setEmail] = useState(params.email ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  return (
    <FormScreen
      title="Reset your password"
      body="We'll email you a 6-digit code. It works for 15 minutes."
      cta="Send code"
      canSubmit={isEmail(email)}
      loading={loading}
      error={error}
      onSubmit={async () => {
        setLoading(true);
        setError(undefined);
        try {
          await requestReset(email.trim());
          router.push({ pathname: '/reset', params: { email: email.trim() } });
        } catch (e) {
          setError(errorMessage(e));
        } finally {
          setLoading(false);
        }
      }}>
      <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
    </FormScreen>
  );
}
