/**
 * Movies, and TV series, that share a world, in the order the story happens. TMDB knows the series a movie
 * belongs to, but not how series connect or what the story order is, so these are kept by hand. Movie IDs
 * are TMDB's, show IDs TVmaze's. `series` groups them on a movie's page.
 */
export interface WorldEntry {
  movie?: number;
  show?: number;
  series: string;
}
export interface World {
  key: string;
  name: string;
  story: WorldEntry[];
}

export const WORLDS: World[] = [
  {
    key: 'wizarding',
    name: 'Wizarding World',
    story: [
      { movie: 259316, series: 'Fantastic Beasts' }, // Fantastic Beasts and Where to Find Them
      { movie: 338952, series: 'Fantastic Beasts' }, // Fantastic Beasts: The Crimes of Grindelwald
      { movie: 338953, series: 'Fantastic Beasts' }, // Fantastic Beasts: The Secrets of Dumbledore
      { movie: 671, series: 'Harry Potter' }, // Harry Potter and the Philosopher's Stone
      { movie: 672, series: 'Harry Potter' }, // Harry Potter and the Chamber of Secrets
      { movie: 673, series: 'Harry Potter' }, // Harry Potter and the Prisoner of Azkaban
      { movie: 674, series: 'Harry Potter' }, // Harry Potter and the Goblet of Fire
      { movie: 675, series: 'Harry Potter' }, // Harry Potter and the Order of the Phoenix
      { movie: 767, series: 'Harry Potter' }, // Harry Potter and the Half-Blood Prince
      { movie: 12444, series: 'Harry Potter' }, // Harry Potter and the Deathly Hallows: Part 1
      { movie: 12445, series: 'Harry Potter' }, // Harry Potter and the Deathly Hallows: Part 2
    ],
  },
  {
    key: 'middle-earth',
    name: 'Middle-earth',
    story: [
      { show: 33352, series: 'TV series' }, // The Lord of the Rings: The Rings of Power
      { movie: 839033, series: 'Stand-alone movies' }, // The Lord of the Rings: The War of the Rohirrim
      { movie: 49051, series: 'The Hobbit' }, // The Hobbit: An Unexpected Journey
      { movie: 57158, series: 'The Hobbit' }, // The Hobbit: The Desolation of Smaug
      { movie: 122917, series: 'The Hobbit' }, // The Hobbit: The Battle of the Five Armies
      { movie: 1090869, series: 'Stand-alone movies' }, // The Hunt for Gollum
      { movie: 120, series: 'The Lord of the Rings' }, // The Lord of the Rings: The Fellowship of the Ring
      { movie: 121, series: 'The Lord of the Rings' }, // The Lord of the Rings: The Two Towers
      { movie: 122, series: 'The Lord of the Rings' }, // The Lord of the Rings: The Return of the King
    ],
  },
  {
    key: 'star-wars',
    name: 'Star Wars',
    story: [
      { show: 52339, series: 'TV series' }, // Star Wars: The Acolyte
      { movie: 1893, series: 'Skywalker saga' }, // Star Wars: Episode I - The Phantom Menace
      { movie: 1894, series: 'Skywalker saga' }, // Star Wars: Episode II - Attack of the Clones
      { movie: 12180, series: 'Stand-alone movies' }, // Star Wars: The Clone Wars
      { show: 563, series: 'TV series' }, // Star Wars: The Clone Wars
      { movie: 1895, series: 'Skywalker saga' }, // Star Wars: Episode III - Revenge of the Sith
      { show: 49190, series: 'TV series' }, // Star Wars: The Bad Batch
      { movie: 348350, series: 'Stand-alone movies' }, // Solo: A Star Wars Story
      { show: 52260, series: 'TV series' }, // Obi-Wan Kenobi
      { show: 52341, series: 'TV series' }, // Andor
      { show: 117, series: 'TV series' }, // Star Wars Rebels
      { movie: 330459, series: 'Stand-alone movies' }, // Rogue One: A Star Wars Story
      { movie: 11, series: 'Skywalker saga' }, // Star Wars
      { movie: 1891, series: 'Skywalker saga' }, // The Empire Strikes Back
      { movie: 1892, series: 'Skywalker saga' }, // Return of the Jedi
      { show: 38963, series: 'TV series' }, // The Mandalorian
      { show: 52523, series: 'TV series' }, // The Book of Boba Fett
      { show: 52343, series: 'TV series' }, // Ahsoka
      { show: 62271, series: 'TV series' }, // Star Wars: Skeleton Crew
      { movie: 1228710, series: 'Stand-alone movies' }, // The Mandalorian and Grogu
      { show: 36483, series: 'TV series' }, // Star Wars Resistance
      { movie: 140607, series: 'Skywalker saga' }, // Star Wars: The Force Awakens
      { movie: 181808, series: 'Skywalker saga' }, // Star Wars: The Last Jedi
      { movie: 181812, series: 'Skywalker saga' }, // Star Wars: The Rise of Skywalker
      { movie: 1417668, series: 'Stand-alone movies' }, // Star Wars: Starfighter
    ],
  },
  {
    key: 'mcu',
    name: 'Marvel Cinematic Universe',
    story: [
      { movie: 1771, series: 'Captain America' }, // Captain America: The First Avenger
      { show: 336, series: 'TV series' }, // Marvel's Agent Carter
      { movie: 299537, series: 'Captain Marvel' }, // Captain Marvel
      { movie: 1726, series: 'Iron Man' }, // Iron Man
      { movie: 10138, series: 'Iron Man' }, // Iron Man 2
      { movie: 1724, series: 'More movies' }, // The Incredible Hulk
      { movie: 10195, series: 'Thor' }, // Thor
      { movie: 24428, series: 'The Avengers' }, // The Avengers
      { movie: 76338, series: 'Thor' }, // Thor: The Dark World
      { movie: 68721, series: 'Iron Man' }, // Iron Man 3
      { movie: 100402, series: 'Captain America' }, // Captain America: The Winter Soldier
      { movie: 118340, series: 'Guardians of the Galaxy' }, // Guardians of the Galaxy
      { movie: 283995, series: 'Guardians of the Galaxy' }, // Guardians of the Galaxy Vol. 2
      { show: 1369, series: 'TV series' }, // Marvel's Daredevil
      { show: 1370, series: 'TV series' }, // Marvel's Jessica Jones
      { movie: 99861, series: 'The Avengers' }, // Avengers: Age of Ultron
      { movie: 102899, series: 'Ant-Man' }, // Ant-Man
      { show: 2174, series: 'TV series' }, // Marvel's Luke Cage
      { show: 2175, series: 'TV series' }, // Marvel's Iron Fist
      { show: 2176, series: 'TV series' }, // Marvel's The Defenders
      { movie: 271110, series: 'Captain America' }, // Captain America: Civil War
      { movie: 497698, series: 'More movies' }, // Black Widow
      { movie: 315635, series: 'Spider-Man' }, // Spider-Man: Homecoming
      { movie: 284054, series: 'Black Panther' }, // Black Panther
      { show: 16544, series: 'TV series' }, // Marvel's The Punisher
      { movie: 284052, series: 'Doctor Strange' }, // Doctor Strange
      { movie: 284053, series: 'Thor' }, // Thor: Ragnarok
      { movie: 363088, series: 'Ant-Man' }, // Ant-Man and the Wasp
      { movie: 299536, series: 'The Avengers' }, // Avengers: Infinity War
      { movie: 299534, series: 'The Avengers' }, // Avengers: Endgame
      { show: 41007, series: 'TV series' }, // Loki
      { show: 41750, series: 'TV series' }, // What If...?
      { show: 41748, series: 'TV series' }, // WandaVision
      { movie: 566525, series: 'More movies' }, // Shang-Chi and the Legend of the Ten Rings
      { show: 41749, series: 'TV series' }, // The Falcon and The Winter Soldier
      { movie: 429617, series: 'Spider-Man' }, // Spider-Man: Far From Home
      { movie: 524434, series: 'More movies' }, // Eternals
      { movie: 453395, series: 'Doctor Strange' }, // Doctor Strange in the Multiverse of Madness
      { movie: 634649, series: 'Spider-Man' }, // Spider-Man: No Way Home
      { show: 43102, series: 'TV series' }, // Hawkeye
      { show: 43518, series: 'TV series' }, // Moon Knight
      { show: 58950, series: 'TV series' }, // Echo
      { show: 43517, series: 'TV series' }, // She-Hulk: Attorney at Law
      { show: 43519, series: 'TV series' }, // Ms. Marvel
      { movie: 616037, series: 'Thor' }, // Thor: Love and Thunder
      { movie: 505642, series: 'Black Panther' }, // Black Panther: Wakanda Forever
      { show: 47859, series: 'TV series' }, // Ironheart
      { movie: 640146, series: 'Ant-Man' }, // Ant-Man and the Wasp: Quantumania
      { movie: 447365, series: 'Guardians of the Galaxy' }, // Guardians of the Galaxy Vol. 3
      { show: 52352, series: 'TV series' }, // Secret Invasion
      { movie: 609681, series: 'Captain Marvel' }, // The Marvels
      { movie: 533535, series: 'More movies' }, // Deadpool & Wolverine
      { show: 58948, series: 'TV series' }, // Agatha All Along
      { show: 63234, series: 'TV series' }, // Daredevil: Born Again
      { movie: 822119, series: 'Captain America' }, // Captain America: Brave New World
      { movie: 986056, series: 'More movies' }, // Thunderbolts*
      { movie: 617126, series: 'More movies' }, // The Fantastic Four: First Steps
      { show: 62569, series: 'TV series' }, // Wonder Man
      { movie: 969681, series: 'Spider-Man' }, // Spider-Man: Brand New Day
      { movie: 1003596, series: 'The Avengers' }, // Avengers: Doomsday
      { movie: 1003598, series: 'The Avengers' }, // Avengers: Secret Wars
    ],
  },
  {
    key: 'x-men',
    name: 'X-Men',
    story: [
      { movie: 49538, series: 'The beginnings' }, // X-Men: First Class
      { movie: 127585, series: 'The beginnings' }, // X-Men: Days of Future Past
      { movie: 2080, series: 'Wolverine' }, // X-Men Origins: Wolverine
      { movie: 246655, series: 'The beginnings' }, // X-Men: Apocalypse
      { movie: 320288, series: 'The beginnings' }, // Dark Phoenix
      { movie: 36657, series: 'X-Men' }, // X-Men
      { movie: 36658, series: 'X-Men' }, // X2
      { movie: 36668, series: 'X-Men' }, // X-Men: The Last Stand
      { movie: 76170, series: 'Wolverine' }, // The Wolverine
      { movie: 293660, series: 'Deadpool' }, // Deadpool
      { movie: 383498, series: 'Deadpool' }, // Deadpool 2
      { movie: 533535, series: 'Deadpool' }, // Deadpool & Wolverine
      { movie: 340102, series: 'Stand-alone movies' }, // The New Mutants
      { movie: 263115, series: 'Wolverine' }, // Logan
    ],
  },
  {
    key: 'dceu',
    name: 'DC Extended Universe',
    story: [
      { movie: 297762, series: 'Wonder Woman' }, // Wonder Woman
      { movie: 464052, series: 'Wonder Woman' }, // Wonder Woman 1984
      { movie: 49521, series: 'Superman & Justice League' }, // Man of Steel
      { movie: 209112, series: 'Superman & Justice League' }, // Batman v Superman: Dawn of Justice
      { movie: 297761, series: 'Suicide Squad' }, // Suicide Squad
      { movie: 141052, series: 'Superman & Justice League' }, // Justice League
      { movie: 297802, series: 'Aquaman' }, // Aquaman
      { movie: 287947, series: 'Shazam!' }, // Shazam!
      { movie: 495764, series: 'Suicide Squad' }, // Birds of Prey (and the Fantabulous Emancipation of One Harley Quinn)
      { movie: 436969, series: 'Suicide Squad' }, // The Suicide Squad
      { movie: 436270, series: 'More movies' }, // Black Adam
      { movie: 594767, series: 'Shazam!' }, // Shazam! Fury of the Gods
      { movie: 298618, series: 'More movies' }, // The Flash
      { movie: 565770, series: 'More movies' }, // Blue Beetle
      { movie: 572802, series: 'Aquaman' }, // Aquaman and the Lost Kingdom
    ],
  },
  {
    key: 'dcu',
    name: 'DC Universe',
    story: [
      { show: 66738, series: 'TV series' }, // Creature Commandos
      { movie: 1061474, series: 'Movies' }, // Superman
      { show: 50603, series: 'TV series' }, // Peacemaker
      { movie: 1081003, series: 'Movies' }, // Supergirl
      { show: 44776, series: 'TV series' }, // Lanterns
      { movie: 1400940, series: 'Movies' }, // Clayface
    ],
  },
  {
    key: 'jurassic',
    name: 'Jurassic Park',
    story: [
      { movie: 329, series: 'Jurassic Park' }, // Jurassic Park
      { movie: 330, series: 'Jurassic Park' }, // The Lost World: Jurassic Park
      { movie: 331, series: 'Jurassic Park' }, // Jurassic Park III
      { movie: 135397, series: 'Jurassic World' }, // Jurassic World
      { movie: 351286, series: 'Jurassic World' }, // Jurassic World: Fallen Kingdom
      { movie: 507086, series: 'Jurassic World' }, // Jurassic World Dominion
      { movie: 1234821, series: 'Jurassic World' }, // Jurassic World Rebirth
    ],
  },
  {
    key: 'conjuring',
    name: 'The Conjuring Universe',
    story: [
      { movie: 439079, series: 'The Nun' }, // The Nun
      { movie: 396422, series: 'Annabelle' }, // Annabelle: Creation
      { movie: 968051, series: 'The Nun' }, // The Nun II
      { movie: 250546, series: 'Annabelle' }, // Annabelle
      { movie: 138843, series: 'The Conjuring' }, // The Conjuring
      { movie: 521029, series: 'Annabelle' }, // Annabelle Comes Home
      { movie: 480414, series: 'Stand-alone movies' }, // The Curse of La Llorona
      { movie: 259693, series: 'The Conjuring' }, // The Conjuring 2
      { movie: 423108, series: 'The Conjuring' }, // The Conjuring: The Devil Made Me Do It
      { movie: 1038392, series: 'The Conjuring' }, // The Conjuring: Last Rites
    ],
  },
  {
    key: 'fast',
    name: 'Fast & Furious',
    story: [
      { movie: 9799, series: 'Fast & Furious' }, // The Fast and the Furious
      { movie: 584, series: 'Fast & Furious' }, // 2 Fast 2 Furious
      { movie: 13804, series: 'Fast & Furious' }, // Fast & Furious
      { movie: 51497, series: 'Fast & Furious' }, // Fast Five
      { movie: 82992, series: 'Fast & Furious' }, // Fast & Furious 6
      { movie: 9615, series: 'Fast & Furious' }, // The Fast and the Furious: Tokyo Drift
      { movie: 168259, series: 'Fast & Furious' }, // Furious 7
      { movie: 337339, series: 'Fast & Furious' }, // The Fate of the Furious
      { movie: 384018, series: 'Spin-off' }, // Fast & Furious Presents: Hobbs & Shaw
      { movie: 385128, series: 'Fast & Furious' }, // F9
      { movie: 385687, series: 'Fast & Furious' }, // Fast X
    ],
  },
  {
    key: 'alien-predator',
    name: 'Alien & Predator',
    story: [
      { movie: 766507, series: 'Predator' }, // Prey
      { movie: 106, series: 'Predator' }, // Predator
      { movie: 169, series: 'Predator' }, // Predator 2
      { movie: 395, series: 'Alien vs. Predator' }, // AVP: Alien vs. Predator
      { movie: 440, series: 'Alien vs. Predator' }, // Aliens vs Predator: Requiem
      { movie: 346910, series: 'Predator' }, // The Predator
      { movie: 34851, series: 'Predator' }, // Predators
      { movie: 70981, series: 'Alien prequels' }, // Prometheus
      { movie: 126889, series: 'Alien prequels' }, // Alien: Covenant
      { show: 52336, series: 'TV series' }, // Alien: Earth
      { movie: 348, series: 'Alien' }, // Alien
      { movie: 945961, series: 'Alien' }, // Alien: Romulus
      { movie: 679, series: 'Alien' }, // Aliens
      { movie: 8077, series: 'Alien' }, // Alien³
      { movie: 8078, series: 'Alien' }, // Alien Resurrection
      { movie: 1242898, series: 'Predator' }, // Predator: Badlands
    ],
  },
  {
    key: 'hunger-games',
    name: 'The Hunger Games',
    story: [
      { movie: 695721, series: 'Prequels' }, // The Hunger Games: The Ballad of Songbirds & Snakes
      { movie: 1300968, series: 'Prequels' }, // The Hunger Games: Sunrise on the Reaping
      { movie: 70160, series: 'The Hunger Games' }, // The Hunger Games
      { movie: 101299, series: 'The Hunger Games' }, // The Hunger Games: Catching Fire
      { movie: 131631, series: 'The Hunger Games' }, // The Hunger Games: Mockingjay - Part 1
      { movie: 131634, series: 'The Hunger Games' }, // The Hunger Games: Mockingjay - Part 2
    ],
  },
  {
    key: 'despicable-me',
    name: 'Despicable Me',
    story: [
      { movie: 211672, series: 'Minions' }, // Minions
      { movie: 438148, series: 'Minions' }, // Minions: The Rise of Gru
      { movie: 20352, series: 'Despicable Me' }, // Despicable Me
      { movie: 93456, series: 'Despicable Me' }, // Despicable Me 2
      { movie: 324852, series: 'Despicable Me' }, // Despicable Me 3
      { movie: 519182, series: 'Despicable Me' }, // Despicable Me 4
    ],
  },
  {
    key: 'transformers',
    name: 'Transformers',
    story: [
      { movie: 424783, series: 'Bumblebee & Rise of the Beasts' }, // Bumblebee
      { movie: 667538, series: 'Bumblebee & Rise of the Beasts' }, // Transformers: Rise of the Beasts
      { movie: 1858, series: 'Transformers' }, // Transformers
      { movie: 8373, series: 'Transformers' }, // Transformers: Revenge of the Fallen
      { movie: 38356, series: 'Transformers' }, // Transformers: Dark of the Moon
      { movie: 91314, series: 'Transformers' }, // Transformers: Age of Extinction
      { movie: 335988, series: 'Transformers' }, // Transformers: The Last Knight
    ],
  },
  {
    key: 'shrek',
    name: 'Shrek',
    story: [
      { movie: 417859, series: 'Puss in Boots' }, // Puss in Boots
      { movie: 808, series: 'Shrek' }, // Shrek
      { movie: 809, series: 'Shrek' }, // Shrek 2
      { movie: 810, series: 'Shrek' }, // Shrek the Third
      { movie: 10192, series: 'Shrek' }, // Shrek Forever After
      { movie: 315162, series: 'Puss in Boots' }, // Puss in Boots: The Last Wish
    ],
  },
  {
    key: 'kingsman',
    name: 'Kingsman',
    story: [
      { movie: 476669, series: 'Prequel' }, // The King's Man
      { movie: 207703, series: 'Kingsman' }, // Kingsman: The Secret Service
      { movie: 343668, series: 'Kingsman' }, // Kingsman: The Golden Circle
    ],
  },
  {
    key: 'john-wick',
    name: 'John Wick',
    story: [
      { show: 34364, series: 'TV series' }, // The Continental: From the World of John Wick
      { movie: 245891, series: 'John Wick' }, // John Wick
      { movie: 324552, series: 'John Wick' }, // John Wick: Chapter 2
      { movie: 458156, series: 'John Wick' }, // John Wick: Chapter 3 - Parabellum
      { movie: 541671, series: 'Spin-off' }, // Ballerina
      { movie: 603692, series: 'John Wick' }, // John Wick: Chapter 4
    ],
  },
  {
    key: 'monsterverse',
    name: 'MonsterVerse',
    story: [
      { movie: 293167, series: 'Kong' }, // Kong: Skull Island
      { movie: 124905, series: 'Godzilla' }, // Godzilla
      { show: 60090, series: 'TV series' }, // Monarch: Legacy of Monsters
      { movie: 373571, series: 'Godzilla' }, // Godzilla: King of the Monsters
      { movie: 399566, series: 'Godzilla x Kong' }, // Godzilla vs. Kong
      { movie: 823464, series: 'Godzilla x Kong' }, // Godzilla x Kong: The New Empire
      { movie: 1288438, series: 'Godzilla x Kong' }, // Godzilla x Kong: Supernova
    ],
  },
  {
    key: 'monsters-inc',
    name: 'Monsters, Inc.',
    story: [
      { movie: 62211, series: 'Monsters, Inc.' }, // Monsters University
      { movie: 585, series: 'Monsters, Inc.' }, // Monsters, Inc.
      { show: 41698, series: 'TV series' }, // Monsters at Work
    ],
  },
  {
    key: 'rocky',
    name: 'Rocky',
    story: [
      { movie: 1366, series: 'Rocky' }, // Rocky
      { movie: 1367, series: 'Rocky' }, // Rocky II
      { movie: 1371, series: 'Rocky' }, // Rocky III
      { movie: 1374, series: 'Rocky' }, // Rocky IV
      { movie: 1375, series: 'Rocky' }, // Rocky V
      { movie: 1246, series: 'Rocky' }, // Rocky Balboa
      { movie: 312221, series: 'Creed' }, // Creed
      { movie: 480530, series: 'Creed' }, // Creed II
      { movie: 677179, series: 'Creed' }, // Creed III
    ],
  },
  {
    key: 'oceans',
    name: "Ocean's",
    story: [
      { movie: 161, series: "Ocean's" }, // Ocean's Eleven
      { movie: 163, series: "Ocean's" }, // Ocean's Twelve
      { movie: 298, series: "Ocean's" }, // Ocean's Thirteen
      { movie: 402900, series: 'Spin-off' }, // Ocean's Eight
    ],
  },
  {
    key: 'indiana-jones',
    name: 'Indiana Jones',
    story: [
      { movie: 87, series: 'Indiana Jones' }, // Indiana Jones and the Temple of Doom
      { movie: 85, series: 'Indiana Jones' }, // Raiders of the Lost Ark
      { movie: 89, series: 'Indiana Jones' }, // Indiana Jones and the Last Crusade
      { movie: 217, series: 'Indiana Jones' }, // Indiana Jones and the Kingdom of the Crystal Skull
      { movie: 335977, series: 'Indiana Jones' }, // Indiana Jones and the Dial of Destiny
    ],
  },
  {
    key: 'breaking-bad',
    name: 'Breaking Bad',
    story: [
      { show: 618, series: 'TV series' }, // Better Call Saul
      { show: 169, series: 'TV series' }, // Breaking Bad
      { movie: 559969, series: 'Movie' }, // El Camino: A Breaking Bad Movie
    ],
  },
  {
    key: 'purge',
    name: 'The Purge',
    story: [
      { movie: 442249, series: 'The Purge' }, // The First Purge
      { movie: 158015, series: 'The Purge' }, // The Purge
      { movie: 238636, series: 'The Purge' }, // The Purge: Anarchy
      { movie: 316727, series: 'The Purge' }, // The Purge: Election Year
      { movie: 602223, series: 'The Purge' }, // The Forever Purge
    ],
  },
  {
    key: 'insidious',
    name: 'Insidious',
    story: [
      { movie: 280092, series: 'Insidious' }, // Insidious: Chapter 3
      { movie: 406563, series: 'Insidious' }, // Insidious: The Last Key
      { movie: 49018, series: 'Insidious' }, // Insidious
      { movie: 91586, series: 'Insidious' }, // Insidious: Chapter 2
      { movie: 614479, series: 'Insidious' }, // Insidious: The Red Door
    ],
  },
  {
    key: 'saw',
    name: 'Saw',
    story: [
      { movie: 176, series: 'Saw' }, // Saw
      { movie: 951491, series: 'Saw' }, // Saw X
      { movie: 215, series: 'Saw' }, // Saw II
      { movie: 214, series: 'Saw' }, // Saw III
      { movie: 663, series: 'Saw' }, // Saw IV
      { movie: 11917, series: 'Saw' }, // Saw V
      { movie: 22804, series: 'Saw' }, // Saw VI
      { movie: 41439, series: 'Saw' }, // Saw 3D
      { movie: 298250, series: 'Saw' }, // Jigsaw
      { movie: 602734, series: 'Spin-off' }, // Spiral: From the Book of Saw
    ],
  },
  {
    key: 'final-destination',
    name: 'Final Destination',
    story: [
      { movie: 55779, series: 'Final Destination' }, // Final Destination 5
      { movie: 9532, series: 'Final Destination' }, // Final Destination
      { movie: 9358, series: 'Final Destination' }, // Final Destination 2
      { movie: 9286, series: 'Final Destination' }, // Final Destination 3
      { movie: 19912, series: 'Final Destination' }, // The Final Destination
      { movie: 574475, series: 'Final Destination' }, // Final Destination Bloodlines
    ],
  },
  {
    key: 'quiet-place',
    name: 'A Quiet Place',
    story: [
      { movie: 762441, series: 'Prequel' }, // A Quiet Place: Day One
      { movie: 447332, series: 'A Quiet Place' }, // A Quiet Place
      { movie: 520763, series: 'A Quiet Place' }, // A Quiet Place Part II
    ],
  },
  {
    key: 'star-trek',
    name: 'Star Trek movies',
    story: [
      { movie: 152, series: 'The original crew' }, // Star Trek: The Motion Picture
      { movie: 154, series: 'The original crew' }, // Star Trek II: The Wrath of Khan
      { movie: 157, series: 'The original crew' }, // Star Trek III: The Search for Spock
      { movie: 168, series: 'The original crew' }, // Star Trek IV: The Voyage Home
      { movie: 172, series: 'The original crew' }, // Star Trek V: The Final Frontier
      { movie: 174, series: 'The original crew' }, // Star Trek VI: The Undiscovered Country
      { movie: 193, series: 'The Next Generation' }, // Star Trek: Generations
      { movie: 199, series: 'The Next Generation' }, // Star Trek: First Contact
      { movie: 200, series: 'The Next Generation' }, // Star Trek: Insurrection
      { movie: 201, series: 'The Next Generation' }, // Star Trek: Nemesis
      { movie: 13475, series: 'The new timeline' }, // Star Trek
      { movie: 54138, series: 'The new timeline' }, // Star Trek Into Darkness
      { movie: 188927, series: 'The new timeline' }, // Star Trek Beyond
    ],
  },
];

export const worldsOf = (movieId: number) => WORLDS.filter((w) => w.story.some((e) => e.movie === movieId));
