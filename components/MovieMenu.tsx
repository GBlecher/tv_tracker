import { createContext, ReactNode, useContext, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ignoreNextRelease, MenuItem, Sheet, useMessage } from '@/components/ShowMenu';
import { Button, Poster } from '@/components/ui';
import { colors } from '@/constants/theme';
import { isReleased, moviePoster, movieYear, type MovieBrief } from '@/lib/movies';
import { openTrailer, showTrailerUrl } from '@/lib/trailers';
import { useMovies } from '@/store/movies';

export type MenuMovie = Pick<MovieBrief, 'id' | 'title' | 'date' | 'poster'>;
const asBrief = (m: MenuMovie): MovieBrief => ({ rating: null, votes: 0, genres: [], ...m });

interface MovieMenu {
  open: (movie: MenuMovie) => void;
  /** Marks a movie as watched, asking first about unwatched ones that come before it. */
  mark: (movie: MenuMovie, earlier: MenuMovie[]) => void;
}
const MovieMenuContext = createContext<MovieMenu | null>(null);

/** Adding, removing and marking movies, each with a message and Undo. */
export function useMovieActions() {
  const { add, remove, putBack, setWatched, setWatching, get } = useMovies();
  const tell = useMessage();
  return {
    add: (m: MenuMovie) => {
      add(asBrief(m));
      tell({ text: `${m.title} is saved to watch later.`, undo: () => remove(m.id) });
    },
    remove: (m: MenuMovie) => {
      const old = remove(m.id);
      if (old) tell({ text: `${m.title} was removed from your movies.`, undo: () => putBack(old) });
    },
    markAll: (list: MenuMovie[]) => {
      const before = list.map((m) => [m.id, get(m.id)] as const);
      for (const m of list) setWatched(m, true);
      tell({
        text: `${list.length} movies are marked as watched.`,
        undo: () => {
          for (const [id, old] of before) if (old) putBack(old);
          else remove(id);
        },
      });
    },
    setWatching: (m: MenuMovie, watching: boolean) => {
      const old = get(m.id);
      if (!!old?.watchingAt === watching) return;
      setWatching(m, watching);
      tell({
        text: watching ? `${m.title} is marked as still watching.` : `${m.title} is no longer marked as still watching.`,
        undo: () => (old ? putBack(old) : remove(m.id)),
      });
    },
    setWatched: (m: MenuMovie, watched: boolean) => {
      const old = get(m.id);
      setWatched(m, watched);
      tell({
        text: watched ? `${m.title} is marked as watched.` : `${m.title} is no longer marked as watched.`,
        undo: () => (old ? putBack(old) : remove(m.id)),
      });
    },
  };
}

/** The menu that opens when a movie is held down. */
export function MovieMenuProvider({ children }: { children: ReactNode }) {
  const [movie, setMovie] = useState<MenuMovie | null>(null);
  const [pending, setPending] = useState<{ movie: MenuMovie; earlier: MenuMovie[] } | null>(null);
  const { get, isWatched } = useMovies();
  const actions = useMovieActions();
  const saved = movie && get(movie.id);
  const watched = !!saved?.watchedAt;
  const watching = !!saved?.watchingAt;
  const close = () => setMovie(null);
  const pick = (act: (m: MenuMovie) => void) => () => {
    if (movie) act(movie);
    close();
  };

  return (
    <MovieMenuContext.Provider
      value={{
        open: (m) => {
          ignoreNextRelease();
          setMovie(m);
        },
        mark: (m, earlier) => {
          const unseen = earlier.filter((e) => e.id !== m.id && isReleased(e) && !isWatched(e.id));
          if (unseen.length > 0) setPending({ movie: m, earlier: unseen });
          else actions.setWatched(m, true);
        },
      }}>
      {children}
      <Sheet visible={!!movie} onClose={close}>
        {movie && (
          <>
            <View style={styles.header}>
              <Poster image={moviePoster(movie.poster)} width={48} icon="film-outline" />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={styles.title} numberOfLines={2}>
                  {movie.title}
                </Text>
                <Text style={styles.sub}>
                  {[movieYear(movie), watched ? 'Watched' : watching ? 'Still watching' : saved && 'Saved to watch later'].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </View>
            <MenuItem
              icon={watched ? 'close-circle-outline' : 'checkmark-circle-outline'}
              label={watched ? 'Not watched after all' : 'Mark as watched'}
              onPress={pick((m) => actions.setWatched(m, !watched))}
            />
            {!watched && (watching || isReleased(movie)) && (
              <MenuItem
                icon={watching ? 'ellipse-outline' : 'contrast'}
                label={watching ? 'Not watching it after all' : "I'm still watching it"}
                onPress={pick((m) => actions.setWatching(m, !watching))}
              />
            )}
            {saved ? (
              <MenuItem icon="remove-circle-outline" label="Remove from my movies" onPress={pick(actions.remove)} />
            ) : (
              <MenuItem icon="bookmark-outline" label="Save to watch later" onPress={pick(actions.add)} />
            )}
            <MenuItem
              icon="logo-youtube"
              label="Watch trailer"
              onPress={pick((m) => openTrailer(showTrailerUrl({ name: m.title, premiered: m.date })))}
            />
          </>
        )}
      </Sheet>
      <Sheet visible={!!pending} onClose={() => setPending(null)}>
        {pending && (
          <View style={styles.ask}>
            <Text style={styles.title}>Mark the earlier movies too?</Text>
            <Text style={styles.message}>
              {pending.earlier.length === 1
                ? `You haven't watched ${pending.earlier[0].title}, which comes before ${pending.movie.title}.`
                : `There are ${pending.earlier.length} movies before ${pending.movie.title} in this list that you haven't watched.`}
            </Text>
            <Button
              title={`Mark all up to this one (${pending.earlier.length + 1})`}
              icon="checkmark-done"
              onPress={() => {
                actions.markAll([...pending.earlier, pending.movie]);
                setPending(null);
              }}
            />
            <Button
              title="Just this one"
              icon="checkmark"
              variant="secondary"
              onPress={() => {
                actions.setWatched(pending.movie, true);
                setPending(null);
              }}
            />
          </View>
        )}
      </Sheet>
    </MovieMenuContext.Provider>
  );
}

function useMenuContext() {
  const ctx = useContext(MovieMenuContext);
  if (!ctx) throw new Error('This must be used inside MovieMenuProvider');
  return ctx;
}
export const useMovieMenu = () => useMenuContext().open;
/** Marks a movie as watched, asking first about unwatched ones that come before it in the same list. */
export const useMarkMovie = () => useMenuContext().mark;

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, paddingBottom: 12 },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: 13 },
  ask: { gap: 10, padding: 8 },
  message: { color: colors.muted, fontSize: 14, lineHeight: 20, marginBottom: 4 },
});
