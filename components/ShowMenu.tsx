import Ionicons from '@expo/vector-icons/Ionicons';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Poster } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { openTrailer, showTrailerUrl } from '@/lib/trailers';
import type { ListShow } from '@/lib/tvmaze';
import { yearRange } from '@/lib/utils';
import { useNotForMe } from '@/store/notForMe';
import { useTracker, type ShowLike } from '@/store/tracker';

const TOAST_MS = 7000;

/**
 * Browsers turn the end of a touch into a click. The menu is already open under the finger by then, so
 * without this, letting go would press it. Pass the element that was held if it may move or go away: a touch
 * keeps reporting to it, and once it is off the page the document no longer hears that.
 */
export function ignoreNextRelease(held?: EventTarget | null) {
  if (Platform.OS !== 'web') return;
  held?.addEventListener('touchend', (e) => e.cancelable && e.preventDefault(), { once: true, passive: false });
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

type Message = { text: string; undo?: () => void };

interface ShowMenu {
  open: (show: ListShow) => void;
  /** Takes a show off the user's list. Asks first if watched episodes would go with it. */
  remove: (show: ShowLike) => void;
  tell: (message: Message) => void;
}
const ShowMenuContext = createContext<ShowMenu | null>(null);

/** The menu that opens when a suggested show is held down, and the message with Undo that follows. */
export function ShowMenuProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { isFollowing, follow, unfollow, watchedCountForShow, data, setWatching } = useTracker();
  const { reject, restore } = useNotForMe();
  const [show, setShow] = useState<ListShow | null>(null);
  const [toast, setToast] = useState<Message | null>(null);
  const [removing, setRemoving] = useState<ShowLike | null>(null);
  const watched = removing ? watchedCountForShow(removing.id) : 0;

  const open = useCallback((s: ListShow) => {
    if (Platform.OS === 'web') {
      navigator.vibrate?.(10);
      ignoreNextRelease();
    }
    setShow(s);
  }, []);
  const close = () => setShow(null);
  const remove = useCallback(
    (s: ShowLike) => {
      if (watchedCountForShow(s.id) > 0) {
        setRemoving(s);
        return;
      }
      const started = Object.keys(data.started)
        .map(Number)
        .filter((id) => data.started[id].showId === s.id && !data.started[id].off);
      unfollow(s.id);
      setToast({
        text: `${s.name} was removed from your shows.`,
        undo: () => {
          follow(s);
          setWatching(s, started, true);
        },
      });
    },
    [watchedCountForShow, unfollow, follow, data.started, setWatching]
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), TOAST_MS);
    return () => clearTimeout(t);
  }, [toast]);

  const following = !!show && isFollowing(show.id);
  const value = useMemo(() => ({ open, remove, tell: setToast }), [open, remove]);

  return (
    <ShowMenuContext.Provider value={value}>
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
      <Sheet visible={!!show} onClose={close}>
        {show && (
          <>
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
                    setToast({ text: `${show.name} was added to your shows.` });
                    close();
                  }}
                />
                <MenuItem
                  icon="eye-off-outline"
                  label="Hide this show"
                  hint="Only this one, nothing else changes"
                  onPress={() => {
                    reject(show, true);
                    setToast({ text: `${show.name} won't be suggested again.`, undo: () => restore(show.id) });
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
          </>
        )}
      </Sheet>
      <Sheet visible={!!removing} onClose={() => setRemoving(null)}>
        {removing && (
          <View style={styles.confirm}>
            <Text style={styles.title}>Remove {removing.name}?</Text>
            <Text style={styles.warning}>
              You&apos;ve marked {watched} {watched === 1 ? 'episode' : 'episodes'} as watched. Removing the show deletes that progress too, and
              it can&apos;t be undone.
            </Text>
            <Button title="Keep it" onPress={() => setRemoving(null)} />
            <Button
              title="Remove show and progress"
              icon="trash-outline"
              variant="secondary"
              onPress={() => {
                unfollow(removing.id);
                setToast({ text: `${removing.name} was removed from your shows.` });
                setRemoving(null);
              }}
            />
          </View>
        )}
      </Sheet>
    </ShowMenuContext.Provider>
  );
}

/** A panel that slides over the bottom of the screen. */
export function Sheet({ visible, onClose, children }: { visible: boolean; onClose: () => void; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} aria-label="Close menu" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>{children}</View>
    </Modal>
  );
}

export function MenuItem({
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

function useMenuContext() {
  const ctx = useContext(ShowMenuContext);
  if (!ctx) throw new Error('This must be used inside ShowMenuProvider');
  return ctx;
}

/** Opens the menu for a show. */
export const useShowMenu = () => useMenuContext().open;

/** Takes a show off the user's list, asking first if watched episodes would be lost. */
export const useRemoveShow = () => useMenuContext().remove;

/** Shows a short message at the bottom of the screen, with Undo if it can be taken back. */
export const useMessage = () => useMenuContext().tell;

const noOutline = Platform.select({ web: { outlineStyle: 'none' } as unknown as ViewStyle, default: {} });

const styles = StyleSheet.create({
  // Browsers focus it when the menu opens and would draw a white outline.
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', ...noOutline },
  sheet: {
    width: '100%',
    maxWidth: 600,
    maxHeight: '80%',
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
  confirm: { gap: 12, padding: 8 },
  warning: { color: colors.muted, fontSize: 14, lineHeight: 20 },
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
