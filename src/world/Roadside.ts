import { bridgesOn, leadsOn } from './Land';
import {
  BufferAttribute, BufferGeometry, type CanvasTexture, Color, Group, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial, TorusGeometry, Vector3,
} from 'three';
import { signFace } from './Buildings';
import type { Kit } from './Kit';
import { QUAY, SITES, type RoadDef, type XZ } from './layout';
import { registerSign, roadMaterial } from './materials';
import type { Road } from './Road';
import type { Terrain } from './Terrain';
import { before, wayTo, type Place } from './Signposts';
import { showing, type Junction } from './Junctions';
import { heightOf, roadSurface, signTexture } from './textures';

const heading = (d: Vector3) => Math.atan2(d.x, d.z);

// Roads of a kind share their surface; painting one is slow
const surfaces = new Map<string, { map: CanvasTexture; bumpMap: CanvasTexture }>(), coats = new Map<string, MeshStandardMaterial>();
/** Tarmac or gravel. Where roads meet, a lower `rank` covers a higher one. */
function surfaceOf({ kind, width, look = width, centre }: RoadDef, rank: number) {
  const key = `${kind} ${look} ${centre}`, whole = `${key} ${rank}`;
  let coat = coats.get(whole);
  if (coat) return coat;
  let surface = surfaces.get(key);
  if (!surface) { const map = roadSurface(kind as 'paved' | 'gravel', look, centre); surfaces.set(key, (surface = { map, bumpMap: heightOf(map) })); }
  coat = roadMaterial(new MeshStandardMaterial({
    ...surface, bumpScale: kind === 'paved' ? 1.2 : 2.4, roughness: 0.95, envMapIntensity: 0.35, transparent: true, depthWrite: false, vertexColors: true,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 - Math.max(0, 8 - rank),
  }), kind === 'paved');
  coats.set(whole, coat);
  return coat;
}

/** Roughly how far above the ground a road is drawn. */
export const ROAD_LIFT = 0.07;
/** Around a bridge or tunnel the road goes by its own level until the ground is properly the ground again. */
const LEVEL = 2;
/** A length of road draped over the terrain. */
export function roadRibbon(terrain: Terrain, road: Road, rank: number, from: number, to: number) {
  const { width } = road.def, kind = road.paved(from) ? 'paved' : 'gravel', across = 6, n = road.count;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], tint: number[] = [], shows: number[] = [], v = new Vector3(), near = terrain.land.junctions.filter((j) => j.arms.some((m) => m.road === road));
  for (let i = from; i <= to; i++) shows.push(near.length ? showing(near, road, i) : 1);
  // Earlier (more important) roads sit a hair higher so they cover the ends of side roads.
  const lift = 0.06 - Math.min(rank, 11) * 0.005 + (kind === 'paved' ? 0.012 : 0), vScale = Math.round(road.length / 6) / (road.def.closed ? n + 1 : n);
  const spans = terrain.land.spans.filter((s) => s.road === road && s.to + s.out + LEVEL >= from && s.from - s.out - LEVEL <= to);
  for (let i = from; i <= to; i++) for (let k = 0; k <= across; k++) {
    const span = spans.find((s) => i >= s.from - s.out - LEVEL && i <= s.to + s.out + LEVEL), level = span ? road.at(i).y : null;
    // The bank a bridge starts from may stand a little proud of it
    const bank = span?.kind === 'bridge' && (i < span.from || i > span.to);
    road.side(i, (k / across - 0.5) * width, v);
    // Slight camber sheds rain and catches the light.
    const camber = kind === 'paved' ? 0.03 * (1 - Math.abs(k / across - 0.5) * 2) : 0;
    pos.push(v.x, (level === null ? terrain.heightAt(v.x, v.z) : bank ? Math.max(level, terrain.heightAt(v.x, v.z)) : level) + lift + camber, v.z);
    uv.push(k / across, i * vScale); tint.push(1, 1, 1, shows[i - from]);
    if (i < to && k < across && shows[i - from] + shows[i - from + 1] > 0) {
      const a = (i - from) * (across + 1) + k, b = a + across + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('color', new BufferAttribute(new Float32Array(tint), 4));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mesh = new Mesh(g, surfaceOf(kind === road.def.kind ? road.def : { ...road.def, kind, centre: false }, rank));
  mesh.receiveShadow = true;
  mesh.renderOrder = -10 - rank; // side roads first
  return mesh;
}

const pads = new Map<boolean, MeshStandardMaterial>();
/** Tarmac or gravel for where roads meet: the same stuff, without lanes. */
function padOf(paved: boolean) {
  let m = pads.get(paved);
  if (!m) {
    const map = roadSurface(paved ? 'paved' : 'gravel', 5.4, false, true);
    pads.set(paved, (m = roadMaterial(new MeshStandardMaterial({ map, bumpMap: heightOf(map), bumpScale: paved ? 1.2 : 2.4, roughness: 0.95, envMapIntensity: 0.35, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), paved, true)));
  }
  return m;
}
/** The surface where roads meet, cut to fit those roads and no others. */
export function junctionMesh(terrain: Terrain, j: Junction) {
  const STEP = 0.5, n = Math.ceil(j.reach / STEP) * 2 + 1, pos: number[] = [], uv: number[] = [], edge: number[] = [], idx: number[] = [], id = new Int32Array(n * n).fill(-1), wide = 5.4;
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) {
    const x = j.x + (a - (n - 1) / 2) * STEP, z = j.z + (b - (n - 1) / 2) * STEP, d = j.edge(x, z);
    if (d > 0.8) continue;
    const { arm, past } = j.owner(x, z), bare = !arm.road.paved(arm.at + arm.way * arm.cut);
    if (past > (j.paved && bare ? 1.5 : 3)) continue;
    id[b * n + a] = pos.length / 3;
    const camber = j.paved ? 0.03 * Math.min(1, Math.max(0, -d / arm.road.half)) : 0;
    pos.push(x, terrain.heightAt(x, z) + (j.paved ? 0.06 : 0.05) + camber, z);
    // No white line leads off on to gravel
    uv.push(x / wide, z / wide / 2); edge.push(-d, bare ? 0 : 1);
  }
  for (let b = 0; b < n - 1; b++) for (let a = 0; a < n - 1; a++) {
    const p = id[b * n + a], q = id[b * n + a + 1], r = id[(b + 1) * n + a], s = id[(b + 1) * n + a + 1];
    if (p >= 0 && q >= 0 && r >= 0) idx.push(p, r, q);
    if (q >= 0 && r >= 0 && s >= 0) idx.push(q, r, s);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('aEdge', new BufferAttribute(new Float32Array(edge), 2));
  g.setIndex(idx); g.computeVertexNormals();
  const mesh = new Mesh(g, padOf(j.paved));
  mesh.receiveShadow = true;
  mesh.renderOrder = -60; // under every road that runs into it
  return mesh;
}

/** The island's roads, each in one piece. */
/** Slow enough to be worth stopping for breath: yields how much of it is done, 0 to 1. */
export function* buildRoadMeshes(terrain: Terrain, parent: Group): Generator<number, void> {
  const all = terrain.roads.map((road, rank) => ({ road, rank })).filter(({ road }) => road.def.kind !== 'steps' && !road.def.mainland), long = all.reduce((n, { road }) => n + road.count, 0);
  let done = 0;
  for (const { road, rank } of all) {
    const end = road.def.closed ? road.count : road.count - 1;
    for (let from = 0, i = 1; i <= end; i++) if (i === end || road.paved(i) !== road.paved(from)) { parent.add(roadRibbon(terrain, road, rank, from, i)); from = i; yield (done + i) / long; }
    done += road.count;
  }
  for (const j of terrain.land.junctions) if (!j.arms.some((m) => m.road.def.mainland)) parent.add(junctionMesh(terrain, j));
}

export interface Wire { a: Vector3; b: Vector3; sag: number }

export function utilityPole(kit: Kit, x: number, y: number, z: number, ry: number, transformer: boolean, lamp: number, wires: Vector3[]) {
  kit.at(x, y, z, ry, () => {
    kit.cyl('concrete', '#bdb7aa', 0.11, 0.17, 8.6, 0, 4.1, 0, { seg: 9, thin: true });
    kit.box('plain', '#7d8480', 1.9, 0.1, 0.1, 0, 7.9, 0.12);
    kit.box('plain', '#7d8480', 1.3, 0.09, 0.09, 0, 6.9, 0.12);
    for (const k of [-0.85, 0, 0.85]) kit.cyl('plain', '#f1efe6', 0.05, 0.06, 0.2, k, 8.05, 0.12, { seg: 7 });
    if (transformer) {
      kit.cyl('metal', '#a9b0ac', 0.27, 0.27, 0.8, 0.42, 6.1, 0, { seg: 12 });
      kit.box('plain', '#7d8480', 0.9, 0.07, 0.3, 0.3, 5.66, 0);
    }
    if (lamp) { // street light on a short arm over the road
      kit.box('metal', '#8f9693', 1.15, 0.05, 0.05, lamp * 0.6, 5.35, 0, { rz: lamp * 0.1 });
      kit.box('metal', '#a9b0ac', 0.62, 0.09, 0.2, lamp * 1.35, 5.42, 0);
      kit.box('glow', '#fff3d8', 0.5, 0.04, 0.15, lamp * 1.35, 5.36, 0);
      kit.lamp(lamp * 1.35, 5.15, 0, 1.5);
    }
    for (let i = 0; i < 4; i++) kit.box('metal', '#8f9693', 0.3, 0.03, 0.03, 0, 2.6 + i * 0.7, 0, { ry: i % 2 ? 0.6 : -0.6 });
    // Yellow and black collision sleeve
    for (let i = 0; i < 5; i++) kit.cyl('plain', i % 2 ? '#2f2d2a' : '#e9b93a', 0.178, 0.182, 0.24, 0, 0.55 + i * 0.24, 0, { seg: 9 });
    for (const k of [-0.85, 0, 0.85]) wires.push(kit.toWorld(k, 8.15, 0.12));
    wires.push(kit.toWorld(-0.5, 6.95, 0.12));
  });
}

/** Nobody puts a pole in front of a shop window. */
const FRONTS = SITES.filter((s) => ['home', 'shop', 'cafe', 'hall', 'garage', 'teahouse', 'boatyard', 'onsen', 'sawmill', 'school', 'playground'].includes(s.kind));
/** Nobody puts a pole in front of a shop door. */
const inTheWay = (x: number, z: number) => FRONTS.some((s) => {
  const dx = x - s.x, dz = z - s.z, c = Math.cos(s.rot), n = Math.sin(s.rot), across = dx * c - dz * n, out = dx * n + dz * c;
  return Math.abs(across) < s.w / 2 - 1.2 && out > 0 && out < 24;
});

export function buildPowerLines(kit: Kit, terrain: Terrain, parent: Group) {
  const wires: Wire[] = [];
  const run = (road: Road, from: number, to: number, side: number, gap: number) => {
    let last: Vector3[] | null = null, count = 0;
    for (let i = from; i <= to; i += gap) {
      // Nudge along the road until the spot is clear of junctions and plots.
      let at: Vector3 | null = null, s = i;
      for (let k = 0; k < 16 && !at; k++) {
        s = i + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2;
        const p = road.side(s, side * (road.half + 1.1));
        if (terrain.roadClearance(p.x, p.z) > 0.7 && !terrain.deckAt(p.x, p.z) && !inTheWay(p.x, p.z) && !(p.z > QUAY.z0 - 1 && p.x > QUAY.x0)) at = p;
      }
      if (!at) { last = null; continue; }
      const tops: Vector3[] = [];
      const ry = heading(road.dir(s)), mid = road.at(Math.round(s)), across = (mid.x - at.x) * Math.cos(ry) - (mid.z - at.z) * Math.sin(ry);
      utilityPole(kit, at.x, terrain.heightAt(at.x, at.z), at.z, ry, count % 3 === 1, count % 2 ? 0 : Math.sign(across), tops);
      count++;
      if (last) tops.forEach((t, k) => wires.push({ a: last![k], b: t, sag: 0.55 + k * 0.07 }));
      last = tops;
    }
  };
  const coast = terrain.road('coast');
  run(coast, 0, coast.count - 20, -1, 31);
  run(terrain.road('mountain'), 20, 178, 1, 29);
  run(terrain.road('north'), 14, terrain.road('north').count - 12, 1, 34);
  run(terrain.road('valley'), 10, terrain.road('valley').count - 10, -1, 31);
  run(terrain.road('farm'), 26, terrain.road('farm').count - 18, -1, 33);

  hang(wires, parent);
}

const WIRE = new LineBasicMaterial({ color: new Color('#2c3238'), transparent: true, opacity: 0.75 });
/** Cables sagging between their ends. */
export function hang(wires: Wire[], parent: Group) {
  const pts: number[] = [], a = new Vector3(), b = new Vector3();
  for (const w of wires) for (let i = 0; i < 12; i++) {
    const t0 = i / 12, t1 = (i + 1) / 12;
    a.lerpVectors(w.a, w.b, t0).y -= w.sag * 4 * t0 * (1 - t0);
    b.lerpVectors(w.a, w.b, t1).y -= w.sag * 4 * t1 * (1 - t1);
    pts.push(...a.toArray(), ...b.toArray());
  }
  if (!pts.length) return;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3));
  parent.add(new LineSegments(g, WIRE));
}

/** White guard rails wherever the verge drops away. */
export function buildGuardRails(kit: Kit, terrain: Terrain) {
  for (const road of terrain.roads) {
    if (road.def.mainland || road.def.kind === 'steps' || road.def.id === 'paddy' || road.def.id === 'farm') continue;
    const bridges = bridgesOn(terrain.land.spans, road);
    for (const side of [-1, 1]) {
      const want: boolean[] = [];
      for (let i = 0; i < road.count; i++) {
        const near = road.side(i, side * (road.half + 7)), y = road.at(i).y;
        const post = road.side(i, side * (road.half + 0.75));
        want.push((y - terrain.heightAt(near.x, near.z) > 1.7 || leadsOn(bridges, i)) && terrain.roadClearance(post.x, post.z) > 0.55 && !terrain.deckAt(post.x, post.z));
      }
      const seg = 3;
      for (let i = 0; i + seg < road.count; i += seg) {
        // Extend each stretch a little so rails never appear as lone stubs.
        let hits = 0;
        for (let k = -6; k <= 9; k++) hits += want[(i + k + road.count) % road.count] ? 1 : 0;
        // Right up to the end of a bridge, and no further
        const over = bridges.find(([a, b]) => i < b && i + seg > a), i0 = over && i >= over[0] ? over[1] : i, i1 = over && i < over[0] ? over[0] : i + seg;
        if (i1 <= i0 || (over && hits < 5)) continue;
        const p = road.side(i0, side * (road.half + 0.7)), q = road.side(i1, side * (road.half + 0.7));
        if (over) hits = 9;
        if (hits < 9 || terrain.roadClearance(p.x, p.z) < 0.5 || terrain.roadClearance(q.x, q.z) < 0.5) continue;
        if (p.z > QUAY.z0 - 2 && p.x > QUAY.x0 - 2 && p.x < QUAY.x1 + 2) continue;
        p.y = terrain.heightAt(p.x, p.z); q.y = terrain.heightAt(q.x, q.z);
        const d = q.clone().sub(p), len = d.length(), m = p.clone().add(q).multiplyScalar(0.5);
        const ry = heading(d), rx = -Math.asin(d.y / len);
        const gravel = !road.paved(i);
        kit.at(m.x, m.y, m.z, ry, () => {
          if (gravel) {
            kit.cyl('timber', '#8a6a4c', 0.07, 0.08, 0.9, 0, 0.4, -len / 2, { seg: 7 });
            for (const y of [0.45, 0.74]) kit.box('plain', '#a07c58', 0.06, 0.09, len, 0, y, 0, { rx });
          } else {
            kit.cyl('metal', '#d8dad4', 0.06, 0.06, 0.85, 0, 0.36, -len / 2, { seg: 8 });
            kit.box('metal', '#f3f2ea', 0.05, 0.13, len + 0.05, 0, 0.7, 0, { rx });
            kit.box('metal', '#f3f2ea', 0.05, 0.13, len + 0.05, 0, 0.53, 0, { rx });
            kit.box('metal', '#c9cbc4', 0.03, 0.09, len + 0.05, 0, 0.615, 0, { rx });
          }
          kit.solid(0.16, 1.1, len, 0, 0.45, 0, { rx });
        });
      }
    }
  }
}

/** What's down each of the island's turnings. */
export const GUIDES: { road: string; at: XZ; lines: [string, string, Place][] }[] = [
  { road: 'coast', at: [48, 121], lines: [['本土', 'Mainland', 'mainland'], ['潮見山・杉峠', 'Mt. Shiomi and Cedar Pass', 'mountain']] },
  { road: 'mountain', at: [52, 47], lines: [['本土', 'Mainland', 'mainland'], ['杉峠', 'Cedar Pass', 'mountain']] },
  { road: 'coast', at: [-126, 159], lines: [['潮見灯台', 'Lighthouse', 'lighthouse']] },
  { road: 'mountain', at: [-33, -80], lines: [['展望台', 'Lookout', 'lookout']] },
  { road: 'coast', at: [-28, -211], lines: [['旧茶園・北の入江', 'Old tea slopes and North Cove', 'cove']] },
  { road: 'coast', at: [207, 52], lines: [['小学校', 'School', 'school']] },
  { road: 'valley', at: [236, -270], lines: [['霞山', 'Mt. Kasumi', 'kasumi']] },
  { road: 'north', at: [290, -278], lines: [['霞山', 'Mt. Kasumi', 'kasumi']] },
];
/** Orange convex mirrors and road signs at the junctions. */
export function buildSigns(kit: Kit, terrain: Terrain) {
  const place = (roadId: string, i: number, side: number, off: number, faceBack: boolean, fn: () => void) => {
    const road = terrain.road(roadId);
    const p = road.side(i < 0 ? road.count + i : i, side * (road.half + off));
    const dir = heading(road.dir(i < 0 ? road.count + i : i)) + (faceBack ? Math.PI : 0);
    if (terrain.roadClearance(p.x, p.z) > 0.25) kit.at(p.x, terrain.heightAt(p.x, p.z), p.z, dir, fn);
  };
  const mirror = () => {
    kit.cyl('plain', '#ee8a2c', 0.05, 0.05, 2.7, 0, 1.3, 0, { seg: 8, thin: true });
    kit.geo('plain', '#ee8a2c', new TorusGeometry(0.42, 0.05, 8, 26), 0, 2.75, 0.1);
    kit.cyl('glass', '#dfeaec', 0.41, 0.41, 0.05, 0, 2.75, 0.08, { rx: Math.PI / 2, seg: 26 });
    kit.box('plain', '#ee8a2c', 0.8, 0.04, 0.24, 0, 3.24, 0.12);
  };
  const limit = registerSign('limit', signTexture('30', { bg: '#f7f5ee', fg: '#2f4f9c', w: 256, h: 256, size: 150 }));
  const speed = () => {
    kit.cyl('metal', '#d3d6d1', 0.035, 0.035, 2.5, 0, 1.25, 0, { seg: 7, thin: true });
    kit.cyl('plain', '#c93a2e', 0.32, 0.32, 0.03, 0, 2.4, 0.03, { rx: Math.PI / 2, seg: 26 });
    signFace(kit, limit, 0.37, 0.37, 0, 2.4, 0.055);
  };
  // Before each turning, from both sides
  for (const { road: id, at, lines } of GUIDES) for (const way of [1, -1] as const) {
    const road = terrain.road(id), i = road.nearest(...at).i, spot = before(terrain, road, i, way, 15, 0.8); if (!spot) continue;
    const text = lines.flatMap(([jp, en, to]) => { const w = wayTo(terrain, road, spot.at, way, to); return w ? [[`${w.arrow} ${jp}`, en]] : []; });
    if (!text.length) continue;
    const h = text.length * 0.46, y = 1.75 + h / 2;
    kit.at(spot.p.x, terrain.heightAt(spot.p.x, spot.p.z), spot.p.z, heading(road.dir(spot.at)) + (way > 0 ? Math.PI : 0), () => {
      kit.cyl('metal', '#d3d6d1', 0.04, 0.04, y + h / 2, 0, (y + h / 2) / 2, 0, { seg: 7, thin: true });
      kit.box('plain', '#dfe5e2', 1.86, h + 0.06, 0.03, 0, y, 0.05); kit.box('plain', '#2d6a8c', 1.8, h, 0.04, 0, y, 0.055);
      text.forEach(([jp, en], n) => {
        const ly = y + h / 2 - 0.23 - n * 0.46, o = { bg: '#2d6a8c', w: 640 };
        signFace(kit, registerSign(`guide${jp}`, signTexture(jp, { ...o, fg: '#f7f5ee', h: 104 })), 1.68, 0.27, 0, ly + 0.06, 0.08);
        signFace(kit, registerSign(`guide${jp}e`, signTexture(en, { ...o, fg: '#cfdfe8', h: 52 })), 1.68, 0.135, 0, ly - 0.14, 0.08);
      });
    });
  }
  place('mountain', 9, 1, 0.8, false, mirror);
  place('mountain', 128, 1, 0.9, false, mirror);
  place('mountain', 205, -1, 0.9, false, mirror);
  place('mountain', -12, 1, 0.8, true, mirror);
  place('farm', 10, 1, 0.8, false, mirror);
  place('north', 300, 1, 0.9, false, mirror); place('north', 640, -1, 0.9, false, mirror); place('valley', 90, 1, 0.9, false, mirror);
  place('paddy', 8, 1, 0.8, false, mirror);
  place('coast', 88, -1, 0.8, true, speed);
  place('coast', 420, 1, 0.8, false, speed);
  place('coast', 900, -1, 0.8, true, speed);
}
