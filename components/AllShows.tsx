import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { useCollapse } from '@/components/CollapsingBar';
import { DiscoverFilterBar, NoMatches, RELEASED, useDiscoverFilters } from '@/components/DiscoverFilters';
import { ShowCard } from '@/components/ShowCard';
import { Button, Chip, ErrorView, Loading } from '@/components/ui';
import { colors } from '@/constants/theme';
import { browseShows, PAGE_SIZE, type CatalogQuery, type CatalogSort } from '@/lib/catalog';
import type { ListShow } from '@/lib/tvmaze';
import { formatDate, uniqueBy } from '@/lib/utils';
import { useNotForMe } from '@/store/notForMe';
import { useServices } from '@/store/services';
import { useTracker } from '@/store/tracker';

const SORTS: { value: CatalogSort; label: string }[] = [
  { value: 'popular', label: 'Most popular' },
  { value: 'rating', label: 'Top rated' },
  { value: 'newest', label: 'Newest' },
  { value: 'upcoming', label: 'Not out yet' },
  { value: 'name', label: 'A–Z' },
];

/** TVmaze's categories, most used first. */
const CATEGORIES = [
  'Drama', 'Comedy', 'Crime', 'Action', 'Thriller', 'Mystery', 'Romance', 'Family', 'Adventure', 'Science-Fiction', 'Fantasy',
  'Horror', 'Supernatural', 'Medical', 'Legal', 'Espionage', 'War', 'History', 'Western', 'Music', 'Sports', 'Anime', 'Children',
  'Nature', 'Travel', 'Food', 'DIY',
];

const SIDE = 16;
const GAP = 12;
const MIN_CARD = 105;

/** What matters most for the chosen order, in place of the years. */
function subtitleFor(show: ListShow, sort: CatalogSort) {
  if (sort === 'rating' && show.rating.average != null) return `★ ${show.rating.average.toFixed(1)}`;
  if (sort === 'upcoming' && show.premiered) return formatDate(show.premiered, { day: 'numeric', month: 'short', year: 'numeric' });
  return undefined;
}

interface Pages {
  key: string;
  shows: ListShow[];
  total: number | null;
  next: number;
  done: boolean;
  error: Error | null;
}
const nothingYet = (key: string): Pages => ({ key, shows: [], total: null, next: 0, done: false, error: null });

/** Loads the list a page at a time and starts over when the query changes. */
function useShowPages(query: CatalogQuery) {
  const key = JSON.stringify(query);
  const [state, setState] = useState<Pages>(() => nothingYet(key));
  const pages = state.key === key ? state : nothingYet(key);
  const loading = useRef<string | null>(null);

  const load = useCallback(
    async (page: number) => {
      const request = `${key}#${page}`;
      if (loading.current === request) return;
      loading.current = request;
      try {
        const { shows, total } = await browseShows(JSON.parse(key) as CatalogQuery, page);
        if (loading.current !== request) return;
        setState((old) => {
          const before = old.key === key && page > 0 ? old : nothingYet(key);
          return {
            key,
            shows: uniqueBy([...before.shows, ...shows], (s) => s.id),
            total: total ?? before.total,
            next: page + 1,
            done: shows.length < PAGE_SIZE,
            error: null,
          };
        });
      } catch (e) {
        if (loading.current === request) setState((old) => ({ ...(old.key === key ? old : nothingYet(key)), error: e as Error }));
      } finally {
        if (loading.current === request) loading.current = null;
      }
    },
    [key]
  );

  useEffect(() => {
    load(0);
  }, [load]);

  const more = () => {
    if (pages.next > 0 && !pages.done && !pages.error) load(pages.next);
  };
  return { ...pages, more, retry: () => load(pages.next) };
}

/** Every show there is, to scroll through, sort and filter. */
export function AllShows() {
  const filters = useDiscoverFilters({ everyShow: true });
  const { mine } = useServices();
  const { shows: followed } = useTracker();
  const [sort, setSort] = useState<CatalogSort>('popular');
  const f = filters.filters;
  const service = filters.service.filter;
  // Fixed while browsing, so a show that is added stays in place instead of making the list jump.
  const [followedAtStart] = useState(() => Object.keys(followed).map(Number));

  const pages = useShowPages({
    sort,
    genres: f.categories,
    type: f.type,
    minRating: f.minRating,
    status: f.status,
    years: RELEASED.find((r) => r.label === f.released)?.years ?? null,
    language: f.language,
    services: service.kind === 'all' ? null : service.kind === 'mine' ? mine : [service.name],
    hideIds: f.hideMine ? followedAtStart : [],
  });

  const { isRejected } = useNotForMe();
  const bar = useCollapse();
  const { show: showBar } = bar;
  const first = pages.next === 0;
  const space = useWindowDimensions().width - 2 * SIDE;
  const columns = Math.max(2, Math.floor((space + GAP) / (MIN_CARD + GAP)));
  const card = Math.floor((space - (columns - 1) * GAP) / columns);
  // The new list starts at the top.
  useEffect(showBar, [columns, showBar]);

  return (
    <FlatList
      // A list can't change its number of columns, so turning the phone starts a new one.
      key={columns}
      numColumns={columns}
      columnWrapperStyle={styles.row}
      data={pages.shows.filter((s) => !isRejected(s.id))}
      keyExtractor={(s) => String(s.id)}
      keyboardShouldPersistTaps="handled"
      {...bar.scroll}
      contentContainerStyle={{ paddingTop: bar.height, paddingBottom: 32 }}
      onEndReached={pages.more}
      onEndReachedThreshold={1.5}
      ListHeaderComponent={
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sorts}>
            {SORTS.map((s) => (
              <Chip key={s.value} label={s.label} active={sort === s.value} onPress={() => setSort(s.value)} />
            ))}
          </ScrollView>
          <DiscoverFilterBar state={filters} categories={CATEGORIES} />
          {pages.total != null && pages.total > 0 && (
            <Text style={styles.count}>
              {pages.total.toLocaleString()} {pages.total === 1 ? 'show' : 'shows'}
              {f.hideMine && followedAtStart.length > 0 ? ' · yours are hidden' : ''}
            </Text>
          )}
        </View>
      }
      ListEmptyComponent={
        pages.error ? (
          <ErrorView error={pages.error} onRetry={pages.retry} />
        ) : first ? (
          <Loading label="Loading shows…" />
        ) : (
          <NoMatches onClear={filters.clear} />
        )
      }
      ListFooterComponent={
        pages.shows.length === 0 ? undefined : pages.error ? (
          <Button title="Load more" icon="refresh" variant="secondary" onPress={pages.retry} style={{ margin: 16 }} />
        ) : pages.done ? undefined : (
          <ActivityIndicator color={colors.accent} style={{ margin: 20 }} />
        )
      }
      renderItem={({ item }) => <ShowCard show={item} subtitle={subtitleFor(item, sort)} width={card} />}
    />
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: SIDE, gap: GAP, marginBottom: 18 },
  sorts: { paddingHorizontal: 16, paddingTop: 12, gap: 8 },
  count: { color: colors.muted, fontSize: 13, paddingHorizontal: 16, paddingBottom: 10 },
});
