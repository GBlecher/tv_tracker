import { findAlike, getCatalogShows } from './catalog';
import { getPicks } from './similar';
import type { ListShow } from './tvmaze';

/** What the shows someone follows have in common. Only read from their list, never changes it. */
export interface Taste {
  /** Whether a show is close to what they watch. */
  fits: (show: ListShow) => boolean;
  picked: ListShow[];
  because: { name: string; shows: ListShow[] }[];
}

// The server compares at most this many shows at once.
const MAX_SOURCES = 12;
const MAX_PICKED = 20;
const BECAUSE_ROWS = 3;
const MIN_BECAUSE = 4;
const MIN_FIT = 0.35;

// Most shows are one of these, so sharing them says little.
const BROAD = ['Drama', 'Comedy'];
const weightOf = (genre: string) => (BROAD.includes(genre) ? 0.4 : 1);

/** Compares a show with the types, languages and categories of the followed ones. */
export function tasteFilter(followed: ListShow[]) {
  const withGenres = followed.filter((s) => s.genres.length > 0);
  const share = (genre: string) => withGenres.filter((s) => s.genres.includes(genre)).length / withGenres.length;
  const ids = new Set(followed.map((s) => s.id));
  return (show: ListShow) => {
    if (ids.has(show.id) || followed.length === 0) return true;
    if (!followed.some((s) => s.type === show.type) || !followed.some((s) => s.language === show.language)) return false;
    if (show.genres.length === 0 || withGenres.length === 0) return false;
    const total = show.genres.reduce((sum, g) => sum + weightOf(g), 0);
    const fit = show.genres.reduce((sum, g) => sum + weightOf(g) * share(g), 0) / total;
    return (show.genres.every((g) => BROAD.includes(g)) ? fit / 2 : fit) >= MIN_FIT;
  };
}

/** Builds the personal part of Discover. `ids` are the followed shows, last watched first. */
export async function loadTaste(ids: number[]): Promise<Taste> {
  const [rows, alike] = await Promise.all([getCatalogShows(ids), findAlike(ids.slice(0, MAX_SOURCES))]);
  const followed = ids.map((id) => rows.find((s) => s.id === id)).filter((s): s is ListShow => !!s);
  const picks = await getPicks(followed);
  const mine = new Set(ids);
  const suggestions = followed.map((show, i) => {
    const seen = new Set(mine);
    const shows = [...picks[i], ...(alike.get(show.id) ?? [])].filter((s) => !seen.has(s.id) && !!seen.add(s.id));
    return { name: show.name, shows };
  });

  // A show suggested by several of theirs, or high up for one, comes first.
  const score = new Map<number, { show: ListShow; points: number }>();
  for (const { shows } of suggestions)
    shows.forEach((show, rank) => {
      const points = (score.get(show.id)?.points ?? 0) + 1 / (rank + 3);
      score.set(show.id, { show, points });
    });
  const picked = [...score.values()]
    .sort((a, b) => b.points - a.points)
    .slice(0, MAX_PICKED)
    .map((s) => s.show);

  const shown = new Set(picked.map((s) => s.id));
  const because: Taste['because'] = [];
  for (const { name, shows } of suggestions) {
    const fresh = shows.filter((s) => !shown.has(s.id)).slice(0, 12);
    if (fresh.length < MIN_BECAUSE) continue;
    fresh.forEach((s) => shown.add(s.id));
    because.push({ name, shows: fresh });
    if (because.length === BECAUSE_ROWS) break;
  }
  return { fits: tasteFilter(followed), picked, because };
}
