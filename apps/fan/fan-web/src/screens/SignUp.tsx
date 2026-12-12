import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { useSession } from '../lib/session';
import { AppBar } from '../ui/AppBar';
import { Button } from '../ui/Button';
import { Checkbox } from '../ui/Controls';
import { Input } from '../ui/Input';
import { Screen } from '../ui/Screen';
import { SocialAuth } from '../ui/SocialAuth';
import { Text } from '../ui/Text';

export function SignUpScreen() {
  const nav = useNavigation();
  const { register } = useSession();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState('');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    const [firstName, ...rest] = name.trim().split(/\s+/);
    if (!firstName) return setError('Enter your name.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid e-mail.');
    if (password.length < 8 || !/\d/.test(password)) return setError('The password needs at least 8 characters and one number.');
    if (!agree) return setError('Agree to the Terms and the Privacy Notice to continue.');
    setBusy(true);
    setError(null);
    try {
      await register({ firstName, lastName: rest.join(' ') || undefined, email: email.trim().toLowerCase(), password, city: city.trim() || undefined });
      // The session now exists: the navigator switches to the signed-in screens, starting with the onboarding steps.
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not create the account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen auth split footer={<Button label="Continue" onPress={submit} loading={busy} />}>
      <AppBar title="Create account" subtitle="Step 1 of 3" onBack={() => nav.goBack()} />
      <SocialAuth mode="signup" dividerLabel="or with e-mail" />
      <Input label="Full name" value={name} onChangeText={setName} autoComplete="name" textContentType="name" />
      <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
      <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" hint="At least 8 characters, one number." />
      <Input label="City (optional)" value={city} onChangeText={setCity} placeholder="București" autoComplete="off" />
      <Checkbox value={agree} onChange={setAgree} label="I agree to the Terms and the Privacy Notice." />
      {error ? <Text variant="caption" tone="danger">{error}</Text> : null}
    </Screen>
  );
}
