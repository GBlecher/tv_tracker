// Movies from TMDB for the Movies tab. Runs here so the TMDB key stays out of the app. Only for signed-in
// users, so strangers can't use up the key.
import { createClient } from 'npm:@supabase/supabase-js@2';

const headers = {
  'Content-Type': 'application/json',
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });

// deno-lint-ignore no-explicit-any
type Json = any;

const HOUR = 60 * 60 * 1000;
const MAX_CACHED = 2000;
const cache = new Map<string, { time: number; data: Json }>();

/**
 * TMDB gives out a short API key and a long access token. Either works here, also when it was saved with
 * quotes, line breaks or "Bearer" around it.
 */
function readKey() {
  const saved = (Deno.env.get('TMDB_API_KEY') ?? '').replace(/\s+/g, '');
  const token = saved.match(/eyJ[\w-]+\.[\w-]+\.[\w-]+/)?.[0];
  if (token) return { key: token, isToken: true };
  const short = saved.match(/(?<![0-9a-f])[0-9a-f]{32}(?![0-9a-f])/i)?.[0];
  if (short) return { key: short, isToken: false };
  // Describes it without giving it away.
  throw new Error(`TMDB_API_KEY doesn't look like a TMDB key (${saved.length} characters, ${saved.split('.').length} parts)`);
}

async function tmdb(path: string, params: Record<string, string> = {}): Promise<Json> {
  const url = new URL(`https://api.themoviedb.org/3${path}`);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const cacheKey = `${path}?${url.searchParams}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.time < 12 * HOUR) return hit.data;

  const { key, isToken } = readKey();
  if (!isToken) url.searchParams.set('api_key', key);
  for (let attempt = 1; ; attempt++) {
    // Errors name the path only: the full address can hold the key.
    const res = await fetch(url, { headers: isToken ? { Authorization: `Bearer ${key}` } : {} }).catch(() => {
      throw new Error(`TMDB could not be reached for ${path}`);
    });
    if (res.status === 429 && attempt < 4) {
      await new Promise((r) => setTimeout(r, 1000 * attempt));
      continue;
    }
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`TMDB answered ${res.status} for ${path} (${isToken ? `access token, ${key.length} characters` : 'API key'})`);
    const data = await res.json();
    if (cache.size >= MAX_CACHED) cache.clear();
    cache.set(cacheKey, { time: Date.now(), data });
    return data;
  }
}

/** The parts of a movie that lists need. */
const brief = (m: Json) => ({
  id: m.id,
  title: m.title,
  date: m.release_date || null,
  poster: m.poster_path ?? null,
  rating: m.vote_count > 0 ? m.vote_average : null,
  votes: m.vote_count ?? 0,
  genres: m.genre_ids ?? (m.genres ?? []).map((g: Json) => g.id),
});

const byDate = (a: Json, b: Json) => (a.date ?? '9999').localeCompare(b.date ?? '9999');

async function getMovie(id: number) {
  const m = await tmdb(`/movie/${id}`, { append_to_response: 'credits,recommendations,watch/providers' });
  if (!m) return null;
  const collection = m.belongs_to_collection ? await tmdb(`/collection/${m.belongs_to_collection.id}`).catch(() => null) : null;
  const streaming: Record<string, string[]> = {};
  for (const [country, p] of Object.entries<Json>(m['watch/providers']?.results ?? {}))
    if (p.flatrate?.length) streaming[country] = p.flatrate.map((x: Json) => x.provider_name);
  return {
    ...brief(m),
    genreNames: (m.genres ?? []).map((g: Json) => g.name),
    runtime: m.runtime || null,
    overview: m.overview || null,
    backdrop: m.backdrop_path ?? null,
    status: m.status,
    imdb: m.imdb_id || null,
    directors: (m.credits?.crew ?? []).filter((c: Json) => c.job === 'Director').map((c: Json) => c.name),
    cast: (m.credits?.cast ?? []).slice(0, 15).map((c: Json) => ({ id: c.id, name: c.name, role: c.character, photo: c.profile_path ?? null })),
    streaming,
    collection: collection && { id: collection.id, name: collection.name, parts: collection.parts.map(brief).sort(byDate) },
    similar: (m.recommendations?.results ?? []).filter((x: Json) => x.poster_path && x.vote_count >= 50).map(brief),
  };
}

const isId = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) > 0;
const today = () => new Date().toISOString().slice(0, 10);

async function listMovies(sort: string, genre: number | null, page: number) {
  const params: Record<string, string> = { page: String(page), include_adult: 'false' };
  if (genre) params.with_genres = String(genre);
  if (sort === 'popular') params.sort_by = 'popularity.desc';
  if (sort === 'rating') Object.assign(params, { sort_by: 'vote_average.desc', 'vote_count.gte': '1500' });
  if (sort === 'newest') Object.assign(params, { sort_by: 'primary_release_date.desc', 'primary_release_date.lte': today(), 'vote_count.gte': '20' });
  if (sort === 'upcoming') Object.assign(params, { sort_by: 'popularity.desc', 'primary_release_date.gte': today() });
  return tmdb('/discover/movie', params);
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (request.method !== 'POST') return respond({ error: 'Method not allowed.' }, 405);

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const secret = request.headers.get('x-cron-secret');
  if (secret) {
    // The project's own database, for checks.
    const { data } = await admin.from('notification_settings').select('cron_secret').maybeSingle();
    if (!data?.cron_secret || data.cron_secret !== secret) return respond({ error: 'Not allowed.' }, 401);
  } else {
    const token = request.headers.get('Authorization')?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return respond({ error: 'Sign in first.' }, 401);
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return respond({ error: 'Sign in first.' }, 401);
  }

  const input: Json = await request.json().catch(() => null);
  const page = isId(input?.page) && input.page <= 500 ? input.page : 1;
  try {
    if (input?.action === 'movie' && isId(input.id)) {
      const movie = await getMovie(input.id);
      return movie ? respond({ movie }) : respond({ error: 'Movie not found.' }, 404);
    }
    if (input?.action === 'many' && Array.isArray(input.ids) && input.ids.length <= 80 && input.ids.every(isId)) {
      const movies = await Promise.all(input.ids.map((id: number) => tmdb(`/movie/${id}`).catch(() => null)));
      return respond({ movies: movies.filter(Boolean).map(brief) });
    }
    if (input?.action === 'search' && typeof input.query === 'string' && input.query.trim() && input.query.length <= 100) {
      const params: Record<string, string> = { query: input.query.trim(), page: String(page), include_adult: 'false' };
      if (isId(input.year)) params.primary_release_year = String(input.year);
      const found = await tmdb('/search/movie', params);
      return respond({ movies: found.results.map(brief), pages: found.total_pages });
    }
    if (input?.action === 'list' && ['popular', 'rating', 'newest', 'upcoming'].includes(input.sort)) {
      const found = await listMovies(input.sort, isId(input.genre) ? input.genre : null, page);
      return respond({ movies: found.results.map(brief), pages: Math.min(found.total_pages, 500) });
    }
    return respond({ error: 'Invalid request.' }, 400);
  } catch (error) {
    console.error('Movies:', error instanceof Error ? error.message : error);
    return respond({ error: 'Movies could not be loaded.' }, 502);
  }
});
