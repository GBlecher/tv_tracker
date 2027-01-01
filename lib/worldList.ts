import { getCatalogShows } from './catalog';
import { getMovies, moviePoster, type MovieBrief } from './movies';
import type { TvImage } from './tvmaze';
import type { World } from './worlds';

/** One movie or TV series in a list of a world or a movie series. */
export interface WorldItem {
  key: string;
  kind: 'movie' | 'show';
  id: number;
  title: string;
  date: string | null;
  image: TvImage;
  series: string;
  /** Place in the story, counted from the start of the world. */
  story: number;
  movie?: MovieBrief;
}

export const movieItem = (movie: MovieBrief, series: string, story: number): WorldItem => ({
  key: `m${movie.id}`,
  kind: 'movie',
  id: movie.id,
  title: movie.title,
  date: movie.date,
  image: moviePoster(movie.poster),
  series,
  story,
  movie,
});

/** Looks up everything in a world, in story order. */
export async function loadWorld(world: World): Promise<WorldItem[]> {
  const ids = <K extends 'movie' | 'show'>(kind: K) => world.story.flatMap((e) => (e[kind] === undefined ? [] : [e[kind]]));
  const [movies, shows] = await Promise.all([getMovies(ids('movie')), getCatalogShows(ids('show')).catch(() => [])]);
  return world.story.flatMap((e, story): WorldItem[] => {
    const movie = movies.find((m) => m.id === e.movie);
    if (movie) return [movieItem(movie, e.series, story)];
    const show = shows.find((s) => s.id === e.show);
    if (!show) return [];
    return [{ key: `s${show.id}`, kind: 'show', id: show.id, title: show.name, date: show.premiered, image: show.image, series: e.series, story }];
  });
}

/** Undated ones come last. */
const released = (a: WorldItem, b: WorldItem) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.story - b.story;
export const sortItems = (items: WorldItem[], order: 'release' | 'story') =>
  [...items].sort(order === 'story' ? (a, b) => a.story - b.story : released);

/** Whether story order says anything that release order doesn't. */
export const hasOwnStory = (items: WorldItem[]) => {
  const byRelease = sortItems(items, 'release');
  return sortItems(items, 'story').some((item, i) => item !== byRelease[i]);
};
