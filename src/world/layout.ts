/**
 * The island, laid out by hand. Units are metres, +x east, +z south, sea level y = 0.
 * Everything else in `world/` reads from here, so this is the file to edit to reshape the map.
 */
export type XZ = readonly [number, number];

/** Coastline control points (closed loop). The bay on the south side is the harbour. */
export const COAST: XZ[] = [
  [20, -228], [62, -214], [104, -232], [150, -214], [186, -178], [198, -142], [234, -112], [252, -66], [230, -30],
  [214, 2], [238, 36], [228, 78], [192, 106], [180, 138], [146, 158], [116, 152], [80, 148], [40, 148], [8, 160],
  [-26, 186], [-62, 214], [-98, 240], [-140, 218], [-162, 184], [-198, 160], [-224, 116], [-215, 70], [-228, 24],
  [-252, -18], [-244, -66], [-210, -96], [-208, -138], [-166, -188], [-112, -200], [-76, -232], [-30, -238],
];

/** Rounded hills: centre, height, radius (sigma). */
export const HILLS = [
  { x: 55, z: -85, h: 50, r: 50 },    // Mt. Shiomi
  { x: -112, z: -92, h: 34, r: 42 },  // West ridge
  { x: 162, z: 8, h: 17, r: 27 },     // East hill
  { x: 140, z: 66, h: 9, r: 18 },     // Shrine hill
  { x: -20, z: -158, h: 9, r: 26 },
  { x: -98, z: 214, h: 4, r: 24 },    // Lighthouse cape
];

export type RoadKind = 'paved' | 'gravel' | 'steps';
export interface RoadDef {
  id: string;
  kind: RoadKind;
  width: number;
  closed?: boolean;
  /** Dashed centre line. */
  centre?: boolean;
  points: XZ[];
}

/** Earlier roads win at junctions: open ends snap onto whatever was laid before them. */
export const ROADS: RoadDef[] = [
  {
    id: 'coast', kind: 'paved', width: 5.4, closed: true, centre: true,
    points: [
      [0, 125], [40, 120], [82, 121], [122, 130], [154, 127], [167, 100], [194, 82], [207, 52], [190, 24], [190, -8],
      [206, -36], [222, -70], [204, -99], [172, -121], [163, -156], [136, -184], [104, -202], [64, -186], [22, -202],
      [-28, -211], [-72, -201], [-106, -172], [-150, -165], [-180, -132], [-183, -93], [-216, -62], [-222, -24],
      [-199, 20], [-187, 66], [-194, 108], [-172, 141], [-134, 153], [-98, 168], [-66, 158], [-34, 146],
    ],
  },
  {
    id: 'mountain', kind: 'paved', width: 4.4,
    points: [
      [48, 121], [51, 96], [40, 72], [52, 47], [41, 22], [10, 14], [-8, -6], [10, -28], [6, -52],
      [-20, -62], [-34, -86], [-28, -114], [-48, -140], [-34, -168], [-40, -199],
    ],
  },
  {
    id: 'lane', kind: 'paved', width: 3.6,
    points: [[119, 129], [115, 112], [106, 97], [84, 91], [52, 96]],
  },
  {
    id: 'farm', kind: 'gravel', width: 3.4,
    points: [[-198, 48], [-166, 54], [-122, 46], [-80, 50], [-36, 46], [4, 53], [42, 68]],
  },
  {
    id: 'paddy', kind: 'gravel', width: 3,
    points: [[-80, 164], [-82, 132], [-79, 96], [-80, 50]],
  },
  {
    id: 'cape', kind: 'gravel', width: 3.2,
    points: [[-126, 159], [-130, 178], [-118, 194], [-104, 206]],
  },
  {
    id: 'summit', kind: 'gravel', width: 3.4,
    points: [
      [-33, -80], [-18, -103], [6, -126], [36, -139], [68, -136], [95, -116], [103, -85], [91, -58], [64, -45],
      [36, -53], [21, -78], [30, -103], [53, -112], [74, -100], [72, -84], [62, -77],
    ],
  },
  { id: 'shrineSteps', kind: 'steps', width: 2.4, points: [[112, 95], [118, 87], [130, 72]] },
];

export interface Paddy { x0: number; x1: number; z0: number; z1: number; level: number }

/** Terraced rice paddies stepping down towards the south coast road. */
export const PADDIES: Paddy[] = [
  { x0: -147, x1: -119, z0: 61, z1: 77, level: 6.6 }, { x0: -117, x1: -87, z0: 61, z1: 77, level: 6.6 },
  { x0: -147, x1: -119, z0: 79, z1: 96, level: 5.9 }, { x0: -117, x1: -87, z0: 79, z1: 96, level: 5.9 },
  { x0: -138, x1: -114, z0: 98, z1: 115, level: 5.2 }, { x0: -112, x1: -87, z0: 98, z1: 115, level: 5.2 },
  { x0: -124, x1: -89, z0: 117, z1: 137, level: 4.5 },
  { x0: -72, x1: -45, z0: 59, z1: 75, level: 6.6 }, { x0: -43, x1: -14, z0: 59, z1: 75, level: 6.6 },
  { x0: -72, x1: -45, z0: 77, z1: 95, level: 5.9 }, { x0: -43, x1: -14, z0: 77, z1: 95, level: 5.9 },
  { x0: -72, x1: -42, z0: 97, z1: 115, level: 5.2 }, { x0: -40, x1: -14, z0: 97, z1: 115, level: 5.2 },
  { x0: -73, x1: -42, z0: 117, z1: 136, level: 4.5 },
];

export interface Quay { x0: number; x1: number; z0: number; z1: number; y: number }
export const QUAY: Quay = { x0: 23, x1: 113, z0: 131, z1: 149, y: 1.7 };
export const PIER = { x: 74, z0: 149, z1: 186, width: 4.4 };

export type SiteKind =
  | 'home' | 'house' | 'shop' | 'coop' | 'farmhouse' | 'barn' | 'greenhouse' | 'field' | 'sunflowers'
  | 'lighthouse' | 'shrine' | 'lookout' | 'shed' | 'hall' | 'cafe' | 'garage' | 'restaurant' | 'garden' | 'pond';

/** A flattened plot. `rot` turns the front (+z) of whatever stands on it. */
export interface Site {
  kind: SiteKind; x: number; z: number; w: number; d: number; rot: number;
  /** Building variant. */
  style?: number;
  /** Ground treatment. */
  ground?: 'dirt' | 'grass' | 'soil' | 'gravel';
}

const S = 0, E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI;
export const SITES: Site[] = [
  { kind: 'home', x: 66, z: 107, w: 20, d: 15, rot: S, ground: 'dirt' },
  { kind: 'house', x: 90, z: 108, w: 14, d: 13, rot: S, style: 1, ground: 'dirt' },
  { kind: 'shop', x: 106, z: 114, w: 9, d: 9, rot: S + 0.06, ground: 'dirt' },
  { kind: 'garden', x: 79.6, z: 107, w: 5.8, d: 13, rot: S, ground: 'soil' },
  { kind: 'cafe', x: 28, z: 108, w: 15, d: 13, rot: S, ground: 'dirt' },
  { kind: 'hall', x: 6, z: 111, w: 15, d: 13, rot: S - 0.08, ground: 'gravel' },
  { kind: 'garage', x: 124.4, z: 112, w: 10, d: 12, rot: S, ground: 'gravel' },
  { kind: 'house', x: 36, z: 89, w: 13, d: 12, rot: E, style: 4, ground: 'dirt' },
  { kind: 'house', x: 70, z: 80, w: 14, d: 12, rot: S, style: 2, ground: 'dirt' },
  { kind: 'house', x: 92, z: 80, w: 13, d: 12, rot: S + 0.12, style: 5, ground: 'dirt' },
  { kind: 'house', x: 137.5, z: 113, w: 14, d: 12, rot: S - 0.15, style: 1, ground: 'dirt' },
  { kind: 'restaurant', x: 95.6, z: 136.2, w: 10, d: 8, rot: S, ground: 'dirt' },
  { kind: 'coop', x: 32, z: 140, w: 14, d: 14, rot: E, ground: 'dirt' },
  { kind: 'farmhouse', x: -58, z: 30, w: 20, d: 17, rot: S, ground: 'dirt' },
  { kind: 'barn', x: -38, z: 32, w: 12, d: 12, rot: S, ground: 'dirt' },
  { kind: 'greenhouse', x: -92, z: 31, w: 6.5, d: 18, rot: S, ground: 'grass' },
  { kind: 'greenhouse', x: -101, z: 31, w: 6.5, d: 18, rot: S, ground: 'grass' },
  { kind: 'field', x: -126, z: 27, w: 34, d: 22, rot: S, ground: 'soil' },
  { kind: 'sunflowers', x: -10, z: 35, w: 22, d: 14, rot: S, ground: 'soil' },
  { kind: 'lighthouse', x: -99, z: 216, w: 13, d: 13, rot: N, ground: 'gravel' },
  { kind: 'shrine', x: 138, z: 62, w: 21, d: 19, rot: Math.atan2(-8, 10), ground: 'gravel' },
  { kind: 'lookout', x: 54, z: -75, w: 17, d: 15, rot: S, ground: 'gravel' },
  { kind: 'pond', x: -25, z: -13, w: 15, d: 11, rot: S, ground: 'grass' },
  { kind: 'shed', x: -167, z: 70, w: 7, d: 6, rot: W, ground: 'dirt' },
];

export type TreeKind = 'broadleaf' | 'cedar' | 'pine' | 'bamboo';
/** Hand-placed groves: centre, radius, spacing between trunks. */
export interface Grove { x: number; z: number; r: number; gap: number; kinds: TreeKind[] }
export const GROVES: Grove[] = [
  // Mt. Shiomi: cedar plantations on the shoulders, mixed wood lower down
  { x: 60, z: -4, r: 44, gap: 4.5, kinds: ['broadleaf', 'broadleaf', 'cedar'] },
  { x: 112, z: -28, r: 36, gap: 4.6, kinds: ['cedar', 'broadleaf'] },
  { x: 62, z: -100, r: 34, gap: 5, kinds: ['cedar', 'broadleaf'] },
  { x: 134, z: -92, r: 36, gap: 4.5, kinds: ['cedar'] },
  { x: 60, z: -164, r: 32, gap: 4.8, kinds: ['cedar', 'broadleaf'] },
  { x: 118, z: -146, r: 32, gap: 5, kinds: ['broadleaf', 'cedar'] },
  // The pass
  { x: 8, z: -86, r: 28, gap: 4.5, kinds: ['cedar'] },
  { x: -10, z: -34, r: 24, gap: 4.5, kinds: ['broadleaf'] },
  { x: -64, z: -112, r: 34, gap: 4.3, kinds: ['cedar', 'cedar', 'broadleaf'] },
  { x: -2, z: -162, r: 28, gap: 4.8, kinds: ['broadleaf'] },
  // West ridge
  { x: -112, z: -92, r: 44, gap: 5, kinds: ['broadleaf', 'cedar'] },
  { x: -78, z: -52, r: 34, gap: 4.8, kinds: ['broadleaf'] },
  { x: -148, z: -44, r: 34, gap: 5.3, kinds: ['broadleaf'] },
  { x: -96, z: -150, r: 26, gap: 5.1, kinds: ['broadleaf'] },
  // Bamboo behind the farm
  { x: -34, z: 8, r: 17, gap: 2.5, kinds: ['bamboo'] },
  { x: -92, z: 0, r: 22, gap: 5.2, kinds: ['broadleaf'] },
  // Coastal woods that close in on the ring road between the bays
  { x: 152, z: -36, r: 26, gap: 4.8, kinds: ['broadleaf'] },
  { x: 176, z: -78, r: 26, gap: 4.6, kinds: ['broadleaf', 'cedar'] },
  { x: 96, z: -172, r: 26, gap: 4.8, kinds: ['broadleaf', 'cedar'] },
  { x: -146, z: -134, r: 26, gap: 4.8, kinds: ['broadleaf', 'cedar'] },
  { x: -186, z: -36, r: 24, gap: 5, kinds: ['broadleaf'] },
  { x: -150, z: 6, r: 24, gap: 5.6, kinds: ['broadleaf'] },
  // Shrine wood and the east hill
  { x: 142, z: 62, r: 27, gap: 4.2, kinds: ['cedar', 'cedar', 'broadleaf'] },
  { x: 160, z: 8, r: 34, gap: 5.1, kinds: ['broadleaf'] },
  { x: 92, z: 52, r: 24, gap: 5.4, kinds: ['broadleaf'] },
  { x: 14, z: 82, r: 17, gap: 5.6, kinds: ['broadleaf'] },
  { x: 106, z: 66, r: 9, gap: 2.4, kinds: ['bamboo'] },
  // Wind-bent pines on the shore
  { x: 168, z: 140, r: 20, gap: 7, kinds: ['pine'] },
  { x: 222, z: 62, r: 18, gap: 8, kinds: ['pine'] },
  { x: 236, z: -82, r: 20, gap: 8, kinds: ['pine'] },
  { x: 152, z: -202, r: 18, gap: 8, kinds: ['pine'] },
  { x: -46, z: -224, r: 20, gap: 8, kinds: ['pine'] },
  { x: -236, z: -46, r: 20, gap: 8, kinds: ['pine'] },
  { x: -206, z: 132, r: 18, gap: 8, kinds: ['pine'] },
  { x: -122, z: 208, r: 20, gap: 7.5, kinds: ['pine'] },
  { x: -66, z: 192, r: 20, gap: 8, kinds: ['pine'] },
];

/** Place names that fade in as you arrive. */
export const PLACES = [
  { x: 70, z: 112, r: 48, name: 'Minato Village', jp: '港村' },
  { x: -82, z: 92, r: 58, name: 'Tanada Paddies', jp: '棚田' },
  { x: -99, z: 212, r: 26, name: 'Shiomi Lighthouse', jp: '潮見灯台' },
  { x: 54, z: -75, r: 16, name: 'Mt. Shiomi Lookout', jp: '潮見山展望台' },
  { x: 136, z: 64, r: 15, name: 'Hilltop Shrine', jp: '丘の神社' },
  { x: -204, z: 34, r: 32, name: 'West Beach', jp: '西浜' },
  { x: -30, z: -78, r: 24, name: 'Cedar Pass', jp: '杉峠' },
  { x: -25, z: -13, r: 15, name: 'Kawasemi Pool', jp: '翡翠の淵' },
  { x: 40, z: -205, r: 46, name: 'North Cliffs', jp: '北の崖' },
];
