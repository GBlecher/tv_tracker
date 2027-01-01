import { PICKS } from './picks';
import { plain } from './related';
import { BROAD_GENRES } from './similar';
import type { ListShow } from './tvmaze';

/** What is needed to compare a show with the rejected ones. */
type Comparable = Pick<ListShow, 'id' | 'name' | 'type' | 'genres' | 'premiered'>;
type Rejected = Comparable & { only?: boolean };

/** Which handpicked lists each title is on, by "title|year". */
const listsByEntry = new Map<string, number[]>();
PICKS.forEach((list, i) => {
  for (const entry of list) {
    const [title, year] = entry.split('|');
    const key = `${plain(title)}|${year}`;
    listsByEntry.set(key, [...(listsByEntry.get(key) ?? []), i]);
  }
});
const listsOf = (show: Comparable) => listsByEntry.get(`${plain(show.name)}|${show.premiered?.slice(0, 4)}`) ?? [];

const weightOf = (genre: string) => (BROAD_GENRES.includes(genre) ? 0.4 : 1);
const sum = (genres: string[]) => genres.reduce((total, g) => total + weightOf(g), 0);

/** 0 for unrelated shows, up to 0.8 for very similar ones. */
function likeness(a: Comparable, b: Comparable) {
  const lists = listsOf(b);
  const shared = listsOf(a).filter((i) => lists.includes(i)).length;
  const all = [...new Set([...a.genres, ...b.genres])];
  const genres = a.type === b.type && all.length > 0 ? sum(a.genres.filter((g) => b.genres.includes(g))) / sum(all) : 0;
  // Sharing a category is a weak sign: it may be the only kind they watch.
  return Math.max(shared === 0 ? 0 : shared === 1 ? 0.5 : 0.8, 0.25 * genres);
}

/**
 * How much less a show should be suggested: 1 is unchanged, and every rejected show like it pushes it
 * down further. Shows hidden on their own don't count. One rejection never hides a whole category, several of the same kind do.
 */
export function makeDamping(all: Rejected[]) {
  const rejected = all.filter((r) => !r.only);
  const cache = new Map<number, number>();
  return (show: Comparable) => {
    if (rejected.length === 0) return 1;
    let factor = cache.get(show.id);
    if (factor === undefined) {
      factor = 1 / (1 + rejected.reduce((total, r) => total + likeness(show, r), 0));
      cache.set(show.id, factor);
    }
    return factor;
  };
}

/** Takes the rejected shows out of an ordered list and moves similar ones down. */
export function withoutRejected<T extends Comparable>(shows: T[], rejected: Rejected[], damping = makeDamping(rejected)): T[] {
  if (rejected.length === 0) return shows;
  const ids = new Set(rejected.map((r) => r.id));
  return shows
    .map((show, rank) => ({ show, points: damping(show) / (rank + 3) }))
    .filter(({ show }) => !ids.has(show.id))
    .sort((a, b) => b.points - a.points)
    .map(({ show }) => show);
}
