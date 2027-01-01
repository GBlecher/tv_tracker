import Ionicons from '@expo/vector-icons/Ionicons';
import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useMarkMovie, useMovieActions, useMovieMenu } from '@/components/MovieMenu';
import { SaveMovie } from '@/components/SaveMovie';
import { useHoldMovie } from '@/components/StillWatching';
import { Chip, holdable, Poster, WatchToggle } from '@/components/ui';
import { colors, radius } from '@/constants/theme';
import { isReleased } from '@/lib/movies';
import { formatDate } from '@/lib/utils';
import type { WorldItem } from '@/lib/worldList';
import { useMovies } from '@/store/movies';
import { useTracker } from '@/store/tracker';

/** Release or story order, and leaving out the TV series. Only the choices that change something. */
export function WorldControls({ story, shows }: { story: boolean; shows: boolean }) {
  const { prefs, setPrefs } = useMovies();
  if (!story && !shows) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.controls}>
      {story && (
        <>
          <Chip label="Release order" active={prefs.order === 'release'} onPress={() => setPrefs({ order: 'release' })} />
          <Chip label="Story order" active={prefs.order === 'story'} onPress={() => setPrefs({ order: 'story' })} />
        </>
      )}
      {shows && <Chip label="Movies only" active={prefs.moviesOnly} onPress={() => setPrefs({ moviesOnly: !prefs.moviesOnly })} />}
    </ScrollView>
  );
}

/** Movies and series in watching order, numbered like the parts of a crossover, each movie with buttons to save it and check it off. */
export function WorldList({ items, currentId, showSeries = false }: { items: WorldItem[]; currentId?: number; showSeries?: boolean }) {
  const mark = useMarkMovie();
  return (
    <View style={styles.list}>
      {items.map((item, i) => (
        <WorldRow
          key={item.key}
          item={item}
          number={i + 1}
          here={item.kind === 'movie' && item.id === currentId}
          showSeries={showSeries}
          onMark={() => mark(item.movie!, items.slice(0, i).flatMap((e) => (e.movie ? [e.movie] : [])))}
        />
      ))}
    </View>
  );
}

function WorldRow({
  item,
  number,
  here,
  showSeries,
  onMark,
}: {
  item: WorldItem;
  number: number;
  here: boolean;
  showSeries: boolean;
  onMark: () => void;
}) {
  const { isWatched, get } = useMovies();
  const hold = useHoldMovie();
  const { setWatched } = useMovieActions();
  const { isFollowing, watchedCountForShow } = useTracker();
  const openMenu = useMovieMenu();
  const isMovie = item.kind === 'movie';
  const watched = isMovie && isWatched(item.id);
  const watching = isMovie && !!get(item.id)?.watchingAt;
  const when = !item.date
    ? 'No date yet'
    : isReleased(item)
      ? item.date.slice(0, 4)
      : formatDate(item.date, { day: 'numeric', month: 'long', year: 'numeric' });
  const count = isMovie ? 0 : watchedCountForShow(item.id);
  const details = [
    when,
    watching && 'Still watching',
    !isMovie && 'TV series',
    showSeries && isMovie && item.series,
    !isMovie && (count > 0 ? `${count} watched` : isFollowing(item.id) && 'In my shows'),
  ];
  const info = (
    <Pressable onLongPress={isMovie ? () => openMenu(item.movie!) : undefined} style={StyleSheet.flatten([styles.info, holdable])}>
      <Text style={styles.number}>{number}</Text>
      <Poster image={item.image} width={42} icon={isMovie ? 'film-outline' : 'tv-outline'} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.meta}>{details.filter(Boolean).join(' · ')}</Text>
        {here && <Text style={styles.hereText}>You&apos;re here</Text>}
      </View>
    </Pressable>
  );
  return (
    <View style={[styles.row, here && styles.here]}>
      {here ? (
        info
      ) : (
        <Link href={isMovie ? `/movie/${item.id}` : `/show/${item.id}`} asChild>
          {info}
        </Link>
      )}
      {isMovie && !watched && !watching && <SaveMovie movie={item.movie!} style={styles.save} />}
      {isMovie ? (
        isReleased(item) && (
          <View accessible={false} aria-label={watched ? `${item.title}: watched` : watching ? `${item.title}: still watching` : `Mark ${item.title} as watched`}>
            <WatchToggle
              watched={watched}
              watching={watching}
              onPress={() => (watched ? setWatched(item.movie!, false) : onMark())}
              onLongPress={(event) => hold(event, item.movie!)}
            />
          </View>
        )
      ) : (
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  controls: { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  list: { marginHorizontal: 16, padding: 6, borderRadius: radius.lg, backgroundColor: colors.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 8, borderRadius: radius.md },
  info: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, paddingRight: 0 },
  save: { padding: 8, marginRight: -6 },
  here: { backgroundColor: colors.cardAlt },
  number: { color: colors.accent, fontWeight: '900', fontSize: 15, minWidth: 20, textAlign: 'center' },
  title: { color: colors.text, fontWeight: '700', fontSize: 15 },
  meta: { color: colors.muted, fontSize: 13 },
  hereText: { color: colors.accent, fontSize: 12, fontWeight: '700' },
});
