import { findAlike, findCatalogShows } from './catalog';
import { PICKS } from './picks';
import { getRelatedShows, isEntry } from './related';
import { getCrewCredits, type ListShow, type Show } from './tvmaze';
import { uniqueBy } from './utils';

const MAX_SIMILAR = 12;

type Titled = Pick<Show, 'name' | 'premiered'>;

/** Handpicked entries for a show: ones that share the most lists with it first. */
export function pickedEntries(show: Titled): string[] {
  const count = new Map<string, number>();
  for (const list of PICKS) {
    if (!list.some((entry) => isEntry(entry, show))) continue;
    for (const entry of list) if (!isEntry(entry, show)) count.set(entry, (count.get(entry) ?? 0) + 1);
  }
  return [...count.keys()].sort((a, b) => count.get(b)! - count.get(a)!);
}

/** Looks up the handpicked shows for several shows at once. */
export async function getPicks(shows: Titled[]): Promise<ListShow[][]> {
  const entries = shows.map(pickedEntries);
  const found = await findCatalogShows(entries.flat().map((entry) => entry.split('|')[0]));
  return entries.map((list) => list.map((entry) => found.find((s) => isEntry(entry, s))).filter((s): s is ListShow => !!s));
}

/** Other known shows by the same creators. */
async function byCreators(show: Show): Promise<ListShow[]> {
  const creators = (show._embedded?.crew ?? []).filter((c) => c.type === 'Creator').slice(0, 2);
  const credits = await Promise.all(creators.map((c) => getCrewCredits(c.person.id).catch(() => [])));
  return credits
    .flat()
    .filter((c) => c.type === 'Creator')
    .map((c) => c._embedded.show)
    .filter((s) => s.weight >= 60 && !!s.image && !!s.premiered && s.type === show.type && s.language === show.language)
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 3);
}

const orEmpty = <T,>(list: Promise<T[]>) => list.catch((): T[] => []);

/**
 * Shows to try for someone who likes this one: handpicked, then by the same creators, then the closest
 * matches in the whole list. Leaves out its own family and the shows in `skip`.
 */
export async function getSimilarShows(show: Show, skip: (id: number) => boolean): Promise<ListShow[]> {
  const [picks, creators, alike, related] = await Promise.all([
    orEmpty(getPicks([show]).then((lists) => lists[0])),
    orEmpty(byCreators(show)),
    orEmpty(findAlike([show.id]).then((found) => found.get(show.id) ?? [])),
    getRelatedShows(show),
  ]);
  const own = new Set([show, ...related.family, ...related.remakes].map((s) => s.id));
  return uniqueBy([...picks, ...creators, ...alike], (s) => s.id)
    .filter((s) => !own.has(s.id) && !skip(s.id))
    .slice(0, MAX_SIMILAR);
}
