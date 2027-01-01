import Ionicons from '@expo/vector-icons/Ionicons';
import { Link } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { AllShows } from '@/components/AllShows';
import { DiscoverFilterBar, NoMatches, useDiscoverFilters, type DiscoverFilterState } from '@/components/DiscoverFilters';
import { ServiceBadges } from '@/components/services';
import { ShowRow } from '@/components/ShowRow';
import { EmptyState, ErrorView, Loading, Poster, PosterCard, SectionHeader, Segmented } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { servicesOf } from '@/lib/services';
import { loadTaste } from '@/lib/taste';
import { getSchedule, getWebSchedule, searchPeople, searchShows, type Episode, type ListShow, type Show } from '@/lib/tvmaze';
import { useAsync } from '@/lib/useAsync';
import { addDays, epDate, formatAirTime, formatDate, localDayKey, toISODate, uniqueBy, yearRange } from '@/lib/utils';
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

export default function DiscoverScreen() {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [tab, setTab] = useState<'you' | 'all'>('you');
  const filters = useDiscoverFilters();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <View style={styles.searchBox}>
        <Ionicons name="search" size={18} color={colors.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search shows and people"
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
      {debounced ? (
        <SearchResults query={debounced} filters={filters} />
      ) : (
        <>
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: 'you', label: 'For you' },
              { value: 'all', label: 'All shows' },
            ]}
          />
          {tab === 'you' ? <ForYou filters={filters} /> : <AllShows />}
        </>
      )}
    </View>
  );
}

function SearchResults({ query, filters }: { query: string; filters: DiscoverFilterState }) {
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
      contentContainerStyle={{ paddingBottom: 32 }}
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

/** The followed shows, last watched first, then last added. */
function useFollowedIds() {
  const { shows, watched } = useTracker();
  return useMemo(() => {
    const last = new Map<number, number>();
    for (const { showId, at } of Object.values(watched)) last.set(showId, Math.max(last.get(showId) ?? 0, at));
    return Object.values(shows)
      .sort((a, b) => (last.get(b.id) ?? 0) - (last.get(a.id) ?? 0) || b.addedAt - a.addedAt)
      .map((s) => s.id);
  }, [shows, watched]);
}

function ForYou({ filters }: { filters: DiscoverFilterState }) {
  const { ready, isFollowing } = useTracker();
  const ids = useFollowedIds();
  // Without the suggestions (offline, or no show list set up) the page still shows what's on.
  const { data, error, loading, reload } = useAsync(
    async () => {
      if (!ready) return undefined;
      const [onNow, taste] = await Promise.all([loadDiscover(), ids.length > 0 ? loadTaste(ids).catch(() => null) : null]);
      return { ...onNow, taste };
    },
    // Not on every change: adding a show shouldn't rebuild the page under the user's finger.
    [ready]
  );
  const { matches } = filters;
  const personal = useMemo(() => {
    if (!data) return null;
    const { taste } = data;
    const fits = (e: Episode) => !taste || taste.fits(e.show!);
    return {
      picked: taste?.picked ?? [],
      because: taste?.because ?? [],
      trending: data.trending.filter((s) => !taste || taste.fits(s)),
      comingSoon: data.comingSoon.filter(fits),
      justPremiered: data.justPremiered.filter(fits),
      streaming: data.streaming.filter(fits),
      tonight: data.tonight.filter(fits),
    };
  }, [data]);
  const shows = useMemo(() => {
    if (!personal) return [];
    const episodes = [...personal.comingSoon, ...personal.justPremiered, ...personal.streaming, ...personal.tonight];
    const suggested = [...personal.picked, ...personal.because.flatMap((b) => b.shows)];
    return uniqueBy<ListShow>([...suggested, ...personal.trending, ...episodes.map((e) => e.show!)], (s) => s.id);
  }, [personal]);

  if (error) return <ErrorView error={error} onRetry={reload} />;
  if (!data || !personal) return <Loading label={loading ? 'Finding shows for you…' : undefined} />;

  const fits = (e: Episode) => matches(e.show);
  const picked = personal.picked.filter(matches);
  const because = personal.because.map((b) => ({ ...b, shows: b.shows.filter(matches) })).filter((b) => b.shows.length > 0);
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
    <ScrollView contentContainerStyle={{ paddingBottom: 32 }} keyboardShouldPersistTaps="handled">
      <DiscoverFilterBar state={filters} shows={shows} />
      {nothing && filters.active && <NoMatches onClear={filters.clear} />}
      {ids.length === 0 && (
        <Text style={[styles.muted, { paddingHorizontal: 16 }]}>Add the shows you watch and this page will suggest others like them.</Text>
      )}
      {picked.length > 0 && (
        <Rail title="Picked for you">
          {picked.map((s) => (
            <SuggestionCard key={s.id} show={s} />
          ))}
        </Rail>
      )}
      {because.map((b) => (
        <Rail key={b.name} title={`Because you watch ${b.name}`}>
          {b.shows.map((s) => (
            <SuggestionCard key={s.id} show={s} />
          ))}
        </Rail>
      ))}
      {visible(trending) && (
        <Rail title="Trending now" empty="Nothing trending right now.">
          {trending.map((s) => (
            <PosterCard key={s.id} id={s.id} name={s.name} image={s.image} footer={<ServiceBadges services={servicesOf(s)} />} />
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
            <PosterCard
              key={e.id}
              id={e.show!.id}
              name={e.show!.name}
              image={e.show!.image}
              subtitle={`S${e.season}E${e.number}`}
              footer={<ServiceBadges services={servicesOf(e.show)} />}
            />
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
    </ScrollView>
  );
}

function SuggestionCard({ show }: { show: ListShow }) {
  return (
    <PosterCard
      id={show.id}
      name={show.name}
      titleLines={2}
      image={show.image}
      subtitle={yearRange(show)}
      footer={<ServiceBadges services={servicesOf(show)} />}
    />
  );
}

function Rail({ title, empty, children }: { title: string; empty?: string; children: React.ReactNode[] }) {
  return (
    <View>
      <SectionHeader title={title} />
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
      <PosterCard id={e.show!.id} name={e.show!.name} image={e.show!.image} subtitle={`${label} · ${date}`} footer={<ServiceBadges services={servicesOf(e.show)} />} />
      {e.season === 1 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>NEW</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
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
