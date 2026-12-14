// Authored stops on a 70 by 24 planning grid. The renderer projects these
// into either landscape or portrait before it draws roads or places landmarks.
type GridPoint = readonly [column: number, row: number];
export type Biome =
  | "meadow"
  | "village"
  | "hedge"
  | "river"
  | "island"
  | "library"
  | "mountain"
  | "orchard"
  | "market"
  | "cave"
  | "factory"
  | "desert"
  | "harbor"
  | "temple"
  | "fortress";
export interface ChapterMap {
  name: string;
  nameFr: string;
  biome: Biome;
  cores: readonly GridPoint[];
  sides: readonly GridPoint[];
  sideOrigins: readonly number[];
}

export const CHAPTER_MAPS: Readonly<Record<string, ChapterMap>> = {
  "first-programs": {
    name: "STARTER MEADOW",
    nameFr: "PRAIRIE DU DÉPART",
    biome: "meadow",
    cores: [
      [17, 6],
      [34, 12],
      [49, 6],
    ],
    sides: [
      [24, 18],
      [54, 17],
      [36, 20],
    ],
    sideOrigins: [0, 2, 1],
  },
  variables: {
    name: "CLOCKWORK VILLAGE",
    nameFr: "VILLAGE DES HORLOGES",
    biome: "village",
    cores: [
      [18, 14],
      [37, 7],
      [52, 14],
    ],
    sides: [
      [30, 18],
      [56, 5],
      [14, 5],
    ],
    sideOrigins: [0, 1, 0],
  },
  decisions: {
    name: "THE CROSSROADS",
    nameFr: "LES CARREFOURS",
    biome: "hedge",
    cores: [
      [18, 5],
      [35, 12],
      [54, 7],
    ],
    sides: [
      [13, 17],
      [48, 18],
      [32, 4],
    ],
    sideOrigins: [0, 2, 1],
  },
  loops: {
    name: "THE WINDING RIVER",
    nameFr: "LA RIVIÈRE SINUEUSE",
    biome: "river",
    cores: [
      [18, 5],
      [37, 10],
      [54, 5],
    ],
    sides: [
      [25, 18],
      [57, 17],
      [39, 20],
      [11, 17],
      [30, 3],
    ],
    sideOrigins: [0, 2, 1, 0, 1],
  },
  arrays: {
    name: "THE ISLAND CHAIN",
    nameFr: "L'ARCHIPEL",
    biome: "island",
    cores: [
      [17, 4],
      [35, 11],
      [53, 5],
    ],
    sides: [
      [18, 18],
      [53, 18],
      [38, 19],
      [30, 3],
    ],
    sideOrigins: [0, 2, 1, 1],
  },
  functions: {
    name: "THE LIBRARY DISTRICT",
    nameFr: "QUARTIER DES BIBLIOTHÈQUES",
    biome: "library",
    cores: [
      [16, 9],
      [35, 5],
      [53, 13],
    ],
    sides: [
      [23, 18],
      [55, 19],
      [12, 20],
    ],
    sideOrigins: [0, 2, 0],
  },
  pointers: {
    name: "THE MOUNTAIN PASS",
    nameFr: "LE COL DES MONTAGNES",
    biome: "mountain",
    cores: [
      [16, 8],
      [34, 16],
      [52, 8],
    ],
    sides: [
      [27, 5],
      [59, 18],
      [40, 20],
    ],
    sideOrigins: [0, 2, 1],
  },
  strings: {
    name: "THE ORCHARD MAZE",
    nameFr: "LE VERGER LABYRINTHE",
    biome: "orchard",
    cores: [
      [17, 5],
      [37, 14],
      [54, 7],
    ],
    sides: [
      [22, 18],
      [52, 18],
      [40, 4],
      [10, 20],
    ],
    sideOrigins: [0, 2, 1, 0],
  },
  structures: {
    name: "THE MARKET SQUARE",
    nameFr: "LA PLACE DU MARCHÉ",
    biome: "market",
    cores: [
      [21, 8],
      [37, 14],
      [54, 7],
    ],
    sides: [
      [21, 18],
      [55, 18],
      [39, 5],
    ],
    sideOrigins: [0, 2, 1],
  },
  "dynamic-memory": {
    name: "THE DEEP CAVERNS",
    nameFr: "LES CAVERNES PROFONDES",
    biome: "cave",
    cores: [
      [18, 15],
      [36, 7],
      [54, 14],
    ],
    sides: [
      [25, 4],
      [45, 19],
      [13, 7],
    ],
    sideOrigins: [0, 2, 0],
  },
  modular: {
    name: "THE MACHINE WORKS",
    nameFr: "LA CITÉ DES MACHINES",
    biome: "factory",
    cores: [
      [19, 6],
      [35, 16],
      [52, 8],
    ],
    sides: [
      [26, 19],
      [54, 18],
      [40, 4],
    ],
    sideOrigins: [0, 2, 1],
  },
  randomness: {
    name: "THE DICE DUNES",
    nameFr: "LES DUNES DU HASARD",
    biome: "desert",
    cores: [
      [19, 14],
      [38, 6],
      [55, 15],
    ],
    sides: [
      [20, 5],
      [42, 18],
      [59, 5],
    ],
    sideOrigins: [0, 2, 1],
  },
  files: {
    name: "THE OLD HARBOR",
    nameFr: "LE VIEUX PORT",
    biome: "harbor",
    cores: [
      [18, 6],
      [35, 14],
      [54, 8],
    ],
    sides: [
      [17, 16],
      [49, 18],
      [32, 4],
    ],
    sideOrigins: [0, 2, 1],
  },
  recursion: {
    name: "THE MIRROR TEMPLE",
    nameFr: "LE TEMPLE DES MIROIRS",
    biome: "temple",
    cores: [
      [16, 6],
      [36, 16],
      [53, 6],
    ],
    sides: [
      [20, 18],
      [52, 18],
      [37, 5],
    ],
    sideOrigins: [0, 2, 1],
  },
  "data-structures": {
    name: "THE FINAL FORTRESS",
    nameFr: "LA FORTERESSE FINALE",
    biome: "fortress",
    cores: [
      [18, 16],
      [37, 10],
      [54, 5],
    ],
    sides: [
      [20, 5],
      [52, 17],
      [37, 19],
    ],
    sideOrigins: [0, 2, 1],
  },
};
export const chapterMapFor = (id: string): ChapterMap =>
  CHAPTER_MAPS[id] ?? CHAPTER_MAPS["first-programs"];
