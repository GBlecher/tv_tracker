import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ServiceBadges } from '@/components/services';
import { useShowMenu } from '@/components/ShowMenu';
import { PosterCard, SectionHeader } from '@/components/ui';
import { colors } from '@/constants/theme';
import { getRelatedShows } from '@/lib/related';
import { withoutRejected } from '@/lib/rejections';
import { servicesOf } from '@/lib/services';
import { getSimilarShows } from '@/lib/similar';
import type { ListShow, Show } from '@/lib/tvmaze';
import { useAsync } from '@/lib/useAsync';
import { yearRange } from '@/lib/utils';
import { useNotForMe } from '@/store/notForMe';
import { useTracker } from '@/store/tracker';

/** Spin-offs and sister shows, then remakes. Takes no space when there are none. */
export function RelatedShows({ show }: { show: Show }) {
  const { data } = useAsync(() => getRelatedShows(show), [show.id]);
  return (
    <>
      <ShowRail title="Related series" shows={data?.family ?? []} />
      <ShowRail title="Remakes & other versions" note="Same title or idea, but a separate story." shows={data?.remakes ?? []} />
    </>
  );
}

const MAX_SIMILAR = 12;

/** Other shows to try, leaving out the ones already followed. Takes no space when there are none. */
export function SimilarShows({ show }: { show: Show }) {
  const { isFollowing } = useTracker();
  const { data } = useAsync(() => getSimilarShows(show, isFollowing), [show.id]);
  const { rejected } = useNotForMe();
  const shows = useMemo(() => withoutRejected(data ?? [], rejected).slice(0, MAX_SIMILAR), [data, rejected]);
  return <ShowRail title="You might also like" note={`Similar to ${show.name}.`} shows={shows} suggested />;
}

function ShowRail({
  title,
  note,
  shows,
  suggested = false,
}: {
  title: string;
  note?: string;
  shows: ListShow[];
  /** Suggestions have a menu when held down. */
  suggested?: boolean;
}) {
  const openMenu = useShowMenu();
  if (shows.length === 0) return null;
  return (
    <View>
      <SectionHeader title={title} />
      {!!note && <Text style={styles.note}>{note}</Text>}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.list}>
        {shows.map((s) => (
          <PosterCard
            key={s.id}
            id={s.id}
            name={s.name}
            // Spin-offs differ at the end of the title, so don't cut it short.
            titleLines={3}
            image={s.image}
            subtitle={yearRange(s)}
            onLongPress={suggested ? () => openMenu(s) : undefined}
            footer={<ServiceBadges services={servicesOf(s)} />}
          />
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  note: { color: colors.muted, fontSize: 13, paddingHorizontal: 16, marginTop: -6, marginBottom: 12 },
  list: { paddingHorizontal: 16, gap: 12 },
});
