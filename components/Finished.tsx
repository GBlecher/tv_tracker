import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius } from '@/constants/theme';

const VISIBLE_MS = 7000;

/** Shown on a show that has ended once every episode is watched. */
export function FinishedBanner({ name, onClose }: { name: string; onClose?: () => void }) {
  return (
    <View style={styles.banner} aria-live="polite">
      <Ionicons name="flag" size={24} color={colors.onAccent} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>That's all, folks!</Text>
        <Text style={styles.message}>You've finished {name}. The series has ended, so no more episodes are coming.</Text>
      </View>
      {onClose && (
        <Pressable onPress={onClose} hitSlop={10} role="button" aria-label="Close">
          <Ionicons name="close" size={22} color={colors.onAccent} />
        </Pressable>
      )}
    </View>
  );
}

/** The banner floating above the tab bar, on whichever screen the last episode was marked. */
export function FinishedToast({ name, onHide }: { name: string; onHide: () => void }) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    const t = setTimeout(onHide, VISIBLE_MS);
    return () => clearTimeout(t);
  }, [onHide]);
  return (
    <View style={[styles.toast, { bottom: insets.bottom + 64 }]}>
      <FinishedBanner name={name} onClose={onHide} />
    </View>
  );
}

const styles = StyleSheet.create({
  toast: { position: 'absolute', left: 16, right: 16, pointerEvents: 'box-none' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
    borderRadius: radius.lg,
    backgroundColor: colors.accent,
  },
  title: { color: colors.onAccent, fontSize: 17, fontWeight: '900' },
  message: { color: colors.onAccent, fontSize: 13, lineHeight: 18 },
});
