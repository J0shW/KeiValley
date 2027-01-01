/**
 * The island, laid out by hand. Units are metres, +x east, +z south, sea level y = 0.
 * Everything else in `world/` reads from here, so this is the file to edit to reshape the map.
 * The mainland has a file of its own, `mainland.ts`, and joins the same lists.
 */
import { smoothstep } from '../core/math';
import { ISLET_LANDS, ISLET_PLACES } from './islets';
import { MAINLAND, MAINLAND_PLACES, MAINLAND_ROADS, MAINLAND_SITES, MAINLAND_TERRACES } from './mainland';
import type { Terraces } from './terraces';

export type XZ = readonly [number, number];

/** Coastline control points (closed loop). The bay on the south side is the harbour. */
export const COAST: XZ[] = [
  // North harbour and the tea coast
  [-84, -228], [-94, -270], [-122, -310], [-114, -356], [-72, -392], [-20, -406], [30, -398], [60, -374], [80, -346], [112, -342], [134, -368], [176, -400], [228, -408], [278, -384],
  // The far side, down to the school
  [312, -342], [334, -296], [370, -264], [400, -216], [406, -164], [382, -118], [354, -88], [344, -40], [360, 0], [348, 46], [312, 72], [276, 62], [250, 74],
  // Village side
  [228, 82], [192, 106], [180, 138], [146, 158], [116, 152], [80, 148], [40, 148], [8, 160],
  [-26, 186], [-62, 214], [-98, 240], [-140, 218], [-162, 184], [-198, 160], [-224, 116], [-215, 70], [-228, 24],
  [-252, -18], [-244, -66], [-210, -96], [-208, -138], [-166, -188], [-116, -202],
];

/** Rounded hills: centre, height, radius (sigma). */
export const HILLS = [
  { x: 55, z: -85, h: 50, r: 50 },    // Mt. Shiomi
  { x: -112, z: -92, h: 34, r: 42 },  // West ridge
  { x: 162, z: 8, h: 17, r: 27 },     // East hill
  { x: 140, z: 66, h: 9, r: 18 },     // Shrine hill
  { x: -20, z: -158, h: 9, r: 26 },
  { x: -98, z: 214, h: 4, r: 24 },    // Lighthouse cape
  { x: 240, z: -192, h: 46, r: 46 },  // Mt. Kasumi, no steeper than its road can climb
  { x: 168, z: -200, h: 16, r: 30 },
  { x: -18, z: -300, h: 17, r: 36 },  // Tea hills
  { x: 204, z: -318, h: 13, r: 30 },
  { x: 348, z: -164, h: 15, r: 26 },
];

/** A body of land: its shoreline, and the particular ways that shore is shaped. */
export interface Landmass {
  id: string;
  coast: XZ[];
  /** How finely the shoreline curve is cut. */
  edges: number;
  /** Harbour fronts and other built shores, kept straight. */
  calm: { x: number; z: number; r: number }[];
  /** 0 for beaches, 1 for cliffs. */
  cliff: (x: number, z: number) => number;
  /** Big country, shaped to suit its roads, with mountains wherever there aren't any. */
  relief?: Box & { peaks: { x: number; z: number; h: number; r: number }[] };
}
export interface Box { x0: number; x1: number; z0: number; z1: number }
export interface River { id: string; width: number; /** x, z and water level, from the hills to the sea. */ points: (readonly [number, number, number])[] }
export const LANDS: Landmass[] = [
  {
    id: 'shiomi', coast: COAST, edges: 320, calm: [{ x: 68, z: 150, r: 80 }],
    cliff: (x, z) => Math.max(
      smoothstep(-120, -180, z) * smoothstep(-150, -60, x) * smoothstep(34, 78, Math.hypot(x - 96, z + 342)),
      smoothstep(120, 200, x) * smoothstep(20, -40, z),
      smoothstep(40, 14, Math.hypot(x + 98, z - 222))),
  },
  MAINLAND,
  ...ISLET_LANDS,
];
/** The square of map worth drawing, sea included. Everything beyond is open water. */
export const BOUNDS = { x0: -1408, x1: 2688, z0: -3456, z1: 640 };
/** The part of it that is Shiomi Island. */
export const ISLAND: Box = { x0: -512, x1: 512, z0: -460, z1: 512 };
export const onIsland = (p: { x: number; z: number }) => p.x > ISLAND.x0 && p.x < ISLAND.x1 && p.z > ISLAND.z0 && p.z < ISLAND.z1;

export type RoadKind = 'paved' | 'gravel' | 'steps';
export interface RoadDef {
  id: string;
  kind: RoadKind;
  width: number;
  closed?: boolean;
  /** Dashed centre line. */
  centre?: boolean;
  points: XZ[];
  /** Borrow the surface painted for a road of this width. */
  look?: number;
  /** Built as you come near, along with everything beside it. */
  mainland?: boolean;
  /** Road levels to aim for, as [x, z, height]. Without these a road follows the ground. */
  profile?: (readonly [number, number, number])[];
  /** The stretch that has been surfaced, if the money ran out before the end. From here, onwards, to there. */
  tarmac?: { from: XZ; to: XZ };
  /** Lettering for tunnel mouths. */
  names?: { tunnel?: string };
  /** Climbs back and forth, close enough above itself that one leg shapes the ground beside another. */
  stacked?: boolean;
  /** Stretches that leave the ground. */
  spans?: { kind: 'bridge' | 'tunnel'; from: XZ; to: XZ }[];
}
/** Clear height inside a tunnel. */
export const TUNNEL_HEIGHT = 4.6;

/** Earlier roads win at junctions: open ends snap onto whatever was laid before them. */
export const ROADS: RoadDef[] = [
  {
    // Surfaced through the village. The rest was going to be done the year after
    id: 'coast', kind: 'paved', width: 5.4, closed: true, centre: true, tarmac: { from: [-84, 165], to: [172, 94] },
    points: [
      [0, 125], [40, 120], [82, 121], [122, 130], [154, 127], [167, 100], [194, 82], [207, 52], [190, 24], [190, -8],
      [206, -36], [222, -70], [204, -99], [172, -121], [163, -156], [136, -184], [104, -202], [64, -186], [22, -202],
      [-28, -211], [-72, -201], [-106, -172], [-150, -165], [-180, -132], [-183, -93], [-216, -62], [-222, -24],
      [-199, 20], [-187, 66], [-194, 108], [-172, 141], [-134, 153], [-98, 168], [-66, 158], [-34, 146],
    ],
  },
  {
    id: 'mountain', kind: 'gravel', width: 4.4,
    points: [
      [48, 121], [51, 96], [40, 72], [52, 47], [41, 22], [10, 14], [-8, -6], [10, -28], [6, -52],
      [-20, -62], [-34, -86], [-28, -114], [-48, -140], [-36, -167], [-37, -190], [-28, -211],
    ],
  },
  {
    id: 'lane', kind: 'gravel', width: 3.6,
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
    id: 'summit', kind: 'gravel', width: 3.4, stacked: true,
    // Four hairpins up the side that faces the pass
    points: [
      [-33, -80], [-24.8, -91.2], [-17.6, -101.4], [-11.5, -110.7], [-11.4, -121.8], [-8.9, -124.7], [-5.1, -125.6], [-1.5, -124.3], [0.7, -121.1], [0.8, -117.3], [-1.3, -104.6],
      [-4.9, -92.3], [-10.1, -80.5], [-10, -76.6], [-7.8, -73.5], [-4.2, -72.1], [-0.5, -73.1], [2.1, -75.9], [6.5, -86.2], [10.9, -96.6], [15.8, -106.7], [20.6, -116.8],
      [23.1, -119.7], [26.8, -120.6], [30.4, -119.3], [32.7, -116.2], [32.8, -112.4], [27.9, -101.2], [24.6, -89.6], [22.9, -77.6], [23.2, -73.3], [26, -70.1], [30.2, -69.4],
      [33.9, -71.3], [38.7, -83], [46.7, -91.5], [58, -97], [69, -93], [71, -83], [62, -77],
    ],
  },
  {
    id: 'north', kind: 'gravel', width: 4.8,
    points: [
      [-28, -211], [-50, -246], [-72, -290], [-66, -334], [-26, -360], [22, -354], [58, -328], [92, -314], [130, -328], [176, -354], [230, -356],
      [272, -326], [290, -278], [326, -240], [358, -202], [356, -156], [322, -112], [304, -66], [312, -18], [302, 24], [264, 42], [230, 50], [207, 52],
    ],
  },
  {
    id: 'valley', kind: 'gravel', width: 4.2,
    points: [[104, -202], [112, -234], [142, -258], [188, -268], [236, -270], [290, -278]],
  },
  {
    id: 'star', kind: 'gravel', width: 3.4, stacked: true,
    // Out along the foot of the hill, then back and forth up its east side
    points: [
      [236, -270], [246.3, -262.2], [256.9, -256.5], [267.6, -252.9], [278.2, -249.7], [288.4, -245.6], [298.1, -240.5], [307.1, -235.1], [314.8, -230.2], [321.3, -225.9], [323, -221.1],
      [321.7, -216.1], [317.9, -212.7], [312.9, -211.8], [308.2, -213.9], [305.4, -218.1], [304.4, -221.3], [302.3, -224.4], [298.9, -225.9], [295.3, -225.2], [292.6, -222.7], [291.7, -219.1],
      [293.6, -209.1], [297, -199.1], [298.9, -189], [297.8, -178.8], [295.3, -168.6], [294.2, -158.4], [293.2, -154.7], [290.4, -152.2], [286.6, -151.7], [283.2, -153.4], [281.3, -156.7],
      [280.8, -168.5], [281.5, -180.6], [279, -192], [273.1, -202.7], [268.5, -213.6], [265.9, -218.2], [261.2, -220.5], [256, -219.8], [252.1, -216.3], [250.8, -211.2], [251, -206],
      [251, -194], [249, -187], [244, -184],
    ],
  },
  {
    // The new road: under Mt. Shiomi and the coast road, then over Kitaura and the corner of its cove
    id: 'bypass', kind: 'paved', width: 5.4, centre: true, names: { tunnel: '潮見トンネル' },
    points: [
      [52, 47], [64, 32], [80, 10], [90, -24], [94, -70], [92, -115], [84, -155], [78, -195], [80, -235], [82, -270], [77, -304], [74, -336], [62, -364], [36, -379], [10, -374], [-12, -359],
    ],
    profile: [[66, 29, 9.4], [89, -20, 11.8], [78, -195, 9.8], [80, -235, 9.4], [77, -304, 9.2], [70, -350, 9.2], [46, -375, 8.4]],
    spans: [{ kind: 'tunnel', from: [88.5, -16], to: [79, -216] }, { kind: 'bridge', from: [80, -288], to: [46, -375] }],
  },
  { id: 'shrineSteps', kind: 'steps', width: 2.4, points: [[112, 95], [118, 87], [130, 72]] },
  ...MAINLAND_ROADS,
];

/** Hillsides cut into rice terraces, from the sea up. Fields keep clear of roads and buildings by themselves. */
export const TERRACES: Terraces[] = [
  { x: -112, z: 96, r: 64, broad: 0.72, roll: 3 }, { x: -44, z: 92, r: 54, broad: 0.72, roll: 3 }, { x: -168, z: 96, r: 36, broad: 0.85, roll: 3 }, { x: -70, z: 2, r: 46, broad: 0.85, roll: 3 }, { x: -140, z: 8, r: 34, broad: 0.85, roll: 3 }, { x: 240, z: 50, r: 46, broad: 0.85, roll: 4 },
  ...MAINLAND_TERRACES,
];
/** Spots to leave as they are: a view, or something by the road. */
export const KEPT: { x: number; z: number; r: number }[] = [{ x: 257.6, z: -1402.1, r: 9 }, { x: 470.1, z: -1370, r: 9 }, { x: -48.5, z: 24, r: 2 }, { x: -67.5, z: 24, r: 2 }, { x: -7, z: 60, r: 3 }, { x: -32, z: -1327.2, r: 5 }, { x: 22, z: -1262, r: 9 }, { x: -52, z: -1440, r: 9 }];

export interface Quay { x0: number; x1: number; z0: number; z1: number; y: number; /** Which way the water is. */ sea?: 'south' | 'west'; /** Where along it a boat's ramp comes down, so there's no kerb. */ slip?: number }
export const QUAY: Quay = { x0: 23, x1: 113, z0: 131, z1: 149, y: 1.7 };
/** The bus shelter at West Beach, where the coast road puts it. */
export const SHELTER = { x: -205.107, z: 18.005, rot: 2.0224 };
/** The middle of the garden the village makes by the harbour, on the open ground behind the houses. Its long side faces the sea. */
export const GARDEN = { x: 4.8, z: 144.6, yaw: 0.25 };
/** A place in the garden on the map. */
export const inGarden = (x: number, z: number, yaw = 0) => ({ x: GARDEN.x + x * Math.cos(GARDEN.yaw) + z * Math.sin(GARDEN.yaw), z: GARDEN.z - x * Math.sin(GARDEN.yaw) + z * Math.cos(GARDEN.yaw), yaw: GARDEN.yaw + yaw });
/** The bench by the paddies at Nogawa, looking across the water. */
export const PADDY_BENCH = { x: -32, z: -1327.2, yaw: 1.87 };
export const PIER = { x: 74, z0: 149, z1: 186, width: 4.4 };

export type SiteKind =
  | 'home' | 'house' | 'shop' | 'coop' | 'farmhouse' | 'barn' | 'greenhouse' | 'field' | 'sunflowers'
  | 'lighthouse' | 'shrine' | 'lookout' | 'shed' | 'hall' | 'cafe' | 'garage' | 'restaurant' | 'garden' | 'pond'
  | 'startop' | 'tea' | 'teahouse' | 'boatyard' | 'onsen' | 'observatory' | 'sawmill' | 'school' | 'playground' | 'whale'
  | 'station' | 'fishhall' | 'depot' | 'petrol' | 'konbini' | 'upstore' | 'grocer' | 'foxshrine' | 'passview' | 'beachstop' | 'cape' | 'pit' | 'felling'
  // Plainer buildings, put up by the row
  | 'minka' | 'cottage' | 'machiya' | 'zakkyo' | 'townhouse' | 'pocket' | 'yard' | 'store' | 'flats' | 'warehouse' | 'barnyard';

export type SiteId = 'pit' | 'felling' | 'lanehouse' | 'northhouse2' | 'easthouse2' | 'teahouse2' | 'kubo' | 'startop' | 'grocer' | 'station' | 'fishhall' | 'depot' | 'petrol' | 'konbini' | 'upstore' | 'foxshrine' | 'passview' | 'beachstop' | 'home' | 'shop' | 'garden' | 'cafe' | 'hall' | 'garage' | 'restaurant' | 'market' | 'farm' | 'lighthouse' | 'shrine' | 'lookout' | 'pool' | 'teahouse' | 'boatyard' | 'onsen' | 'observatory' | 'sawmill' | 'school' | 'playground' | 'whale' | 'cape' | 'haru' | 'northhouse' | 'easthouse' | 'schoolhouse';

/** A flattened plot. `rot` turns the front (+z) of whatever stands on it. */
export interface Site {
  /** A name for others to find it by. */
  id?: SiteId;
  kind: SiteKind; x: number; z: number; w: number; d: number; rot: number;
  /** Building variant. */
  style?: number;
  /** The road this stands at the end of, and takes its level from. */
  end?: string;
  /** Nobody lived here when you came. */
  empty?: boolean;
  /** Ground treatment. */
  ground?: 'dirt' | 'grass' | 'soil' | 'gravel';
}

const S = 0, E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI;
export const SITES: Site[] = [
  { id: 'home', kind: 'home', x: 66, z: 107, w: 20, d: 15, rot: S, ground: 'dirt' },
  { id: 'haru', kind: 'house', x: 90, z: 108, w: 14, d: 13, rot: S, style: 1, ground: 'dirt' },
  { id: 'shop', kind: 'shop', x: 106, z: 114, w: 9, d: 9, rot: S + 0.06, ground: 'dirt' },
  { id: 'garden', kind: 'garden', x: 79.6, z: 107, w: 5.8, d: 13, rot: S, ground: 'soil' },
  { id: 'cafe', kind: 'cafe', x: 28, z: 108, w: 15, d: 13, rot: S, ground: 'dirt' },
  { id: 'hall', kind: 'hall', x: 6, z: 111, w: 15, d: 13, rot: S - 0.08, ground: 'gravel' },
  { id: 'garage', kind: 'garage', x: 124.4, z: 112, w: 10, d: 12, rot: S, ground: 'gravel' },
  { id: 'kubo', kind: 'house', empty: true, x: 36, z: 89, w: 13, d: 12, rot: E, style: 4, ground: 'dirt' },
  { id: 'northhouse', kind: 'house', x: 70, z: 80, w: 14, d: 12, rot: S, style: 2, ground: 'dirt' },
  { id: 'lanehouse', kind: 'house', empty: true, x: 92, z: 80, w: 13, d: 12, rot: S + 0.12, style: 5, ground: 'dirt' },
  { id: 'easthouse', kind: 'house', x: 137.5, z: 113, w: 14, d: 12, rot: S - 0.15, style: 1, ground: 'dirt' },
  { id: 'restaurant', kind: 'restaurant', x: 95.6, z: 136.2, w: 10, d: 8, rot: S, ground: 'dirt' },
  { id: 'market', kind: 'coop', x: 32, z: 140, w: 14, d: 14, rot: E, ground: 'dirt' },
  { id: 'farm', kind: 'farmhouse', x: -58, z: 30, w: 20, d: 17, rot: S, ground: 'dirt' },
  { kind: 'barn', x: -38, z: 32, w: 12, d: 12, rot: S, ground: 'dirt' },
  { kind: 'greenhouse', x: -92, z: 31, w: 6.5, d: 18, rot: S, ground: 'grass' },
  { kind: 'greenhouse', x: -101, z: 31, w: 6.5, d: 18, rot: S, ground: 'grass' },
  { kind: 'field', x: -126, z: 27, w: 34, d: 22, rot: S, ground: 'soil' },
  { kind: 'sunflowers', x: -10, z: 35, w: 22, d: 14, rot: S, ground: 'soil' },
  { id: 'cape', kind: 'cape', end: 'cape', x: -99, z: 216, w: 13, d: 13, rot: N, ground: 'gravel' },
  { id: 'shrine', kind: 'shrine', end: 'shrineSteps', x: 138, z: 62, w: 21, d: 19, rot: Math.atan2(-8, 10), ground: 'gravel' },
  { id: 'lookout', kind: 'lookout', end: 'summit', x: 54, z: -75, w: 17, d: 15, rot: S, ground: 'gravel' },
  { id: 'pool', kind: 'pond', x: -25, z: -13, w: 15, d: 11, rot: S, ground: 'grass' },
  // The north and the far side
  { id: 'teahouse2', kind: 'house', empty: true, x: -45, z: -336, w: 14, d: 12, rot: N, style: 2, ground: 'dirt' },
  { kind: 'tea', x: -2, z: -332, w: 34, d: 18, rot: 0.1, ground: 'soil' },
  { kind: 'tea', x: -34, z: -292, w: 24, d: 30, rot: 0.15, ground: 'soil' },
  { kind: 'shed', x: 92, z: -329, w: 10, d: 9, rot: N, ground: 'gravel' },
  { id: 'northhouse2', kind: 'house', empty: true, x: 62, z: -308, w: 13, d: 12, rot: Math.atan2(-4, -18), style: 3, ground: 'dirt' },
  { kind: 'house', x: 120, z: -306, w: 14, d: 12, rot: N + 0.35, style: 1, ground: 'dirt' },
  { id: 'easthouse2', kind: 'house', empty: true, x: 170, z: -281, w: 14, d: 12, rot: S - 0.15, style: 4, ground: 'dirt' },
  { kind: 'barn', x: 188, z: -284, w: 13, d: 12, rot: S - 0.1, ground: 'dirt' },
  { id: 'startop', kind: 'startop', end: 'star', x: 240, z: -194, w: 17, d: 16, rot: S, ground: 'gravel' },
  { kind: 'barn', x: 354.5, z: -231.5, w: 14, d: 13, rot: Math.atan2(-0.765, 0.644), ground: 'dirt' },
  { id: 'school', kind: 'school', x: 330, z: 6, w: 26, d: 15, rot: W, ground: 'dirt' },
  { id: 'playground', kind: 'playground', x: 326, z: 32, w: 22, d: 18, rot: W, ground: 'dirt' },
  { id: 'schoolhouse', kind: 'house', x: 284, z: 14, w: 13, d: 12, rot: E - 0.2, style: 5, ground: 'dirt' },
  { id: 'whale', kind: 'whale', x: 290, z: -345, w: 13, d: 12, rot: Math.atan2(-18, 18), ground: 'gravel' },
  { kind: 'shed', x: -167, z: 70, w: 7, d: 6, rot: W, ground: 'dirt' },
  ...MAINLAND_SITES,
];

export const site = (id: SiteId) => SITES.find((s) => s.id === id)!;
/**
 * A spot by a building, measured from its middle: `x` along the front, `z` out of the front door,
 * `yaw` 0 facing the same way it does. Move or turn the building and everything about it follows.
 */
export function by(id: SiteId, x: number, z: number, yaw = 0) {
  const s = site(id), c = Math.cos(s.rot), n = Math.sin(s.rot);
  return { x: s.x + x * c + z * n, z: s.z - x * n + z * c, yaw: yaw + s.rot };
}
/** The same, as a pair. */
export const near = (id: SiteId, x: number, z: number): [number, number] => { const p = by(id, x, z); return [p.x, p.z]; };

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
  // Mt. Kasumi and the valley
  { x: 240, z: -196, r: 58, gap: 5.2, kinds: ['cedar', 'cedar', 'broadleaf'] },
  { x: 168, z: -216, r: 38, gap: 5, kinds: ['cedar', 'broadleaf'] },
  { x: 210, z: -304, r: 34, gap: 5.2, kinds: ['broadleaf', 'cedar'] },
  { x: 142, z: -290, r: 24, gap: 5, kinds: ['broadleaf'] },
  { x: 326, z: -176, r: 34, gap: 4.8, kinds: ['cedar'] },
  { x: 300, z: -300, r: 20, gap: 5.4, kinds: ['broadleaf'] },
  // The far side
  { x: 258, z: -96, r: 40, gap: 5.4, kinds: ['broadleaf', 'cedar'] },
  { x: 262, z: -20, r: 34, gap: 5.6, kinds: ['broadleaf'] },
  { x: 338, z: -76, r: 20, gap: 5.6, kinds: ['broadleaf'] },
  { x: 288, z: 46, r: 14, gap: 5.6, kinds: ['broadleaf'] },
  // Tea country
  { x: 14, z: -262, r: 40, gap: 5.4, kinds: ['broadleaf', 'cedar'] },
  { x: 66, z: -250, r: 32, gap: 5, kinds: ['cedar', 'broadleaf'] },
  { x: 22, z: -300, r: 13, gap: 2.5, kinds: ['bamboo'] },
  { x: -96, z: -300, r: 18, gap: 5.6, kinds: ['broadleaf'] },
  { x: 60, z: -362, r: 12, gap: 7, kinds: ['pine'] },
  { x: 168, z: -380, r: 20, gap: 8, kinds: ['pine'] },
  { x: 372, z: -232, r: 18, gap: 8, kinds: ['pine'] },
  { x: 350, z: 30, r: 16, gap: 8, kinds: ['pine'] },
  { x: -92, z: -368, r: 18, gap: 8, kinds: ['pine'] },
  // Wind-bent pines on the shore
  { x: 168, z: 140, r: 20, gap: 7, kinds: ['pine'] },
  { x: -236, z: -46, r: 20, gap: 8, kinds: ['pine'] },
  { x: -206, z: 132, r: 18, gap: 8, kinds: ['pine'] },
  { x: -122, z: 208, r: 20, gap: 7.5, kinds: ['pine'] },
  { x: -66, z: 192, r: 20, gap: 8, kinds: ['pine'] },
];

/** Place names that fade in as you arrive. */
export const PLACES = [
  { ...by('home', 4, 5), r: 48, name: 'Minato Village', jp: '港村' },
  { x: -82, z: 92, r: 58, name: 'Tanada Paddies', jp: '棚田' },
  { ...by('cape', 0, 4), r: 26, name: 'Lantern Point', jp: '灯籠岬' },
  { ...by('lookout', 0, 0), r: 16, name: 'Mt. Shiomi Lookout', jp: '潮見山展望台' },
  { ...by('shrine', -0.312, 2.811), r: 15, name: 'Hilltop Shrine', jp: '丘の神社' },
  { x: -204, z: 34, r: 32, name: 'West Beach', jp: '西浜' },
  { x: -30, z: -78, r: 24, name: 'Cedar Pass', jp: '杉峠' },
  { ...by('pool', 0, 0), r: 15, name: 'Kawasemi Pool', jp: '翡翠の淵' },
  { x: -30, z: -322, r: 44, name: 'The Old Tea Slopes', jp: '旧茶園' },
  { x: 92, z: -324, r: 34, name: 'North Cove', jp: '北の入江' },
  { x: 240, z: -194, r: 18, name: 'Mt. Kasumi', jp: '霞山' },
  { ...by('school', 10, 6), r: 30, name: 'Shiomi Island School', jp: '潮見島小学校' },
  { ...by('whale', 0, 0), r: 18, name: 'Whale Point', jp: '鯨ヶ岬' },
  ...MAINLAND_PLACES,
  ...ISLET_PLACES,
];

/** The tables in front of the café, one at each end of the deck, where there's room to pull up a chair. */
export const CAFE_TABLES: XZ[] = [[6, 4.4], [-5.4, 4.6]];
