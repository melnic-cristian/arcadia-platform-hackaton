import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, qk } from '@client';
import type { ArtistMe, Platform } from '@contracts/artist';
import { errorText, useApi, useAuth, useMe } from '../lib/api';
import { Brand, Button, Card, Field, ScreenState, Steps } from '../ui/ui';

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
      setError(err instanceof ApiError ? err.message : errorText(err));
      setBusy(false);
    }
  }

  return (
    <form className="narrow" style={{ justifyContent: 'center', maxWidth: 440 }} onSubmit={(e) => { void submit(e); }}>
      <div>
        <div className="brand">Arcadia Sound</div>
        <h1 className="h1">Artist</h1>
        <p className="caption" style={{ marginTop: 6 }}>Sign in with the account your manager set up.</p>
      </div>
      <Field label="Email" type="email" value={email} onChange={setEmail} placeholder="you@artist.com" autoComplete="email" />
      <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" />
      {error ? <p className="error">{error}</p> : null}
      <button type="submit" className="btn" disabled={busy || !email.trim() || !password}>{busy ? 'Signing in…' : 'Sign in'}</button>
      <TestAccount app="artist" onUse={(e, pw) => { setEmail(e); setPassword(pw); }} />
    </form>
  );
}

/** A1 · Accept invite (Figma 53:1063). Opening the link marks the invite opened for the manager. */
export function InvitePage() {
  const { code = '' } = useParams();
  const { acceptInvite } = useAuth();
  const api = useApi();
  const navigate = useNavigate();
  const invite = useQuery({ queryKey: qk.artist.invite(code), queryFn: () => api.artist.invite(code), retry: false });
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function accept(e: FormEvent) {
    e.preventDefault();
    if (password.length < 10) {
      setError('Use at least 10 characters.');
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await acceptInvite(code, password);
      navigate('/welcome', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : errorText(err));
      setBusy(false);
    }
  }

  const data = invite.data;
  return (
    <form className="narrow" onSubmit={(e) => { void accept(e); }}>
      <Brand />
      <Steps step={1} />
      <p className="micro">Step 1 of 4 · Account</p>
      <ScreenState loading={invite.isLoading} error={invite.isError ? errorText(invite.error) : null} onRetry={() => { void invite.refetch(); }}>
        {data?.status === 'expired' ? (
          <Card>
            <h2 className="h2">This invite has expired</h2>
            <p className="caption">Ask your manager for a new one.</p>
          </Card>
        ) : null}
        {data?.status === 'accepted' ? (
          <Card>
            <h2 className="h2">This invite was already used</h2>
            <p className="caption">Sign in with the password you created.</p>
            <Link to="/login" className="btn">Sign in</Link>
          </Card>
        ) : null}
        {data?.status === 'valid' ? (
          <>
            <div className="row" style={{ gap: 12 }}>
              <span className="avatar">{data.initials}</span>
              <div className="grow">
                <h2 className="h2">Welcome, {data.artistName}</h2>
                <p className="caption">{data.invitedBy} invited you to the Artist app.</p>
              </div>
            </div>
            <Field label="Email" value={data.emailMasked} readOnly />
            <Field label="Create a password" type="password" value={password} onChange={setPassword} autoComplete="new-password" placeholder="At least 10 characters" />
            <p className="caption">Your shows, your numbers, news about you and clips from your shows. Your contract stays outside the app.</p>
            {error ? <p className="error">{error}</p> : null}
            <div className="spacer" />
            <button type="submit" className="btn" disabled={busy}>{busy ? 'Creating your account…' : 'Accept invite and continue'}</button>
          </>
        ) : null}
      </ScreenState>
    </form>
  );
}

/** A1 steps 2–4: profile, connect, done. Each step is saved on the server (artist.onboarding_step). */
export function OnboardingPage() {
  const me = useMe();
  const [connectDone, setConnectDone] = useState(false);
  const step = me.data?.onboarding.step;
  return (
    <div className="narrow" style={{ maxWidth: 560 }}>
      <Brand />
      <ScreenState loading={me.isLoading} error={me.isError ? errorText(me.error) : null} onRetry={() => { void me.refetch(); }}>
        {me.data && (connectDone || step === 'done') ? <Done name={me.data.name} /> : null}
        {me.data && !connectDone && step === 'connect' ? <Connect me={me.data} onContinue={() => setConnectDone(true)} /> : null}
        {me.data && !connectDone && step !== 'connect' && step !== 'done' ? <Profile me={me.data} /> : null}
      </ScreenState>
    </div>
  );
}

function Profile({ me }: { me: ArtistMe }) {
  const api = useApi();
  const qc = useQueryClient();
  const [genre, setGenre] = useState(me.genre ?? '');
  const [basedIn, setBasedIn] = useState(me.basedIn ?? '');
  const [bio, setBio] = useState(me.bio ?? '');
  const save = useMutation({
    mutationFn: () => api.artist.updateMe({
      ...(genre.trim() ? { genre: genre.trim() } : {}),
      ...(basedIn.trim() ? { basedIn: basedIn.trim() } : {}),
      bio: bio.trim(),
    }),
    onSuccess: (next) => { qc.setQueryData(qk.artist.me, next); },
  });
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Steps step={2} />
      <p className="micro">Step 2 of 4 · Profile</p>
      <h2 className="h2">Check your details</h2>
      <p className="caption">These come from your manager. Change anything that is wrong.</p>
      <Field label="Genre" value={genre} onChange={setGenre} />
      <Field label="Based in" value={basedIn} onChange={setBasedIn} />
      <Field label="Manager" value={me.manager ?? 'Your manager'} readOnly />
      <Field label="Short bio" value={bio} onChange={setBio} multiline maxLength={240} />
      <p className="micro">{bio.trim().length} / 240</p>
      {save.isError ? <p className="error">{errorText(save.error)}</p> : null}
      <button type="submit" className="btn" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save and continue'}</button>
    </form>
  );
}

function Connect({ me, onContinue }: { me: ArtistMe; onContinue: () => void }) {
  const api = useApi();
  const qc = useQueryClient();
  const connect = useMutation({
    mutationFn: (platform: Platform) => api.artist.connect(platform),
    onSuccess: (next) => { qc.setQueryData(qk.artist.me, next); },
  });
  return (
    <div className="stack">
      <Steps step={3} />
      <p className="micro">Step 3 of 4 · Connect</p>
      <h2 className="h2">Connect your numbers</h2>
      <p className="caption">Nothing is posted. Spotify for Artists is the one your manager is waiting on. Apple Music is optional.</p>
      {me.platforms.map((item) => {
        const found = item.platform === 'youtube' && item.handle ? `We found ${item.handle}` : null;
        const status = item.status === 'connected' ? 'Connected' : item.status === 'automatic' ? 'Automatic' : 'Not connected';
        return (
          <Card key={item.platform}>
            <div className="row">
              <span className="small-strong grow">{item.label}</span>
              <span className={`micro ${item.status === 'not_connected' ? '' : 'good'}`}>{status}</span>
            </div>
            <p className="caption">{found ?? item.description}</p>
            {item.platform === 'apple_music_for_artists' ? <p className="micro">Optional</p> : null}
            {item.status === 'not_connected' ? (
              <Button variant="secondary" disabled={connect.isPending} onClick={() => connect.mutate(item.platform)}>
                {connect.isPending && connect.variables === item.platform ? 'Connecting…' : 'Connect'}
              </Button>
            ) : null}
          </Card>
        );
      })}
      {connect.isError ? <p className="error">{errorText(connect.error)}</p> : null}
      <Button onClick={onContinue}>Continue</Button>
    </div>
  );
}

function Done({ name }: { name: string }) {
  const api = useApi();
  const qc = useQueryClient();
  const finish = useMutation({
    mutationFn: () => api.artist.completeOnboarding(),
    onSuccess: (next) => { qc.setQueryData(qk.artist.me, next); },
  });
  return (
    <div className="stack" style={{ flex: 1 }}>
      <Steps step={4} />
      <p className="micro">Step 4 of 4 · Done</p>
      <h1 className="h1">You're in, {name.split(' ')[0]}</h1>
      <p className="body">Your shows, numbers, news and clips will show up here. Your manager handles the Fan app page.</p>
      {finish.isError ? <p className="error">{errorText(finish.error)}</p> : null}
      <div style={{ flex: 1, minHeight: 24 }} />
      <Button disabled={finish.isPending} onClick={() => finish.mutate()}>{finish.isPending ? 'Opening…' : 'Go to your home'}</Button>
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
