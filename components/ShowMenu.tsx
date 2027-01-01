import Ionicons from '@expo/vector-icons/Ionicons';
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Poster } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { openTrailer, showTrailerUrl } from '@/lib/trailers';
import type { ListShow } from '@/lib/tvmaze';
import { yearRange } from '@/lib/utils';
import { useNotForMe } from '@/store/notForMe';
import { useTracker } from '@/store/tracker';

const TOAST_MS = 7000;

type Toast = { key: number; text: string; undo?: () => void };

/**
 * Browsers turn the end of a touch into a click. The menu is already open under the finger by then, so
 * without this, letting go would press it.
 */
function ignoreNextRelease() {
  const stop = () => {
    document.removeEventListener('touchend', onEnd, true);
    document.removeEventListener('touchcancel', stop, true);
    document.removeEventListener('touchstart', stop, true);
  };
  const onEnd = (e: TouchEvent) => {
    if (e.cancelable) e.preventDefault();
    stop();
  };
  document.addEventListener('touchend', onEnd, { capture: true, passive: false });
  document.addEventListener('touchcancel', stop, true);
  document.addEventListener('touchstart', stop, true);
}

const ShowMenuContext = createContext<((show: ListShow) => void) | null>(null);

/** The menu that opens when a suggested show is held down, and the message with Undo that follows. */
export function ShowMenuProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { isFollowing, follow } = useTracker();
  const { reject, restore } = useNotForMe();
  const [show, setShow] = useState<ListShow | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  const open = useCallback((s: ListShow) => {
    if (Platform.OS === 'web') {
      navigator.vibrate?.(10);
      ignoreNextRelease();
    }
    setShow(s);
  }, []);
  const close = () => setShow(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [toast]);

  const following = !!show && isFollowing(show.id);

  return (
    <ShowMenuContext.Provider value={open}>
      {children}
      {toast && (
        // Above the tab bar.
        <View style={[styles.toastArea, { bottom: insets.bottom + 62 }]} pointerEvents="box-none">
          <View style={styles.toast} accessibilityLiveRegion="polite" role="alert">
            <Text style={styles.toastText} numberOfLines={2}>
              {toast.text}
            </Text>
            {toast.undo && (
              <Pressable
                role="button"
                hitSlop={12}
                onPress={() => {
                  toast.undo?.();
                  setToast(null);
                }}>
                <Text style={styles.undo}>Undo</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}
      <Modal visible={!!show} transparent animationType="fade" onRequestClose={close}>
        <Pressable style={styles.backdrop} onPress={close} aria-label="Close menu" />
        {show && (
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
            <View style={styles.header}>
              <Poster image={show.image} width={48} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.title} numberOfLines={2}>
                  {show.name}
                </Text>
                <Text style={styles.sub}>{[yearRange(show), show.genres.slice(0, 2).join(', ')].filter(Boolean).join(' · ')}</Text>
              </View>
            </View>
            {following ? (
              <View style={styles.item}>
                <Ionicons name="checkmark-circle" size={22} color={colors.accent} />
                <Text style={[styles.itemText, { color: colors.muted }]}>Already in my shows</Text>
              </View>
            ) : (
              <>
                <MenuItem
                  icon="add-circle-outline"
                  label="Add to my shows"
                  onPress={() => {
                    follow(show);
                    setToast({ key: Date.now(), text: `${show.name} was added to your shows.` });
                    close();
                  }}
                />
                <MenuItem
                  icon="thumbs-down-outline"
                  label="Not for me"
                  hint="Hides it and shows fewer like it"
                  onPress={() => {
                    reject(show);
                    setToast({
                      key: Date.now(),
                      text: `${show.name} is hidden. You'll see fewer shows like it.`,
                      undo: () => restore(show.id),
                    });
                    close();
                  }}
                />
              </>
            )}
            <MenuItem
              icon="logo-youtube"
              label="Watch trailer"
              onPress={() => {
                openTrailer(showTrailerUrl(show));
                close();
              }}
            />
          </View>
        )}
      </Modal>
    </ShowMenuContext.Provider>
  );
}

function MenuItem({
  icon,
  label,
  hint,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  hint?: string;
  onPress: () => void;
}) {
  return (
    <Pressable role="button" aria-label={label} onPress={onPress} style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
      <Ionicons name={icon} size={22} color={colors.text} />
      <View style={{ flex: 1 }}>
        <Text style={styles.itemText}>{label}</Text>
        {!!hint && <Text style={styles.sub}>{hint}</Text>}
      </View>
    </Pressable>
  );
}

/** Opens the menu for a show. */
export function useShowMenu() {
  const open = useContext(ShowMenuContext);
  if (!open) throw new Error('useShowMenu must be used inside ShowMenuProvider');
  return open;
}

const noOutline = Platform.select({ web: { outlineStyle: 'none' } as unknown as ViewStyle, default: {} });

const styles = StyleSheet.create({
  // Browsers focus it when the menu opens and would draw a white outline.
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', ...noOutline },
  sheet: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    padding: 12,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: colors.card,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, paddingBottom: 12 },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: 13 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 54, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md },
  pressed: { backgroundColor: colors.cardAlt },
  itemText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  toastArea: { position: 'absolute', left: 0, right: 0, paddingHorizontal: 12, alignItems: 'center' },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    width: '100%',
    maxWidth: 480,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.cardAlt,
  },
  toastText: { flex: 1, color: colors.text, fontSize: 14, lineHeight: 19 },
  undo: { color: colors.accent, fontSize: 15, fontWeight: '800' },
});
