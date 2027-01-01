import { Paths } from '../people/Paths';
import { sitesNear } from './Land';
import type { Road } from './Road';
import type { Terrain } from './Terrain';
import type { XZ } from './layout';

/** Where the signs send people: the place itself, or the road that goes there. */
export const TO = {
  island: [-16, -360], bridge: [0, -440], mainland: [-118, -850], kitaura: [-1100, -1190], hamasaki: [1720, -1238], harbour: [1740, -1238], nogawa: [215, -1480],
  okuyama: [950, -2556], cape: [2540, -340], landing: [2338, -676], kitauraBoats: [-1120, -1215], spring: [1010, -1400], tea: [-210, -1410], stars: [1380, -2790],
  mountain: [-8, -6], lookout: [54, -80], lighthouse: [-104, 204], school: [307, 10], cove: [-26, -360], whale: [272, -326], kasumi: [251, -195],
} satisfies Record<string, XZ>;
export type Place = keyof typeof TO;
export interface Way { arrow: '←' | '↖' | '↑' | '↗' | '→'; km: string }

const shared = new WeakMap<Terrain, Paths>();
/** The roads as one network, made the first time it's wanted. */
export function waysOf(terrain: Terrain) { let w = shared.get(terrain); if (!w) shared.set(terrain, (w = new Paths(terrain, true))); return w; }

/**
 * What a sign at sample `i` should say to somebody driving along the road (`way` 1) or back along it (−1): which way
 * to go at the next junction, and how far it is. Null if the place is behind them.
 */
export function wayTo(terrain: Terrain, road: Road, i: number, way: 1 | -1, place: Place): Way | null {
  const from = road.at(i + way * 8), line: XZ[] = [[from.x, from.z], ...waysOf(terrain).between([from.x, from.z], TO[place], true)], d = road.dir(i);
  const far = [0]; for (let k = 1; k < line.length; k++) far.push(far[k - 1] + Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]));
  const end = far[far.length - 1], at = (s: number): XZ => {
    const t = Math.max(0, Math.min(end, s)); let k = 1; while (k < far.length - 1 && far[k] < t) k++;
    const u = (t - far[k - 1]) / (far[k] - far[k - 1] || 1); return [line[k - 1][0] + (line[k][0] - line[k - 1][0]) * u, line[k - 1][1] + (line[k][1] - line[k - 1][1]) * u];
  };
  const [ax, az] = at(16); if (((ax - from.x) * d.x + (az - from.z) * d.z) * way < 0) return null;
  const km = `${Math.max(0.1, (end + 8) / 1000).toFixed(1)} km`;
  for (let s = 0; s < Math.min(end, 260); s += 3) {
    const [x, z] = at(s), j = terrain.land.junctions.find((q) => Math.hypot(q.x - x, q.z - z) < 8); if (!j) continue;
    let on = s; for (let t = s, near = 99; t < s + 16; t++) { const [u, v] = at(t), q = Math.hypot(j.x - u, j.z - v); if (q < near) { near = q; on = t; } }
    const a = at(on - 20), b = at(on), c = at(on + 20), bear = (u: number, v: number) => Math.atan2((b[0] - a[0]) * (v - b[1]) - (b[1] - a[1]) * (u - b[0]), (b[0] - a[0]) * (u - b[0]) + (b[1] - a[1]) * (v - b[1]));
    const turn = bear(c[0], c[1]), FORK = 0.9;
    if (Math.abs(turn) < FORK) for (const m of j.arms) {
      // Two ways on, neither of them much of a turn: say which
      const p = m.road.at(m.at + m.way * 20), other = bear(p.x, p.z);
      if (Math.abs(other) < FORK && Math.hypot(p.x - c[0], p.z - c[1]) > 7) return { arrow: turn > other ? '↗' : '↖', km };
    }
    return { arrow: Math.abs(turn) < 0.6 ? '↑' : turn > 0 ? '→' : '←', km };
  }
  return { arrow: '↑', km };
}

/** Somewhere to stand a sign `off` metres out from the left of whoever it's for, at least `gap` metres before sample `i`. */
export function before(terrain: Terrain, road: Road, i: number, way: 1 | -1, gap: number, off: number) {
  for (let k = gap; k < gap + 34; k += 2) {
    const at = i - way * k; if (!road.def.closed && (at < 6 || at > road.count - 7)) break;
    const p = road.side(at, -way * (road.half + off));
    if (terrain.roadClearance(p.x, p.z) > off - 0.15 && !terrain.deckAt(p.x, p.z) && !sitesNear(terrain.land, p.x, p.z, 0.8)) return { at, p };
  }
  return null;
}
