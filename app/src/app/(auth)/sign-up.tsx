import { Link } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/app-text';
import { FormScreen, errorMessage, isEmail } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { hydrateFromServer } from '@/lib/sync';
import { useAuth } from '@/store/auth';

export default function SignUp() {
  const signUp = useAuth((s) => s.signUp);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const pwError = password && password.length < 8 ? 'At least 8 characters' : undefined;

  return (
    <FormScreen
      title="Create your account"
      body="Your progress is saved to the cloud so it follows you to any phone."
      cta="Create account"
      canSubmit={isEmail(email) && password.length >= 8}
      loading={loading}
      error={error}
      onSubmit={async () => {
        setLoading(true);
        setError(undefined);
        try {
          await signUp(email.trim(), password);
          await hydrateFromServer().catch(() => {});
        } catch (e) {
          setError(errorMessage(e));
        } finally {
          setLoading(false);
        }
      }}
      footer={
        <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center' }}>
          Already have an account?{' '}
          <Link href="/sign-in" replace style={{ fontWeight: '600' }}>
            <AppText variant="bodySmall" color="primary">
              Sign in
            </AppText>
          </Link>
        </AppText>
      }>
      <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
      <TextField label="Password" value={password} onChangeText={setPassword} password autoComplete="new-password" textContentType="newPassword" error={pwError} />
    </FormScreen>
  );
}
