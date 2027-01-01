import { getRelatedShows } from './related';
import { supabase } from './supabase';
import { lookupShow, type Show } from './tvmaze';

type Suggestion = { name: string; imdb: string | null; thetvdb: number | null };

const MAX_SIMILAR = 10;
// Each suggestion is one TVmaze request, so look up a few at a time and stop when there are enough.
const BATCH = 5;

const cache = new Map<number, Suggestion[]>();

async function getSuggestions(show: Show): Promise<Suggestion[]> {
  const hit = cache.get(show.id);
  if (hit) return hit;
  const { imdb, thetvdb } = show.externals;
  if (!supabase || (!imdb && !thetvdb)) return [];
  // The server only answers signed-in users.
  const { data: auth } = await supabase.auth.getSession();
  if (!auth.session) return [];
  const { data, error } = await supabase.functions.invoke('similar-shows', { body: { imdb, thetvdb } });
  if (error) throw error;
  const shows: Suggestion[] = data?.shows ?? [];
  cache.set(show.id, shows);
  return shows;
}

/** Shows liked by people who like this one, best match first, without its own family and the shows in `skip`. */
export async function getSimilarShows(show: Show, skip: (id: number) => boolean): Promise<Show[]> {
  const [suggestions, related] = await Promise.all([getSuggestions(show), getRelatedShows(show)]);
  const seen = new Set([show.id, ...related.family.map((s) => s.id), ...related.remakes.map((s) => s.id)]);
  const found: Show[] = [];
  for (let i = 0; i < suggestions.length && found.length < MAX_SIMILAR; i += BATCH) {
    const batch = await Promise.all(suggestions.slice(i, i + BATCH).map((s) => lookupShow(s).catch(() => null)));
    for (const s of batch) {
      if (!s || seen.has(s.id) || skip(s.id)) continue;
      seen.add(s.id);
      found.push(s);
    }
  }
  return found.slice(0, MAX_SIMILAR);
}
