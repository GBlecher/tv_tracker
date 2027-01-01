import { useMovieMenu } from '@/components/MovieMenu';
import { PosterCard } from '@/components/ui';
import { isReleased, moviePoster, movieYear, type MovieBrief } from '@/lib/movies';
import { formatDate } from '@/lib/utils';
import { useMovies } from '@/store/movies';

/** A movie's poster, with a check when it has been watched. Hold it down for the menu. */
export function MovieCard({
  movie,
  subtitle,
  width,
}: {
  movie: Pick<MovieBrief, 'id' | 'title' | 'date' | 'poster'>;
  subtitle?: string;
  width?: number;
}) {
  const openMenu = useMovieMenu();
  const { get } = useMovies();
  const saved = get(movie.id);
  const date = movie.date && !isReleased(movie) ? formatDate(movie.date, { day: 'numeric', month: 'short', year: 'numeric' }) : movieYear(movie);
  return (
    <PosterCard
      href={`/movie/${movie.id}`}
      name={movie.title}
      titleLines={2}
      image={moviePoster(movie.poster)}
      subtitle={subtitle ?? date}
      width={width}
      mark={saved ? (saved.watchedAt ? 'watched' : 'listed') : undefined}
      onLongPress={() => openMenu(movie)}
    />
  );
}
