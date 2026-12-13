import { qk } from '@client';
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { errorText } from '@shared/copy';
import { useApi, useAuth } from '../lib/api';
import { Button, Field } from '../ui/ui';

export function LoginPage() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await signIn(email.trim(), password);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="narrow" onSubmit={(e) => { void submit(e); }}>
      <div className="stack-xs">
        <div className="brand">Arcadia Sound</div>
        <h1 className="h1">Talent scout</h1>
        <p className="caption" style={{ marginTop: 6 }}>Sign in with your label account.</p>
      </div>
      <Field label="Email" value={email} onChange={setEmail} type="email" placeholder="you@arcadiasound.ro" autoComplete="email" />
      <Field label="Password" value={password} onChange={setPassword} type="password" autoComplete="current-password" />
      {error ? <p className="error">{error}</p> : null}
      <Button type="submit" className="full" disabled={busy || !email.trim() || !password}>{busy ? 'Signing in…' : 'Sign in'}</Button>
      <TestAccount app="scout" onUse={(e, pw) => { setEmail(e); setPassword(pw); }} />
    </form>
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
