import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { getMovies, type MovieBrief } from '@/lib/movies';
import { isPreview } from '@/lib/preview';
import { supabase } from '@/lib/supabase';
import { addDays, toISODate } from '@/lib/utils';
import { useSync } from '@/store/sync';

// Apart from the shows, on the device and in the cloud, so neither can affect the other.
const STORAGE_KEY = 'tvtracker:movies:v1';
const PREFS_KEY = 'tvtracker:movie-order:v1';
const TABLE = 'movie_state';
const PUSH_DELAY = 1500;
const POLL_INTERVAL = 2 * 60 * 1000;
const DATES_INTERVAL = 6 * 60 * 60 * 1000;

export interface SavedMovie extends Pick<MovieBrief, 'id' | 'title' | 'date' | 'poster'> {
  addedAt: number;
  watchedAt: number | null;
  /** When it was marked as started. Only while it isn't finished. */
  watchingAt?: number | null;
  /** Taken off the list. Kept so other devices hear about it. */
  removed?: boolean;
  /** When any of this last changed. The latest wins when two devices differ. */
  changedAt: number;
}
export type MovieData = Record<number, SavedMovie>;

const isSaved = (v: unknown): v is SavedMovie => {
  const m = v as SavedMovie | null;
  return !!m && typeof m === 'object' && Number.isSafeInteger(m.id) && typeof m.title === 'string' && Number.isFinite(m.changedAt);
};
export function normalizeMovies(input: unknown): MovieData {
  const out: MovieData = {};
  if (input && typeof input === 'object') for (const m of Object.values(input)) if (isSaved(m)) out[m.id] = m;
  return out;
}
export function mergeMovies(a: MovieData, b: MovieData): MovieData {
  const out = { ...a };
  for (const m of Object.values(b)) if (!out[m.id] || m.changedAt > out[m.id].changedAt) out[m.id] = m;
  return out;
}
const sameMovies = (a: MovieData, b: MovieData) => {
  const ids = Object.keys(a);
  return ids.length === Object.keys(b).length && ids.every((id) => a[Number(id)].changedAt === b[Number(id)]?.changedAt);
};

/** How the movies of one world are listed. */
export interface MovieOrder {
  order: 'release' | 'story';
  moviesOnly: boolean;
}

interface MoviesValue {
  /** Movies on the user's list, last added first. */
  movies: SavedMovie[];
  /** Everything, including removal marks; for backups. */
  data: MovieData;
  get: (id: number) => SavedMovie | undefined;
  isWatched: (id: number) => boolean;
  add: (movie: MovieBrief) => void;
  /** Returns what was removed, for putting it back. */
  remove: (id: number) => SavedMovie | undefined;
  putBack: (movie: SavedMovie) => void;
  /** Marking a movie as watched also adds it to the list. */
  setWatched: (movie: Pick<MovieBrief, 'id' | 'title' | 'date' | 'poster'>, watched: boolean) => void;
  /** Started, but not finished. Also adds it to the list. */
  setWatching: (movie: Pick<MovieBrief, 'id' | 'title' | 'date' | 'poster'>, watching: boolean) => void;
  mergeIn: (other: MovieData) => void;
  /** Takes every movie off the list, on other devices too. */
  reset: () => void;
  prefs: MovieOrder;
  setPrefs: (change: Partial<MovieOrder>) => void;
}

const MoviesContext = createContext<MoviesValue | null>(null);

let lastStamp = 0;
const stamp = () => (lastStamp = Math.max(Date.now(), lastStamp + 1));

export function MoviesProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<MovieData>({});
  const [ready, setReady] = useState(false);
  const [prefs, setPrefState] = useState<MovieOrder>({ order: 'release', moviesOnly: false });
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => raw && setData((now) => mergeMovies(normalizeMovies(JSON.parse(raw)), now)))
      .catch(() => {})
      .finally(() => setReady(true));
    AsyncStorage.getItem(PREFS_KEY)
      .then((raw) => {
        const saved = raw ? (JSON.parse(raw) as Partial<MovieOrder>) : null;
        if (saved) setPrefState({ order: saved.order === 'story' ? 'story' : 'release', moviesOnly: saved.moviesOnly === true });
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (ready) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(() => {});
  }, [data, ready]);

  useMovieSync(data, dataRef, ready, setData);
  useReleaseDates(dataRef, ready, setData);

  const change = useCallback((id: number, make: (old: SavedMovie | undefined) => SavedMovie) => {
    setData((d) => ({ ...d, [id]: make(d[id]) }));
  }, []);
  const add = useCallback(
    ({ id, title, date, poster }: MovieBrief) =>
      change(id, (old) => (old && !old.removed ? old : { id, title, date, poster, addedAt: stamp(), watchedAt: null, changedAt: stamp() })),
    [change]
  );
  const remove = useCallback(
    (id: number) => {
      const old = dataRef.current[id];
      if (!old || old.removed) return undefined;
      change(id, () => ({ ...old, watchedAt: null, watchingAt: null, removed: true, changedAt: stamp() }));
      return old;
    },
    [change]
  );
  const putBack = useCallback((movie: SavedMovie) => change(movie.id, () => ({ ...movie, removed: false, changedAt: stamp() })), [change]);
  const setWatched = useCallback<MoviesValue['setWatched']>(
    ({ id, title, date, poster }, watched) =>
      change(id, (old) => ({
        id,
        title,
        date,
        poster,
        addedAt: old && !old.removed ? old.addedAt : stamp(),
        watchedAt: watched ? stamp() : null,
        changedAt: stamp(),
      })),
    [change]
  );
  const setWatching = useCallback<MoviesValue['setWatching']>(
    ({ id, title, date, poster }, watching) =>
      change(id, (old) => ({
        id,
        title,
        date,
        poster,
        addedAt: old && !old.removed ? old.addedAt : stamp(),
        watchedAt: null,
        watchingAt: watching ? stamp() : null,
        changedAt: stamp(),
      })),
    [change]
  );
  const reset = useCallback(
    () =>
      setData((d) =>
        Object.fromEntries(
          Object.values(d).map((m) => [m.id, m.removed ? m : { ...m, watchedAt: null, watchingAt: null, removed: true, changedAt: stamp() }])
        )
      ),
    []
  );
  const mergeIn = useCallback((other: MovieData) => setData((d) => mergeMovies(d, other)), []);
  const setPrefs = useCallback((part: Partial<MovieOrder>) => {
    setPrefState((old) => {
      const next = { ...old, ...part };
      AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const value = useMemo<MoviesValue>(() => {
    const current = (id: number) => (data[id] && !data[id].removed ? data[id] : undefined);
    return {
      movies: Object.values(data)
        .filter((m) => !m.removed)
        .sort((a, b) => b.addedAt - a.addedAt),
      data,
      get: current,
      isWatched: (id) => current(id)?.watchedAt != null,
      add,
      remove,
      putBack,
      setWatched,
      setWatching,
      mergeIn,
      reset,
      prefs,
      setPrefs,
    };
  }, [data, add, remove, putBack, setWatched, setWatching, mergeIn, reset, prefs, setPrefs]);

  return <MoviesContext.Provider value={value}>{children}</MoviesContext.Provider>;
}

/** Keeps the movies the same on every device the user is signed in on. */
function useMovieSync(data: MovieData, dataRef: { current: MovieData }, ready: boolean, setData: (change: (d: MovieData) => MovieData) => void) {
  const { session } = useSync();
  const userId = session?.user.id ?? null;
  const running = useRef(false);
  const again = useRef(false);

  const sync = useCallback(async () => {
    if (!supabase || !userId || !ready) return;
    if (running.current) {
      again.current = true;
      return;
    }
    running.current = true;
    try {
      do {
        again.current = false;
        const { data: row, error } = await supabase.from(TABLE).select('data').eq('user_id', userId).maybeSingle();
        if (error) throw error;
        const remote = normalizeMovies(row?.data);
        const merged = mergeMovies(dataRef.current, remote);
        if (!sameMovies(merged, dataRef.current)) setData((d) => mergeMovies(d, remote));
        // A preview only reads, as with the shows.
        if (!isPreview && !sameMovies(merged, remote)) {
          const { error: pushError } = await supabase
            .from(TABLE)
            .upsert({ user_id: userId, data: merged, updated_at: new Date().toISOString() });
          if (pushError) throw pushError;
        }
      } while (again.current);
    } catch {
      // The list is safe on the device; the next round tries again.
    } finally {
      running.current = false;
    }
  }, [userId, ready, dataRef, setData]);

  useEffect(() => {
    if (!userId || !ready) return;
    sync();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && sync());
    const timer = setInterval(sync, POLL_INTERVAL);
    return () => {
      sub.remove();
      clearInterval(timer);
    };
  }, [userId, ready, sync]);
  useEffect(() => {
    if (!userId || !ready) return;
    const t = setTimeout(sync, PUSH_DELAY);
    return () => clearTimeout(t);
  }, [data, userId, ready, sync]);
}

/**
 * Looks up the release dates of movies still to come, because those often move. Only updates this device
 * and leaves `changedAt` alone, so it can never win from something the user did on another one.
 */
function useReleaseDates(dataRef: { current: MovieData }, ready: boolean, setData: (change: (d: MovieData) => MovieData) => void) {
  const { session } = useSync();
  const userId = session?.user.id ?? null;
  const last = useRef(0);

  useEffect(() => {
    if (!userId || !ready) return;
    const refresh = async () => {
      if (Date.now() - last.current < DATES_INTERVAL) return;
      // Those that should just have come out too: they may have been postponed.
      const since = toISODate(addDays(new Date(), -30));
      const ids = Object.values(dataRef.current)
        .filter((m) => !m.removed && !m.watchedAt && (!m.date || m.date >= since))
        .map((m) => m.id)
        .slice(0, 80);
      if (ids.length === 0) return;
      last.current = Date.now();
      try {
        const found = await getMovies(ids);
        setData((d) => {
          const moved = found.filter((m) => d[m.id] && m.date && m.date !== d[m.id].date);
          if (moved.length === 0) return d;
          return { ...d, ...Object.fromEntries(moved.map((m) => [m.id, { ...d[m.id], date: m.date }])) };
        });
      } catch {
        // The saved dates are used until the next try.
        last.current = 0;
      }
    };
    // Not right away, so movies from the account have arrived.
    const first = setTimeout(refresh, 4000);
    const timer = setInterval(refresh, 10 * 60 * 1000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      sub.remove();
    };
  }, [userId, ready, dataRef, setData]);
}

export function useMovies() {
  const ctx = useContext(MoviesContext);
  if (!ctx) throw new Error('useMovies must be used inside MoviesProvider');
  return ctx;
}
