import { StyleSheet, View } from 'react-native';

import { useMovieMenu } from '@/components/MovieMenu';
import { SaveMovie } from '@/components/SaveMovie';
import { PosterCard } from '@/components/ui';
import { isReleased, moviePoster, movieYear, type MovieBrief } from '@/lib/movies';
import { formatDate } from '@/lib/utils';
import { useMovies } from '@/store/movies';

/** A movie's poster, with a check when it has been watched and otherwise a button to save it. Hold it down for the menu. */
export function MovieCard({
  movie,
  subtitle,
  width = 110,
  own = false,
}: {
  movie: Pick<MovieBrief, 'id' | 'title' | 'date' | 'poster'>;
  subtitle?: string;
  width?: number;
  /** On the user's own list, where everything is saved already. */
  own?: boolean;
}) {
  const openMenu = useMovieMenu();
  const { get } = useMovies();
  const watched = !!get(movie.id)?.watchedAt;
  const watching = !!get(movie.id)?.watchingAt;
  const date = movie.date && !isReleased(movie) ? formatDate(movie.date, { day: 'numeric', month: 'short', year: 'numeric' }) : movieYear(movie);
  return (
    <View style={{ width }}>
      <PosterCard
        href={`/movie/${movie.id}`}
        name={movie.title}
        titleLines={2}
        image={moviePoster(movie.poster)}
        subtitle={subtitle ?? date}
        width={width}
        mark={watched ? 'watched' : watching ? 'watching' : undefined}
        onLongPress={() => openMenu(movie)}
      />
      {!watched && !watching && !own && (
        // Next to the link rather than inside it, so saving doesn't open the movie.
        <View style={styles.corner} pointerEvents="box-none">
          <View style={styles.disc} />
          <SaveMovie movie={movie} size={17} style={styles.save} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  corner: { position: 'absolute', top: 0, right: 0, width: 42, height: 42 },
  disc: {
    position: 'absolute',
    top: 5,
    right: 5,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(10,17,46,0.8)',
    pointerEvents: 'none',
  },
  save: { width: 42, height: 42, alignItems: 'center', justifyContent: 'center' },
});
