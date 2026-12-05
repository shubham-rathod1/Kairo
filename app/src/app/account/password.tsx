import { router } from 'expo-router';
import { useState } from 'react';

import { FormScreen, errorMessage } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { PASSWORD_HINT, passwordIssue } from '@/lib/password-rules';
import { useAuth } from '@/store/auth';

export default function ChangePassword() {
  const changePassword = useAuth((s) => s.changePassword);
  // Accounts made with Google have no password yet: they set one without a current password.
  const hasPassword = useAuth((s) => s.user?.hasPassword !== false);
  const email = useAuth((s) => s.user?.email);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();
  const nextIssue = passwordIssue(next, email);

  return (
    <FormScreen
      title={hasPassword ? 'Choose a new password' : 'Set a password'}
      body={hasPassword ? 'Other devices will be signed out. This one stays signed in.' : 'You sign in with Google. Add a password to also sign in with your email.'}
      cta={hasPassword ? 'Update password' : 'Set password'}
      canSubmit={(!hasPassword || current.length > 0) && !nextIssue}
      loading={loading}
      error={error}
      onSubmit={async () => {
        setLoading(true);
        setError(undefined);
        try {
          await changePassword(hasPassword ? current : undefined, next);
          router.back();
        } catch (e) {
          setError(errorMessage(e));
        } finally {
          setLoading(false);
        }
      }}>
      {hasPassword ? <TextField label="Current password" value={current} onChangeText={setCurrent} password autoComplete="current-password" /> : null}
      <TextField label="New password" value={next} onChangeText={setNext} password autoComplete="new-password" textContentType="newPassword" error={next ? nextIssue : undefined} hint={PASSWORD_HINT} />
    </FormScreen>
  );
}
