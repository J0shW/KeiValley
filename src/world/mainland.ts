/**
 * The mainland, across Shiomi Bridge. Same units as the island: metres, +x east, +z south.
 * Roads come first here. The ground is shaped to suit them, so moving a road moves its valley too.
 */
import { smoothstep } from '../core/math';
import type { Landmass, Paddy, PaddyField, Quay, River, RoadDef, Site, SiteKind, TreeKind, XZ } from './layout';

type Mark = readonly [number, number, number];
const road = (id: string, kind: RoadDef['kind'], width: number, marks: Mark[], more: Partial<RoadDef> = {}): RoadDef =>
  ({ id, kind, width, points: marks.map(([x, z]) => [x, z] as const), profile: marks, mainland: true, ...more });

export const MAINLAND_ROADS: RoadDef[] = [
  // Route 27: from the landing, over the river and the bay, into Hamasaki
  road('route', 'paved', 6.4, [
    [-120, -880, 14], [40, -905, 9], [190, -935, 9], [365, -925, 10], [540, -930, 10], [703, -985, 11], [828, -1040, 14], [1028, -1100, 17], [1228, -1150, 17], [1390, -1190, 12], [1565, -1230, 8], [1740, -1240, 7], [1915, -1215, 7],
  ], { centre: true, look: 5.4, spans: [{ kind: 'bridge', from: [327, -929], to: [364, -925] }, { kind: 'bridge', from: [727, -996], to: [1368, -1184] }] }),
  // Shiomi Bridge, from the headland where the island's new road comes round
  road('bridge', 'paved', 6.4, [
    [33, -378.6, 8.35], [17, -400, 10.4], [0, -440, 14], [-20, -520, 18], [-55, -640, 20], [-90, -770, 17], [-120, -880, 14],
  ], { centre: true, look: 5.4, spans: [{ kind: 'bridge', from: [14, -404], to: [-97, -797] }] }),
  road('valley27', 'paved', 6, [
    [190, -935, 9], [150, -1060, 12], [185, -1200, 15], [253, -1330, 18], [234, -1470, 22], [170, -1590, 27], [185, -1720, 33], [278, -1840, 41], [328, -1960, 52],
  ], { centre: true, look: 5.4, spans: [{ kind: 'bridge', from: [282, -1846], to: [302, -1886] }] }),
  road('pass', 'paved', 4.8, [
    [328, -1960, 52], [428, -2050, 62], [365, -2140, 72], [228, -2150, 83], [190, -2240, 93], [315, -2300, 104], [478, -2280, 116], [628, -2320, 128], [703, -2430, 140], [828, -2520, 150], [978, -2560, 156],
  ], { centre: true, names: { tunnel: '奥山トンネル' }, spans: [{ kind: 'tunnel', from: [362, -2141], to: [262, -2149] }] }),
  road('cedar', 'paved', 4.8, [
    [978, -2560, 156], [1153, -2580, 150], [1303, -2520, 138], [1328, -2400, 126], [1215, -2310, 115], [1253, -2210, 104], [1403, -2190, 92], [1540, -2230, 80], [1653, -2150, 68], [1603, -2030, 56], [1490, -1950, 46], [1540, -1840, 35],
    [1690, -1790, 26], [1753, -1670, 18], [1703, -1540, 12], [1740, -1400, 8], [1740, -1240, 7],
  ], { centre: true }),
  road('west', 'paved', 5, [
    [-120, -880, 14], [-250, -900, 20], [-350, -850, 24], [-470, -880, 20], [-540, -970, 14], [-660, -960, 18], [-760, -890, 24], [-880, -930, 20], [-930, -1040, 12], [-1030, -1100, 6], [-1120, -1190, 4], [-1110, -1310, 5],
  ], { centre: true, look: 4.8 }),
  road('capeway', 'paved', 5, [
    [1915, -1215, 7], [2065, -1150, 12], [2178, -1050, 22], [2128, -940, 28], [2215, -840, 26], [2353, -790, 18], [2403, -680, 10], [2315, -580, 12], [2365, -470, 22], [2503, -410, 30], [2565, -300, 34],
  ], { centre: true, look: 4.8 }),
  road('paddies', 'paved', 3.6, [[185, -1200, 15], [60, -1240, 14], [-40, -1330, 15], [-50, -1460, 19], [40, -1560, 24], [170, -1590, 27]]),
  road('uptown', 'paved', 6, [[1565, -1230, 8], [1578, -1340, 8], [1740, -1400, 8], [1903, -1360, 8], [1915, -1215, 7]], { look: 5.4, centre: true }),
  road('harbourside', 'paved', 6, [[1740, -1240, 7], [1753, -1110, 3], [1830, -1092, 3], [1905, -1100, 3], [1915, -1215, 7]], { look: 5.4, centre: true }),
  road('ginza', 'paved', 4.4, [[1652, -1237, 7.6], [1654, -1300, 7.9], [1659, -1383, 8]]),
  road('schoolway', 'paved', 4.4, [[1828, -1231, 7], [1826, -1300, 7.6], [1823, -1395, 8]]),
];

const COAST: XZ[] = [
  [-1000, -3400], [-1080, -2700], [-1120, -2200], [-1230, -1980], [-1330, -1780], [-1350, -1620], [-1270, -1480], [-1290, -1400], [-1180, -1310], [-1168, -1240], [-1172, -1150], [-1130, -1040], [-1010, -990], [-960, -860], [-820, -800], [-690, -830],
  [-560, -890], [-430, -800], [-330, -770], [-200, -820], [-90, -815], [60, -840], [230, -870], [400, -865], [560, -870], [690, -920], [780, -1080], [745, -1220], [810, -1310], [920, -1375], [1040, -1355], [1150, -1400], [1240, -1375],
  [1270, -1290], [1345, -1200], [1390, -1130], [1480, -1160], [1600, -1170], [1680, -1070], [1760, -1052], [1920, -1052], [2030, -1070], [2060, -900], [2140, -780], [2290, -730], [2330, -650], [2240, -590], [2290, -430], [2420, -340],
  [2480, -240], [2580, -220], [2650, -300], [2590, -430], [2460, -520], [2440, -590], [2480, -700], [2420, -850], [2300, -920], [2250, -1000], [2280, -1100], [2200, -1240], [2250, -1450], [2200, -1700], [2280, -2000], [2230, -2300],
  [2300, -2600], [2250, -3400],
];

/** Mountains between the roads. They keep back from anything you drive on. */
export const PEAKS = [
  // Behind Kitaura
  { x: -900, z: -1650, h: 100, r: 170 }, { x: -880, z: -1330, h: 72, r: 110 }, { x: -700, z: -1180, h: 62, r: 100 }, { x: -500, z: -1130, h: 48, r: 90 }, { x: -340, z: -1080, h: 40, r: 80 }, { x: -640, z: -920, h: 12, r: 40 },
  // Tea hills and the west side of the valley
  { x: -330, z: -1350, h: 60, r: 120 }, { x: -430, z: -1620, h: 72, r: 130 }, { x: -200, z: -1800, h: 86, r: 130 }, { x: -20, z: -1780, h: 60, r: 80 }, { x: 40, z: -1980, h: 90, r: 110 },
  // The head of the valley: the ridge the tunnel goes under
  { x: 310, z: -2140, h: 42, r: 50 }, { x: 300, z: -2040, h: 14, r: 40 }, { x: -120, z: -2200, h: 150, r: 170 }, { x: 60, z: -2500, h: 130, r: 170 }, { x: 420, z: -2520, h: 120, r: 130 }, { x: 560, z: -2170, h: 90, r: 110 },
  { x: -500, z: -2250, h: 130, r: 200 }, { x: -700, z: -2650, h: 170, r: 260 }, { x: -150, z: -2860, h: 230, r: 240 }, { x: 560, z: -2880, h: 230, r: 230 }, { x: 1050, z: -2880, h: 170, r: 190 },
  // Between the valley and the bay
  { x: 480, z: -1240, h: 34, r: 90 }, { x: 560, z: -1480, h: 72, r: 120 }, { x: 460, z: -1720, h: 60, r: 100 }, { x: 780, z: -1700, h: 112, r: 170 }, { x: 860, z: -2060, h: 130, r: 170 }, { x: 960, z: -2330, h: 84, r: 110 },
  { x: 1120, z: -1620, h: 66, r: 110 }, { x: 1250, z: -1900, h: 100, r: 140 }, { x: 1440, z: -1600, h: 62, r: 110 }, { x: 40, z: -1080, h: 26, r: 70 }, { x: -70, z: -1140, h: 40, r: 90 },
  // Cedar country
  { x: 1430, z: -2360, h: 84, r: 100 }, { x: 1560, z: -2540, h: 150, r: 190 }, { x: 1830, z: -2380, h: 170, r: 210 }, { x: 1440, z: -2080, h: 60, r: 70 }, { x: 1380, z: -2800, h: 190, r: 190 }, { x: 1900, z: -1980, h: 130, r: 170 },
  { x: 1980, z: -1650, h: 92, r: 140 }, { x: 1590, z: -1480, h: 26, r: 60 }, { x: 2060, z: -1420, h: 56, r: 90 },
  // The cape
  { x: 2060, z: -1000, h: 16, r: 50 }, { x: 2260, z: -960, h: 26, r: 50 }, { x: 2340, z: -690, h: 10, r: 34 }, { x: 2430, z: -470, h: 14, r: 40 },
];

export const RIVERS: River[] = [{
  id: 'nogawa', width: 9,
  points: [[96, -2070, 74], [150, -2010, 64], [230, -1950, 52], [290, -1880, 38], [350, -1800, 30], [330, -1690, 24], [300, -1600, 20.5], [320, -1510, 17], [358, -1420, 13.5], [330, -1300, 11], [292, -1190, 8.5], [318, -1080, 6], [336, -1000, 3.6], [346, -920, 1.6], [360, -850, -0.4], [366, -800, -0.8]],
}];

export const MAINLAND: Landmass = {
  id: 'mainland', coast: COAST, edges: 1000, relief: { peaks: PEAKS, x0: -1536, z0: -3520, x1: 2816, z1: -128 },
  calm: [{ x: 1830, z: -1060, r: 150 }, { x: -1170, z: -1240, r: 120 }],
  cliff: () => 0,
};

/** Slabs of harbour front. `sea` is the side the water is on. */
export const HARBOURS: Quay[] = [
  { x0: 1744, x1: 1920, z0: -1082, z1: -1056, y: 1.8, sea: 'south' },
  { x0: -1180, x1: -1146, z0: -1298, z1: -1172, y: 1.8, sea: 'west' },
];

/** How built-up it is, 0 to 1. */
export const built = (x: number, z: number) => smoothstep(300, 190, Math.hypot((x - 1745) * 0.8, z + 1265));

export type Wood = { x: number; z: number; r: number };
/** Open country: fields, streets and headlands where the forest stops. */
export const OPEN: Wood[] = [
  { x: 1740, z: -1240, r: 210 }, { x: 1600, z: -1260, r: 120 }, { x: 1870, z: -1290, r: 130 }, { x: 120, z: -1420, r: 210 }, { x: 60, z: -1280, r: 130 }, { x: 200, z: -1180, r: 110 }, { x: 170, z: -1600, r: 120 }, { x: 240, z: -930, r: 120 }, { x: 420, z: -930, r: 100 },
  { x: -1120, z: -1240, r: 100 }, { x: 960, z: -2560, r: 90 }, { x: 860, z: -2530, r: 60 }, { x: 2540, z: -330, r: 130 }, { x: 2330, z: -590, r: 90 }, { x: -120, z: -860, r: 60 }, { x: 330, z: -1500, r: 90 }, { x: 2400, z: -760, r: 70 },
];
/** Where one kind of tree has the place to itself. Anywhere else is mixed. */
export const STANDS: (Wood & { kinds: TreeKind[] })[] = [
  { x: 1400, z: -2250, r: 420, kinds: ['cedar', 'cedar', 'cedar', 'broadleaf'] }, { x: 1080, z: -2500, r: 260, kinds: ['cedar', 'cedar', 'broadleaf'] }, { x: 300, z: -2260, r: 260, kinds: ['cedar', 'cedar', 'cedar'] }, { x: 640, z: -2420, r: 260, kinds: ['cedar', 'broadleaf'] },
  { x: 40, z: -1640, r: 50, kinds: ['bamboo'] }, { x: -110, z: -1400, r: 45, kinds: ['bamboo'] }, { x: 300, z: -1240, r: 30, kinds: ['bamboo'] }, { x: 1560, z: -1420, r: 50, kinds: ['bamboo', 'broadleaf'] },
];

/** Hillsides cut into rice terraces. Each plot finds its own level. */
export const PADDY_FIELDS: PaddyField[] = [
  { x: 20, z: -1400, cols: 7, rows: 9 }, { x: 88, z: -1500, cols: 3, rows: 3 }, { x: 292, z: -1385, cols: 2, rows: 5 }, { x: 276, z: -1520, cols: 2, rows: 5 }, { x: 60, z: -1180, cols: 4, rows: 4 }, { x: 250, z: -1130, cols: 2, rows: 6 },
  { x: 250, z: -1010, cols: 3, rows: 4 }, { x: 440, z: -980, cols: 4, rows: 3 }, { x: 240, z: -1680, cols: 2, rows: 6 },
];
/** The places with a name and a reason to stop. Everything else along the roads makes way for them. */
export const MAINLAND_SITES: Site[] = [
  { id: 'station', kind: 'station', x: 247.5, z: -1271.8, w: 34, d: 24, rot: -2.112, ground: 'gravel' },
  { id: 'fishhall', kind: 'fishhall', x: 1806, z: -1070, w: 24, d: 12, rot: Math.PI, ground: 'gravel' },
  { id: 'depot', kind: 'depot', x: 1496.5, z: -1231.3, w: 26, d: 18, rot: 0.228, ground: 'gravel' },
  { id: 'petrol', kind: 'petrol', x: 1553.5, z: -1241.6, w: 22, d: 17, rot: 0.158, ground: 'gravel' },
  { id: 'konbini', kind: 'konbini', x: 1396.8, z: -1204.7, w: 20, d: 16, rot: 0.24, ground: 'gravel' },
  { id: 'upstore', kind: 'upstore', x: 928, z: -2559.9, w: 16, d: 14, rot: 0.202, ground: 'gravel' },
  { id: 'grocer', kind: 'grocer', x: 1661.8, z: -1310, w: 11, d: 11, rot: -Math.PI / 2, ground: 'gravel' },
  { id: 'sawmill', kind: 'sawmill', x: 1249.4, z: -2236.3, w: 26, d: 22, rot: -0.945, ground: 'dirt' },
  { id: 'foxshrine', kind: 'foxshrine', x: 631.8, z: -2337.8, w: 14, d: 14, rot: 0.812, ground: 'grass' },
  { id: 'passview', kind: 'passview', x: 735.3, z: -2473.3, w: 20, d: 14, rot: 0.679, ground: 'gravel' },
  { id: 'beachstop', kind: 'beachstop', x: 2304, z: -576.1, w: 18, d: 14, rot: 1.504, ground: 'gravel' },
  { id: 'boatyard', kind: 'boatyard', x: -1162, z: -1198, w: 22, d: 15, rot: -Math.PI / 2, ground: 'gravel' },
  { id: 'lighthouse', kind: 'lighthouse', end: 'capeway', x: 2570.6, z: -290, w: 13, d: 13, rot: -2.631, ground: 'gravel' },
];

/** One terrace, with its banks between it and the next. */
export const PLOT = { w: 27, d: 17, gap: 3 };
export type { Paddy };

/** Buildings set out along a road: how far apart, which side, and what sort. */
export interface Frontage {
  road: string; from: XZ; to: XZ;
  /** 1 on the right of travel, -1 on the left. */
  side: 1 | -1;
  /** Taken in turn, with a little shuffling. */
  kinds: SiteKind[];
  /** Metres of clear ground between plots. */
  gap: number;
  /** Extra metres back from the kerb. */
  back?: number;
}
const HOMES: SiteKind[] = ['minka', 'minka', 'cottage', 'minka', 'cottage'], SHOPS: SiteKind[] = ['machiya', 'machiya', 'store', 'machiya', 'flats', 'store'];
export const FRONTAGES: Frontage[] = [
  // Hamasaki: shops on the main street and up the hill, homes behind, sheds on the harbour
  { road: 'route', from: [1590, -1233], to: [1905, -1217], side: 1, kinds: SHOPS, gap: 2 }, { road: 'route', from: [1590, -1233], to: [1905, -1217], side: -1, kinds: ['store', 'machiya', 'flats', 'machiya', 'machiya'], gap: 2 },
  { road: 'ginza', from: [1652, -1250], to: [1658, -1365], side: 1, kinds: ['machiya', 'machiya', 'store', 'machiya'], gap: 1.4 }, { road: 'ginza', from: [1652, -1250], to: [1658, -1365], side: -1, kinds: ['machiya', 'store', 'machiya'], gap: 1.4 },
  { road: 'cedar', from: [1740, -1392], to: [1740, -1252], side: 1, kinds: ['flats', 'machiya', 'store', 'machiya'], gap: 2.2 }, { road: 'cedar', from: [1740, -1392], to: [1740, -1252], side: -1, kinds: ['machiya', 'machiya', 'flats', 'store'], gap: 2.2 },
  { road: 'schoolway', from: [1828, -1245], to: [1824, -1375], side: 1, kinds: HOMES, gap: 3 }, { road: 'schoolway', from: [1828, -1245], to: [1824, -1375], side: -1, kinds: ['machiya', ...HOMES], gap: 3 },
  { road: 'uptown', from: [1567, -1250], to: [1912, -1235], side: 1, kinds: [...HOMES, 'flats'], gap: 4 }, { road: 'uptown', from: [1567, -1250], to: [1912, -1235], side: -1, kinds: HOMES, gap: 5 },
  { road: 'harbourside', from: [1742, -1225], to: [1752, -1130], side: 1, kinds: ['machiya', 'minka'], gap: 3 }, { road: 'harbourside', from: [1742, -1225], to: [1752, -1130], side: -1, kinds: ['machiya', 'store', 'minka'], gap: 3 },
  { road: 'harbourside', from: [1772, -1104], to: [1896, -1100], side: -1, kinds: ['warehouse', 'machiya', 'warehouse', 'store'], gap: 4 }, { road: 'harbourside', from: [1912, -1125], to: [1914, -1200], side: 1, kinds: ['warehouse', 'minka'], gap: 5 },
  { road: 'harbourside', from: [1912, -1125], to: [1914, -1200], side: -1, kinds: ['machiya', 'minka'], gap: 4 },
  // Nogawa: farmhouses strung out along the valley
  { road: 'valley27', from: [246, -1300], to: [236, -1470], side: -1, kinds: ['minka', 'barnyard', 'minka', 'cottage'], gap: 9, back: 3 }, { road: 'valley27', from: [228, -1485], to: [172, -1600], side: 1, kinds: ['minka', 'store', 'cottage', 'minka'], gap: 7, back: 2 },
  { road: 'valley27', from: [228, -1485], to: [172, -1640], side: -1, kinds: ['minka', 'cottage', 'barnyard', 'minka'], gap: 8, back: 2 }, { road: 'paddies', from: [30, -1255], to: [-36, -1325], side: -1, kinds: ['minka', 'barnyard'], gap: 12, back: 2 },
  { road: 'paddies', from: [-50, -1350], to: [-46, -1470], side: -1, kinds: ['minka', 'barnyard', 'minka'], gap: 16, back: 2 }, { road: 'paddies', from: [0, -1525], to: [130, -1585], side: -1, kinds: ['minka', 'cottage', 'minka'], gap: 12, back: 2 },
  { road: 'valley27', from: [184, -1190], to: [205, -1240], side: 1, kinds: ['store'], gap: 6, back: 8 },
  // Kitaura: old houses facing the water
  { road: 'west', from: [-1060, -1120], to: [-1120, -1200], side: -1, kinds: ['cottage', 'minka'], gap: 4 }, { road: 'west', from: [-1121, -1195], to: [-1110, -1305], side: 1, kinds: ['minka', 'cottage', 'machiya', 'cottage'], gap: 3 },
  { road: 'west', from: [-1124, -1210], to: [-1112, -1290], side: -1, kinds: ['warehouse', 'cottage'], gap: 14, back: 1 },
  // Okuyama: a few roofs at the top of the pass
  { road: 'pass', from: [850, -2530], to: [970, -2558], side: 1, kinds: ['minka', 'cottage', 'store'], gap: 6, back: 1 }, { road: 'pass', from: [850, -2530], to: [970, -2558], side: -1, kinds: ['minka', 'barnyard', 'minka'], gap: 7, back: 1 },
  { road: 'cedar', from: [985, -2562], to: [1110, -2584], side: 1, kinds: ['minka', 'cottage'], gap: 9, back: 1 }, { road: 'cedar', from: [985, -2562], to: [1110, -2584], side: -1, kinds: ['cottage', 'minka'], gap: 8, back: 1 },
  // Below the cape, and the houses by the landing
  { road: 'capeway', from: [2390, -650], to: [2322, -585], side: -1, kinds: ['cottage', 'minka'], gap: 10, back: 1 }, { road: 'capeway', from: [2315, -575], to: [2345, -500], side: 1, kinds: ['cottage'], gap: 14, back: 1 },
  { road: 'route', from: [60, -908], to: [160, -930], side: 1, kinds: ['minka', 'barnyard', 'cottage'], gap: 12, back: 3 }, { road: 'route', from: [420, -926], to: [520, -930], side: -1, kinds: ['cottage', 'minka', 'minka'], gap: 12, back: 3 },
];

export const MAINLAND_PLACES = [
  { x: -50, z: -640, r: 150, name: 'Shiomi Bridge', jp: '潮見大橋' },
  { x: 1050, z: -1105, r: 220, name: 'Bay Bridge', jp: '湾岸大橋' },
  { x: 1740, z: -1240, r: 190, name: 'Hamasaki', jp: '浜崎' },
  { x: 180, z: -1480, r: 190, name: 'Nogawa Valley', jp: '野川' },
  { x: -1115, z: -1240, r: 100, name: 'Kitaura', jp: '北浦' },
  { x: 960, z: -2560, r: 130, name: 'Okuyama', jp: '奥山' },
  { x: 2540, z: -340, r: 90, name: 'Cape Hino', jp: '日野岬' },
  { x: 247, z: -1272, r: 26, name: 'Nogawa Roadside Station', jp: '道の駅 野川' },
  { x: 632, z: -2338, r: 18, name: 'Fox Shrine', jp: '稲荷' },
  { x: 735, z: -2473, r: 20, name: 'Okuyama Pass', jp: '奥山峠' },
  { x: 1249, z: -2236, r: 24, name: 'Kanbe Sawmill', jp: '神戸製材所' },
  { x: 2304, z: -576, r: 24, name: 'Hino Beach', jp: '日野浜' },
];

/** How far out of the open a spot is: 0 in the fields, 1 deep in the woods. */
export function openness(x: number, z: number) {
  let open = 0;
  for (const o of OPEN) { const d = Math.hypot(x - o.x, z - o.z); if (d < o.r * 1.15) open = Math.max(open, smoothstep(o.r * 1.15, o.r * 0.8, d)); }
  return open;
}
