import { channelsOf } from './services';
import { supabase } from './supabase';
import type { ListShow } from './tvmaze';
import { toISODate } from './utils';

/** One show in our copy of TVmaze's list (see supabase/catalog.sql). */
interface CatalogRow {
  id: number;
  name: string;
  type: string;
  language: string | null;
  genres: string[];
  status: string;
  premiered: string | null;
  ended: string | null;
  rating: number | null;
  weight: number;
  runtime: number | null;
  average_runtime: number | null;
  network: ListShow['network'];
  web_channel: ListShow['webChannel'];
  image: ListShow['image'];
}

const COLUMNS =
  'id, name, type, language, genres, status, premiered, ended, rating, weight, runtime, average_runtime, network, web_channel, image';

const toShow = ({ rating, average_runtime, web_channel, ...row }: CatalogRow): ListShow => ({
  ...row,
  rating: { average: rating },
  averageRuntime: average_runtime,
  webChannel: web_channel,
});

function client() {
  if (!supabase) throw new Error('The show list needs the Supabase setup from the README.');
  return supabase;
}

export type CatalogSort = 'popular' | 'rating' | 'newest' | 'upcoming' | 'name';

export interface CatalogQuery {
  sort: CatalogSort;
  /** Any of these categories. */
  genres: string[];
  type: string | null;
  minRating: number | null;
  status: 'running' | 'ended' | null;
  /** First and last year of release. */
  years: [number | null, number | null] | null;
  language: string | null;
  /** On any of these streaming services; null for no limit. */
  services: string[] | null;
  hideIds: number[];
}

export const PAGE_SIZE = 30;
// A 10 from a handful of fans shouldn't top the list. Popularity stands in for the number of votes.
const MIN_WEIGHT_FOR_RATING = 95;

/** One page of every show that fits. The first page also counts them. */
export async function browseShows(q: CatalogQuery, page: number): Promise<{ shows: ListShow[]; total: number | null }> {
  let query = client()
    .from('catalog_shows')
    .select(COLUMNS, page === 0 ? { count: 'exact' } : undefined);
  query = query.not('genres', 'cs', '{Adult}');
  if (q.genres.length > 0) query = query.overlaps('genres', q.genres);
  if (q.type) query = query.eq('type', q.type);
  if (q.minRating != null) query = query.gte('rating', q.minRating);
  if (q.status) query = q.status === 'ended' ? query.eq('status', 'Ended') : query.neq('status', 'Ended');
  if (q.years?.[0]) query = query.gte('premiered', `${q.years[0]}-01-01`);
  if (q.years?.[1]) query = query.lte('premiered', `${q.years[1]}-12-31`);
  if (q.language) query = query.eq('language', q.language);
  if (q.services) query = query.overlaps('channels', q.services.flatMap(channelsOf));
  if (q.hideIds.length > 0) query = query.not('id', 'in', `(${q.hideIds.join(',')})`);

  // Shows that aren't out yet have their own order.
  const today = toISODate(new Date());
  query = q.sort === 'upcoming' ? query.gt('premiered', today) : query.lte('premiered', today);
  if (q.sort === 'popular') query = query.order('weight', { ascending: false }).order('rating', { ascending: false, nullsFirst: false });
  if (q.sort === 'rating')
    query = query
      .not('rating', 'is', null)
      .gte('weight', MIN_WEIGHT_FOR_RATING)
      .order('rating', { ascending: false })
      .order('weight', { ascending: false });
  if (q.sort === 'newest') query = query.order('premiered', { ascending: false }).order('weight', { ascending: false });
  if (q.sort === 'upcoming') query = query.order('premiered').order('weight', { ascending: false });
  if (q.sort === 'name') query = query.order('name');

  const { data, error, count } = await query.order('id').range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
  if (error) throw new Error(error.message);
  return { shows: (data as CatalogRow[]).map(toShow), total: count };
}

export async function getCatalogShows(ids: number[]): Promise<ListShow[]> {
  if (ids.length === 0) return [];
  const { data, error } = await client().from('catalog_shows').select(COLUMNS).in('id', ids);
  if (error) throw new Error(error.message);
  return (data as CatalogRow[]).map(toShow);
}

const NAMES_PER_REQUEST = 60;

/** The shows with these exact titles. */
export async function findCatalogShows(names: string[]): Promise<ListShow[]> {
  const unique = [...new Set(names)];
  const chunks = Array.from({ length: Math.ceil(unique.length / NAMES_PER_REQUEST) }, (_, i) =>
    unique.slice(i * NAMES_PER_REQUEST, (i + 1) * NAMES_PER_REQUEST)
  );
  const results = await Promise.all(
    chunks.map(async (chunk) => {
      const { data, error } = await client().from('catalog_shows').select(COLUMNS).in('name', chunk);
      if (error) throw new Error(error.message);
      return (data as CatalogRow[]).map(toShow);
    })
  );
  return results.flat();
}

/** For each show, the ones most like it by category, popularity, rating and age. Best first. */
export async function findAlike(ids: number[]): Promise<Map<number, ListShow[]>> {
  const out = new Map<number, ListShow[]>();
  if (ids.length === 0) return out;
  const { data, error } = await client().rpc('similar_shows', { show_ids: ids });
  if (error) throw new Error(error.message);
  for (const row of data as { source_id: number; show: CatalogRow }[])
    out.set(row.source_id, [...(out.get(row.source_id) ?? []), toShow(row.show)]);
  return out;
}
