import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, TextInput, View } from 'react-native';

import { PasswordInput } from '@/components/PasswordInput';
import { Button } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { canPaste, copiedCode, pasteCode, type CodePurpose } from '@/lib/emailCode';
import { useSync } from '@/store/sync';

const MIN_LENGTH = 6;
const NOT_SET_UP = "The email couldn't be sent. Sending email may not be set up correctly in Supabase yet.";

/**
 * Signs in with a code sent by email, or sets a new password with one. A new password works signed out
 * (forgotten) and signed in (to change it).
 */
export function EmailCode({
  purpose,
  email: known,
  code: given,
  onDone,
  onCancel,
}: {
  purpose: CodePurpose;
  email: string;
  /** From the button in the email. */
  code?: string;
  onDone: () => void;
  onCancel: () => void;
}) {
  const { email: signedInAs, sendCode, checkCode, setPassword } = useSync();
  const [email, setEmail] = useState(signedInAs ?? known);
  // A code for someone else's account would switch to that one, so it only counts for this one.
  const fits = !!given && !!known && (!signedInAs || signedInAs.toLowerCase() === known.toLowerCase());
  const [step, setStep] = useState<'email' | 'code' | 'password'>(fits ? 'code' : 'email');
  const [code, setCode] = useState(fits ? given : '');
  const [password, setNew] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(
    fits ? { text: `Your code for ${known} is filled in. Tap ${purpose === 'signin' ? 'Sign in' : 'Continue'}.` } : null
  );

  const run = async (action: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await action();
    } catch (e) {
      setMessage({ text: explain(e), error: true });
    } finally {
      setBusy(false);
    }
  };
  const fail = (text: string) => setMessage({ text, error: true });

  const send = () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return fail('Enter the email address of your account.');
    return run(async () => {
      await sendCode(purpose, email);
      setCode('');
      setStep('code');
      setMessage({
        text: `If ${email.trim()} has an account, a code is on its way. It can take a minute. Check your spam folder too.`,
      });
    });
  };
  const check = (text = code) => {
    const digits = text.replace(/\D/g, '');
    // Signing in to another account would mix the two lists.
    if (signedInAs && signedInAs.toLowerCase() !== email.trim().toLowerCase())
      return fail(`This code is for ${email.trim()}, but you're signed in as ${signedInAs}. Sign out first.`);
    if (digits.length < 6) return fail('Enter the whole code from the email.');
    return run(async () => {
      await checkCode(purpose, email, digits);
      if (purpose === 'signin') onDone();
      else setStep('password');
    });
  };
  const paste = async () => {
    try {
      const found = await pasteCode();
      if (!found) return fail('There is no code on the clipboard. Copy it from the email first.');
      setCode(found);
      check(found);
    } catch {
      fail("The browser didn't allow pasting. Hold down the box and choose Paste.");
    }
  };

  // Coming back from the email with the code copied: fill it in, where the browser already allows that.
  const tried = useRef<string | null>(null);
  useEffect(() => {
    if (step !== 'code') return;
    const sub = AppState.addEventListener('change', async (state) => {
      if (state !== 'active') return;
      const found = await copiedCode();
      if (!found || found === tried.current) return;
      tried.current = found;
      setCode((old) => old || found);
    });
    return () => sub.remove();
  }, [step]);

  const save = () => {
    if (password.length < MIN_LENGTH) return fail(`Use at least ${MIN_LENGTH} characters.`);
    if (password !== confirm) return fail('Passwords do not match.');
    return run(async () => {
      await setPassword(password);
      onDone();
    });
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{purpose === 'signin' ? 'Sign in with a code' : signedInAs && step === 'email' ? 'Change password' : 'New password'}</Text>
      {step === 'email' && (
        <>
          <Text style={styles.muted}>
            {signedInAs
              ? `We'll send a code to ${signedInAs}. With it you can choose a new password.`
              : purpose === 'signin'
                ? "We'll email you a code to sign in with. You don't need your password."
                : "We'll email you a code. With it you can choose a new password. Your shows and movies stay as they are."}
          </Text>
          {!signedInAs && (
            <TextInput
              style={styles.input}
              placeholder="Email"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              onSubmitEditing={send}
            />
          )}
        </>
      )}
      {step === 'code' && (
        <View style={styles.codeRow}>
          <TextInput
            style={[styles.input, styles.code]}
            placeholder="Code"
            placeholderTextColor={colors.muted}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            maxLength={20}
            value={code}
            onChangeText={setCode}
            onSubmitEditing={() => check()}
          />
          {canPaste() && <Button title="Paste" icon="clipboard-outline" variant="secondary" onPress={paste} disabled={busy} />}
        </View>
      )}
      {step === 'password' && (
        <>
          <PasswordInput
            placeholder={`New password (at least ${MIN_LENGTH} characters)`}
            value={password}
            onChangeText={setNew}
            autoComplete="new-password"
          />
          <PasswordInput
            placeholder="Confirm password"
            value={confirm}
            onChangeText={setConfirm}
            autoComplete="new-password"
            onSubmitEditing={save}
          />
        </>
      )}
      {message && (
        <Text accessibilityLiveRegion="polite" style={[styles.muted, message.error && { color: colors.danger }]}>
          {message.text}
        </Text>
      )}
      {step === 'email' && (
        <Button title={busy ? 'Please wait…' : 'Send code'} icon="mail-outline" onPress={send} disabled={busy} />
      )}
      {step === 'code' && (
        <>
          <Button title={busy ? 'Please wait…' : purpose === 'signin' ? 'Sign in' : 'Continue'} icon="checkmark" onPress={() => check()} disabled={busy} />
          <Button title="Send a new code" variant="secondary" onPress={send} disabled={busy} />
        </>
      )}
      {step === 'password' && (
        <Button title={busy ? 'Please wait…' : 'Save new password'} icon="checkmark" onPress={save} disabled={busy} />
      )}
      <Button
        title={step === 'password' ? 'Keep my old password' : 'Cancel'}
        variant="secondary"
        onPress={onCancel}
        disabled={busy}
      />
    </View>
  );
}

/** What went wrong, and what to do about it. */
function explain(e: unknown) {
  switch ((e as { code?: string })?.code) {
    case 'otp_expired':
      return 'This code is wrong or too old. Check it, or send a new one.';
    case 'over_email_send_rate_limit':
      return 'Too many emails were sent. Wait a while, then try again.';
    case 'over_request_rate_limit':
      return 'Too many tries. Wait a few minutes, then try again.';
    case 'email_address_not_authorized':
      return NOT_SET_UP;
    case 'same_password':
      return 'This is already your password. Choose a different one.';
    case 'session_not_found':
    case 'reauthentication_needed':
      return 'This took too long. Cancel and ask for a new code.';
  }
  // Server errors come without a code. When sending, it is nearly always the email account's settings.
  const { status, name } = e as { status?: number; name?: string };
  if (status === 500 && /email/i.test(String((e as Error).message))) return NOT_SET_UP;
  if (name === 'AuthRetryableFetchError') return "The server couldn't be reached. Check your connection and try again.";
  return e instanceof Error ? e.message : String(e);
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 16,
    padding: 16,
    gap: 12,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
  },
  title: { color: colors.text, fontWeight: '800', fontSize: 17 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  input: {
    color: colors.text,
    backgroundColor: colors.cardAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  codeRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  code: {
    flex: 1,
    minWidth: 0,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: 4,
    textAlign: 'center',
  },
});
