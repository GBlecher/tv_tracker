import { FunctionsHttpError } from '@supabase/supabase-js';

import { MAIN_SERVICES } from './services';
import { supabase } from './supabase';
import type { TvImage } from './tvmaze';
import { toISODate } from './utils';

/** A movie as lists show it. IDs are TMDB's. */
export interface MovieBrief {
  id: number;
  title: string;
  /** Release date, YYYY-MM-DD. */
  date: string | null;
  poster: string | null;
  rating: number | null;
  votes: number;
  genres: number[];
}

export interface Movie extends MovieBrief {
  genreNames: string[];
  runtime: number | null;
  overview: string | null;
  backdrop: string | null;
  status: string;
  imdb: string | null;
  directors: string[];
  cast: { id: number; name: string; role: string; photo: string | null }[];
  /** Streaming services by country code. */
  streaming: Record<string, string[]>;
  /** The series it belongs to, oldest first. */
  collection: { id: number; name: string; parts: MovieBrief[] } | null;
  similar: MovieBrief[];
}

export type MovieSort = 'popular' | 'rating' | 'newest' | 'upcoming';

export const MOVIE_GENRES: { id: number; name: string }[] = [
  { id: 28, name: 'Action' },
  { id: 12, name: 'Adventure' },
  { id: 35, name: 'Comedy' },
  { id: 18, name: 'Drama' },
  { id: 53, name: 'Thriller' },
  { id: 80, name: 'Crime' },
  { id: 878, name: 'Science fiction' },
  { id: 14, name: 'Fantasy' },
  { id: 27, name: 'Horror' },
  { id: 9648, name: 'Mystery' },
  { id: 10749, name: 'Romance' },
  { id: 10751, name: 'Family' },
  { id: 16, name: 'Animation' },
  { id: 10752, name: 'War' },
  { id: 36, name: 'History' },
  { id: 37, name: 'Western' },
  { id: 10402, name: 'Music' },
  { id: 99, name: 'Documentary' },
];

/** Movies are looked up through the user's account, so the TMDB key stays on the server. */
export class SignInNeeded extends Error {
  constructor() {
    super('Sign in to look up movies.');
  }
}

const TTL = 30 * 60 * 1000;
const cache = new Map<string, { time: number; promise: Promise<unknown> }>();

async function request<T>(body: Record<string, unknown>): Promise<T> {
  const { data: auth } = (await supabase?.auth.getSession()) ?? { data: { session: null } };
  if (!supabase || !auth.session || auth.session.user.is_anonymous) throw new SignInNeeded();
  const { data, error } = await supabase.functions.invoke('movies', { body });
  if (error instanceof FunctionsHttpError && error.context.status === 401) throw new SignInNeeded();
  if (error) throw new Error("Movies couldn't be loaded. Check your connection and try again.");
  return data as T;
}

function call<T>(body: Record<string, unknown>): Promise<T> {
  const key = JSON.stringify(body);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.time < TTL) return hit.promise as Promise<T>;
  const promise = request<T>(body);
  cache.set(key, { time: Date.now(), promise });
  promise.catch(() => cache.delete(key));
  return promise;
}

type Page = { movies: MovieBrief[]; pages: number };

export const getMovie = (id: number) => call<{ movie: Movie }>({ action: 'movie', id }).then((r) => r.movie);
export const searchMovies = (query: string) => call<Page>({ action: 'search', query }).then((r) => r.movies);
export const listMovies = (sort: MovieSort, genre: number | null, page: number) => call<Page>({ action: 'list', sort, genre, page });
export const getMovies = (ids: number[]) =>
  ids.length === 0 ? Promise.resolve([]) : call<{ movies: MovieBrief[] }>({ action: 'many', ids }).then((r) => r.movies);

/** A TMDB picture in the shape the app's posters take. */
export const moviePoster = (path: string | null): TvImage =>
  path ? { medium: `https://image.tmdb.org/t/p/w342${path}`, original: `https://image.tmdb.org/t/p/w780${path}` } : null;

export const movieYear = (m: { date: string | null }) => m.date?.slice(0, 4) ?? '';
export const isReleased = (m: { date: string | null }) => !!m.date && m.date <= toISODate(new Date());

/** TMDB's names for the services the app knows. */
const SERVICE_NAMES: [RegExp, string][] = [
  [/^netflix/i, 'Netflix'],
  [/^(amazon )?prime video/i, 'Prime Video'],
  [/^disney( plus|\+)/i, 'Disney+'],
  [/^hulu/i, 'Hulu'],
  [/^(hbo )?max/i, 'HBO Max'],
  [/^hbo/i, 'HBO Max'],
  [/^apple tv/i, 'Apple TV'],
  [/^paramount( plus|\+)/i, 'Paramount+'],
  [/^peacock/i, 'Peacock'],
  [/^amc( plus|\+)/i, 'AMC+'],
  [/^crunchyroll/i, 'Crunchyroll'],
  [/^discovery( plus|\+)/i, 'Discovery+'],
  [/^starz/i, 'Starz'],
  [/^mgm( plus|\+)/i, 'MGM+'],
  [/^britbox/i, 'BritBox'],
  [/^bbc iplayer/i, 'BBC iPlayer'],
  [/^youtube/i, 'YouTube'],
];
/** Without the add-on channels and cheaper plans of the same service. */
const cleanServices = (names: string[] = []) => [
  ...new Set(names.filter((n) => !/channel/i.test(n)).map((n) => SERVICE_NAMES.find(([pattern]) => pattern.test(n))?.[1] ?? n)),
];

/** The country of the device's time zone, if the movie streams there or anywhere we can compare with. */
function homeCountry(): string | null {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const names = ['IL', 'US', 'GB', 'CA', 'AU', 'IE', 'NZ', 'ZA', 'DE', 'FR', 'ES', 'IT', 'NL', 'BE', 'CH', 'AT', 'PL', 'SE', 'NO', 'DK', 'FI', 'PT', 'GR', 'RO', 'HU', 'CZ', 'TR', 'RU', 'UA', 'IN', 'JP', 'KR', 'BR', 'MX', 'AR'];
    for (const code of names) {
      const locale = new Intl.Locale(`und-${code}`) as Intl.Locale & { timeZones?: string[]; getTimeZones?: () => string[] };
      if ((locale.getTimeZones?.() ?? locale.timeZones ?? []).includes(zone)) return code;
    }
  } catch {
    // Older browsers can't tell; the other services are still listed.
  }
  return null;
}

/** Where a movie streams: in the user's own country, and on well-known services elsewhere. */
export function whereToWatch(movie: Pick<Movie, 'streaming'>) {
  const country = homeCountry();
  const here = country ? cleanServices(movie.streaming[country]) : [];
  const elsewhere = cleanServices(movie.streaming.US).filter((s) => MAIN_SERVICES.includes(s) && !here.includes(s));
  const name = country && (new Intl.DisplayNames(['en'], { type: 'region' }).of(country) ?? country);
  return { country: name, here, elsewhere: country === 'US' ? [] : elsewhere };
}
