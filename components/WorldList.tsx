import Ionicons from '@expo/vector-icons/Ionicons';
import { Link } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useMovieMenu } from '@/components/MovieMenu';
import { Chip, holdable, Poster } from '@/components/ui';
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

/** Movies and series in watching order, numbered like the parts of a crossover. */
export function WorldList({ items, currentId, showSeries = false }: { items: WorldItem[]; currentId?: number; showSeries?: boolean }) {
  return (
    <View style={styles.list}>
      {items.map((item, i) => (
        <WorldRow key={item.key} item={item} number={i + 1} here={item.kind === 'movie' && item.id === currentId} showSeries={showSeries} />
      ))}
    </View>
  );
}

function WorldRow({ item, number, here, showSeries }: { item: WorldItem; number: number; here: boolean; showSeries: boolean }) {
  const { get } = useMovies();
  const { isFollowing, watchedCountForShow } = useTracker();
  const openMovie = useMovieMenu();
  const isMovie = item.kind === 'movie';
  const saved = isMovie ? get(item.id) : undefined;
  const watched = !!saved?.watchedAt;
  const when = !item.date
    ? 'No date yet'
    : isReleased(item)
      ? item.date.slice(0, 4)
      : formatDate(item.date, { day: 'numeric', month: 'long', year: 'numeric' });
  const count = isMovie ? 0 : watchedCountForShow(item.id);
  const details = [
    when,
    !isMovie && 'TV series',
    showSeries && isMovie && item.series,
    !isMovie && (count > 0 ? `${count} watched` : isFollowing(item.id) && 'In my shows'),
  ];
  const row = (
    <Pressable
      onLongPress={isMovie ? () => openMovie(item.movie!) : undefined}
      style={StyleSheet.flatten([styles.row, here && styles.here, holdable])}>
      <Text style={styles.number}>{number}</Text>
      <Poster image={item.image} width={42} icon={isMovie ? 'film-outline' : 'tv-outline'} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={styles.title}>{item.title}</Text>
        <Text style={styles.meta}>{details.filter(Boolean).join(' · ')}</Text>
        {here && <Text style={styles.hereText}>You&apos;re here</Text>}
      </View>
      {watched ? (
        <Ionicons name="checkmark-circle" size={22} color={colors.accent} accessibilityLabel="Watched" />
      ) : (
        saved && <Ionicons name="bookmark" size={18} color={colors.muted} accessibilityLabel="In my movies" />
      )}
      {!here && <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
    </Pressable>
  );
  return here ? (
    row
  ) : (
    <Link href={isMovie ? `/movie/${item.id}` : `/show/${item.id}`} asChild>
      {row}
    </Link>
  );
}

const styles = StyleSheet.create({
  controls: { paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  list: { marginHorizontal: 16, padding: 6, borderRadius: radius.lg, backgroundColor: colors.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, borderRadius: radius.md },
  here: { backgroundColor: colors.cardAlt },
  number: { color: colors.accent, fontWeight: '900', fontSize: 15, minWidth: 20, textAlign: 'center' },
  title: { color: colors.text, fontWeight: '700', fontSize: 15 },
  meta: { color: colors.muted, fontSize: 13 },
  hereText: { color: colors.accent, fontSize: 12, fontWeight: '700' },
});
