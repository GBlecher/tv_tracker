import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { useMovieActions, type MenuMovie } from '@/components/MovieMenu';
import { colors } from '@/constants/theme';
import { useMovies } from '@/store/movies';

/** Saves a movie to watch later, or takes it off again. Not for watched movies: that would lose the check. */
export function SaveMovie({ movie, size = 24, style }: { movie: MenuMovie; size?: number; style?: StyleProp<ViewStyle> }) {
  const { get } = useMovies();
  const { add, remove } = useMovieActions();
  const saved = !!get(movie.id);
  return (
    <Pressable
      onPress={() => (saved ? remove(movie) : add(movie))}
      accessibilityRole="button"
      accessibilityLabel={saved ? `${movie.title}: saved to watch later` : `Save ${movie.title} to watch later`}
      style={style}>
      <Ionicons name={saved ? 'bookmark' : 'bookmark-outline'} size={size} color={saved ? colors.accent : colors.muted} />
    </Pressable>
  );
}
