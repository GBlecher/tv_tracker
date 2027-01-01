import { findAlike, getCatalogShows } from './catalog';
import { makeDamping, withoutRejected } from './rejections';
import { BROAD_GENRES, fillUp, getPicks } from './similar';
import type { ListShow } from './tvmaze';
import type { MutedSource, RejectedShow } from '@/store/notForMe';

/** A followed show and how much it says about what they like. */
export interface Source {
  id: number;
  /** Episodes watched. */
  watched: number;
  strength: number;
}

/** What the shows someone follows have in common. Only read from their list, never changes it. */
export interface Taste {
  followed: ListShow[];
  /** For each followed show, what to try next. Best first. */
  suggestions: (Source & { name: string; shows: ListShow[] })[];
}

const DAY = 24 * 60 * 60 * 1000;
const MAX_EPISODES = 100;

/**
 * The followed shows, the ones they really watch first. Counts episodes and the days they watched on, and
 * fades slowly over months. Going by the last one marked would let a short show that was just added and
 * ticked off take over.
 */
export function rankSources(showIds: number[], watched: { showId: number; at: number }[], now = Date.now()): Source[] {
  const seen = new Map<number, { episodes: number; days: Set<string>; last: number }>();
  for (const { showId, at } of watched) {
    const s = seen.get(showId) ?? { episodes: 0, days: new Set<string>(), last: 0 };
    s.episodes++;
    s.days.add(new Date(at).toDateString());
    s.last = Math.max(s.last, at);
    seen.set(showId, s);
  }
  return showIds
    .map((id) => {
      const s = seen.get(id);
      if (!s) return { id, watched: 0, strength: 0 };
      const age = Math.max(0, now - s.last) / DAY;
      return { id, watched: s.episodes, strength: (Math.min(s.episodes, MAX_EPISODES) + 5 * s.days.size) / (1 + age / 90) };
    })
    .sort((a, b) => b.strength - a.strength || a.id - b.id);
}

// The server compares at most this many shows at once.
const MAX_SOURCES = 12;
const MAX_PICKED = 20;
const TOP_PICKED = 8;
const BECAUSE_ROWS = 3;
const MIN_SHARE = 0.25;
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

/** Builds the personal part of Discover from the followed shows, strongest first. */
export async function loadTaste(sources: Source[]): Promise<Taste> {
  const ids = sources.map((s) => s.id);
  const [rows, alike] = await Promise.all([getCatalogShows(ids), findAlike(ids.slice(0, MAX_SOURCES))]);
  const known = sources.flatMap((source) => {
    const show = rows.find((s) => s.id === source.id);
    return show ? [{ source, show }] : [];
  });
  const followed = known.map((k) => k.show);
  const picks = await getPicks(followed);
  const mine = new Set(ids);
  const suggestions = known.map(({ source, show }, i) => {
    const others = (list: ListShow[]) => list.filter((s) => !mine.has(s.id));
    return { ...source, name: show.name, shows: fillUp(others(picks[i]), others(alike.get(show.id) ?? [])) };
  });
  return { followed, suggestions };
}

/**
 * Lays out the suggestions as things stand now: shows they stopped following no longer count, shows they
 * removed or rejected aren't suggested, and ones like the rejected shows move down. Muted shows bring no
 * suggestions; a show chosen to replace one takes over its place.
 */
export function arrange(
  taste: Taste,
  now: { rejected: RejectedShow[]; muted: MutedSource[]; isFollowing: (id: number) => boolean; removedIds: number[] }
) {
  const { rejected, muted, isFollowing } = now;
  const damping = makeDamping(rejected);
  const gone = new Set([...rejected.map((s) => s.id), ...now.removedIds]);
  const off = new Set(muted.map((s) => s.id));
  const place = new Map(taste.suggestions.map((s) => [s.id, s.strength]));
  const chosen = new Set<number>();
  for (const { id, replacedBy } of muted) {
    if (replacedBy === undefined || off.has(replacedBy) || !place.has(replacedBy)) continue;
    chosen.add(replacedBy);
    place.set(replacedBy, Math.max(place.get(replacedBy)!, place.get(id) ?? 0));
  }
  const sources = taste.suggestions
    .filter((s) => isFollowing(s.id) && !off.has(s.id))
    .map((s) => ({ ...s, strength: place.get(s.id)! }))
    .sort((a, b) => b.strength - a.strength);
  const strongest = Math.max(1, ...sources.map((s) => s.strength));

  // A show suggested by several of theirs, or high up for one they watch a lot, comes first.
  const score = new Map<number, { show: ListShow; points: number }>();
  for (const { shows, strength } of sources) {
    const say = 0.25 + (0.75 * strength) / strongest;
    shows.forEach((show, rank) => {
      if (gone.has(show.id)) return;
      const points = (score.get(show.id)?.points ?? 0) + (say * damping(show)) / (rank + 3);
      score.set(show.id, { show, points });
    });
  }
  const ranked = [...score.values()].sort((a, b) => b.points - a.points).map((s) => s.show);

  // The very best go to "Picked for you". The rest are shared out to the rows first: otherwise the shows
  // they watch most would have nothing left, and a minor one would get the row.
  const top = ranked.slice(0, TOP_PICKED);
  const shown = new Set(top.map((s) => s.id));
  const because: { id: number; name: string; shows: ListShow[] }[] = [];
  for (const { id, name, shows, watched, strength } of sources) {
    // Not for shows they only added, or hardly watched next to the others.
    if (watched === 0 || strength < MIN_SHARE * strongest) continue;
    const open = withoutRejected(shows, rejected, damping).filter((s) => !gone.has(s.id));
    let fresh = open.filter((s) => !shown.has(s.id)).slice(0, MAX_BECAUSE);
    // A row they asked for appears even if it repeats shows from elsewhere on the page.
    if (fresh.length < MIN_BECAUSE && chosen.has(id)) fresh = open.slice(0, MAX_BECAUSE);
    if (fresh.length < MIN_BECAUSE) continue;
    fresh.forEach((s) => shown.add(s.id));
    because.push({ id, name, shows: fresh });
    if (because.length === BECAUSE_ROWS) break;
  }
  const picked = [...top, ...ranked.filter((s) => !shown.has(s.id))].slice(0, MAX_PICKED);

  const inRow = new Set(because.map((b) => b.id));
  /** Their other shows that could have a row, for choosing a replacement. */
  const alternatives = taste.suggestions
    .filter((s) => isFollowing(s.id) && s.watched > 0 && !inRow.has(s.id))
    .filter((s) => s.shows.filter((x) => !gone.has(x.id)).length >= MIN_BECAUSE)
    .map(({ id, name }) => ({ id, name }));

  const fit = tasteFit(taste.followed.filter((s) => isFollowing(s.id)));
  /** Whether something that's on belongs on their page. */
  const fits = (show: ListShow) => !gone.has(show.id) && fit(show) * damping(show) >= MIN_FIT;
  return { picked, because, alternatives, fits };
}
