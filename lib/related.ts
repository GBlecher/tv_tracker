import { searchShows, type Show } from './tvmaze';

/**
 * TVmaze lists connected shows on its website ("Relations") but not in its API. The families here
 * come first: big ones follow those pages, the rest are well-known spin-offs. Entries are
 * "Title|first year"; the year tells same-named shows apart and may be left out.
 */
const FAMILIES: string[][] = [
  // From TVmaze's relation pages
  ['9-1-1|2018', '9-1-1: Lone Star|2020', '9-1-1: Nashville|2025'],
  ['Chicago Fire|2012', 'Chicago P.D.|2014', 'Chicago Med|2015', 'Chicago Justice|2017'],
  [
    'Law & Order|1990', 'Law & Order: Special Victims Unit|1999', 'Law & Order: Criminal Intent|2001',
    'Law & Order: Trial by Jury|2005', 'Law & Order: UK|2009', 'Law & Order: LA|2010', 'Law & Order True Crime|2017',
    'Law & Order: Organized Crime|2021', 'Law & Order Toronto: Criminal Intent|2024', 'Homicide: Life on the Street|1993',
    'New York Undercover|1994', 'Conviction|2006',
  ],
  ['CSI: Crime Scene Investigation|2000', 'CSI: Miami|2002', 'CSI: NY|2004', 'CSI: Cyber|2015', 'CSI: Vegas|2021'],
  ['FBI|2018', 'FBI: Most Wanted|2020', 'FBI: International|2021', 'CIA|2026'],
  ['Criminal Minds|2005', 'Criminal Minds: Suspect Behavior|2011', 'Criminal Minds: Beyond Borders|2016'],
  ['The Rookie|2018', 'The Rookie: Feds|2022', 'The Rookie North'],
  ['Hawaii Five-0|2010', 'MacGyver|2016', 'Magnum P.I.|2018'],
  ["Grey's Anatomy|2005", 'Private Practice|2007', 'Station 19|2018'],
  [
    'The Walking Dead|2010', 'Fear the Walking Dead|2015', 'The Walking Dead: World Beyond|2020',
    'Tales of the Walking Dead|2022', 'The Walking Dead: Dead City|2023', 'The Walking Dead: Daryl Dixon|2023',
    'The Walking Dead: The Ones Who Live|2024',
  ],
  ['Breaking Bad|2008', 'Better Call Saul|2015'],
  ['Game of Thrones|2011', 'House of the Dragon|2022', 'A Knight of the Seven Kingdoms|2026'],
  ['The Big Bang Theory|2007', 'Young Sheldon|2017', "Georgie & Mandy's First Marriage|2024", 'Stuart Fails to Save the Universe'],
  [
    'Arrow|2012', 'The Flash|2014', 'Constantine|2014', 'Supergirl|2015', "DC's Legends of Tomorrow|2016", 'Black Lightning|2018',
    'Batwoman|2019', 'Superman & Lois|2021',
  ],
  // The Madison is left out on purpose: TVmaze lists it here, but it no longer shares a story with Yellowstone.
  ['Yellowstone|2018', '1883|2021', '1923|2022', 'Marshals|2026', 'Dutton Ranch|2026'],
  ['S.W.A.T.|2017', 'S.W.A.T. Exiles|2026'],
  ['The Rookies|1972', 'S.W.A.T.|1975'],
  // Well-known spin-offs
  [
    'JAG|1995', 'NCIS|2003', 'NCIS: Los Angeles|2009', 'NCIS: New Orleans|2014', "NCIS: Hawai'i|2021", 'NCIS: Sydney|2023',
    'NCIS: Origins|2024', 'NCIS: Tony & Ziva|2025',
  ],
  ['The Vampire Diaries|2009', 'The Originals|2013', 'Legacies|2018'],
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
  ['Doctor Who|2005', 'Torchwood|2006', 'The Sarah Jane Adventures|2007'],
  ['The Office|2005', 'The Paper|2025'],
];

/** Versions of the same show that don't share a story: remakes, reboots and foreign versions. */
const REMAKES: string[][] = [
  ['S.W.A.T.|1975', 'S.W.A.T.|2017'],
  ['Hawaii Five-O|1968', 'Hawaii Five-0|2010'],
  ['Magnum P.I.|1980', 'Magnum P.I.|2018'],
  ['MacGyver|1985', 'MacGyver|2016'],
  ['The Office|2001', 'The Office|2005'],
  ['Ghosts|2019', 'Ghosts|2021'],
  ['Shameless|2004', 'Shameless|2011'],
  ['The Flash|1990', 'The Flash|2014'],
  ['House of Cards|1990', 'House of Cards|2013'],
  ['Battlestar Galactica|1978', 'Battlestar Galactica|2004'],
  ['Charmed|1998', 'Charmed|2018'],
  ['Dynasty|1981', 'Dynasty|2017'],
  ['Lost in Space|1965', 'Lost in Space|2018'],
  ['The Equalizer|1985', 'The Equalizer|2021'],
  ['Matlock|1986', 'Matlock|2024'],
  ['Roswell|1999', 'Roswell, New Mexico|2019'],
];

const MAX_RELATED = 15;

export const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f'’ʻ‘.]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** The part of a title shared by its spin-offs: "NCIS: Los Angeles" -> "NCIS". */
const familyTitle = (name: string) => name.split(/:\s|\s[-–]\s/)[0].trim();
const hasSubtitle = (name: string) => familyTitle(name) !== name.trim();
export const isEntry = (entry: string, show: Pick<Show, 'name' | 'premiered'>) => {
  const [title, year] = entry.split('|');
  return plain(title) === plain(show.name) && (!year || !!show.premiered?.startsWith(year));
};

const isShort = (show: Show) => (show.averageRuntime ?? show.runtime ?? 60) < 15;

/**
 * Whether two shows are clearly one family by title, for spin-offs not listed above. Only the
 * "Title: Subtitle" pattern counts; anything looser links shows that merely sound alike.
 */
export function sameFamily(show: Show, other: Show) {
  if (plain(familyTitle(show.name)) !== plain(familyTitle(other.name))) return false;
  if (!hasSubtitle(show.name) && !hasSubtitle(other.name)) return false;
  // The titles can still agree by chance, so the shows must have more in common.
  if (show.language !== other.language || !show.genres.some((g) => other.genres.includes(g))) return false;
  // Leave out recap shows and web extras.
  if (other.type !== show.type && ['Talk Show', 'News'].includes(other.type)) return false;
  return isShort(show) || !isShort(other);
}

/** Finds the show for a "Title|year" entry. */
export const findEntry = (entry: string) =>
  searchShows(entry.split('|')[0]).then(
    (found) => found.find((s) => isEntry(entry, s)),
    () => undefined
  );

const groupOf = (groups: string[][], show: Show) =>
  (groups.find((g) => g.some((entry) => isEntry(entry, show))) ?? []).filter((entry) => !isEntry(entry, show));

const byAge = (shows: (Show | undefined)[]) =>
  shows.filter((s): s is Show => !!s).sort((a, b) => (a.premiered ?? '9').localeCompare(b.premiered ?? '9'));

/** Shows that share a story with this one, and separately its remakes. Oldest first. */
export async function getRelatedShows(show: Show): Promise<{ family: Show[]; remakes: Show[] }> {
  const byTitle = await searchShows(familyTitle(show.name)).catch(() => []);
  const resolve = (entries: string[]) =>
    Promise.all(entries.map(async (entry) => byTitle.find((s) => isEntry(entry, s)) ?? (await findEntry(entry))));
  const [listed, remakes] = await Promise.all([resolve(groupOf(FAMILIES, show)), resolve(groupOf(REMAKES, show))]);

  const family = new Map<number, Show>();
  for (const s of [...listed, ...byTitle.filter((o) => sameFamily(show, o))]) if (s && s.id !== show.id) family.set(s.id, s);
  for (const s of remakes) if (s) family.delete(s.id);
  return { family: byAge([...family.values()]).slice(0, MAX_RELATED), remakes: byAge(remakes) };
}
