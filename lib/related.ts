import { searchShows, type Show } from './tvmaze';

/**
 * TVmaze knows which shows belong together but doesn't offer it in its API, so connected shows are
 * found by title ("9-1-1", "9-1-1: Lone Star", "9-1-1: Nashville"). Families whose titles don't give
 * it away are listed here as "Title|first year"; the year tells same-named shows apart.
 */
const FAMILIES: string[][] = [
  ['Chicago Fire|2012', 'Chicago P.D.|2014', 'Chicago Med|2015', 'Chicago Justice|2017'],
  ["Grey's Anatomy|2005", 'Private Practice|2007', 'Station 19|2018'],
  ['Breaking Bad|2008', 'Better Call Saul|2015'],
  ['Game of Thrones|2011', 'House of the Dragon|2022', 'A Knight of the Seven Kingdoms|2026'],
  ['Yellowstone|2018', '1883|2021', '1923|2022', 'Marshals|2026'],
  ['The Big Bang Theory|2007', 'Young Sheldon|2017', "Georgie & Mandy's First Marriage|2024"],
  ['The Vampire Diaries|2009', 'The Originals|2013', 'Legacies|2018'],
  ['Arrow|2012', 'The Flash|2014', 'Supergirl|2015', "DC's Legends of Tomorrow|2016", 'Batwoman|2019'],
  ['The Boys|2019', 'Gen V|2023'],
  ['Buffy the Vampire Slayer|1997', 'Angel|1999'],
  ['Suits|2011', 'Pearson|2019', 'Suits LA|2025'],
  ['Cheers|1982', 'Frasier|1993', 'Frasier|2023'],
  ['Friends|1994', 'Joey|2004'],
  ['How I Met Your Mother|2005', 'How I Met Your Father|2022'],
  ['Blue Bloods|2010', 'Boston Blue|2025'],
  ['Roseanne|1988', 'The Conners|2018'],
  ['The Good Wife|2009', 'The Good Fight|2017', 'Elsbeth|2024'],
  ['black-ish|2014', 'grown-ish|2018', 'mixed-ish|2019'],
  ['Fire Country|2022', 'Sheriff Country|2025'],
  ['Power|2014', 'Power Book II: Ghost|2020', 'Power Book III: Raising Kanan|2021', 'Power Book IV: Force|2022'],
  ['JAG|1995', 'NCIS|2003'],
  ['Doctor Who|2005', 'Torchwood|2006', 'The Sarah Jane Adventures|2007'],
  ['The Office|2005', 'The Paper|2025'],
];

const MAX_RELATED = 15;

const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’.]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** The part of a title shared by its spin-offs: "NCIS: Los Angeles" -> "NCIS". */
const familyTitle = (name: string) => name.split(/:\s|\s[-–]\s/)[0].trim();
const hasSubtitle = (name: string) => familyTitle(name) !== name.trim();
const words = (s: string) => s.split(' ').length;
const contains = (text: string, part: string) => ` ${text} `.includes(` ${part} `);

const isEntry = (entry: string, show: Show) => {
  const [title, year] = entry.split('|');
  return plain(title) === plain(show.name) && !!show.premiered?.startsWith(year);
};

/** Whether two shows look like one family judging by their titles. */
export function sameFamily(show: Show, other: Show) {
  // Short titles are often shared by chance, so the shows must have something else in common too.
  if (!show.genres.some((g) => other.genres.includes(g))) return false;
  // Recap and companion shows ("Talking Dead") aren't part of the story.
  if (other.type !== show.type && ['Talk Show', 'News'].includes(other.type)) return false;
  const a = plain(familyTitle(show.name));
  const b = plain(familyTitle(other.name));
  if (!a || !b) return false;
  // "Lost" and another "Lost" are probably unrelated; "Lost" and "Lost: ..." probably aren't.
  if (a === b) return hasSubtitle(show.name) || hasSubtitle(other.name) || words(a) > 1;
  // "The Walking Dead" in "Fear the Walking Dead". One or two words would match far too much.
  return (words(a) >= 3 && contains(b, a)) || (words(b) >= 3 && contains(a, b));
}

/** Other shows of the same franchise, oldest first. */
export async function getRelatedShows(show: Show): Promise<Show[]> {
  const family = FAMILIES.find((f) => f.some((entry) => isEntry(entry, show))) ?? [];
  const entries = family.filter((entry) => !isEntry(entry, show));
  const [byTitle, ...listed] = await Promise.all([
    searchShows(familyTitle(show.name)).catch(() => []),
    ...entries.map((entry) =>
      searchShows(entry.split('|')[0])
        .then((found) => found.filter((s) => isEntry(entry, s)).slice(0, 1))
        .catch(() => [])
    ),
  ]);
  const found = new Map<number, Show>();
  for (const s of [...listed.flat(), ...byTitle.filter((s) => sameFamily(show, s))]) if (s.id !== show.id) found.set(s.id, s);
  return [...found.values()]
    .sort((a, b) => (a.premiered ?? '9').localeCompare(b.premiered ?? '9'))
    .slice(0, MAX_RELATED);
}
