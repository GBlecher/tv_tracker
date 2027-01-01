import { Stack, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { MovieError } from '@/components/MovieError';
import { Loading, ProgressBar } from '@/components/ui';
import { WorldControls, WorldList } from '@/components/WorldList';
import { colors } from '@/constants/theme';
import { isReleased } from '@/lib/movies';
import { useAsync } from '@/lib/useAsync';
import { hasOwnStory, loadWorld, sortItems } from '@/lib/worldList';
import { WORLDS } from '@/lib/worlds';
import { useMovies } from '@/store/movies';

/** Every movie and series of a world in one list. */
export default function WorldScreen() {
  const { key, from } = useLocalSearchParams<{ key: string; from?: string }>();
  const world = WORLDS.find((w) => w.key === key);
  const { prefs, isWatched } = useMovies();
  const { data, error, loading, reload } = useAsync(
    () => (world ? loadWorld(world) : Promise.reject(new Error('This list does not exist.'))),
    [key]
  );

  if (loading && !data) return <Loading />;
  if (error || !data || !world) return <MovieError error={error ?? new Error('This list does not exist.')} onRetry={reload} />;

  const items = sortItems(
    data.filter((i) => !(prefs.moviesOnly && i.kind === 'show')),
    prefs.order
  );
  const movies = data.filter((i) => i.kind === 'movie' && isReleased(i));
  const seen = movies.filter((i) => isWatched(i.id)).length;
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 48 }}>
      <Stack.Screen options={{ title: world.name }} />
      <View style={styles.progress}>
        <Text style={styles.count}>
          {seen} of {movies.length} movies watched
        </Text>
        <ProgressBar value={movies.length ? seen / movies.length : 0} />
      </View>
      <WorldControls story={hasOwnStory(data)} shows={data.some((i) => i.kind === 'show')} />
      <WorldList items={items} currentId={from ? Number(from) : undefined} showSeries />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  progress: { padding: 16, gap: 8 },
  count: { color: colors.muted, fontSize: 14 },
});
