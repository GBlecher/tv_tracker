import Ionicons from '@expo/vector-icons/Ionicons';
import { Link, router, useLocalSearchParams } from 'expo-router';
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AllShows } from '@/components/AllShows';
import { CollapsingBar, useCollapse } from '@/components/CollapsingBar';
import { DiscoverFilterBar, NoMatches, useDiscoverFilters, type DiscoverFilterState } from '@/components/DiscoverFilters';
import { DiscoverMovies, MovieResults } from '@/components/DiscoverMovies';
import { PullToRefresh } from '@/components/PullToRefresh';
import { RowMenu } from '@/components/RowMenu';
import { ShowCard } from '@/components/ShowCard';
import { ShowRow } from '@/components/ShowRow';
import { SwitchView } from '@/components/SwitchView';
import { Chip, EmptyState, ErrorView, Loading, Poster, SectionHeader, Segmented } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { arrange, loadTaste, rankSources } from '@/lib/taste';
import { getSchedule, getWebSchedule, searchPeople, searchShows, type Episode, type ListShow, type Show } from '@/lib/tvmaze';
import { useAsync } from '@/lib/useAsync';
import { addDays, epDate, formatAirTime, formatDate, localDayKey, toISODate, uniqueBy } from '@/lib/utils';
import { useNotForMe } from '@/store/notForMe';
import { useTracker } from '@/store/tracker';

const PAST_DAYS = 3;
const FUTURE_DAYS = 10;

const isEnglish = (s?: Show) => !!s && s.language === 'English' && !!s.image;

async function loadDiscover() {
  const today = new Date();
  const dates = Array.from({ length: PAST_DAYS + FUTURE_DAYS + 1 }, (_, i) => toISODate(addDays(today, i - PAST_DAYS)));
  const todayKey = toISODate(today);
  const days = await Promise.all(
    dates.map(async (date) => {
      const [tv, web] = await Promise.allSettled([getSchedule(date, 'US'), getWebSchedule(date)]);
      return {
        date,
        tv: tv.status === 'fulfilled' ? tv.value : [],
        web: web.status === 'fulfilled' ? web.value : [],
      };
    })
  );
  const all = days.flatMap((d) => [...d.tv, ...d.web]).filter((e) => isEnglish(e.show));
  // "Today" is the user's local day, which can span two of TVmaze's (US-dated) schedule days.
  const airsToday = (e: Episode) => localDayKey(e) === todayKey;
  const todayTv = days.flatMap((d) => d.tv).filter(airsToday);
  const todayWeb = days.flatMap((d) => d.web).filter(airsToday);

  const trending = uniqueBy(
    days
      .filter((d) => d.date <= todayKey)
      .flatMap((d) => [...d.tv, ...d.web])
      .map((e) => e.show!)
      .filter(isEnglish),
    (s) => s.id
  )
    .sort((a, b) => b.weight - a.weight || (b.rating.average ?? 0) - (a.rating.average ?? 0));

  const premieres = uniqueBy(
    all.filter((e) => e.number === 1),
    (e) => `${e.show!.id}-${e.season}`
  ).sort((a, b) => (epDate(a)?.getTime() ?? 0) - (epDate(b)?.getTime() ?? 0));

  const nowMs = Date.now();
  const justPremiered = premieres.filter((e) => (epDate(e)?.getTime() ?? 0) <= nowMs).reverse();
  const comingSoon = premieres.filter((e) => (epDate(e)?.getTime() ?? 0) > nowMs);

  const tonight = uniqueBy(
    todayTv.filter((e) => isEnglish(e.show)),
    (e) => e.show!.id
  ).sort((a, b) => b.show!.weight - a.show!.weight);

  const streaming = uniqueBy(
    todayWeb.filter((e) => isEnglish(e.show)),
    (e) => e.show!.id
  ).sort((a, b) => b.show!.weight - a.show!.weight);

  return { trending, justPremiered, comingSoon, tonight, streaming };
}

const PAGES = ['you', 'all', 'movies'] as const;

export default function DiscoverScreen() {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const { show } = useLocalSearchParams<{ show?: string }>();
  const [kind, setKind] = useState<'tv' | 'movies'>('tv');
  const [tab, setTab] = useState<'you' | 'all'>('you');
  const filters = useDiscoverFilters();
  // The switch answers at once; the page may take a moment to build.
  const shown = useDeferredValue(kind === 'movies' ? 'movies' : tab);

  // The Movies tab opens this page on its movies.
  useEffect(() => {
    if (show !== 'movies') return;
    setKind('movies');
    router.setParams({ show: undefined });
  }, [show]);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  const bar = (
    <>
      <Text role="heading" aria-level={1} style={styles.title}>
        Discover
      </Text>
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={kind === 'tv' ? 'Search shows and people' : 'Search movies'}
          placeholderTextColor={colors.muted}
          style={styles.input}
          returnKeyType="search"
          autoCorrect={false}
          clearButtonMode="while-editing"
        />
        {query.length > 0 && (
          <Pressable onPress={() => setQuery('')} hitSlop={10}>
            <Ionicons name="close-circle" size={18} color={colors.muted} />
          </Pressable>
        )}
      </View>
      <Segmented
        value={kind}
        onChange={setKind}
        options={[
          { value: 'tv', label: 'TV series' },
          { value: 'movies', label: 'Movies' },
        ]}
      />
      {kind === 'tv' && !debounced && (
        <View style={styles.subTabs}>
          <Chip label="For you" active={tab === 'you'} onPress={() => setTab('you')} />
          <Chip label="All shows" active={tab === 'all'} onPress={() => setTab('all')} />
        </View>
      )}
    </>
  );
  const page =
    shown === 'movies' ? (
      debounced ? (
        <MovieResults query={debounced} />
      ) : (
        <DiscoverMovies />
      )
    ) : debounced ? (
      <SearchResults query={debounced} filters={filters} />
    ) : shown === 'you' ? (
      <ForYou filters={filters} />
    ) : (
      <AllShows />
    );
  return (
    <CollapsingBar bar={bar}>
      <SwitchView id={shown} order={PAGES}>
        {page}
      </SwitchView>
    </CollapsingBar>
  );
}

function SearchResults({ query, filters }: { query: string; filters: DiscoverFilterState }) {
  const bar = useCollapse();
  const { data, error, loading, reload } = useAsync(
    async () => {
      const [shows, people] = await Promise.all([searchShows(query), searchPeople(query).catch(() => [])]);
      return { shows, people };
    },
    [query]
  );

  if (loading && !data) return <Loading />;
  if (error) return <ErrorView error={error} onRetry={reload} />;
  if (!data || (data.shows.length === 0 && data.people.length === 0))
    return <EmptyState icon="search" title="No results" message={`Nothing found for “${query}”.`} />;

  const shows = data.shows.filter(filters.matches);

  return (
    <FlatList
      data={shows}
      keyExtractor={(s) => String(s.id)}
      keyboardShouldPersistTaps="handled"
      {...bar.scroll}
      contentContainerStyle={{ paddingTop: bar.height, paddingBottom: 32 }}
      ListHeaderComponent={
        data.people.length > 0 ? (
          <View>
            <SectionHeader title="People" />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
              {data.people.map((p) => (
                <Link key={p.id} href={`/person/${p.id}`} asChild>
                  <Pressable style={{ width: 84, alignItems: 'center' }}>
                    <Poster image={p.image} width={72} height={72} rounded={36} icon="person" />
                    <Text style={styles.personName} numberOfLines={2}>
                      {p.name}
                    </Text>
                  </Pressable>
                </Link>
              ))}
            </ScrollView>
            {data.shows.length > 0 && (
              <>
                <SectionHeader title="Shows" />
                <DiscoverFilterBar state={filters} shows={data.shows} />
              </>
            )}
          </View>
        ) : (
          <View>
            <SectionHeader title="Shows" />
            <DiscoverFilterBar state={filters} shows={data.shows} />
          </View>
        )
      }
      ListEmptyComponent={data.shows.length > 0 ? <NoMatches onClear={filters.clear} /> : undefined}
      renderItem={({ item }) => <ShowRow show={item} />}
    />
  );
}

function ForYou({ filters }: { filters: DiscoverFilterState }) {
  const { ready, isFollowing, shows: followed, watched, data: saved } = useTracker();
  const ids = useMemo(() => Object.keys(followed).map(Number), [followed]);
  const bar = useCollapse();
  const loaded = useRef(false);
  // Without the suggestions (offline, or no show list set up) the page still shows what's on.
  const { data, error, loading, reload } = useAsync(
    async () => {
      if (!ready) return undefined;
      const [onNow, taste] = await Promise.all([
        loadDiscover(),
        ids.length === 0
          ? null
          : loadTaste(rankSources(ids, Object.values(watched))).catch((e) => {
              // A failed refresh keeps the suggestions that are already there.
              if (loaded.current) throw e;
              return null;
            }),
      ]);
      loaded.current = !!taste;
      return { ...onNow, taste };
    },
    // Not on every change: adding a show shouldn't rebuild the page under the user's finger. They pull down for that.
    [ready]
  );
  const { matches } = filters;
  const { rejected, isRejected, muted } = useNotForMe();
  const removedIds = useMemo(() => Object.keys(saved.removed.shows).map(Number), [saved.removed.shows]);
  const personal = useMemo(() => {
    if (!data) return null;
    const mine = data.taste && arrange(data.taste, { rejected, muted, isFollowing, removedIds });
    const suits = (s: ListShow) => (mine ? mine.fits(s) : !isRejected(s.id));
    const fits = (e: Episode) => suits(e.show!);
    return {
      picked: mine?.picked ?? [],
      because: mine?.because ?? [],
      alternatives: mine?.alternatives ?? [],
      trending: data.trending.filter(suits),
      comingSoon: data.comingSoon.filter(fits),
      justPremiered: data.justPremiered.filter(fits),
      streaming: data.streaming.filter(fits),
      tonight: data.tonight.filter(fits),
    };
  }, [data, rejected, isRejected, muted, isFollowing, removedIds]);
  const shows = useMemo(() => {
    if (!personal) return [];
    const episodes = [...personal.comingSoon, ...personal.justPremiered, ...personal.streaming, ...personal.tonight];
    const suggested = [...personal.picked, ...personal.because.flatMap((b) => b.shows)];
    return uniqueBy<ListShow>([...suggested, ...personal.trending, ...episodes.map((e) => e.show!)], (s) => s.id);
  }, [personal]);

  if (error && !data) return <ErrorView error={error} onRetry={reload} />;
  if (!data || !personal) return <Loading label={loading ? 'Finding shows for you…' : undefined} />;

  const fits = (e: Episode) => matches(e.show);
  // Shows they just added have done their job as a suggestion.
  const isNew = (s: ListShow) => matches(s) && !isFollowing(s.id);
  const picked = personal.picked.filter(isNew);
  const because = personal.because.map((b) => ({ ...b, shows: b.shows.filter(isNew) })).filter((b) => b.shows.length > 0);
  // Their own shows are on the Shows tab; this row is for finding others.
  const trending = personal.trending.filter((s) => matches(s) && !(data.taste && isFollowing(s.id))).slice(0, 20);
  const comingSoon = personal.comingSoon.filter(fits);
  const justPremiered = personal.justPremiered.filter(fits);
  const streaming = personal.streaming.filter(fits);
  const tonight = personal.tonight.filter(fits);
  const nothing = [picked, because, trending, comingSoon, justPremiered, streaming, tonight].every((list) => list.length === 0);
  // Sections without a match are left out instead of each saying they're empty.
  const visible = (list: unknown[]) => list.length > 0 || (!filters.active && !data.taste);

  return (
    <PullToRefresh
      refreshing={loading}
      onRefresh={reload}
      topInset={bar.height}
      {...bar.scroll}
      contentContainerStyle={{ paddingTop: bar.height, paddingBottom: 32 }}
      keyboardShouldPersistTaps="handled">
      {error && <Text style={styles.failed}>Couldn&apos;t refresh. Check your connection and pull down again.</Text>}
      <DiscoverFilterBar state={filters} shows={shows} />
      {nothing && filters.active && <NoMatches onClear={filters.clear} />}
      {ids.length === 0 && (
        <Text style={[styles.muted, { paddingHorizontal: 16 }]}>Add the shows you watch and this page will suggest others like them.</Text>
      )}
      {!nothing && <Text style={styles.tip}>Tip: hold down a show to add it, hide it or watch its trailer.</Text>}
      {picked.length > 0 && (
        <Rail title="Picked for you">
          {picked.map((s) => (
            <ShowCard key={s.id} show={s} />
          ))}
        </Rail>
      )}
      {because.map((b) => (
        <Rail
          key={b.id}
          title={`Because you watch ${b.name}`}
          right={<RowMenu source={b} alternatives={personal.alternatives} />}>
          {b.shows.map((s) => (
            <ShowCard key={s.id} show={s} />
          ))}
        </Rail>
      ))}
      {visible(trending) && (
        <Rail title="Trending now" empty="Nothing trending right now.">
          {trending.map((s) => (
            <ShowCard key={s.id} show={s} />
          ))}
        </Rail>
      )}

      {visible(comingSoon) && (
        <Rail title="Coming soon" empty="No premieres scheduled in the next few days.">
          {comingSoon.map((e) => (
            <PremiereCard key={e.id} episode={e} />
          ))}
        </Rail>
      )}

      {visible(justPremiered) && (
        <Rail title="Just premiered" empty="No recent premieres.">
          {justPremiered.map((e) => (
            <PremiereCard key={e.id} episode={e} />
          ))}
        </Rail>
      )}

      {visible(streaming) && (
        <Rail title="Streaming today" empty="Nothing new on streaming today.">
          {streaming.map((e) => (
            <ShowCard key={e.id} show={e.show!} subtitle={`S${e.season}E${e.number}`} />
          ))}
        </Rail>
      )}

      {visible(tonight) && <SectionHeader title="On TV tonight" />}
      {tonight.length === 0 && visible(tonight) && <Text style={[styles.muted, { paddingHorizontal: 16 }]}>Nothing scheduled.</Text>}
      {tonight.slice(0, 25).map((e) => (
        <ShowRow
          key={e.id}
          show={e.show!}
          meta={`${formatAirTime(e) || 'Today'} · S${e.season}E${e.number}${e.name ? ` · ${e.name}` : ''}`}
        />
      ))}
    </PullToRefresh>
  );
}

function Rail({
  title,
  empty,
  right,
  children,
}: {
  title: string;
  empty?: string;
  right?: React.ReactNode;
  children: React.ReactNode[];
}) {
  return (
    <View>
      <SectionHeader title={title} right={right} />
      {children.length === 0 ? (
        <Text style={[styles.muted, { paddingHorizontal: 16 }]}>{empty}</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hList}>
          {children}
        </ScrollView>
      )}
    </View>
  );
}

function PremiereCard({ episode: e }: { episode: Episode }) {
  const label = e.season === 1 ? 'Series premiere' : `Season ${e.season}`;
  const date = useMemo(
    () => formatDate(e.airstamp ?? e.airdate, { weekday: 'short', month: 'short', day: 'numeric' }),
    [e.airstamp, e.airdate]
  );
  return (
    <View>
      <ShowCard show={e.show!} subtitle={`${label} · ${date}`} />
      {e.season === 1 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>NEW</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  subTabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 10 },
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
  hList: { paddingHorizontal: 16, gap: 12 },
  personName: { color: colors.text, fontSize: 12, textAlign: 'center', marginTop: 6 },
  muted: { color: colors.muted },
  failed: { color: colors.danger, fontSize: 14, paddingHorizontal: 16, paddingTop: 10 },
  tip: { color: colors.muted, fontSize: 13, fontStyle: 'italic', paddingHorizontal: 16 },
  badge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: colors.accent,
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: { color: colors.onAccent, fontWeight: '900', fontSize: 10 },
});
