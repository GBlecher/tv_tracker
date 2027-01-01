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

const HBO_AND_DISCOVERY = ['HBO Max', 'Discovery+'];

/**
 * The streaming service that normally carries each TV network's shows. Keyed by country because names
 * repeat (ABC is also an Australian network). Networks without a clear streaming home are left out on
 * purpose: no badge is better than a wrong one.
 */
const NETWORK_STREAMING: Record<string, Record<string, string[]>> = {
  US: {
    cbs: ['Paramount+'],
    mtv: ['Paramount+'],
    bet: ['Paramount+'],
    'comedy central': ['Paramount+'],
    nickelodeon: ['Paramount+'],
    'paramount network': ['Paramount+'],
    nbc: ['Peacock'],
    bravo: ['Peacock'],
    abc: ['Hulu'],
    fox: ['Hulu'],
    fx: ['Hulu'],
    fxx: ['Hulu'],
    freeform: ['Hulu'],
    'disney channel': ['Disney+'],
    'disney xd': ['Disney+'],
    'disney junior': ['Disney+'],
    'national geographic': ['Disney+'],
    'national geographic channel': ['Disney+'],
    tnt: ['HBO Max'],
    tbs: ['HBO Max'],
    'adult swim': ['HBO Max'],
    'cartoon network': ['HBO Max'],
    'discovery channel': HBO_AND_DISCOVERY,
    tlc: HBO_AND_DISCOVERY,
    hgtv: HBO_AND_DISCOVERY,
    'food network': HBO_AND_DISCOVERY,
    'investigation discovery': HBO_AND_DISCOVERY,
    'animal planet': HBO_AND_DISCOVERY,
    amc: ['AMC+'],
    'bbc america': ['AMC+'],
    ifc: ['AMC+'],
    'sundance tv': ['AMC+'],
    sundancetv: ['AMC+'],
  },
  GB: {
    'bbc one': ['BBC iPlayer'],
    'bbc two': ['BBC iPlayer'],
    'bbc three': ['BBC iPlayer'],
    'bbc four': ['BBC iPlayer'],
    cbbc: ['BBC iPlayer'],
    cbeebies: ['BBC iPlayer'],
    itv: ['ITVX'],
    itv1: ['ITVX'],
    itv2: ['ITVX'],
  },
};

type Channels = Pick<Show, 'network' | 'webChannel'>;

/**
 * The streaming service(s) for a show, never a TV network. Streaming originals come straight from
 * TVmaze; network shows use the network's usual service in its home country. This is not a
 * per-country availability lookup.
 */
export function servicesOf(show?: Channels | null): string[] {
  const out: string[] = [];
  const web = show?.webChannel?.name;
  if (web) out.push(SAME_SERVICE[web.toLowerCase()] ?? web);
  const network = show?.network;
  if (network) {
    const name = network.name.toLowerCase();
    const own = SAME_SERVICE[name];
    out.push(...(own ? [own] : (NETWORK_STREAMING[network.country?.code ?? '']?.[name] ?? [])));
  }
  return [...new Set(out)];
}

/**
 * The reverse of servicesOf: every channel whose shows are on this service, as in the show list's
 * `channels` column ("web|netflix", "us|abc").
 */
export function channelsOf(service: string): string[] {
  const names = [service.toLowerCase(), ...Object.keys(SAME_SERVICE).filter((name) => SAME_SERVICE[name] === service)];
  const networks = Object.entries(NETWORK_STREAMING).flatMap(([country, byName]) =>
    Object.keys(byName)
      .filter((name) => byName[name].includes(service))
      .map((name) => `${country.toLowerCase()}|${name}`)
  );
  return [...new Set([...names.flatMap((name) => [`web|${name}`, `us|${name}`]), ...networks])];
}
