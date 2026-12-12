import { useState, type FormEvent } from 'react';
import { errorText, useAuth } from '../lib/api';
import { Button, TextField } from '../ui/ui';

/** Log in (no frame): label managers only. No demo password in the site; the team signs in with their account. */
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
      </form>
    </div>
  );
}
