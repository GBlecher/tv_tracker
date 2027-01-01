import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import type { ListShow } from '@/lib/tvmaze';
import { useTracker } from '@/store/tracker';

// Kept apart from the tracker data, so nothing here can ever change the user's shows or progress.
const STORAGE_KEY = 'tvtracker:not-for-me:v1';

/** A rejected show, with what is needed to recognise similar ones. */
export type RejectedShow = Pick<ListShow, 'id' | 'name' | 'image' | 'type' | 'genres' | 'premiered' | 'ended' | 'status'>;

interface NotForMeValue {
  /** Shows the user doesn't want suggested, newest first. */
  rejected: RejectedShow[];
  isRejected: (showId: number) => boolean;
  reject: (show: ListShow) => void;
  restore: (showId: number) => void;
}

const NotForMeContext = createContext<NotForMeValue | null>(null);

const isSaved = (v: unknown): v is RejectedShow => {
  const s = v as RejectedShow | null;
  return !!s && typeof s === 'object' && typeof s.id === 'number' && typeof s.name === 'string' && Array.isArray(s.genres);
};

export function NotForMeProvider({ children }: { children: ReactNode }) {
  const { shows } = useTracker();
  const [saved, setSaved] = useState<RejectedShow[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        const list: unknown = raw ? JSON.parse(raw) : null;
        if (Array.isArray(list)) setSaved(list.filter(isSaved));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(saved)).catch(() => {});
  }, [saved, ready]);

  const reject = useCallback(({ id, name, image, type, genres, premiered, ended, status }: ListShow) => {
    setSaved((list) => [{ id, name, image, type, genres, premiered, ended, status }, ...list.filter((s) => s.id !== id)]);
  }, []);
  const restore = useCallback((showId: number) => setSaved((list) => list.filter((s) => s.id !== showId)), []);

  const value = useMemo<NotForMeValue>(() => {
    // Following a show says more than having rejected it once.
    const rejected = saved.filter((s) => !shows[s.id]);
    const ids = new Set(rejected.map((s) => s.id));
    return { rejected, isRejected: (id) => ids.has(id), reject, restore };
  }, [saved, shows, reject, restore]);

  return <NotForMeContext.Provider value={value}>{children}</NotForMeContext.Provider>;
}

export function useNotForMe() {
  const ctx = useContext(NotForMeContext);
  if (!ctx) throw new Error('useNotForMe must be used inside NotForMeProvider');
  return ctx;
}
