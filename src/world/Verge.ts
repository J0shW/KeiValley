import { bridgesOn, leadsOn } from './Land';
import { Group, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { signFace, bench, vendingMachine } from './Buildings';
import { Kit, type Mould } from './Kit';
import type { XZ } from './layout';
import { registerSign } from './materials';
import { wide } from './signs';
import type { Road } from './Road';
import { hang, utilityPole, type Wire } from './Roadside';
import { sweep, type Feature } from './Spans';
import { wayTo, type Place } from './Signposts';
import type { Terrain } from './Terrain';
import { signTexture } from './textures';

/** Everything along the edge of a mainland road: rails, poles, signs, and places to pull in. */

const heading = (d: Vector3) => Math.atan2(d.x, d.z);
/** A stretch of one road inside one square of the map. */
export interface Run { road: Road; from: number; to: number }

const POST = 3, moulds = new Map<string, Mould>();
const mould = (key: string, fn: (kit: Kit) => void) => { let m = moulds.get(key); if (!m) moulds.set(key, (m = Kit.mould(fn))); return m; };

/** Guard rail wherever the ground falls away. */
export function* rails(kit: Kit, terrain: Terrain, { road, from, to }: Run): Generator<void> {
  const post = mould('post', (k) => { k.cyl('metal', '#d8dad4', 0.06, 0.06, 1, 0, 0.3, 0, { seg: 6 }); }), home = new Vector3(), a = new Vector3(), b = new Vector3();
  const bridges = bridgesOn(terrain.land.spans, road), on2 = (i: number) => bridges.find(([a, b]) => i > a && i < b);
  for (const side of [-1, 1]) {
    const x = side * (road.half + 0.75), steep: boolean[] = [], first = Math.max(0, from - 9), last = Math.min(road.count - 1, to + 9);
    for (let i = first; i <= last; i += POST) {
      road.side(i, side * (road.half + 7), a); road.side(i, x, b);
      const y = road.at(i).y;
      steep.push((y - terrain.heightAt(a.x, a.z) > 1.5 || leadsOn(bridges, i)) && terrain.roadClearance(b.x, b.z) > 0.55 && !terrain.deckAt(b.x, b.z));
      if (steep.length % 12 === 0) yield;
    }
    let start = -1;
    for (let k = 0; k <= steep.length; k++) {
      const i = first + k * POST, on = k < steep.length && i >= from && i < to && [k - 2, k - 1, k, k + 1, k + 2].filter((j) => steep[j]).length > 2 && terrain.roadClearance(road.side(i, x, a).x, a.z) > 0.4 && !terrain.deckAt(a.x, a.z);
      // From where a bridge ends, or up to where one begins
      if (on && start < 0) start = on2(i - POST)?.[1] ?? i;
      if (!on && start >= 0) {
        const end = Math.min(on2(i)?.[0] ?? i, road.count - 1);
        if (end - start >= 2) {
          const strip = (y: number, h: number, w: number) => sweep(road, start, end, [[x - w, y], [x + w, y], [x + w, y + h], [x - w, y + h], [x - w, y]], home);
          kit.geo('metal', '#eeeee6', strip(0.5, 0.13, 0.025)); kit.geo('metal', '#eeeee6', strip(0.68, 0.13, 0.025)); kit.geo('metal', '#c9cbc4', strip(0.6, 0.1, 0.012));
          for (let p = start; p <= end; p += POST) { road.side(p, x, a); kit.stamp(post, a.x, a.y, a.z); }
          const solid = strip(-0.1, 1.1, 0.08);
          kit.mesh(solid.attributes.position.array as Float32Array, new Uint32Array(solid.index!.array));
          solid.dispose();
        }
        start = -1;
        yield;
      }
    }
  }
}

/** White posts that catch the light, closer together and orange on the outside of a bend. */
export function* reflectors(kit: Kit, terrain: Terrain, { road, from, to }: Run): Generator<void> {
  const p = new Vector3();
  for (let i = Math.ceil(from / 6) * 6; i < to; i += 6) {
    if (i < 14 || i > road.count - 14) continue;
    const a = road.dir(i - 12), b = road.dir(i + 12), turn = Math.atan2(a.z * b.x - a.x * b.z, a.x * b.x + a.z * b.z), sharp = Math.abs(turn) > 0.22, gap = sharp ? 12 : 48;
    if (i % gap) continue;
    // Turning one way puts the outside of the bend on the other
    const side = sharp ? -Math.sign(turn) : -1;
    road.side(i, side * (road.half + 0.5), p);
    if (terrain.roadClearance(p.x, p.z) < 0.3 || terrain.deckAt(p.x, p.z) || inTown(p.x, p.z)) continue;
    kit.stamp(mould(`eye${sharp}`, (k) => {
      k.box('plain', '#ecebe3', 0.1, 0.86, 0.06, 0, 0.4, 0); k.box('plain', '#33383a', 0.105, 0.2, 0.065, 0, 0.68, 0);
      for (const s of [-1, 1]) k.box('glow', sharp ? '#ff9a2e' : '#fff3d8', 0.07, 0.12, 0.02, 0, 0.68, s * 0.035);
    }), p.x, terrain.heightAt(p.x, p.z), p.z, heading(road.dir(i)));
    yield;
  }
}

/** Metres between poles. */
const SPACING = 34;
/** Which roads carry the power, and on which side. Lamps on every pole in town, every third outside. */
const LINES: Record<string, { side: 1 | -1; lamps: number }> = {
  route: { side: 1, lamps: 2 }, valley27: { side: 1, lamps: 3 }, west: { side: 1, lamps: 5 }, pass: { side: -1, lamps: 6 }, cedar: { side: 1, lamps: 6 }, uptown: { side: 1, lamps: 2 }, harbourside: { side: 1, lamps: 2 }, ginza: { side: 1, lamps: 1 }, schoolway: { side: 1, lamps: 2 }, capeway: { side: -1, lamps: 6 }, bay: { side: 1, lamps: 5 }, teahill: { side: -1, lamps: 4 },
};
const inTown = (x: number, z: number) => Math.hypot(x - 1740, z + 1250) < 230;
/** Streets with houses on both sides, where every one of them has its own wire. */
const built = (x: number, z: number) => inTown(x, z) || Math.hypot(x - 950, z + 2555) < 110 || Math.hypot(x - 215, z + 1515) < 45;

export function* poles(kit: Kit, terrain: Terrain, parent: Group, { road, from, to }: Run): Generator<void> {
  const line = LINES[road.def.id];
  if (!line) return;
  const at = (k: number) => {
    // Nudged along until it's clear of junctions and front doors
    for (let n = 0; n < 9; n++) {
      const i = 12 + k * SPACING + (n % 2 ? 1 : -1) * Math.ceil(n / 2) * 2;
      if (i < 4 || i > road.count - 5) return null;
      const mid = road.at(i), p = road.side(i, line.side * (road.half + (built(mid.x, mid.z) ? 0.5 : 1.05)));
      if (terrain.roadClearance(p.x, p.z) > (built(p.x, p.z) ? 0.25 : 0.7) && !terrain.deckAt(p.x, p.z) && terrain.coastAt(p.x, p.z) > 6) { p.y = terrain.heightAt(p.x, p.z); return { p, ry: heading(road.dir(i)) }; }
    }
    return null;
  };
  const tops = (q: { p: Vector3; ry: number }) => [[-0.85, 8.15], [0, 8.15], [0.85, 8.15], [-0.5, 6.95]].map(([x, y]) => new Vector3(x * Math.cos(q.ry) + 0.12 * Math.sin(q.ry), y, -x * Math.sin(q.ry) + 0.12 * Math.cos(q.ry)).add(q.p));
  const wires: Wire[] = [];
  for (let k = Math.ceil((from - 12) / SPACING); 12 + k * SPACING < to; k++) {
    const here = at(k), next = at(k + 1);
    if (!here) continue;
    const lamp = k % (inTown(here.p.x, here.p.z) ? 1 : line.lamps) === 0 ? line.side : 0, box = k % 4 === 1;
    kit.stamp(mould(`pole${lamp}${box}`, (m) => utilityPole(m, 0, 0, 0, 0, box, lamp, [])), here.p.x, here.p.y, here.p.z, here.ry);
    if (next && next.p.distanceTo(here.p) < SPACING * 1.5) { const a = tops(here), b = tops(next); a.forEach((t, i) => wires.push({ a: t, b: b[i], sag: 0.6 + i * 0.07 })); }
    if (built(here.p.x, here.p.z)) {
      const i = road.nearest(here.p.x, here.p.z).i, from = tops(here);
      // To the houses opposite, and along to the ones either side
      [[-9, -1, 6.1, 1.9], [2, -1, 6.6, 1.9], [11, -1, 5.7, 1.9], [-12, 1, 5.9, 1.7], [13, 1, 6.2, 1.7]].forEach(([along, s, y, off], n) => { const b = road.side(i + along, s * line.side * (road.half + off)); if (terrain.roadClearance(b.x, b.z) > 0.6) { b.y = here.p.y + y; wires.push({ a: from[n % 4], b, sag: 0.35 + (n % 3) * 0.12 }); } });
    }
    yield;
  }
  if (wires.length) hang(wires, parent);
}

/** In Japanese, in English, and where it is. Without a place it's only something worth knowing. */
type Line = [string, string, Place?];
/** Blue boards before each junction: what lies ahead. The arrows and the distances are worked out from the roads. */
export const BOARDS: { road: string; at: XZ; back?: boolean; lines: Line[] }[] = [
  { road: 'bypass', at: [60, -365], lines: [['潮見大橋', 'Shiomi Bridge', 'bridge'], ['本土', 'Mainland', 'mainland']] },
  { road: 'bridge', at: [-108, -838], lines: [['北浦', 'Kitaura', 'kitaura'], ['浜崎', 'Hamasaki', 'hamasaki'], ['野川', 'Nogawa', 'nogawa']] },
  { road: 'route', at: [128, -921], lines: [['野川・奥山', 'Nogawa / Okuyama', 'nogawa'], ['浜崎', 'Hamasaki', 'hamasaki']] },
  { road: 'route', at: [262, -933], back: true, lines: [['野川・奥山', 'Nogawa / Okuyama', 'nogawa'], ['潮見島', 'Shiomi Island', 'island']] },
  { road: 'route', at: [-60, -893], back: true, lines: [['潮見島', 'Shiomi Island', 'island'], ['北浦', 'Kitaura', 'kitaura']] },
  { road: 'valley27', at: [190, -985], back: true, lines: [['浜崎', 'Hamasaki', 'hamasaki'], ['潮見島', 'Shiomi Island', 'island']] },
  { road: 'valley27', at: [303, -1905], lines: [['奥山', 'Okuyama', 'okuyama'], ['急カーブ 注意', 'Sharp bends']] },
  { road: 'pass', at: [866, -2536], lines: [['浜崎', 'Hamasaki', 'hamasaki'], ['杉街道', 'Cedar Road']] },
  { road: 'cedar', at: [1040, -2577], back: true, lines: [['野川', 'Nogawa', 'nogawa'], ['奥山峠', 'Okuyama Pass']] },
  { road: 'cedar', at: [1741, -1440], lines: [['浜崎 港', 'Hamasaki Harbour', 'harbour'], ['日野岬', 'Cape Hino', 'cape']] },
  { road: 'route', at: [1690, -1239], lines: [['奥山', 'Okuyama', 'okuyama'], ['日野岬', 'Cape Hino', 'cape']] },
  { road: 'route', at: [1800, -1234], back: true, lines: [['奥山', 'Okuyama', 'okuyama'], ['潮見島', 'Shiomi Island', 'island']] },
  { road: 'capeway', at: [1950, -1208], back: true, lines: [['浜崎', 'Hamasaki', 'hamasaki'], ['潮見島', 'Shiomi Island', 'island']] },
  { road: 'capeway', at: [2372, -762], lines: [['日野浜 船のりば', 'Boat landing', 'landing'], ['日野岬灯台', 'Cape Hino Lighthouse', 'cape']] }, { road: 'west', at: [-1100, -1160], lines: [['北浦 船のりば', 'Boat landing', 'kitauraBoats']] },
  { road: 'valley27', at: [228, -1272], lines: [['湯の花温泉', 'Hot spring', 'spring'], ['浜崎', 'Hamasaki by the bay', 'hamasaki']] },
  { road: 'uptown', at: [1572, -1310], lines: [['湯の花温泉', 'Hot spring', 'spring'], ['野川', 'Nogawa by the bay', 'nogawa']] },
  { road: 'paddies', at: [-46, -1410], lines: [['霞茶園', 'Tea hills', 'tea']] }, { road: 'cedar', at: [1105, -2576], lines: [['星見台', 'Observatory', 'stars']] },
  { road: 'west', at: [-180, -889], back: true, lines: [['潮見島', 'Shiomi Island', 'island'], ['浜崎', 'Hamasaki', 'hamasaki']] },
];
/** The board, with its arrows. */
export const reading = (terrain: Terrain, road: Road, i: number, way: 1 | -1, lines: Line[]) => lines.map(([jp, en, to]): [string, string] => { const w = to && wayTo(terrain, road, i, way, to); return [w ? `${w.arrow} ${jp} ${w.km}` : jp, en]; });

function board(kit: Kit, lines: [string, string][]) {
  const h = 0.62 * lines.length + 0.2, w = 3, name = `board-${lines.map((l) => l[0]).join()}`, y = 2.5 + h / 2;
  for (const s of [-1, 1]) kit.cyl('metal', '#c3c8c4', 0.055, 0.055, y + h / 2, s * 1.05, (y + h / 2) / 2, 0, { seg: 8, thin: true });
  kit.box('plain', '#dfe5e2', w + 0.08, h + 0.08, 0.05, 0, y, 0.06);
  kit.box('plain', '#1f4f86', w, h, 0.05, 0, y, 0.07);
  lines.forEach(([jp, en], i) => {
    const at = y + h / 2 - 0.42 - i * 0.62;
    signFace(kit, registerSign(`${name}${i}`, signTexture(jp, { bg: '#1f4f86', fg: '#f7f5ee', w: 768, h: 100 })), w - 0.2, 0.37, 0, at + 0.06, 0.1);
    signFace(kit, registerSign(`${name}${i}e`, signTexture(en, { bg: '#1f4f86', fg: '#cfdcec', w: 768, h: 56 })), w - 0.2, 0.2, 0, at - 0.22, 0.1);
  });
}

function mirror(kit: Kit) {
  kit.cyl('plain', '#ee8a2c', 0.05, 0.05, 2.7, 0, 1.3, 0, { seg: 8, thin: true });
  kit.geo('plain', '#ee8a2c', new TorusGeometry(0.42, 0.05, 8, 26), 0, 2.75, 0.1);
  kit.cyl('glass', '#dfeaec', 0.41, 0.41, 0.05, 0, 2.75, 0.08, { rx: Math.PI / 2, seg: 26 });
}
/** Black arrows on yellow, round the outside of a tight bend, pointing the way it goes. */
const chevron = (right: boolean) => (kit: Kit) => {
  kit.cyl('metal', '#c3c8c4', 0.03, 0.03, 1.4, 0, 0.6, 0, { seg: 6, thin: true });
  kit.box('plain', '#efc23a', 0.62, 0.5, 0.03, 0, 1.2, 0.02);
  signFace(kit, registerSign(`chevron${right}`, signTexture(right ? '»' : '«', { bg: '#efc23a', fg: '#26272a', w: 128, h: 100, size: 120 })), 0.58, 0.46, 0, 1.2, 0.04);
};

/** Streets that dress up: lanterns down both sides, globes on posts, flags across. */
const FESTIVE: { road: string; from: number; to: number; gate?: number }[] = [{ road: 'ginza', from: 9, to: 134, gate: 5 }];
function* festoons(terrain: Terrain): Generator<Feature> {
  for (const f of FESTIVE) {
    const road = terrain.road(f.road), out = road.half + 0.35;
    const spot = (i: number, off: number) => { const p = road.side(i, off); p.y = road.at(i).y; return p; };
    if (f.gate !== undefined) { const p = road.at(f.gate); yield { x: p.x, z: p.z, build: (kit) => kit.at(p.x, p.y, p.z, heading(road.dir(f.gate!)), () => {
      for (const s of [-1, 1]) { kit.cyl('metal', '#3f6f5c', 0.13, 0.16, 5.6, s * (out + 0.1), 2.8, 0, { seg: 12, thin: true }); kit.box('metal', '#3f6f5c', 0.9, 0.08, 0.08, s * (out - 0.35), 4.6, 0, { rz: -s * 0.7 }); }
      kit.box('metal', '#3f6f5c', out * 2 + 0.6, 0.14, 0.2, 0, 5.55, 0); kit.box('plain', '#1f6a50', out * 2 - 0.4, 0.95, 0.16, 0, 5, 0); for (const s of [-1, 1]) wide(kit, 30, out * 2 - 0.5, 0.85, 0, 5, s * 0.09, { ry: s < 0 ? Math.PI : 0, lit: true });
      kit.geo('glow', '#fff0c8', new SphereGeometry(0.24, 12, 9), 0, 5.95, 0); kit.lamp(0, 4.3, 0, 1);
    }) }; }
    for (let i = f.from; i < f.to; i += 9) {
      const mid = road.at(i + 4); // one bay at a time, so that each belongs to its own square of the map
      yield { x: mid.x, z: mid.z, build: (kit) => {
        for (const s of [-1, 1]) {
          const a = spot(i, s * out), b = spot(i + 9, s * out);
          kit.at(a.x, a.y, a.z, 0, () => { kit.cyl('metal', '#2f4a44', 0.045, 0.06, 3.5, 0, 1.75, 0, { seg: 7, thin: true }); kit.geo('glow', '#fff1d2', new SphereGeometry(0.19, 9, 7), 0, 3.62, 0); kit.box('metal', '#2f4a44', 0.05, 0.05, 0.05, 0, 3.4, 0); if ((i / 9 + s) % 2 < 1) kit.lamp(0, 3.5, 0, 0.8); });
          for (let k = 0; k < 8; k++) { const t = (k + 0.5) / 8, y = a.y + (b.y - a.y) * t + 3.3 - Math.sin(t * Math.PI) * 0.32; kit.geo('glow', k % 4 === 3 ? '#f7e7c0' : '#ef6a34', new SphereGeometry(0.17, 7, 5).scale(1, 1.25, 1), a.x + (b.x - a.x) * t, y - 0.2, a.z + (b.z - a.z) * t); }
        }
        // Flags from eave to eave
        const l = spot(i + 4, -road.half - 1.5), r = spot(i + 4, road.half + 1.5), ry = heading(road.dir(i + 4));
        kit.fine(() => { for (let k = 0; k < 9; k++) { const t = (k + 0.5) / 9; kit.box('plain', ['#d8553a', '#f2efe2', '#3f7f8f', '#e8b93c', '#5f8a4c'][(k + i) % 5], 0.42, 0.34, 0.012, l.x + (r.x - l.x) * t, mid.y + 4.75 - Math.sin(t * Math.PI) * 0.4, l.z + (r.z - l.z) * t, { ry }); } });
      } };
    }
  }
}

/** Signs, mirrors and bends, worked out from the roads themselves. */
export function roadFeatures(terrain: Terrain): Feature[] {
  const out: Feature[] = [], home = terrain.roads.filter((r) => r.def.mainland);
  const beside = (road: Road, i: number, off: number, back: boolean, build: (kit: Kit) => void) => {
    const p = road.side(i, off), ry = heading(road.dir(i)) + (back ? 0 : Math.PI);
    out.push({ x: p.x, z: p.z, build: (kit) => { if (terrain.roadClearance(p.x, p.z) > 0.2 && !terrain.deckAt(p.x, p.z)) kit.at(p.x, terrain.heightAt(p.x, p.z), p.z, ry, () => build(kit)); } });
  };
  for (const b of BOARDS) { const road = terrain.road(b.road), i = road.nearest(...b.at).i; beside(road, i, (b.back ? 1 : -1) * (road.half + 1.9), !!b.back, (kit) => board(kit, reading(terrain, road, i, b.back ? -1 : 1, b.lines))); }
  for (const road of home) {
    // The outside of every bend sharp enough to need telling about
    for (let i = 20; i < road.count - 20; i += 7) {
      const a = road.dir(i - 8), b = road.dir(i + 8), turn = a.x * b.z - a.z * b.x, bend = Math.asin(Math.max(-1, Math.min(1, turn)));
      if (Math.abs(bend) < 0.32) continue;
      const p = road.side(i, -Math.sign(bend) * (road.half + 1.5)), way = heading(road.dir(i));
      out.push({ x: p.x, z: p.z, build: (kit) => { if (terrain.roadClearance(p.x, p.z) > 0.9) for (const along of [true, false]) { const right = bend > 0 === along; kit.stamp(mould(`chevron${right}`, chevron(right)), p.x, terrain.heightAt(p.x, p.z), p.z, way + (along ? Math.PI : 0) + (right ? 0.35 : -0.35)); } } });
    }
    for (const end of [0, road.count - 1]) if (road.def.kind === 'paved' && road.half < 2.6) beside(road, end ? road.count - 10 : 9, road.half + 0.8, !end, (kit) => kit.stamp(mould('mirror', mirror)));
  }
  out.push(...festoons(terrain));
  for (const s of STOPS) {
    const { p, ry } = pullIn(terrain, s);
    out.push({ x: p.x, z: p.z, build: (kit) => kit.at(p.x, terrain.heightAt(p.x, p.z), p.z, ry, () => s.build(kit)) });
  }
  return out;
}

/** Just off the edge of the road, facing it. */
export function pullIn(terrain: Terrain, s: { road: string; at: XZ; side: 1 | -1 }) {
  const road = terrain.road(s.road), i = road.nearest(...s.at).i, d = road.dir(i);
  return { p: road.side(i, s.side * (road.half + 3.1)), ry: Math.atan2(d.z * s.side, -d.x * s.side) };
}

/** Where trees should leave a gap. */
export const pullIns = (terrain: Terrain) => STOPS.map((s) => pullIn(terrain, s).p);

/** Somewhere to stop for no good reason, every few hundred metres. */
const STOPS: { road: string; at: XZ; side: 1 | -1; build: (kit: Kit) => void }[] = [
  { road: 'route', at: [-70, -889], side: 1, build: (k) => { bench(k, -1.4, 0, 0); bench(k, 1.2, 0, 0); viewer(k, 3, 0.8); } },
  { road: 'route', at: [600, -944], side: 1, build: (k) => { vendingMachine(k, -1.2, -0.6, '#c8372d'); vendingMachine(k, 0, -0.6, '#eef0ee'); bench(k, 2, -0.3, 0); } },
  { road: 'west', at: [-350, -850], side: -1, build: (k) => { bench(k, 0, 0, 0); viewer(k, 2, 0.8); } },
  { road: 'west', at: [-700, -930], side: -1, build: shrinelet },
  { road: 'west', at: [-900, -960], side: -1, build: (k) => { bench(k, 0, 0, 0); } },
  { road: 'valley27', at: [170, -1130], side: 1, build: jizo }, { road: 'valley27', at: [176, -1690], side: 1, build: shelter }, { road: 'valley27', at: [246, -1400], side: 1, build: shelter },
  { road: 'pass', at: [405, -2015], side: 1, build: jizo }, { road: 'pass', at: [470, -2281], side: 1, build: (k) => { vendingMachine(k, 0, -0.6, '#2f5f9a'); bench(k, 1.9, -0.3, 0); } }, { road: 'pass', at: [690, -2405], side: -1, build: shrinelet },
  { road: 'cedar', at: [1320, -2440], side: -1, build: jizo }, { road: 'cedar', at: [1400, -2190], side: 1, build: (k) => { bench(k, 0, 0, 0); } }, { road: 'cedar', at: [1600, -2020], side: 1, build: shrinelet }, { road: 'cedar', at: [1560, -1830], side: 1, build: (k) => { vendingMachine(k, 0, -0.6, '#c8372d'); } },
  { road: 'capeway', at: [2150, -900], side: 1, build: (k) => { bench(k, 0, 0, 0); viewer(k, 2, 0.8); } }, { road: 'capeway', at: [2390, -640], side: 1, build: shelter }, { road: 'capeway', at: [2420, -440], side: -1, build: jizo }, { road: 'capeway', at: [2556, -318], side: 1, build: (k) => { bench(k, -1, 0, 0); viewer(k, 1.2, 1); } },
  { road: 'bay', at: [470, -1373], side: 1, build: jizo }, { road: 'bay', at: [740, -1345], side: -1, build: (k) => { bench(k, 0, 0, 0); viewer(k, 2, 0.8); } }, { road: 'bay', at: [1130, -1440], side: -1, build: shelter }, { road: 'bay', at: [1370, -1305], side: -1, build: (k) => { vendingMachine(k, 0, -0.6, '#2f5f9a'); bench(k, 1.9, -0.3, 0); } },
  { road: 'paddies', at: [22, -1262], side: -1, build: honestyStand }, { road: 'pass', at: [292, -2292], side: 1, build: oldBus }, { road: 'capeway', at: [2214, -838], side: 1, build: marriedRocks },
  { road: 'teahill', at: [-186, -1440], side: -1, build: (k) => bench(k, 0, 0, 0) }, { road: 'startrack', at: [1300, -2664], side: -1, build: shrinelet },
  { road: 'paddies', at: [-52, -1440], side: 1, build: shelter },
];

/** Vegetables, a price, and a tin. */
function honestyStand(kit: Kit) {
  for (const s of [-1, 1]) { kit.box('timber', '#7a5f49', 0.09, 1.9, 0.09, s * 0.95, 0.95, 0.35, { thin: true }); kit.box('timber', '#7a5f49', 0.09, 2.2, 0.09, s * 0.95, 1.1, -0.45, { thin: true }); }
  kit.box('corrugated', '#7f9aa3', 2.4, 0.05, 1.6, 0, 2.1, -0.05, { rx: 0.2 }); kit.box('planks', '#a98a63', 2, 0.06, 0.8, 0, 0.8, 0, { solid: true }); kit.box('planks', '#a98a63', 2, 0.05, 0.6, 0, 0.35, 0);
  for (let i = 0; i < 9; i++) kit.geo('plain', i % 3 === 2 ? '#d8452f' : '#5a3a6e', new SphereGeometry(0.085, 9, 7).scale(1, 1, 1.5), -0.8 + (i % 5) * 0.24, 0.9, i > 4 ? 0.2 : -0.08);
  kit.cyl('metal', '#b9bdbb', 0.09, 0.09, 0.2, 0.72, 0.93, 0.1, { seg: 14 });
  signFace(kit, registerSign('honesty', signTexture('ナス 百円', { bg: '#fbf6e6', fg: '#4a2f5c', w: 384, h: 160 })), 0.95, 0.4, 0, 1.55, -0.38);
}
/** It broke down here in 1974, and the forest has been getting on with it. */
function oldBus(kit: Kit) {
  kit.at(0, -0.35, -2.4, 0.08, () => {
    kit.box('plain', '#9fb3a4', 7.2, 1.05, 2.2, 0, 0.95, 0, { solid: true, rz: 0.03 }); kit.box('plain', '#d9d2ba', 7.1, 1.0, 2.14, 0, 1.95, 0, { solid: true, rz: 0.03 }); kit.box('plain', '#b8b6a2', 7, 0.16, 2.06, 0, 2.5, 0, { rz: 0.03 });
    for (let i = 0; i < 6; i++) kit.box('plain', i === 3 ? '#1f2a28' : '#3f5552', 0.86, 0.6, 2.2, -2.8 + i * 1.08, 1.98 + (-2.8 + i * 1.08) * 0.03, 0);
    kit.box('plain', '#8a5a3c', 7.24, 0.12, 2.24, 0, 0.55, 0, { rz: 0.03 }); for (const x of [-2.3, 2.3]) kit.cyl('plain', '#2b2c2c', 0.42, 0.42, 2.26, x, 0.42, 0, { rx: Math.PI / 2, seg: 16 });
    signFace(kit, registerSign('oldbus', signTexture('奥山', { bg: '#efe8d2', fg: '#3b4a4a', w: 256, h: 96 })), 0.8, 0.3, -2.7, 2.38, 1.13);
    for (let i = 0; i < 34; i++) { const a = i * 2.4, x = Math.sin(a * 1.7) * 3.6, side = i % 2 ? 1.25 : -1.25; for (let k = 0; k < 4; k++) kit.at(x, 0.35, side, a + k * 1.5, () => kit.geo('plain', ['#4e7d3a', '#5e8f45', '#3f6a33'][(i + k) % 3], new SphereGeometry(1, 6, 4).scale(0.4, 0.015, 0.09), 0.28, 0.18, 0, { rz: 0.6 })); }
    for (let i = 0; i < 9; i++) kit.geo('plain', i % 2 ? '#5e8f45' : '#4a7538', new SphereGeometry(0.4 + (i % 3) * 0.14, 8, 5).scale(1.4, 0.22, 1), -3 + i * 0.75, 2.62 + (-3 + i * 0.75) * 0.03, Math.sin(i * 2) * 0.6);
  });
}
/** Two boulders and the rope between them. */
function marriedRocks(kit: Kit) {
  kit.geo('stone', '#8d877a', new SphereGeometry(1.25, 12, 9).scale(1, 1.35, 0.95), -1.5, 0.9, -0.8); kit.solid(2, 2.6, 1.9, -1.5, 1, -0.8);
  kit.geo('stone', '#9a9486', new SphereGeometry(0.75, 11, 8).scale(1, 1.3, 1), 1.5, 0.55, -0.6, { rz: 0.16 }); kit.solid(1.2, 1.6, 1.2, 1.5, 0.6, -0.6);
  for (let i = 0; i < 12; i++) { const t = i / 11; kit.cyl('plain', i % 2 ? '#d9c48e' : '#cdb67c', 0.075, 0.075, 0.27, -0.75 + t * 1.85, 1.72 - t * 0.5 - Math.sin(t * Math.PI) * 0.28, -0.35, { rz: Math.PI / 2 + 0.25 - Math.cos(t * Math.PI) * 0.4, seg: 8 }); }
  for (const t of [0.3, 0.5, 0.7]) kit.box('plain', '#f7f4ea', 0.13, 0.36, 0.02, -0.75 + t * 1.85, 1.28 - t * 0.5, -0.33);
}
/** A penny telescope. */
function viewer(kit: Kit, x: number, z: number) {
  kit.cyl('metal', '#5f8f86', 0.06, 0.12, 1.2, x, 0.6, z, { seg: 10, thin: true });
  kit.cyl('metal', '#5f8f86', 0.13, 0.1, 0.62, x, 1.32, z, { rx: Math.PI / 2 - 0.12, seg: 12 });
}
/** Three little stone figures in red bibs, looking after the road. */
function jizo(kit: Kit) {
  for (let i = 0; i < 3; i++) kit.at((i - 1) * 0.55, 0, 0, 0, () => {
    kit.box('stone', '#a5a196', 0.46, 0.2, 0.4, 0, 0.1, 0);
    kit.cyl('plain', '#b3afa4', 0.12, 0.19, 0.5, 0, 0.44, 0, { seg: 10 }); kit.cyl('plain', '#b3afa4', 0.13, 0.12, 0.22, 0, 0.8, 0, { seg: 10 });
    kit.cyl('plain', '#cf4434', 0.15, 0.22, 0.2, 0, 0.62, 0.01, { seg: 10 }); kit.cyl('plain', '#cf4434', 0.1, 0.15, 0.1, 0, 0.95, 0, { seg: 10 });
  });
}
/** A red gate, a stone fox-box and a jar for flowers. */
function shrinelet(kit: Kit) {
  const red = '#b9402f';
  for (const s of [-0.9, 0.9]) kit.cyl('plain', red, 0.09, 0.11, 2.5, s, 1.25, 1, { seg: 10, thin: true });
  kit.box('plain', red, 2.8, 0.14, 0.2, 0, 2.5, 1); kit.box('plain', '#33302c', 3, 0.08, 0.26, 0, 2.62, 1); kit.box('plain', red, 2, 0.12, 0.12, 0, 2.05, 1);
  kit.box('stone', '#9d998c', 1.3, 0.5, 1, 0, 0.2, -0.6, { solid: true }); kit.box('planks', '#7a5a41', 0.8, 0.75, 0.6, 0, 0.82, -0.6); kit.box('tiles', '#5b6570', 1.2, 0.1, 0.62, 0, 1.33, -0.36, { rx: 0.5 }); kit.box('tiles', '#5b6570', 1.2, 0.1, 0.62, 0, 1.33, -0.84, { rx: -0.5 });
}
/** Bus shelter: three walls and a bench. */
function shelter(kit: Kit) {
  kit.box('concrete', '#b7b1a4', 3.4, 0.16, 1.9, 0, 0, 0);
  kit.box('planks', '#7a5f49', 3.2, 2.1, 0.08, 0, 1.15, -0.85, { solid: true });
  for (const s of [-1, 1]) { kit.box('planks', '#7a5f49', 0.08, 2.1, 1.5, s * 1.58, 1.15, -0.12, { solid: true }); kit.box('timber', '#5f4636', 0.1, 2.3, 0.1, s * 1.58, 1.2, 0.7); }
  kit.box('corrugated', '#7f9aa3', 3.8, 0.07, 2.4, 0, 2.4, 0, { rx: 0.1 });
  kit.box('timber', '#8f6c4b', 2.6, 0.08, 0.42, 0, 0.5, -0.55, { solid: true }); kit.seat(0, 0.54, -0.52, 0, 2.6);
  kit.cyl('metal', '#c9ccc6', 0.03, 0.03, 2.3, 2.3, 1.15, 0.8, { seg: 7, thin: true }); kit.cyl('plain', '#d9d4c4', 0.3, 0.3, 0.04, 2.3, 2.3, 0.8, { rx: Math.PI / 2, seg: 20 });
}
