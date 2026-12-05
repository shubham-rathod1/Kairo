import { Link } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/app-text';
import { FormScreen, errorMessage, isEmail } from '@/components/form-screen';
import { GoogleSignInBlock } from '@/components/google-button';
import { TextField } from '@/components/text-field';
import { PASSWORD_HINT, passwordIssue } from '@/lib/password-rules';
import { hydrateFromServer } from '@/lib/sync';
import { useAuth } from '@/store/auth';
import { space } from '@/theme';

export default function SignUp() {
  const signUp = useAuth((s) => s.signUp);
  const [email, setEmail] = useState('');
  const [email2, setEmail2] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const pwIssue = passwordIssue(password, email.trim());
  const pwError = password ? pwIssue : undefined;
  // A typo in the email would make a forgotten password impossible to reset, so it is typed twice.
  const same = email.trim().toLowerCase() === email2.trim().toLowerCase();
  const email2Error = email2 && isEmail(email2) && !same ? "Emails don't match" : undefined;

  return (
    <FormScreen
      title="Create your account"
      body="Your progress is saved to the cloud so it follows you to any phone."
      cta="Create account"
      canSubmit={isEmail(email) && same && !pwIssue}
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
        <View style={{ gap: space.md }}>
        <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center' }}>
          By creating an account you agree to the{' '}
          <Link href="/legal/terms" style={{ fontWeight: '600' }}>
            <AppText variant="bodySmall" color="primary">
              Terms
            </AppText>
          </Link>{' '}
          and{' '}
          <Link href="/legal/privacy" style={{ fontWeight: '600' }}>
            <AppText variant="bodySmall" color="primary">
              Privacy Policy
            </AppText>
          </Link>
          .
        </AppText>
        <AppText variant="bodySmall" color="onSurfaceVariant" style={{ textAlign: 'center' }}>
          Already have an account?{' '}
          <Link href="/sign-in" replace style={{ fontWeight: '600' }}>
            <AppText variant="bodySmall" color="primary">
              Sign in
            </AppText>
          </Link>
        </AppText>
        </View>
      }>
      <GoogleSignInBlock onError={setError} />
      <TextField label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
      <TextField label="Confirm email" value={email2} onChangeText={setEmail2} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" error={email2Error} />
      <TextField label="Password" value={password} onChangeText={setPassword} password autoComplete="new-password" textContentType="newPassword" error={pwError} hint={PASSWORD_HINT} />
    </FormScreen>
  );
}
