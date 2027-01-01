import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';

import { CollapsingBar, useCollapse } from '@/components/CollapsingBar';
import { MovieCard } from '@/components/MovieCard';
import { MovieError } from '@/components/MovieError';
import { Button, Chip, Dropdown, EmptyState, Loading, SectionHeader, Segmented } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { isReleased, listMovies, MOVIE_GENRES, searchMovies, type MovieBrief, type MovieSort } from '@/lib/movies';
import { useAsync } from '@/lib/useAsync';
import { uniqueBy } from '@/lib/utils';
import { WORLDS } from '@/lib/worlds';
import { useMovies, type SavedMovie } from '@/store/movies';

const SORTS: { value: MovieSort; label: string }[] = [
  { value: 'popular', label: 'Popular now' },
  { value: 'rating', label: 'Top rated' },
  { value: 'newest', label: 'Newest' },
  { value: 'upcoming', label: 'Coming soon' },
];

export default function MoviesScreen() {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [tab, setTab] = useState<'mine' | 'discover'>('mine');
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  const bar = (
    <>
      <Text role="heading" aria-level={1} style={styles.title}>
        Movies
      </Text>
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search movies"
          placeholderTextColor={colors.muted}
          style={styles.input}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} hitSlop={10} aria-label="Clear search">
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </Pressable>
        )}
      </View>
      {debounced ? (
        <View style={{ height: 12 }} />
      ) : (
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'mine', label: 'My movies' },
            { value: 'discover', label: 'Discover' },
          ]}
        />
      )}
    </>
  );
  return (
    <CollapsingBar bar={bar}>
      {debounced ? <Results query={debounced} /> : tab === 'mine' ? <MyMovies onDiscover={() => setTab('discover')} /> : <Discover />}
    </CollapsingBar>
  );
}

const SIDE = 16;
const GAP = 12;
function useGrid() {
  const space = useWindowDimensions().width - 2 * SIDE;
  const columns = Math.max(2, Math.floor((space + GAP) / (105 + GAP)));
  return { columns, card: Math.floor((space - (columns - 1) * GAP) / columns) };
}

function MyMovies({ onDiscover }: { onDiscover: () => void }) {
  const bar = useCollapse();
  const { movies } = useMovies();
  const watched = movies.filter((m) => m.watchedAt).sort((a, b) => b.watchedAt! - a.watchedAt!);
  const toWatch = movies.filter((m) => !m.watchedAt && isReleased(m));
  const coming = movies.filter((m) => !m.watchedAt && !isReleased(m)).sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999'));

  if (movies.length === 0)
    return (
      <EmptyState
        icon="film-outline"
        title="No movies yet"
        message="Search for a movie, or look around in Discover. Your shows stay on their own tab."
        action={<Button title="Discover movies" icon="compass-outline" onPress={onDiscover} />}
      />
    );
  return (
    <ScrollView {...bar.scroll} contentContainerStyle={{ paddingTop: bar.height, paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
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
        <MovieCard key={m.id} movie={m} width={card - Math.ceil(inset / columns)} />
      ))}
    </View>
  );
}

function Results({ query }: { query: string }) {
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

function Discover() {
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
  title: { color: colors.text, fontSize: 22, fontWeight: '800', paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginTop: 8,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    backgroundColor: colors.card,
  },
  input: { flex: 1, color: colors.text, fontSize: 16, paddingVertical: 12 },
  label: { color: colors.muted, fontSize: 13, fontWeight: '700', paddingHorizontal: 16, paddingTop: 12 },
  chips: { paddingHorizontal: 16, paddingTop: 8, gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, rowGap: 18, paddingHorizontal: SIDE },
  row: { paddingHorizontal: SIDE, gap: GAP, marginBottom: 18 },
});
