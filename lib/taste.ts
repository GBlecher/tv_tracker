import { findAlike, getCatalogShows } from './catalog';
import { makeDamping, withoutRejected } from './rejections';
import { BROAD_GENRES, fillUp, getPicks } from './similar';
import type { ListShow } from './tvmaze';
import type { RejectedShow } from '@/store/notForMe';

/** What the shows someone follows have in common. Only read from their list, never changes it. */
export interface Taste {
  /** How close a show is to what they watch, from 0 to 1. Their own shows are always 1. */
  fit: (show: ListShow) => number;
  /** For each followed show, what to try next. Best first. */
  suggestions: { name: string; shows: ListShow[] }[];
}

// The server compares at most this many shows at once.
const MAX_SOURCES = 12;
const MAX_PICKED = 20;
const BECAUSE_ROWS = 3;
const MIN_BECAUSE = 4;
const MAX_BECAUSE = 12;
const MIN_FIT = 0.35;
const MIN_PLAIN = 0.2;

const weightOf = (genre: string) => (BROAD_GENRES.includes(genre) ? 0.4 : 1);

const isPlain = (show: ListShow) => show.genres.every((g) => BROAD_GENRES.includes(g));

/** Compares a show with the types, languages and categories of the followed ones. */
function tasteFit(followed: ListShow[]) {
  const withGenres = followed.filter((s) => s.genres.length > 0);
  const share = (genre: string) => withGenres.filter((s) => s.genres.includes(genre)).length / withGenres.length;
  const ids = new Set(followed.map((s) => s.id));
  return (show: ListShow) => {
    if (ids.has(show.id) || followed.length === 0) return 1;
    if (!followed.some((s) => s.type === show.type) || !followed.some((s) => s.language === show.language)) return 0;
    if (show.genres.length === 0 || withGenres.length === 0) return 0;
    // A plain drama (often a soap) only fits someone who watches those.
    if (isPlain(show)) return withGenres.filter(isPlain).length / withGenres.length >= MIN_PLAIN ? 1 : 0;
    const total = show.genres.reduce((sum, g) => sum + weightOf(g), 0);
    return show.genres.reduce((sum, g) => sum + weightOf(g) * share(g), 0) / total;
  };
}

/** Builds the personal part of Discover. `ids` are the followed shows, last watched first. */
export async function loadTaste(ids: number[]): Promise<Taste> {
  const [rows, alike] = await Promise.all([getCatalogShows(ids), findAlike(ids.slice(0, MAX_SOURCES))]);
  const followed = ids.map((id) => rows.find((s) => s.id === id)).filter((s): s is ListShow => !!s);
  const picks = await getPicks(followed);
  const mine = new Set(ids);
  const suggestions = followed.map((show, i) => {
    const others = (list: ListShow[]) => list.filter((s) => !mine.has(s.id));
    return { name: show.name, shows: fillUp(others(picks[i]), others(alike.get(show.id) ?? [])) };
  });

  return { fit: tasteFit(followed), suggestions };
}

/** Lays out the suggestions, leaving out the rejected shows and moving ones like them down. */
export function arrange(taste: Taste, rejected: RejectedShow[]) {
  const damping = makeDamping(rejected);
  const gone = new Set(rejected.map((s) => s.id));

  // A show suggested by several of theirs, or high up for one, comes first.
  const score = new Map<number, { show: ListShow; points: number }>();
  for (const { shows } of taste.suggestions)
    shows.forEach((show, rank) => {
      if (gone.has(show.id)) return;
      const points = (score.get(show.id)?.points ?? 0) + damping(show) / (rank + 3);
      score.set(show.id, { show, points });
    });
  const picked = [...score.values()]
    .sort((a, b) => b.points - a.points)
    .slice(0, MAX_PICKED)
    .map((s) => s.show);

  const shown = new Set(picked.map((s) => s.id));
  const because: Taste['suggestions'] = [];
  for (const { name, shows } of taste.suggestions) {
    const fresh = withoutRejected(shows, rejected, damping)
      .filter((s) => !shown.has(s.id))
      .slice(0, MAX_BECAUSE);
    if (fresh.length < MIN_BECAUSE) continue;
    fresh.forEach((s) => shown.add(s.id));
    because.push({ name, shows: fresh });
    if (because.length === BECAUSE_ROWS) break;
  }

  /** Whether something that's on belongs on their page. */
  const fits = (show: ListShow) => !gone.has(show.id) && taste.fit(show) * damping(show) >= MIN_FIT;
  return { picked, because, fits };
}
