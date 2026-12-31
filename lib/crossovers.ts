import { findEntry, getRelatedShows, isEntry, plain } from './related';
import { getEpisodesWithSpecials, getShow, type Episode, type Show } from './tvmaze';
import { epDate, hasAired, stripHtml } from './utils';

/**
 * TVmaze has no field for crossovers, so three sources are combined: episodes of related shows that
 * are numbered parts of one title ("Crisis on Infinite Earths: Part One"), summaries that mention a
 * crossover with a related show, and this list of crossovers whose titles differ, in watching order.
 * Entries are "Show|first year|Episode title"; one that doesn't match a real episode is skipped.
 */
const KNOWN: string[][] = [
  // Arrowverse
  ['The Flash|2014|Flash vs. Arrow', 'Arrow|2012|The Brave and the Bold'],
  ['The Flash|2014|Legends of Today', 'Arrow|2012|Legends of Yesterday'],
  ['Supergirl|2015|Medusa', 'The Flash|2014|Invasion!', 'Arrow|2012|Invasion!', "DC's Legends of Tomorrow|2016|Invasion!"],
  ['Supergirl|2015|Star-Crossed', 'The Flash|2014|Duet'],
  // 9-1-1
  ['9-1-1|2018|Future Tense', '9-1-1: Lone Star|2020|Hold the Line'],
  ['9-1-1|2018|Dads and Cads', '9-1-1: Nashville|2025|Spirit of the Games'],
  // One Chicago and Law & Order
  [
    'Chicago Fire|2012|Nobody Touches Anything', 'Law & Order: Special Victims Unit|1999|Chicago Crossover',
    "Chicago P.D.|2014|They'll Have to Go Through Me",
  ],
  [
    'Chicago Fire|2012|We Called Her Jellybean', 'Chicago P.D.|2014|The Number of Rats',
    'Law & Order: Special Victims Unit|1999|Daydream Believer',
  ],
  ['Chicago Fire|2012|The Beating Heart', 'Chicago Med|2015|Malignant', "Chicago P.D.|2014|Now I'm God"],
  [
    'Law & Order: Special Victims Unit|1999|Nationwide Manhunt',
    'Chicago P.D.|2014|The Song of Gregory Williams Yates',
  ],
  ['Chicago Fire|2012|Deathtrap', 'Chicago P.D.|2014|Emotional Proximity', 'Chicago Justice|2017|Fake'],
  ['Chicago Fire|2012|Going to War', 'Chicago Med|2015|When to Let Go', 'Chicago P.D.|2014|Endings'],
  ['Chicago Fire|2012|Off the Grid', 'Chicago P.D.|2014|Burden of Truth'],
  // FBI
  ['FBI|2018|All That Glitters', 'FBI: Most Wanted|2020|Exposed', 'FBI: International|2021|Pilot'],
  // NCIS and Hawaii Five-0
  ['Hawaii Five-0|2010|Pa Make Loa', 'NCIS: Los Angeles|2009|Touch of Death'],
  ['NCIS|2003|Too Many Cooks', "NCIS: Hawai'i|2021|Deep Fake", 'NCIS: Los Angeles|2009|A Long Time Coming'],
];

export interface CrossoverPart {
  show: Show;
  episode: Episode;
}

const DAY = 86400000;
const MAX_GAP = 60 * DAY;
/** Parts found through a summary aired the same week. */
const SAME_WEEK = 4 * DAY;
const NUMBERS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6 };
const GENERIC = ['pilot', 'finale', 'season finale', 'series finale', 'premiere'];

/** "Elseworlds, Part 1" -> { title: "elseworlds", part: 1 } */
export function parsePart(name: string) {
  const m = name.match(/^(.+?)\W*\b(?:part|pt\.?)\s+(\w+)\W*$/i) ?? name.match(/^(.+?)\s*\((\w+)\)$/);
  if (!m) return null;
  const part = NUMBERS[m[2].toLowerCase()] ?? Number(m[2]);
  const title = plain(m[1]);
  return Number.isInteger(part) && part > 0 && part < 20 && title && !GENERIC.includes(title) ? { title, part } : null;
}

const splitKnown = (entry: string) => {
  const [name, year, title] = entry.split('|');
  return { showEntry: `${name}|${year}`, title: plain(title) };
};
const time = (e: Episode) => epDate(e)?.getTime() ?? 0;
const saysCrossover = (ep: Episode) => /\bcross-?over\b/i.test(ep.summary ?? '');
const knownFor = (show: Show, ep: Episode) =>
  KNOWN.find((group) =>
    group.some((entry) => {
      const k = splitKnown(entry);
      return k.title === plain(ep.name) && isEntry(k.showEntry, show);
    })
  );

async function fromList(group: string[]): Promise<CrossoverPart[]> {
  const parts = await Promise.all(
    group.map(async (entry) => {
      const { showEntry, title } = splitKnown(entry);
      const show = await findEntry(showEntry);
      const episode = show && (await getEpisodesWithSpecials(show.id).catch(() => [])).find((e) => plain(e.name) === title);
      return show && episode ? { show, episode } : null;
    })
  );
  return parts.filter((p): p is CrossoverPart => !!p);
}

/** Related shows that were on the air around that time, so could have taken part. */
async function familyOnAir(show: Show, at: number) {
  const { family } = await getRelatedShows(show);
  return family.filter(
    (s) => !!s.premiered && Date.parse(s.premiered) <= at + MAX_GAP && (!s.ended || Date.parse(s.ended) >= at - MAX_GAP)
  );
}

async function fromSummary(show: Show, ep: Episode): Promise<CrossoverPart[]> {
  const at = time(ep);
  let text = ` ${plain(stripHtml(ep.summary))} `;
  // Longest names first, so "FBI" isn't found inside "FBI: International".
  const named = (await familyOnAir(show, at))
    .sort((a, b) => b.name.length - a.name.length)
    .filter((s) => {
      const name = ` ${plain(s.name)} `;
      if (!text.includes(name)) return false;
      text = text.split(name).join('  ');
      return true;
    });
  const others = await Promise.all(
    named.map(async (s) => {
      const near = (await getEpisodesWithSpecials(s.id).catch(() => []))
        .filter((e) => e.number != null && Math.abs(time(e) - at) <= SAME_WEEK)
        .sort((a, b) => Math.abs(time(a) - at) - Math.abs(time(b) - at));
      return near[0] ? { show: s, episode: near[0] } : null;
    })
  );
  return [{ show, episode: ep }, ...others.filter((p): p is CrossoverPart => !!p)].sort((a, b) => time(a.episode) - time(b.episode));
}

async function fromTitles(show: Show, ep: Episode, title: string): Promise<CrossoverPart[]> {
  const at = time(ep);
  const found = await Promise.all(
    [show, ...(await familyOnAir(show, at))].map(async (s) =>
      (await getEpisodesWithSpecials(s.id).catch(() => []))
        .filter((e) => parsePart(e.name)?.title === title && Math.abs(time(e) - at) <= MAX_GAP)
        .map((episode) => ({ show: s, episode }))
    )
  );
  return found
    .flat()
    .sort((a, b) => parsePart(a.episode.name)!.part - parsePart(b.episode.name)!.part || time(a.episode) - time(b.episode));
}

/** All parts of the crossover this episode belongs to, in watching order, or null. */
export async function getCrossover(show: Show, ep: Episode): Promise<CrossoverPart[] | null> {
  const known = knownFor(show, ep);
  const numbered = parsePart(ep.name);
  // Most episodes stop here, without any request.
  const sources = [
    known && (() => fromList(known)),
    numbered && (() => fromTitles(show, ep, numbered.title)),
    saysCrossover(ep) && (() => fromSummary(show, ep)),
  ];
  for (const source of sources) {
    if (!source) continue;
    const parts = await source();
    if (parts.some((p) => p.episode.id === ep.id) && new Set(parts.map((p) => p.show.id)).size > 1) return parts;
  }
  return null;
}

/** Crossovers among several episodes of one show, by episode id. */
export async function getCrossovers(showId: number, episodes: Episode[]): Promise<Record<number, CrossoverPart[]>> {
  const maybe = episodes.filter((e) => parsePart(e.name) || saysCrossover(e) || KNOWN.some((g) => g.some((x) => splitKnown(x).title === plain(e.name))));
  if (maybe.length === 0) return {};
  const show = await getShow(showId);
  const out: Record<number, CrossoverPart[]> = {};
  await Promise.all(
    maybe.map(async (e) => {
      const parts = await getCrossover(show, e).catch(() => null);
      if (parts) out[e.id] = parts;
    })
  );
  return out;
}

/**
 * Episodes of other shows to watch before `ep`, in order: the parts leading up to it, and the rest of
 * a crossover that the previous episode of the same show left unfinished. Without `ep`, just the latter.
 */
export function watchFirst(
  ep: Episode | undefined,
  previous: Episode | undefined,
  crossovers: Record<number, CrossoverPart[]>,
  isWatched: (episodeId: number) => boolean
): CrossoverPart[] {
  const out = new Map<number, CrossoverPart>();
  const add = (parts: CrossoverPart[]) => {
    for (const p of parts) if (hasAired(p.episode) && !isWatched(p.episode.id)) out.set(p.episode.id, p);
  };
  const before = previous && isWatched(previous.id) ? crossovers[previous.id] : undefined;
  if (before) {
    const at = before.findIndex((p) => p.episode.id === previous!.id);
    const rest = before.slice(at + 1);
    // Stop where the story returns to this show; that episode has its own list.
    const back = rest.findIndex((p) => p.show.id === before[at].show.id);
    add(back < 0 ? rest : rest.slice(0, back));
  }
  const own = ep && crossovers[ep.id];
  if (own) {
    const at = own.findIndex((p) => p.episode.id === ep.id);
    add(own.slice(0, at).filter((p) => p.show.id !== own[at].show.id));
  }
  return [...out.values()];
}
