import { useState } from 'react';

import { FormScreen, errorMessage } from '@/components/form-screen';
import { TextField } from '@/components/text-field';
import { useAuth } from '@/store/auth';

export default function DeleteAccount() {
  const deleteAccount = useAuth((s) => s.deleteAccount);
  const email = useAuth((s) => s.user?.email);
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>();

  return (
    <FormScreen
      title="Delete your account?"
      body={`This permanently erases ${email ?? 'your account'}, your plan, every log and all progress. It cannot be undone.`}
      cta="Delete forever"
      canSubmit={password.length > 0}
      loading={loading}
      error={error}
      onSubmit={async () => {
        setLoading(true);
        setError(undefined);
        try {
          await deleteAccount(password);
        } catch (e) {
          setError(errorMessage(e));
          setLoading(false);
        }
      }}>
      <TextField label="Password to confirm" value={password} onChangeText={setPassword} password autoComplete="current-password" />
    </FormScreen>
  );
}
