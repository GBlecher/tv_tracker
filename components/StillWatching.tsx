import { Platform, type GestureResponderEvent } from 'react-native';

import { useMovieActions, type MenuMovie } from '@/components/MovieMenu';
import { ignoreNextRelease, useMessage } from '@/components/ShowMenu';
import type { Episode } from '@/lib/tvmaze';
import { epCode } from '@/lib/utils';
import { useTracker, type ShowLike } from '@/store/tracker';

/** For when a check is held down: a short buzz, and letting go doesn't press whatever is under the finger by then. */
function felt(event: GestureResponderEvent) {
  if (Platform.OS === 'web') navigator.vibrate?.(10);
  ignoreNextRelease(event.nativeEvent?.target as unknown as EventTarget | undefined);
}

type Ep = Pick<Episode, 'id' | 'runtime' | 'season' | 'number'>;

/** Marks an episode as started but not finished. */
export function useStillWatching() {
  const { isWatching, setWatching } = useTracker();
  const tell = useMessage();
  const set = (show: ShowLike, e: Ep, on: boolean) => {
    if (isWatching(e.id) !== on) setWatching(show, [e.id], on);
  };
  return {
    set,
    /** `moves` for lists where the episode goes to another place, so the user can see what happened. */
    hold: (event: GestureResponderEvent, show: ShowLike, e: Ep, moves = false) => {
      felt(event);
      if (isWatching(e.id)) return;
      set(show, e, true);
      if (moves) tell({ text: `${show.name} ${epCode(e)} is now under Continue watching.`, undo: () => setWatching(show, [e.id], false) });
    },
  };
}

/** The same for a movie's check. */
export function useHoldMovie() {
  const { setWatching } = useMovieActions();
  return (event: GestureResponderEvent, movie: MenuMovie) => {
    felt(event);
    setWatching(movie, true);
  };
}
