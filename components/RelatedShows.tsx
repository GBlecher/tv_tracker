import { ScrollView, View } from 'react-native';

import { ServiceBadges } from '@/components/services';
import { PosterCard, SectionHeader } from '@/components/ui';
import { getRelatedShows } from '@/lib/related';
import { servicesOf } from '@/lib/services';
import type { Show } from '@/lib/tvmaze';
import { useAsync } from '@/lib/useAsync';
import { yearRange } from '@/lib/utils';

/** Spin-offs and sister shows. Takes no space when there are none. */
export function RelatedShows({ show }: { show: Show }) {
  const { data } = useAsync(() => getRelatedShows(show), [show.id]);
  if (!data?.length) return null;
  return (
    <View>
      <SectionHeader title="Related series" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 12 }}>
        {data.map((s) => (
          <PosterCard
            key={s.id}
            id={s.id}
            name={s.name}
            // Spin-offs differ at the end of the title, so don't cut it short.
            titleLines={3}
            image={s.image}
            subtitle={yearRange(s)}
            footer={<ServiceBadges services={servicesOf(s)} />}
          />
        ))}
      </ScrollView>
    </View>
  );
}
