import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import type { ListShow } from '@/lib/tvmaze';
import { useTracker } from '@/store/tracker';

// Kept apart from the tracker data, so nothing here can ever change the user's shows or progress.
const STORAGE_KEY = 'tvtracker:not-for-me:v1';
const MUTED_KEY = 'tvtracker:muted-sources:v1';

/** A rejected show, with what is needed to recognise similar ones. */
export type RejectedShow = Pick<ListShow, 'id' | 'name' | 'image' | 'type' | 'genres' | 'premiered' | 'ended' | 'status'> & {
  /** Hide just this show, without judging similar ones. */
  only?: boolean;
};

/** One of the user's own shows that shouldn't be used for suggestions. It stays in their shows. */
export interface MutedSource {
  id: number;
  name: string;
  /** The followed show that takes its "Because you watch" row, if they chose one. */
  replacedBy?: number;
}

interface NotForMeValue {
  /** Shows the user doesn't want suggested, newest first. */
  rejected: RejectedShow[];
  isRejected: (showId: number) => boolean;
  reject: (show: ListShow, only?: boolean) => void;
  restore: (showId: number) => void;
  /** Followed shows that no longer bring suggestions, oldest first. */
  muted: MutedSource[];
  mute: (source: MutedSource) => void;
  unmute: (showId: number) => void;
  /** Brings everything back. */
  reset: () => void;
}

const NotForMeContext = createContext<NotForMeValue | null>(null);

const isSaved = (v: unknown): v is RejectedShow => {
  const s = v as RejectedShow | null;
  return !!s && typeof s === 'object' && typeof s.id === 'number' && typeof s.name === 'string' && Array.isArray(s.genres);
};

const isMuted = (v: unknown): v is MutedSource => {
  const s = v as MutedSource | null;
  return !!s && typeof s === 'object' && typeof s.id === 'number' && typeof s.name === 'string';
};

/** A list kept on this device. */
function useSavedList<T>(key: string, isValid: (v: unknown) => v is T) {
  const [list, setList] = useState<T[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(key)
      .then((raw) => {
        const saved: unknown = raw ? JSON.parse(raw) : null;
        if (Array.isArray(saved)) setList(saved.filter(isValid));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, [key, isValid]);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(key, JSON.stringify(list)).catch(() => {});
  }, [key, list, ready]);

  return [list, setList] as const;
}

export function NotForMeProvider({ children }: { children: ReactNode }) {
  const { shows } = useTracker();
  const [saved, setSaved] = useSavedList(STORAGE_KEY, isSaved);
  const [mutedList, setMutedList] = useSavedList(MUTED_KEY, isMuted);

  const reject = useCallback(
    ({ id, name, image, type, genres, premiered, ended, status }: ListShow, only = false) => {
      const entry: RejectedShow = { id, name, image, type, genres, premiered, ended, status, ...(only && { only }) };
      setSaved((list) => [entry, ...list.filter((s) => s.id !== id)]);
    },
    [setSaved]
  );
  const restore = useCallback((showId: number) => setSaved((list) => list.filter((s) => s.id !== showId)), [setSaved]);
  const mute = useCallback(
    (source: MutedSource) =>
      // Picking a show for a row also brings it back if it was switched off itself.
      setMutedList((list) => [...list.filter((s) => s.id !== source.id && s.id !== source.replacedBy), source]),
    [setMutedList]
  );
  const unmute = useCallback((showId: number) => setMutedList((list) => list.filter((s) => s.id !== showId)), [setMutedList]);

  const reset = useCallback(() => {
    setSaved([]);
    setMutedList([]);
  }, [setSaved, setMutedList]);

  const value = useMemo<NotForMeValue>(() => {
    // Following a show says more than having rejected it once.
    const rejected = saved.filter((s) => !shows[s.id]);
    const ids = new Set(rejected.map((s) => s.id));
    const muted = mutedList.filter((s) => shows[s.id]);
    return { rejected, isRejected: (id) => ids.has(id), reject, restore, muted, mute, unmute, reset };
  }, [saved, mutedList, shows, reject, restore, mute, unmute, reset]);

  return <NotForMeContext.Provider value={value}>{children}</NotForMeContext.Provider>;
}

export function useNotForMe() {
  const ctx = useContext(NotForMeContext);
  if (!ctx) throw new Error('useNotForMe must be used inside NotForMeProvider');
  return ctx;
}
