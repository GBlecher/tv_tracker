import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useCollapse } from '@/components/CollapsingBar';
import { MovieCard } from '@/components/MovieCard';
import { MovieError } from '@/components/MovieError';
import { Button, Chip, EmptyState, Loading } from '@/components/ui';
import { colors } from '@/constants/theme';
import { listMovies, MOVIE_GENRES, searchMovies, type MovieBrief, type MovieSort } from '@/lib/movies';
import { useAsync } from '@/lib/useAsync';
import { GRID_GAP, GRID_SIDE, useGrid } from '@/lib/useGrid';
import { uniqueBy } from '@/lib/utils';
import { WORLDS } from '@/lib/worlds';

const SORTS: { value: MovieSort; label: string }[] = [
  { value: 'popular', label: 'Popular now' },
  { value: 'rating', label: 'Top rated' },
  { value: 'newest', label: 'Newest' },
  { value: 'upcoming', label: 'Coming soon' },
];

/** Movies found by title. */
export function MovieResults({ query }: { query: string }) {
  const bar = useCollapse();
  const { columns, card } = useGrid();
  const { data, error, loading, reload } = useAsync(() => searchMovies(query), [query]);
  if (loading && !data) return <Loading />;
  if (error) return <MovieError error={error} onRetry={reload} />;
  if (!data || data.length === 0) return <EmptyState icon="search" title="No results" message={`No movie found for “${query}”.`} />;
  return (
    <FlatList
      key={columns}
      {...bar.scroll}
      numColumns={columns}
      columnWrapperStyle={styles.row}
      data={data}
      keyExtractor={(m) => String(m.id)}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingTop: bar.height, paddingBottom: 32 }}
      renderItem={({ item }) => <MovieCard movie={item} width={card} />}
    />
  );
}

interface Pages {
  key: string;
  movies: MovieBrief[];
  next: number;
  done: boolean;
  error: Error | null;
}

/** Worlds to watch in order, and every movie by popularity, rating, date and genre. */
export function DiscoverMovies() {
  const bar = useCollapse();
  const { columns, card } = useGrid();
  const [sort, setSort] = useState<MovieSort>('popular');
  const [genre, setGenre] = useState<number | null>(null);
  const key = `${sort}|${genre}`;
  const [state, setState] = useState<Pages>({ key, movies: [], next: 1, done: false, error: null });
  const pages = state.key === key ? state : { key, movies: [], next: 1, done: false, error: null };
  const loading = useRef<string | null>(null);

  const load = useCallback(
    async (page: number) => {
      const request = `${key}#${page}`;
      if (loading.current === request) return;
      loading.current = request;
      try {
        const found = await listMovies(sort, genre, page);
        if (loading.current !== request) return;
        setState((old) => ({
          key,
          movies: uniqueBy([...(old.key === key && page > 1 ? old.movies : []), ...found.movies], (m) => m.id),
          next: page + 1,
          done: page >= found.pages,
          error: null,
        }));
      } catch (e) {
        if (loading.current === request)
          setState((old) => ({ ...(old.key === key ? old : { key, movies: [], next: 1, done: false }), error: e as Error }));
      } finally {
        if (loading.current === request) loading.current = null;
      }
    },
    [key, sort, genre]
  );
  useEffect(() => {
    load(1);
  }, [load]);

  return (
    <FlatList
      key={columns}
      {...bar.scroll}
      numColumns={columns}
      columnWrapperStyle={styles.row}
      data={pages.movies}
      keyExtractor={(m) => String(m.id)}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={{ paddingTop: bar.height, paddingBottom: 32 }}
      onEndReached={() => pages.next > 1 && !pages.done && !pages.error && load(pages.next)}
      onEndReachedThreshold={1.5}
      ListHeaderComponent={
        <View style={{ marginBottom: 14 }}>
          <Text style={styles.label}>Worlds to watch in order</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {WORLDS.map((w) => (
              <Chip key={w.key} label={w.name} onPress={() => router.push(`/world/${w.key}`)} />
            ))}
          </ScrollView>
          <Text style={styles.label}>All movies</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {SORTS.map((s) => (
              <Chip key={s.value} label={s.label} active={sort === s.value} onPress={() => setSort(s.value)} />
            ))}
          </ScrollView>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {MOVIE_GENRES.map((g) => (
              <Chip key={g.id} label={g.name} active={genre === g.id} onPress={() => setGenre(genre === g.id ? null : g.id)} />
            ))}
          </ScrollView>
        </View>
      }
      ListEmptyComponent={
        pages.error ? <MovieError error={pages.error} onRetry={() => load(1)} /> : pages.next === 1 ? <Loading label="Loading movies…" /> : undefined
      }
      ListFooterComponent={
        pages.movies.length === 0 ? undefined : pages.error ? (
          <Button title="Load more" icon="refresh" variant="secondary" onPress={() => load(pages.next)} style={{ margin: 16 }} />
        ) : pages.done ? undefined : (
          <ActivityIndicator color={colors.accent} style={{ margin: 20 }} />
        )
      }
      renderItem={({ item }) => (
        <MovieCard movie={item} width={card} subtitle={sort === 'rating' && item.rating != null ? `★ ${item.rating.toFixed(1)}` : undefined} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  label: { color: colors.muted, fontSize: 13, fontWeight: '700', paddingHorizontal: 16, paddingTop: 12 },
  chips: { paddingHorizontal: 16, paddingTop: 8, gap: 8 },
  row: { paddingHorizontal: GRID_SIDE, gap: GRID_GAP, marginBottom: 18 },
});
