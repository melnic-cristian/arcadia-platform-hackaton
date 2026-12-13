import { qk } from '@client';
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { errorText, useApi, useAuth } from '../lib/api';
import { Button, TextField } from '../ui/ui';

/** Log in (no frame): label managers only. The test account box appears only while the API has DEMO_CREDENTIALS=on. */
export function LoginPage() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return setError('Enter your e-mail and password.');
    setBusy(true);
    setError(null);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="login">
      <form className="login-card" onSubmit={submit}>
        <div className="stack-xs"><span className="brand">Arcadia Sound</span><span className="h2">Management</span></div>
        <p className="small" style={{ color: 'var(--muted)' }}>Sign in with your label manager account.</p>
        <TextField label="Email" value={email} onChange={setEmail} type="email" autoComplete="email" placeholder="you@arcadiasound.ro" />
        <TextField label="Password" value={password} onChange={setPassword} type="password" autoComplete="current-password" />
        {error ? <p className="error" role="alert">{error}</p> : null}
        <Button type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</Button>
        <TestAccount app="management" onUse={(e, pw) => { setEmail(e); setPassword(pw); }} />
      </form>
    </div>
  );
}

/** For the jury: the test account, shown under the form only while the API has DEMO_CREDENTIALS=on. */
function TestAccount({ app, onUse }: { app: 'management' | 'scout' | 'artist'; onUse: (email: string, password: string) => void }) {
  const api = useApi();
  const q = useQuery({ queryKey: qk.platform.demoCredentials(app), queryFn: () => api.platform.demoCredentials(app), retry: false, staleTime: Infinity });
  if (!q.data) return null;
  return (
    <div className="test-account">
      <span className="test-account-title">Test account credentials</span>
      <div className="test-account-row"><span>Email</span><code>{q.data.email}</code></div>
      <div className="test-account-row"><span>Password</span><code>{q.data.password}</code></div>
      <button type="button" className="test-account-use" onClick={() => onUse(q.data!.email, q.data!.password)}>Use test account</button>
    </div>
  );
}
