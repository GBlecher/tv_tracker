import { useMemo } from 'react';

import { servicesOf } from '@/lib/services';
import { getShowWithEpisodes, type Episode } from '@/lib/tvmaze';
import { useAsync } from '@/lib/useAsync';
import { hasAired, isFinished } from '@/lib/utils';
import { useTracker, type TrackedShow } from '@/store/tracker';

export interface ShowProgress {
  show: TrackedShow;
  /** Where the show can be watched, e.g. ["Hulu"]. */
  services: string[];
  episodes: Episode[];
  aired: Episode[];
  watchedCount: number;
  /** First aired episode not yet watched. */
  next?: Episode;
  /** Next episode that hasn't aired yet. */
  upcoming?: Episode;
  lastWatchedAt: number;
  /** The episode the user is in the middle of, the last one if there are more. */
  current?: Episode;
  /** The show has ended and everything has been watched. */
  finished: boolean;
}

export function useMyShows() {
  const { shows, watched, watching, ready } = useTracker();
  const ids = useMemo(
    () =>
      Object.keys(shows)
        .map(Number)
        .sort((a, b) => a - b),
    [shows]
  );
  const key = ids.join(',');

  const { data, error, loading, reload } = useAsync(async () => {
    const results = await Promise.allSettled(ids.map((id) => getShowWithEpisodes(id)));
    const map: Record<number, { episodes: Episode[]; services: string[]; status: string }> = {};
    ids.forEach((id, i) => {
      const r = results[i];
      map[id] =
        r.status === 'fulfilled'
          ? { episodes: r.value.episodes, services: servicesOf(r.value.show), status: r.value.show.status }
          : { episodes: [], services: [], status: '' };
    });
    return { key, map };
  }, [key]);

  const progress = useMemo<ShowProgress[]>(() => {
    if (!data) return [];
    const map = data.map;
    const now = Date.now();
    return ids
      .filter((id) => shows[id])
      .map((id) => {
        const episodes = map[id]?.episodes ?? [];
        const aired = episodes.filter((e) => hasAired(e, now));
        const watchedEps = aired.filter((e) => watched[e.id]);
        return {
          show: shows[id],
          services: map[id]?.services ?? [],
          episodes,
          aired,
          watchedCount: watchedEps.length,
          current: aired.filter((e) => watching[e.id]).sort((a, b) => watching[b.id] - watching[a.id])[0],
          next: aired.find((e) => !watched[e.id]),
          upcoming: episodes.find((e) => !hasAired(e, now)),
          lastWatchedAt: Math.max(shows[id].addedAt, ...watchedEps.map((e) => watched[e.id].at)),
          // The live status: the saved one dates from when the show was added.
          finished: isFinished(map[id]?.status ?? '', episodes, (e) => !!watched[e], now),
        };
      });
  }, [data, ids, shows, watched, watching]);

  // Data loaded before saved shows were restored (empty list) doesn't count; keep showing the loader.
  const hasData = ready && !!data && (data.key === key || data.key !== '');
  return { progress, error, loading: !hasData, refreshing: loading && hasData, reload };
}
