import { createContext, ReactNode, useContext, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ignoreNextRelease, MenuItem, Sheet, useMessage } from '@/components/ShowMenu';
import { Poster } from '@/components/ui';
import { colors } from '@/constants/theme';
import { moviePoster, movieYear, type MovieBrief } from '@/lib/movies';
import { openTrailer, showTrailerUrl } from '@/lib/trailers';
import { useMovies } from '@/store/movies';

type MenuMovie = Pick<MovieBrief, 'id' | 'title' | 'date' | 'poster'>;
const asBrief = (m: MenuMovie): MovieBrief => ({ rating: null, votes: 0, genres: [], ...m });

const MovieMenuContext = createContext<((movie: MenuMovie) => void) | null>(null);

/** Adding, removing and marking movies, each with a message and Undo. */
export function useMovieActions() {
  const { add, remove, putBack, setWatched, get } = useMovies();
  const tell = useMessage();
  return {
    add: (m: MenuMovie) => {
      add(asBrief(m));
      tell({ text: `${m.title} was added to your movies.`, undo: () => remove(m.id) });
    },
    remove: (m: MenuMovie) => {
      const old = remove(m.id);
      if (old) tell({ text: `${m.title} was removed from your movies.`, undo: () => putBack(old) });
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
  const { get } = useMovies();
  const actions = useMovieActions();
  const saved = movie && get(movie.id);
  const watched = !!saved?.watchedAt;
  const close = () => setMovie(null);
  const pick = (act: (m: MenuMovie) => void) => () => {
    if (movie) act(movie);
    close();
  };

  return (
    <MovieMenuContext.Provider
      value={(m) => {
        ignoreNextRelease();
        setMovie(m);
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
                  {[movieYear(movie), watched ? 'Watched' : saved && 'In my movies'].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </View>
            <MenuItem
              icon={watched ? 'close-circle-outline' : 'checkmark-circle-outline'}
              label={watched ? 'Not watched after all' : 'Mark as watched'}
              onPress={pick((m) => actions.setWatched(m, !watched))}
            />
            {saved ? (
              <MenuItem icon="remove-circle-outline" label="Remove from my movies" onPress={pick(actions.remove)} />
            ) : (
              <MenuItem icon="add-circle-outline" label="Add to my movies" onPress={pick(actions.add)} />
            )}
            <MenuItem
              icon="logo-youtube"
              label="Watch trailer"
              onPress={pick((m) => openTrailer(showTrailerUrl({ name: m.title, premiered: m.date })))}
            />
          </>
        )}
      </Sheet>
    </MovieMenuContext.Provider>
  );
}

export function useMovieMenu() {
  const open = useContext(MovieMenuContext);
  if (!open) throw new Error('useMovieMenu must be used inside MovieMenuProvider');
  return open;
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8, paddingBottom: 12 },
  title: { color: colors.text, fontSize: 17, fontWeight: '800' },
  sub: { color: colors.muted, fontSize: 13 },
});
