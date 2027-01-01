import { Link, router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { MovieCard } from '@/components/MovieCard';
import { useMovieActions, useMovieMenu } from '@/components/MovieMenu';
import { Button, Dropdown, EmptyState, holdable, Poster, SectionHeader, WatchToggle } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { isReleased, moviePoster, movieYear } from '@/lib/movies';
import { GRID_GAP, GRID_SIDE, useGrid } from '@/lib/useGrid';
import { useMovies, type SavedMovie } from '@/store/movies';

/** The user's own movies. Finding new ones is on Discover. */
export default function MoviesScreen() {
  const { movies } = useMovies();
  const watched = movies.filter((m) => m.watchedAt).sort((a, b) => b.watchedAt! - a.watchedAt!);
  const current = movies.filter((m) => m.watchingAt && !m.watchedAt).sort((a, b) => b.watchingAt! - a.watchingAt!);
  const toWatch = movies.filter((m) => !m.watchedAt && !m.watchingAt && isReleased(m));
  const coming = movies.filter((m) => !m.watchedAt && !m.watchingAt && !isReleased(m)).sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));

  if (movies.length === 0)
    return (
      <View style={styles.screen}>
        <EmptyState
          icon="film-outline"
          title="No movies yet"
          message="Movies you save to watch later or mark as watched appear here."
          action={<Button title="Discover movies" icon="compass-outline" onPress={() => router.navigate('/discover?show=movies')} />}
        />
      </View>
    );
  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 32 }}>
      {current.length > 0 && (
        <>
          <SectionHeader title="Continue watching" />
          {current.map((m) => (
            <CurrentMovie key={m.id} movie={m} />
          ))}
        </>
      )}
      {toWatch.length > 0 && (
        <>
          <SectionHeader title="To watch" />
          <Grid movies={toWatch} />
        </>
      )}
      {coming.length > 0 && (
        <>
          <SectionHeader title="Coming out" />
          <Grid movies={coming} />
        </>
      )}
      {watched.length > 0 && (
        <View style={{ marginTop: 24, marginHorizontal: 16 }}>
          <Dropdown title="Watched" count={watched.length} defaultOpen={current.length + toWatch.length + coming.length === 0}>
            <Grid movies={watched} inset={24} />
          </Dropdown>
        </View>
      )}
    </ScrollView>
  );
}

function CurrentMovie({ movie }: { movie: SavedMovie }) {
  const openMenu = useMovieMenu();
  const { setWatched } = useMovieActions();
  return (
    <View style={styles.row}>
      <Link href={`/movie/${movie.id}`} asChild>
        <Pressable onLongPress={() => openMenu(movie)} style={StyleSheet.flatten([styles.info, holdable])}>
          <Poster image={moviePoster(movie.poster)} width={56} icon="film-outline" />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.title} numberOfLines={2}>
              {movie.title}
            </Text>
            <Text style={styles.meta}>
              <Text style={{ color: colors.accent }}>Still watching</Text>
              {movieYear(movie) ? ` · ${movieYear(movie)}` : ''}
            </Text>
          </View>
        </Pressable>
      </Link>
      <WatchToggle watched={false} watching size={38} onPress={() => setWatched(movie, true)} />
    </View>
  );
}

function Grid({ movies, inset = 0 }: { movies: SavedMovie[]; inset?: number }) {
  const { columns, card } = useGrid();
  return (
    <View style={[styles.grid, inset > 0 && { paddingHorizontal: 0 }]}>
      {movies.map((m) => (
        <MovieCard key={m.id} movie={m} own width={card - Math.ceil(inset / columns)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
  },
  info: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: colors.text, fontWeight: '800', fontSize: 16 },
  meta: { color: colors.muted, fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP, rowGap: 18, paddingHorizontal: GRID_SIDE },
});
