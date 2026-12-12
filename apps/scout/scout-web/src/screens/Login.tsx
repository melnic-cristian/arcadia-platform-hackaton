import { useState, type FormEvent } from 'react';
import { errorText } from '@shared/copy';
import { useAuth } from '../lib/api';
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
    </form>
  );
}
