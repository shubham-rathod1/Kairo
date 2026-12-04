import { Link } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { FormScreen, errorMessage, isEmail } from '@/components/form-screen';
import { GoogleSignInBlock } from '@/components/google-button';
import { TextField } from '@/components/text-field';
import { hydrateFromServer } from '@/lib/sync';
import { useAuth } from '@/store/auth';

export default function SignIn() {
  const signIn = useAuth((s) => s.signIn);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  return (
    <FormScreen
      title="Welcome back"
      body="Sign in to pick up where you left off."
      cta="Sign in"
      canSubmit={isEmail(email) && password.length > 0}
      loading={loading}
      error={error}
      onSubmit={async () => {
        setLoading(true);
        setError(undefined);
        try {
          await signIn(email.trim(), password);
          await hydrateFromServer().catch(() => {});
        } catch (e) {
          setError(errorMessage(e));
        } finally {
          setLoading(false);
        }
      }}
      footer={
        <View style={{ alignItems: 'center', gap: 16 }}>
          <Link href={{ pathname: '/forgot', params: { email } }}>
            <AppText variant="label" color="primary">
              Forgot password?
            </AppText>
          </Link>
          <AppText variant="bodySmall" color="onSurfaceVariant">
            New here?{' '}
            <Link href="/sign-up" replace>
              <AppText variant="bodySmall" color="primary">
                Create an account
              </AppText>
            </Link>
          </AppText>
        </View>
      }>
      <GoogleSignInBlock onError={setError} />
      <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
      <TextField label="Password" value={password} onChangeText={setPassword} password autoComplete="current-password" textContentType="password" />
    </FormScreen>
  );
}
