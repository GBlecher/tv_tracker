import { Link, router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CrossoverTag, WatchFirst } from '@/components/Crossover';
import { useStillWatching } from '@/components/StillWatching';
import { ServiceBadges, ServiceFilterBar, useServiceFilter } from '@/components/services';
import { Button, EmptyState, ErrorView, Loading, Poster, ProgressBar, SectionHeader, WatchToggle } from '@/components/ui';
import { useMarkNow } from '@/components/WatchPrompt';
import { colors, radius } from '@/constants/theme';
import { getCrossovers, watchFirst } from '@/lib/crossovers';
import { useAsync } from '@/lib/useAsync';
import { useMyShows, type ShowProgress } from '@/lib/useMyShows';
import { epCode, epDate, formatDate, localDayKey } from '@/lib/utils';
import { useTracker } from '@/store/tracker';

/** Days an episode can be out, with nothing watched, before a show counts as not watched in a while. */
const STALE_DAYS = 30;
/** The same goes after this many releases since the last watch. Episodes out on one day are one release. */
const STALE_RELEASES = 5;

/** Only shows with something to watch can be stale; waiting for new episodes never counts. */
function isStale(p: ShowProgress) {
  if (!p.next) return false;
  const waitingSince = Math.max(p.lastWatchedAt, epDate(p.next)?.getTime() ?? 0);
  if (Date.now() - waitingSince >= STALE_DAYS * 24 * 60 * 60 * 1000) return true;
  // Episodes that were already out at the last watch don't count, so catching up on an old show is fine.
  const missed = p.aired.slice(p.aired.indexOf(p.next)).filter((e) => (epDate(e)?.getTime() ?? 0) > p.lastWatchedAt);
  return new Set(missed.map((e) => localDayKey(e))).size >= STALE_RELEASES;
}

export default function ShowsScreen() {
  const { stats, ready, watching } = useTracker();
  const { progress, loading, refreshing, error, reload } = useMyShows();
  const { matches, ...filterBar } = useServiceFilter();

  const groups = useMemo(() => {
    const current: ShowProgress[] = [];
    const watchNext: ShowProgress[] = [];
    const stale: ShowProgress[] = [];
    const notStarted: ShowProgress[] = [];
    const comingUp: ShowProgress[] = [];
    const notAnnounced: ShowProgress[] = [];
    const finished: ShowProgress[] = [];
    for (const p of progress) {
      if (p.current) current.push(p);
      else if (p.next && p.watchedCount > 0) (isStale(p) ? stale : watchNext).push(p);
      else if (p.next) notStarted.push(p);
      else if (p.finished) finished.push(p);
      else if (p.upcoming) comingUp.push(p);
      else notAnnounced.push(p);
    }
    current.sort((a, b) => watching[b.current!.id] - watching[a.current!.id]);
    watchNext.sort((a, b) => b.lastWatchedAt - a.lastWatchedAt);
    stale.sort((a, b) => b.lastWatchedAt - a.lastWatchedAt);
    notStarted.sort((a, b) => b.show.addedAt - a.show.addedAt);
    comingUp.sort((a, b) => (a.upcoming?.airstamp ?? '9').localeCompare(b.upcoming?.airstamp ?? '9'));
    notAnnounced.sort((a, b) => b.lastWatchedAt - a.lastWatchedAt);
    finished.sort((a, b) => b.lastWatchedAt - a.lastWatchedAt);
    return { current, watchNext, stale, notStarted, comingUp, notAnnounced, finished };
  }, [progress, watching]);

  const current = groups.current.filter((p) => matches(p.services));
  const watchNext = groups.watchNext.filter((p) => matches(p.services));
  const stale = groups.stale.filter((p) => matches(p.services));
  const notStarted = groups.notStarted.filter((p) => matches(p.services));
  // Everything the user is caught up on, by whether more is coming.
  const caughtUp = [
    { title: 'Coming up', shows: groups.comingUp },
    { title: 'Not announced yet', shows: groups.notAnnounced },
    { title: 'Finished', shows: groups.finished },
  ]
    .map((g) => ({ ...g, shows: g.shows.filter((p) => matches(p.services)) }))
    .filter((g) => g.shows.length > 0);

  if (!ready || loading) return <Loading />;
  if (error) return <ErrorView error={error} onRetry={reload} />;

  if (stats.shows === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <EmptyState
          icon="tv-outline"
          title="Your watch list is empty"
          message="Find shows you love and track every episode you watch."
          action={<Button title="Discover shows" icon="compass" onPress={() => router.navigate('/discover')} />}
        />
      </View>
    );
  }

  return (
    <ScrollView
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={{ paddingBottom: 32 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} tintColor={colors.accent} />}>
      <ServiceFilterBar {...filterBar} />
      {current.length + watchNext.length + stale.length + notStarted.length + caughtUp.length === 0 && (
        <EmptyState icon="funnel-outline" title="No matching shows" message="None of your shows are on the selected services." />
      )}
      {current.length > 0 && (
        <>
          <SectionHeader title="Continue watching" />
          {current.map((p) => (
            <WatchNextCard key={p.show.id} progress={p} />
          ))}
        </>
      )}

      {watchNext.length > 0 && (
        <>
          <SectionHeader title="Watch next" />
          {watchNext.map((p) => (
            <WatchNextCard key={p.show.id} progress={p} />
          ))}
        </>
      )}

      {stale.length > 0 && (
        <>
          <SectionHeader title="Not watched in a while" />
          {stale.map((p) => (
            <WatchNextCard key={p.show.id} progress={p} />
          ))}
        </>
      )}

      {notStarted.length > 0 && (
        <>
          <SectionHeader title="Not started yet" />
          {notStarted.map((p) => (
            <WatchNextCard key={p.show.id} progress={p} />
          ))}
        </>
      )}

      {caughtUp.map((g) => (
        <View key={g.title}>
          <SectionHeader title={g.title} />
          {g.shows.map((p) => (
            <CaughtUpCard key={p.show.id} progress={p} />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

function caughtUpText(p: ShowProgress) {
  if (p.finished) return `Series ended · all ${p.aired.length} episodes watched`;
  if (p.upcoming) {
    const date = p.upcoming.airstamp ?? p.upcoming.airdate;
    return `${epCode(p.upcoming)} airs ${formatDate(date, { weekday: 'short', month: 'short', day: 'numeric' })}`;
  }
  return p.aired.length === 0 ? 'No episodes yet' : 'All caught up · no new episodes listed';
}

function CaughtUpCard({ progress: p }: { progress: ShowProgress }) {
  const { isWatched } = useTracker();
  const last = p.aired[p.aired.length - 1];
  const { data: crossovers } = useAsync(async () => (last ? getCrossovers(p.show.id, [last]) : {}), [last?.id]);
  return (
    <View style={[styles.card, styles.stacked]}>
      <Link href={`/show/${p.show.id}`} asChild>
        <Pressable style={styles.row}>
          <Poster image={p.show.image} width={56} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.showName}>{p.show.name}</Text>
            <Text style={styles.muted}>{caughtUpText(p)}</Text>
            <ServiceBadges services={p.services} />
          </View>
        </Pressable>
      </Link>
      {crossovers && (
        <WatchFirst title="The crossover continues in" parts={watchFirst(undefined, last, crossovers, isWatched)} />
      )}
    </View>
  );
}

function WatchNextCard({ progress: p }: { progress: ShowProgress }) {
  const markNow = useMarkNow();
  const { hold } = useStillWatching();
  const { isWatched } = useTracker();
  const next = p.current ?? p.next!;
  const left = p.aired.length - p.watchedCount;
  const previous = p.episodes[p.episodes.indexOf(next) - 1];
  const { data: crossovers } = useAsync(
    () => getCrossovers(p.show.id, previous ? [previous, next] : [next]),
    [next.id, previous?.id]
  );
  const first = crossovers ? watchFirst(next, previous, crossovers, isWatched) : [];

  return (
    <View style={[styles.card, styles.stacked]}>
      <View style={styles.row}>
        <Link href={`/show/${p.show.id}`} asChild>
          <Pressable>
            <Poster image={p.show.image} width={72} />
          </Pressable>
        </Link>
        <Link href={`/episode/${next.id}`} asChild>
          <Pressable style={{ flex: 1, gap: 4 }}>
            <Text style={styles.showName} numberOfLines={1}>
              {p.show.name}
            </Text>
            <Text style={styles.code}>{epCode(next)}</Text>
            <Text style={styles.epName} numberOfLines={1}>
              {next.name}
            </Text>
            <ProgressBar value={p.aired.length ? p.watchedCount / p.aired.length : 0} style={{ marginTop: 6 }} />
            <Text style={styles.muted}>
              {p.current && <Text style={{ color: colors.accent }}>Still watching · </Text>}
              {left} episode{left === 1 ? '' : 's'} left
            </Text>
            <CrossoverTag parts={crossovers?.[next.id]} episodeId={next.id} />
            <ServiceBadges services={p.services} />
          </Pressable>
        </Link>
        <WatchToggle
          watched={false}
          watching={!!p.current}
          size={38}
          onPress={() => markNow(p.show, [next])}
          onLongPress={(event) => hold(event, p.show, next, true)}
        />
      </View>
      <WatchFirst parts={first} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 10,
    borderRadius: radius.lg,
    backgroundColor: colors.card,
  },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  showName: { color: colors.text, fontWeight: '800', fontSize: 16 },
  code: { color: colors.accent, fontWeight: '700', fontSize: 13 },
  epName: { color: colors.text, fontSize: 14 },
  muted: { color: colors.muted, fontSize: 12 },
});
