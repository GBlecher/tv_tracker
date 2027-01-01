// "You might also like": asks TMDB which shows people who like this one also like. Runs here so the
// TMDB key stays out of the app. Only for signed-in users, so strangers can't use up the key.
import { createClient } from 'npm:@supabase/supabase-js@2';

const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const respond = (body: Record<string, unknown>, status = 200) => new Response(JSON.stringify(body), { status, headers });

type Suggestion = { name: string; imdb: string | null; thetvdb: number | null };
type TmdbShow = { id: number; name: string };

const DAY = 24 * 60 * 60 * 1000;
const MAX_CACHED = 500;
const cache = new Map<string, { time: number; shows: Suggestion[] }>();

async function tmdb<T>(path: string, key: string): Promise<T> {
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  // TMDB gives out a short API key and a long access token. Either works here.
  const isToken = key.length > 40;
  if (!isToken) url.searchParams.set('api_key', key);
  // Errors name the path only: the full address can hold the key.
  const res = await fetch(url, { headers: isToken ? { Authorization: `Bearer ${key}` } : {} }).catch(() => {
    throw new Error(`TMDB could not be reached for ${path.split('?')[0]}`);
  });
  if (!res.ok) throw new Error(`TMDB answered ${res.status} for ${path.split('?')[0]}`);
  return res.json();
}

async function findShow(imdb: string | null, thetvdb: number | null, key: string) {
  for (const [id, source] of [[imdb, 'imdb_id'], [thetvdb, 'tvdb_id']]) {
    if (!id) continue;
    const found = await tmdb<{ tv_results: TmdbShow[] }>(`/find/${id}?external_source=${source}`, key);
    if (found.tv_results[0]) return found.tv_results[0].id;
  }
  return null;
}

async function similarTo(imdb: string | null, thetvdb: number | null, key: string): Promise<Suggestion[]> {
  const id = await findShow(imdb, thetvdb, key);
  if (!id) return [];
  const { results } = await tmdb<{ results: TmdbShow[] }>(`/tv/${id}/recommendations`, key);
  const shows = await Promise.all(
    results.map(async (show) => {
      const ids = await tmdb<{ imdb_id: string | null; tvdb_id: number | null }>(`/tv/${show.id}/external_ids`, key).catch(() => null);
      return { name: show.name, imdb: ids?.imdb_id || null, thetvdb: ids?.tvdb_id || null };
    })
  );
  return shows.filter((s) => s.imdb || s.thetvdb);
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return respond({ error: 'Method not allowed.' }, 405);
  const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
  if (!token) return respond({ error: 'Sign in first.' }, 401);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: auth, error: authError } = await admin.auth.getUser(token);
  if (authError || !auth.user) return respond({ error: 'Your session has expired. Sign in again.' }, 401);

  const input = await request.json().catch(() => null);
  const imdb = typeof input?.imdb === 'string' && /^tt\d{5,12}$/.test(input.imdb) ? input.imdb : null;
  const thetvdb = Number.isSafeInteger(input?.thetvdb) && input.thetvdb > 0 ? input.thetvdb : null;
  if (!imdb && !thetvdb) return respond({ error: 'Invalid show.' }, 400);

  const key = Deno.env.get('TMDB_API_KEY')?.trim();
  if (!key) return respond({ error: 'TMDB_API_KEY is not set.' }, 503);

  const cacheKey = `${imdb}|${thetvdb}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.time < DAY) return respond({ shows: hit.shows });
  try {
    const shows = await similarTo(imdb, thetvdb, key);
    if (cache.size >= MAX_CACHED) cache.clear();
    cache.set(cacheKey, { time: Date.now(), shows });
    return respond({ shows });
  } catch (error) {
    console.error('Could not load similar shows:', error instanceof Error ? error.message : error);
    return respond({ error: 'Could not load similar shows.' }, 502);
  }
});
