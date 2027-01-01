import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { EmailCode } from '@/components/EmailCode';
import { PasswordInput } from '@/components/PasswordInput';
import { Button, SectionHeader } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { exportBackup, pickBackup } from '@/lib/backup';
import { takeCodeLink, type CodePurpose } from '@/lib/emailCode';
import { isPreview } from '@/lib/preview';
import { useMovies } from '@/store/movies';
import { useNotifications } from '@/store/notifications';
import { useSync } from '@/store/sync';
import { useTracker } from '@/store/tracker';

function notify(title: string, message: string) {
  if (Platform.OS === 'web') window.alert(`${title}\n\n${message}`);
  else Alert.alert(title, message);
}

function ask(title: string, message: string, okText: string): Promise<boolean> {
  if (Platform.OS === 'web') return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  return new Promise((resolve) =>
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: okText, onPress: () => resolve(true) },
    ])
  );
}

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export default function AccountScreen() {
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
      <SectionHeader title="Account & sync" />
      <SyncSection />
      {Platform.OS === 'web' && <RefreshSection />}
      <SectionHeader title="Notifications" />
      <NotificationsSection />
      <SectionHeader title="Backup & restore" />
      <BackupSection />
    </ScrollView>
  );
}

/** The Home Screen app has no browser reload button of its own. */
function RefreshSection() {
  const [refreshing, setRefreshing] = useState(false);
  return (
    <View style={[styles.card, { marginTop: 12 }]}>
      <Text style={styles.muted}>Reload the app to get the latest version and the newest episode info. Your shows are kept.</Text>
      <Button
        title={refreshing ? 'Refreshing…' : 'Refresh app'}
        icon="refresh"
        variant="secondary"
        disabled={refreshing}
        onPress={() => {
          setRefreshing(true);
          window.location.reload();
        }}
      />
    </View>
  );
}

function NotificationsSection() {
  const { status, enabled, busy, error, waiting, enable, disable, sendTest } = useNotifications();
  const { session } = useSync();
  const [tested, setTested] = useState(false);
  return (
    <View style={styles.card}>
      <Text style={styles.muted}>
        At 10 AM and 8 PM, get one notification if there is news since the last one: episodes of your shows or saved movies that came
        out, and release dates that changed. Nothing new, no notification.
      </Text>
      {error && <Text style={[styles.muted, status !== 'unsupported' && { color: colors.danger }]}>{error}</Text>}
      {waiting && !enabled && !error && (
        <Text style={styles.muted}>
          {session ? 'Allowed. They will be turned on in a moment.' : 'Allowed. To get them, sign in above or add your first show.'}
        </Text>
      )}
      {tested && !error && <Text style={styles.muted}>Test sent. It should arrive within a minute.</Text>}
      {status !== 'unsupported' && (
        <Button
          title={busy ? 'One moment…' : enabled ? 'Turn off notifications' : 'Turn on notifications'}
          icon={enabled ? 'notifications-off-outline' : 'notifications-outline'}
          variant={enabled ? 'secondary' : 'primary'}
          onPress={() => {
            setTested(false);
            if (enabled) disable();
            else enable();
          }}
          disabled={busy || status === 'loading'}
        />
      )}
      {enabled && (
        <Button
          title="Send a test notification"
          icon="paper-plane-outline"
          onPress={async () => {
            setTested(false);
            setTested(await sendTest());
          }}
          disabled={busy}
        />
      )}
    </View>
  );
}

function SyncSection() {
  const sync = useSync();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null);
  const [byCode, setByCode] = useState<{ purpose: CodePurpose; email: string; code?: string } | null>(null);
  const openCode = (purpose: CodePurpose) => () => {
    setMessage(null);
    setByCode({ purpose, email: '' });
  };

  // Opened with the button in the email, also while this page was already open.
  useEffect(() => {
    const open = () => {
      const link = takeCodeLink();
      if (link) setByCode(link);
    };
    open();
    if (Platform.OS !== 'web') return;
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);

  if (!sync.configured) {
    return (
      <View style={styles.card}>
        <Text style={styles.title}>Cloud sync is not set up</Text>
        <Text style={styles.muted}>
          Add your Supabase Project URL and publishable key to the .env.local file (see .env.example and the README), then restart
          the app. Until then you can still move your data with a backup file below.
        </Text>
      </View>
    );
  }

  // Before the signed-in card: the code signs in, and the new password still has to be chosen then.
  if (byCode)
    return (
      <EmailCode
        key={`${byCode.purpose}${byCode.code}`}
        purpose={byCode.purpose}
        email={byCode.email || email}
        code={byCode.code}
        onDone={() => {
          setByCode(null);
          setMessage(byCode.purpose === 'password' ? { text: 'Your new password is saved.' } : null);
        }}
        onCancel={() => setByCode(null)}
      />
    );

  if (sync.session) {
    return (
      <View style={styles.card}>
        <Text style={styles.muted}>Signed in as</Text>
        <Text style={styles.title}>{sync.email}</Text>
        {message && !message.error && <Text style={[styles.muted, { color: colors.success }]}>{message.text}</Text>}
        <View style={styles.statusRow}>
          {sync.status === 'syncing' ? (
            <ActivityIndicator size="small" color={colors.accent} />
          ) : (
            <View style={[styles.dot, { backgroundColor: sync.status === 'error' ? colors.danger : colors.success }]} />
          )}
          <Text style={styles.muted}>
            {sync.status === 'syncing'
              ? 'Syncing…'
              : sync.status === 'error'
                ? `Sync failed: ${sync.error}`
                : sync.lastSynced
                  ? `Synced at ${sync.lastSynced.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`
                  : 'Waiting to sync'}
          </Text>
        </View>
        <Text style={styles.muted}>
          {isPreview
            ? 'This preview has a copy of your shows and watched episodes. Changes you make here are not saved to your account.'
            : 'Your shows and watched episodes sync automatically. Sign in with the same account on another device to get them there.'}
        </Text>
        <Button title="Sync now" icon="sync" onPress={sync.syncNow} disabled={sync.status === 'syncing'} />
        <Button title="Change password" icon="key-outline" variant="secondary" onPress={openCode('password')} />
        <Button title="Sign out" icon="log-out-outline" variant="secondary" onPress={sync.signOut} />
      </View>
    );
  }

  const switchMode = (m: 'in' | 'up') => {
    setMode(m);
    setConfirm('');
    setMessage(null);
  };

  const run = async () => {
    if (!email.trim() || !password) {
      setMessage({ text: 'Enter your email and a password.', error: true });
      return;
    }
    if (mode === 'up' && password !== confirm) {
      setMessage({ text: 'Passwords do not match.', error: true });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      if (mode === 'in') await sync.signIn(email, password);
      else {
        const needsConfirm = await sync.signUp(email, password);
        if (needsConfirm) {
          switchMode('in');
          setMessage({ text: 'Account created. Check your email to confirm it, then sign in here.' });
        }
      }
    } catch (e) {
      setMessage({ text: errMsg(e), error: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{mode === 'in' ? 'Sign in' : 'Create account'}</Text>
      <Text style={styles.muted}>
        {mode === 'in'
          ? 'Sign in to back up your shows and watched episodes to the cloud and keep them in sync across your devices.'
          : 'Create an account to back up your shows and watched episodes and sync them across your devices.'}
      </Text>
      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor={colors.muted}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <PasswordInput
        placeholder={mode === 'up' ? 'Password (at least 6 characters)' : 'Password'}
        value={password}
        onChangeText={setPassword}
        autoComplete={mode === 'up' ? 'new-password' : 'current-password'}
        onSubmitEditing={mode === 'in' ? run : undefined}
      />
      {mode === 'up' && (
        <PasswordInput
          placeholder="Confirm password"
          value={confirm}
          onChangeText={setConfirm}
          autoComplete="new-password"
          onSubmitEditing={run}
        />
      )}
      {message && <Text style={[styles.muted, message.error && { color: colors.danger }]}>{message.text}</Text>}
      <Button
        title={busy ? 'Please wait…' : mode === 'in' ? 'Sign in' : 'Create account'}
        icon={mode === 'in' ? 'log-in-outline' : 'person-add-outline'}
        onPress={run}
        disabled={busy}
      />
      {mode === 'in' && (
        <>
          <Button title="Email me a code instead" icon="mail-outline" variant="secondary" onPress={openCode('signin')} disabled={busy} />
          <Pressable onPress={openCode('password')} disabled={busy} role="button" style={styles.forgot}>
            <Text style={styles.forgotText}>Forgot password?</Text>
          </Pressable>
        </>
      )}
      <Button
        title={mode === 'in' ? 'New here? Create an account' : 'Already have an account? Sign in'}
        variant="secondary"
        onPress={() => switchMode(mode === 'in' ? 'up' : 'in')}
        disabled={busy}
      />
    </View>
  );
}

function BackupSection() {
  const { data, stats, mergeIn } = useTracker();
  const { data: movieData, movies, mergeIn: mergeMovies } = useMovies();

  const doExport = async () => {
    try {
      await exportBackup(data, movieData);
    } catch (e) {
      notify('Backup failed', errMsg(e));
    }
  };

  const doImport = async () => {
    try {
      const backup = await pickBackup();
      if (!backup) return;
      const shows = Object.keys(backup.data.shows).length;
      const eps = Object.keys(backup.data.watched).length;
      const films = Object.values(backup.movies).filter((m) => !m.removed).length;
      const ok = await ask(
        'Restore backup?',
        `This backup has ${shows} shows, ${eps} watched episodes and ${films} movies. They will be combined with what's already on this device.`,
        'Restore'
      );
      if (!ok) return;
      mergeIn(backup.data);
      mergeMovies(backup.movies);
      notify('Backup restored', 'Your shows, watched episodes and movies have been restored.');
    } catch (e) {
      notify('Restore failed', errMsg(e));
    }
  };

  return (
    <View style={styles.card}>
      <Text style={styles.muted}>
        Save a backup file ({stats.shows} shows, {stats.episodes} watched episodes, {movies.length} movies) and open it on another device to
        copy your data over — no account needed.
      </Text>
      <Button title="Save backup file" icon="download-outline" onPress={doExport} />
      <Button title="Restore from backup" icon="folder-open-outline" variant="secondary" onPress={doImport} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { marginHorizontal: 16, padding: 16, gap: 12, borderRadius: radius.lg, backgroundColor: colors.card },
  title: { color: colors.text, fontSize: 16, fontWeight: '800' },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  forgot: { alignSelf: 'center', paddingVertical: 8, paddingHorizontal: 12 },
  forgotText: { color: colors.accent, fontSize: 14, fontWeight: '700' },
  input: {
    color: colors.text,
    backgroundColor: colors.cardAlt,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
});
