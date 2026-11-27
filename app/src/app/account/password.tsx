import { router } from 'expo-router';
import { useState } from 'react';

import { FormScreen, errorMessage } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { useAuth } from '@/store/auth';

export default function ChangePassword() {
  const changePassword = useAuth((s) => s.changePassword);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  return (
    <FormScreen
      title="Choose a new password"
      body="Other devices will be signed out. This one stays signed in."
      cta="Update password"
      canSubmit={current.length > 0 && next.length >= 8}
      loading={loading}
      error={error}
      onSubmit={async () => {
        setLoading(true);
        setError(undefined);
        try {
          await changePassword(current, next);
          router.back();
        } catch (e) {
          setError(errorMessage(e));
        } finally {
          setLoading(false);
        }
      }}>
      <TextField label="Current password" value={current} onChangeText={setCurrent} password autoComplete="current-password" />
      <TextField label="New password" value={next} onChangeText={setNext} password autoComplete="new-password" error={next && next.length < 8 ? 'At least 8 characters' : undefined} />
    </FormScreen>
  );
}
