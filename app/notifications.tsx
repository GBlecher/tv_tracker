import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { useNotifications } from '@/store/notifications';
import { useSync } from '@/store/sync';

export default function NotificationsScreen() {
  const { status, enabled, busy, error, waiting, enable, disable, sendTest } = useNotifications();
  const { session } = useSync();
  const [tested, setTested] = useState(false);
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={styles.page}>
      <View style={styles.card}>
        <Text style={styles.muted}>
          At 10 AM and 8 PM, get one notification if there is news since the last one: episodes of your shows or saved movies that
          came out, and release dates that changed. Nothing new, no notification.
        </Text>
        {error && <Text style={[styles.muted, status !== 'unsupported' && { color: colors.danger }]}>{error}</Text>}
        {waiting && !enabled && !error && (
          <Text style={styles.muted}>
            {session
              ? 'Allowed. They will be turned on in a moment.'
              : 'Allowed. To get them, sign in under Profile, or add your first show.'}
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { paddingVertical: 16, paddingBottom: 40 },
  card: { marginHorizontal: 16, padding: 16, gap: 12, borderRadius: radius.lg, backgroundColor: colors.card },
  muted: { color: colors.muted, fontSize: 14, lineHeight: 20 },
});
