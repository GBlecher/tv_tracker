import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { colors } from '@/constants/theme';
import { isPreview } from '@/lib/preview';
import { useSync } from '@/store/sync';

/** Says on previews that nothing here is real, and how to get one's own shows. */
export function PreviewBanner() {
  const { session, status, error } = useSync();
  // The page is prerendered without an address, so this can only be known once it runs in the browser.
  const [visible, setVisible] = useState(false);
  useEffect(() => setVisible(isPreview), []);
  if (!visible) return null;

  const text = !session
    ? 'Preview: tap here to sign in and load a copy of your shows'
    : status === 'error'
      ? `Preview: your shows couldn't be loaded (${error})`
      : 'Preview: a copy of your shows. Changes here stay here.';
  return (
    <Pressable disabled={!!session} onPress={() => router.push('/account')} role={session ? undefined : 'button'} style={styles.banner}>
      <Text style={styles.text}>{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: { paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.accent },
  text: { color: colors.onAccent, fontSize: 13, fontWeight: '700', textAlign: 'center' },
});
