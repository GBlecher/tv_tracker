import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { MovieCard } from '@/components/MovieCard';
import { Button, Dropdown, EmptyState, SectionHeader } from '@/components/ui';
import { colors } from '@/constants/theme';
import { isReleased } from '@/lib/movies';
import { GRID_GAP, GRID_SIDE, useGrid } from '@/lib/useGrid';
import { useMovies, type SavedMovie } from '@/store/movies';

/** The user's own movies. Finding new ones is on Discover. */
export default function MoviesScreen() {
  const { movies } = useMovies();
  const watched = movies.filter((m) => m.watchedAt).sort((a, b) => b.watchedAt! - a.watchedAt!);
  const toWatch = movies.filter((m) => !m.watchedAt && isReleased(m));
  const coming = movies.filter((m) => !m.watchedAt && !isReleased(m)).sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));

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
          <Dropdown title="Watched" count={watched.length} defaultOpen={toWatch.length + coming.length === 0}>
            <Grid movies={watched} inset={24} />
          </Dropdown>
        </View>
      )}
    </ScrollView>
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
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GRID_GAP, rowGap: 18, paddingHorizontal: GRID_SIDE },
});
