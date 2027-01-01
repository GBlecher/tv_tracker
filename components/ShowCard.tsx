import { ServiceBadges } from '@/components/services';
import { useShowMenu } from '@/components/ShowMenu';
import { PosterCard } from '@/components/ui';
import { servicesOf } from '@/lib/services';
import type { ListShow } from '@/lib/tvmaze';
import { yearRange } from '@/lib/utils';

/** A show to discover: poster, title, years and where to watch. Hold it down for the menu. */
export function ShowCard({ show, subtitle, width }: { show: ListShow; subtitle?: string; width?: number }) {
  const openMenu = useShowMenu();
  return (
    <PosterCard
      id={show.id}
      name={show.name}
      titleLines={2}
      image={show.image}
      subtitle={subtitle ?? yearRange(show)}
      width={width}
      onLongPress={() => openMenu(show)}
      footer={<ServiceBadges services={servicesOf(show)} />}
    />
  );
}
