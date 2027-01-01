import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ConfirmPhrase } from '@/components/ConfirmPhrase';
import { Row, RowGroup } from '@/components/Rows';
import { EmptyState } from '@/components/ui';
import { colors } from '@/constants/theme';
import { notify } from '@/lib/dialogs';
import { isPreview } from '@/lib/preview';
import { useNotifications } from '@/store/notifications';
import { useSync } from '@/store/sync';

export default function DeleteAccountScreen() {
  const { session, email, deleteAccount } = useSync();
  const { forget } = useNotifications();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A demo is signed in to the real account, so this has to stay out of reach there.
  if (isPreview || (!session && !busy))
    return (
      <View style={styles.page}>
        <EmptyState
          icon="person-outline"
          title={isPreview ? 'Not in the demo' : 'No account here'}
          message={
            isPreview ? 'The demo uses your real account. Delete it in the real app.' : 'You are not signed in on this device.'
          }
        />
      </View>
    );

  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await deleteAccount();
      await forget();
      router.dismissTo('/profile');
      notify(
        'Account deleted',
        'Your account and everything saved in it are gone. The shows and movies on this device are still here.'
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  return (
    <ConfirmPhrase
      title="This deletes"
      phrase="delete my account TV tracker"
      items={[
        `Your account (${email ?? ''})`,
        'The shows, episodes and movies saved in it',
        'Syncing and notifications on all your devices',
      ]}
      note="This cannot be undone. What is on this device stays, so you can keep using the app without an account. To erase that as well, use Reset data."
      button="Delete account"
      busy={busy}
      error={error}
      onConfirm={confirm}>
      <RowGroup style={{ marginHorizontal: 0, marginTop: 0 }}>
        <Row
          icon="download-outline"
          label="Save a backup first"
          detail="A file you can restore later"
          onPress={() => router.push('/backup')}
          opens
        />
      </RowGroup>
    </ConfirmPhrase>
  );
}

const styles = StyleSheet.create({ page: { flex: 1, backgroundColor: colors.bg } });
