import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { Link, router, Stack, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { EditableServices } from '@/components/EditableServices';
import { MovieCard } from '@/components/MovieCard';
import { useMarkMovie, useMovieActions } from '@/components/MovieMenu';
import { MovieError } from '@/components/MovieError';
import { Button, Loading, Poster, SectionHeader } from '@/components/ui';
import { WorldControls, WorldList } from '@/components/WorldList';
import { colors, radius } from '@/constants/theme';
import { getMovie, isReleased, moviePoster, movieYear, whereToWatch, type Movie, type MovieBrief } from '@/lib/movies';
import { openTrailer, showTrailerUrl } from '@/lib/trailers';
import { useAsync } from '@/lib/useAsync';
import { formatDate } from '@/lib/utils';
import { hasOwnStory, loadWorld, movieItem, sortItems, type WorldItem } from '@/lib/worldList';
import { worldsOf, type World } from '@/lib/worlds';
import { useMovies } from '@/store/movies';

export default function MovieScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: movie, error, loading, reload } = useAsync(() => getMovie(Number(id)), [id]);
  const connections = useConnections(movie);

  if (loading && movie?.id !== Number(id)) return <Loading />;
  if (error || !movie) return <MovieError error={error ?? new Error('Movie not found.')} onRetry={reload} />;
  return (
    <ScrollView key={movie.id} style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 48 }}>
      <Stack.Screen options={{ title: movie.title }} />
      <Hero movie={movie} earlier={connections.earlier} />
      <Connections movie={movie} connections={connections} />
      <Cast movie={movie} />
    </ScrollView>
  );
}

const duration = (minutes: number) => [Math.floor(minutes / 60) && `${Math.floor(minutes / 60)}h`, minutes % 60 && `${minutes % 60}m`].filter(Boolean).join(' ');

function Hero({ movie, earlier }: { movie: Movie; earlier: MovieBrief[] }) {
  const mark = useMarkMovie();
  const { get } = useMovies();
  const actions = useMovieActions();
  const saved = get(movie.id);
  const watched = !!saved?.watchedAt;
  const watching = !!saved?.watchingAt;
  const poster = moviePoster(movie.poster);
  const where = whereToWatch(movie);

  return (
    <View>
      <View style={styles.hero}>
        {poster && <Image source={{ uri: poster.original }} style={StyleSheet.absoluteFill} blurRadius={30} contentFit="cover" />}
        <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(10,17,46,0.7)' }]} />
        <Poster image={poster} width={120} original icon="film-outline" />
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.title}>{movie.title}</Text>
          <Text style={styles.meta}>{[movieYear(movie), movie.runtime && duration(movie.runtime)].filter(Boolean).join(' · ')}</Text>
          {movie.genreNames.length > 0 && <Text style={styles.meta}>{movie.genreNames.join(', ')}</Text>}
          {movie.rating != null && (
            <Text style={styles.rating}>
              <Ionicons name="star" size={14} color={colors.accent} /> {movie.rating.toFixed(1)} / 10
            </Text>
          )}
          <Text style={styles.label}>{where.country ? `WHERE TO WATCH IN ${where.country.toUpperCase()}` : 'WHERE TO WATCH'}</Text>
          {where.here.length > 0 ? (
            <EditableServices services={where.here} />
          ) : (
            <Text style={styles.meta}>{where.country || where.elsewhere.length === 0 ? 'No streaming service listed' : ''}</Text>
          )}
          {where.elsewhere.length > 0 && (
            <>
              <Text style={styles.label}>ELSEWHERE</Text>
              <EditableServices services={where.elsewhere} />
            </>
          )}
        </View>
      </View>

      <View style={{ paddingHorizontal: 16, gap: 12, marginTop: 12 }}>
        {!isReleased(movie) && (
          <View style={styles.notice}>
            <Ionicons name="hourglass-outline" size={18} color={colors.accent} />
            <Text style={styles.noticeText}>
              {movie.date ? `Comes out ${formatDate(movie.date, { day: 'numeric', month: 'long', year: 'numeric' })}` : 'No release date yet'}
            </Text>
          </View>
        )}
        <View style={styles.actions}>
          <Button
            title={watched || watching ? 'In my movies' : saved ? 'Saved for later' : 'Watch later'}
            icon={saved ? 'bookmark' : 'bookmark-outline'}
            variant="secondary"
            style={styles.action}
            onPress={() => (saved ? actions.remove(movie) : actions.add(movie))}
          />
          {isReleased(movie) && (
            <Button
              title={watched ? 'Watched' : 'Mark watched'}
              icon={watched ? 'checkmark-circle' : 'checkmark-circle-outline'}
              variant={watched ? 'secondary' : 'primary'}
              style={styles.action}
              onPress={() => (watched ? actions.setWatched(movie, false) : mark(movie, earlier))}
            />
          )}
        </View>
        {!watched && (watching || isReleased(movie)) && (
          <Button
            title={watching ? 'Still watching' : "I'm still watching it"}
            icon={watching ? 'contrast' : 'ellipse-outline'}
            variant="secondary"
            onPress={() => actions.setWatching(movie, !watching)}
          />
        )}
        <Button
          title="Watch trailer"
          icon="logo-youtube"
          variant="youtube"
          onPress={() => openTrailer(showTrailerUrl({ name: movie.title, premiered: movie.date }))}
        />
        {!!movie.overview && <Text style={styles.body}>{movie.overview}</Text>}
        {movie.directors.length > 0 && <Text style={styles.meta}>Directed by {movie.directors.join(', ')}</Text>}
      </View>
    </View>
  );
}

/** The movie's own series and the rest of its world, as chosen with the order switches. */
function useConnections(movie: Movie | undefined) {
  const worlds = useMemo(() => (movie ? worldsOf(movie.id) : []), [movie]);
  const world = worlds[0] as World | undefined;
  const { data: items } = useAsync(() => (world ? loadWorld(world) : Promise.resolve([])), [world?.key]);
  const { prefs } = useMovies();

  const all = world ? (items ?? []) : [];
  const own = all.find((i) => i.kind === 'movie' && i.id === movie?.id);
  const parts = movie?.collection?.parts ?? [];
  // Parts TMDB knows that the handwritten list doesn't, such as ones just announced.
  const inWorld = new Set(all.filter((i) => i.kind === 'movie').map((i) => i.id));
  const unknown = parts.filter((p) => !inWorld.has(p.id));
  let series = own ? all.filter((i) => i.series === own.series) : [];
  const sameSeries = series.filter((i) => parts.some((p) => p.id === i.id)).length >= 2;
  if (own && sameSeries) series = [...series, ...unknown.map((p, i) => movieItem(p, own.series, 1000 + i))];
  const collection = !own || (!sameSeries && unknown.length > 0) ? parts.map((p, i) => movieItem(p, movie!.collection!.name, i)) : [];

  const order = prefs.order;
  series = sortItems(series, order);
  // The list its "Watch first" goes by.
  const main = series.length > 1 ? series : sortItems(collection, 'release');
  const here = main.findIndex((i) => i.kind === 'movie' && i.id === movie?.id);
  const earlier = main.slice(0, Math.max(0, here)).flatMap((i) => (i.movie ? [i.movie] : []));
  return { worlds, world, all, own, parts, series, collection: sortItems(collection, 'release'), order, moviesOnly: prefs.moviesOnly, earlier };
}

/** The movie's own series, the rest of its world, and then similar movies from outside it. */
function Connections({ movie, connections }: { movie: Movie; connections: ReturnType<typeof useConnections> }) {
  const { worlds, world, all, own, parts, series, collection, order, moviesOnly } = connections;
  const rest = own ? all.filter((i) => i.series !== own.series && !(moviesOnly && i.kind === 'show')) : [];
  const groups = [...new Set(sortItems(rest, order).map((i) => i.series))];
  const similarIds = new Set([...worlds.flatMap((w) => w.story.map((e) => e.movie)), ...parts.map((p) => p.id)]);
  const similar = movie.similar.filter((m) => !similarIds.has(m.id)).slice(0, 12);

  return (
    <>
      {own && series.length + rest.length > 1 && (
        <View style={{ marginTop: 20 }}>
          <WorldControls story={hasOwnStory(all)} shows={all.some((i) => i.kind === 'show')} />
        </View>
      )}
      {series.length > 1 && <Series title={own!.series} items={series} movie={movie} />}
      {collection.length > 1 && (
        <Series title={movie.collection!.name.replace(/ Collection$/, ' series')} items={collection} movie={movie} />
      )}

      {rest.length > 0 && world && (
        <>
          <SectionHeader title={`More from ${world.name}`} />
          {groups.length <= 4 ? (
            groups.map((g) => <Rail key={g} title={g} items={sortItems(rest.filter((i) => i.series === g), order)} />)
          ) : (
            <Rail items={sortItems(rest, order)} />
          )}
          <View style={{ paddingHorizontal: 16, marginTop: 14 }}>
            <Button
              title="See everything in order"
              icon="list"
              variant="secondary"
              onPress={() => router.push(`/world/${world.key}?from=${movie.id}`)}
            />
          </View>
        </>
      )}
      {worlds.slice(1).map((w) => (
        <View key={w.key} style={{ paddingHorizontal: 16, marginTop: 12 }}>
          <Button title={`Also part of ${w.name}`} icon="list" variant="secondary" onPress={() => router.push(`/world/${w.key}?from=${movie.id}`)} />
        </View>
      ))}

      {similar.length > 0 && (
        <>
          <SectionHeader title="Similar movies" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {similar.map((m) => (
              <MovieCard key={m.id} movie={m} />
            ))}
          </ScrollView>
        </>
      )}
    </>
  );
}

function Series({ title, items, movie }: { title: string; items: WorldItem[]; movie: Movie }) {
  const { isWatched } = useMovies();
  const here = items.findIndex((i) => i.id === movie.id && i.kind === 'movie');
  const first = isWatched(movie.id) ? [] : items.slice(0, Math.max(0, here)).filter((i) => i.kind === 'movie' && isReleased(i) && !isWatched(i.id));
  return (
    <>
      <SectionHeader title={title} />
      {first.length > 0 && (
        <View style={styles.first}>
          <View style={styles.firstHead}>
            <Ionicons name="alert-circle" size={16} color={colors.danger} />
            <Text style={styles.firstTitle}>Watch first</Text>
          </View>
          {first.map((i) => (
            <Link key={i.key} href={`/movie/${i.id}`} asChild>
              <Pressable style={styles.firstRow}>
                <Text style={styles.firstText}>{i.title}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.muted} />
              </Pressable>
            </Link>
          ))}
        </View>
      )}
      <WorldList items={items} currentId={movie.id} />
    </>
  );
}

/** Posters of one series in the same world. */
function Rail({ title, items }: { title?: string; items: WorldItem[] }) {
  return (
    <View style={{ marginBottom: 14 }}>
      {!!title && <Text style={styles.railTitle}>{title}</Text>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {items.map((i) =>
          i.movie ? (
            <MovieCard key={i.key} movie={i.movie} />
          ) : (
            <Link key={i.key} href={`/show/${i.id}`} asChild>
              <Pressable style={{ width: 110 }}>
                <Poster image={i.image} width={110} />
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {i.title}
                </Text>
                <Text style={styles.small}>{[i.date?.slice(0, 4), 'TV series'].filter(Boolean).join(' · ')}</Text>
              </Pressable>
            </Link>
          )
        )}
      </ScrollView>
    </View>
  );
}

function Cast({ movie }: { movie: Movie }) {
  if (movie.cast.length === 0) return null;
  return (
    <>
      <SectionHeader title="Cast" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
        {movie.cast.map((c) => (
          <View key={`${c.id}-${c.role}`} style={{ width: 84, alignItems: 'center' }}>
            <Poster image={moviePoster(c.photo)} width={72} height={72} rounded={36} icon="person" />
            <Text style={styles.person} numberOfLines={2}>
              {c.name}
            </Text>
            <Text style={[styles.small, { textAlign: 'center' }]} numberOfLines={2}>
              {c.role}
            </Text>
          </View>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 10 },
  action: { flex: 1, paddingHorizontal: 8 },
  hero: { flexDirection: 'row', gap: 16, padding: 16, overflow: 'hidden' },
  title: { color: colors.text, fontSize: 24, fontWeight: '900' },
  meta: { color: colors.muted, fontSize: 14 },
  rating: { color: colors.text, fontWeight: '700' },
  label: { color: colors.accent, fontWeight: '800', fontSize: 11, letterSpacing: 0.5 },
  body: { color: colors.text, fontSize: 15, lineHeight: 22 },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: radius.md, backgroundColor: colors.card },
  noticeText: { color: colors.text, fontWeight: '700' },
  rail: { paddingHorizontal: 16, gap: 12 },
  railTitle: { color: colors.text, fontSize: 16, fontWeight: '700', paddingHorizontal: 16, marginBottom: 10 },
  cardTitle: { color: colors.text, fontWeight: '600', fontSize: 13, marginTop: 6 },
  small: { color: colors.muted, fontSize: 12, marginTop: 2 },
  person: { color: colors.text, fontSize: 12, textAlign: 'center', marginTop: 6 },
  first: {
    gap: 4,
    padding: 10,
    marginHorizontal: 16,
    marginBottom: 12,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.danger,
    backgroundColor: colors.cardAlt,
  },
  firstHead: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  firstTitle: { color: colors.danger, fontWeight: '800', fontSize: 13 },
  firstRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  firstText: { flex: 1, color: colors.text, fontWeight: '700', fontSize: 14 },
});
