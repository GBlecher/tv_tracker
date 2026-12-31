import type { Show } from './tvmaze';

/** Always offered in "My services", in this order. Names match TVmaze's. */
export const MAIN_SERVICES = [
  'Netflix',
  'Prime Video',
  'Disney+',
  'Hulu',
  'HBO Max',
  'Apple TV',
  'Paramount+',
  'Peacock',
  'AMC+',
  'Crunchyroll',
  'Discovery+',
  'Starz',
  'MGM+',
  'BritBox',
  'BBC iPlayer',
  'YouTube',
];

/** Old names and sister channels whose shows live on the same service (keys in lower case). */
const SAME_SERVICE: Record<string, string> = {
  hbo: 'HBO Max',
  max: 'HBO Max',
  'apple tv+': 'Apple TV',
  'amazon prime video': 'Prime Video',
  'cbs all access': 'Paramount+',
  showtime: 'Paramount+',
  'paramount+ with showtime': 'Paramount+',
  epix: 'MGM+',
  'youtube premium': 'YouTube',
  ...Object.fromEntries(MAIN_SERVICES.map((s) => [s.toLowerCase(), s])),
};

/**
 * The service(s) a show belongs to, streaming first. This is the show's original home according to
 * TVmaze, not a per-country availability lookup.
 */
export function servicesOf(show?: Pick<Show, 'network' | 'webChannel'> | null): string[] {
  const names = [show?.webChannel?.name, show?.network?.name].filter((n): n is string => !!n);
  return [...new Set(names.map((n) => SAME_SERVICE[n.toLowerCase()] ?? n))];
}
