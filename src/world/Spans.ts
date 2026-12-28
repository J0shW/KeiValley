import { BufferAttribute, BufferGeometry, ExtrudeGeometry, Path, Shape, Vector3 } from 'three';
import { signFace } from './Buildings';
import type { Kit } from './Kit';
import type { Span } from './Land';
import { TUNNEL_HEIGHT } from './layout';
import { registerSign } from './materials';
import type { Road } from './Road';
import type { Terrain } from './Terrain';
import { signTexture } from './textures';

type Outline = (readonly [number, number])[];
const heading = (d: Vector3) => Math.atan2(d.x, d.z);

/** A cross-section drawn along a road, facing to the right of the way it is drawn. World coordinates less `from`. */
export function sweep(road: Road, from: number, to: number, outline: Outline, origin: Vector3) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], p = new Vector3(), a = new Vector3(), b = new Vector3(), n = new Vector3(), right = new Vector3();
  let round = 0;
  for (let k = 0; k + 1 < outline.length; k++) {
    const [x0, y0] = outline[k], [x1, y1] = outline[k + 1], l = Math.hypot(x1 - x0, y1 - y0), first = pos.length / 3;
    for (let i = from; i <= to; i++) {
      road.side(i, 1, right).sub(road.at(i));
      n.copy(right).multiplyScalar((y1 - y0) / l); n.y = -(x1 - x0) / l;
      for (const [x, y, u] of [[x0, y0, round], [x1, y1, round + l]]) {
        road.side(i, x, p).sub(origin);
        pos.push(p.x, p.y + y, p.z); nor.push(n.x, n.y, n.z); uv.push(u, (i - from) * road.step);
      }
    }
    round += l;
    // Wind the triangles to agree with the way it faces
    const at = (i: number, v: Vector3) => v.fromArray(pos, i * 3);
    at(first, p); at(first + 1, a).sub(p); at(first + 2, b).sub(p);
    const same = a.cross(b).dot(n.fromArray(nor, first * 3)) > 0;
    for (let i = 0; i < to - from; i++) { const q = first + i * 2; if (same) idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); else idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  return g;
}

/** Something to be built at a place, whenever that place is wanted. */
export interface Feature { x: number; z: number; build: (kit: Kit) => void }

/** Everything that holds a road up in the air or lets it through a hill, in short lengths. */
export function spanFeatures(terrain: Terrain, span: Span): Feature[] {
  const out: Feature[] = [];
  const add = (i: number, build: (kit: Kit) => void) => { const p = span.road.at(i); out.push({ x: p.x, z: p.z, build }); };
  if (span.kind === 'bridge') bridge(add, terrain, span); else tunnel(add, span);
  return out;
}
type Add = (i: number, build: (kit: Kit) => void) => void;

/** Lay a cross-section in short lengths, each solid in its own right. */
function lay(add: Add, span: Span, outline: Outline, color: string, from: number, to: number) {
  const LENGTH = 24, home = new Vector3();
  for (let i = from; i < to; i += LENGTH) {
    const end = Math.min(to, i + LENGTH), middle = Math.round((i + end) / 2);
    add(middle, (kit) => {
      const mid = span.road.at(middle), solid = sweep(span.road, i, end, outline, home);
      kit.geo('lining', color, sweep(span.road, i, end, outline, mid), mid.x, mid.y, mid.z);
      kit.mesh(solid.attributes.position.array as Float32Array, new Uint32Array(solid.index!.array));
      solid.dispose();
    });
  }
}

function bridge(add: Add, terrain: Terrain, span: Span) {
  const { road } = span, from = Math.max(0, span.from - span.out), to = Math.min(road.count - 1, span.to + span.out), h = road.half, edge = h + 0.95, kerb = h + 0.25, PAINT = '#7fa8a2';
  lay(add, span, [
    [-1.7, -1.2], [1.7, -1.2], [2.2, -0.5], [edge, -0.3], [edge, 0.2], [kerb, 0.2], [kerb, 0.008], [-kerb, 0.008], [-kerb, 0.2], [-edge, 0.2], [-edge, -0.3], [-2.2, -0.5], [-1.7, -1.2],
  ], '#c9c5b8', from, to);
  // A stout post at each corner, where the kerb, the railing and the guard rail all come to an end
  for (const [i, back] of [[from, 1], [to, -1]]) for (const side of [-1, 1]) add(i, (kit) => {
    const p = road.side(i, side * (h + 0.6)), d = road.dir(i);
    kit.at(p.x + d.x * back * 0.3, p.y, p.z + d.z * back * 0.3, heading(d), () => { kit.box('concrete', '#c4c0b3', 0.78, 1.95, 0.72, 0, 0.42, 0, { solid: true }); kit.box('concrete', '#d3cfc2', 0.9, 0.12, 0.84, 0, 1.44, 0); });
  });

  const others = terrain.roads.filter((r) => r !== road);
  const crossing = (p: Vector3) => others.some((r) => r.within(p.x, p.z, r.half + 2.4));
  const long = to - from > 200;
  const stand = (i: number) => add(i, (kit) => {
    const p = road.at(i), foot = terrain.heightAt(p.x, p.z) - 1.2, top = p.y - 1.15;
    if (top - foot < 1.4 || crossing(p)) return;
    kit.at(p.x, 0, p.z, heading(road.dir(i)), () => {
      kit.box('concrete', '#bdb9ac', 2.5, top - foot, 1.15, 0, (top + foot) / 2, 0, { solid: true });
      kit.box('concrete', '#c4c0b3', 4.2, 0.5, 1.4, 0, top - 0.2, 0);
      if (foot < -1) kit.box('concrete', '#a9a598', 3.6, 1.5, 2.3, 0, -0.35, 0, { solid: true });
    });
  });
  const bays = Math.max(1, Math.round((to - from) / (long ? 34 : 20)));
  for (let k = 1; k < bays; k++) stand(Math.round(from + ((to - from) * k) / bays));
  // Abutments: the bank the deck starts from
  for (const [i, back] of [[span.from, 1], [span.to, -1]]) add(i, (kit) => {
    const p = road.at(i), d = road.dir(i), foot = Math.min(terrain.heightAt(p.x + d.x * back * 3, p.z + d.z * back * 3), p.y - 1.5) - 1;
    kit.at(p.x + d.x * back * 0.8, 0, p.z + d.z * back * 0.8, heading(d), () => kit.box('concrete', '#b7b3a6', edge * 2 + 0.6, p.y - 0.32 - foot, 1.6, 0, (p.y - 0.32 + foot) / 2, 0, { solid: true }));
  });

  // Railings, painted the grey-green every bridge committee settles on
  const seg = 3;
  if (long) {
    // On a long bridge the rails are swept in one piece, with a post stamped every few metres
    for (let i = from; i < to; i += 24) {
      const end = Math.min(to, i + 24);
      add(Math.round((i + end) / 2), (kit) => {
        const home = new Vector3();
        for (const side of [-1, 1]) {
          const x = side * (edge - 0.12), bar = (y: number, h: number, w: number) => kit.geo('metal', PAINT, sweep(road, i, end, [[x - w, y], [x + w, y], [x + w, y + h], [x - w, y + h], [x - w, y]], home));
          bar(1.2, 0.08, 0.06); for (const y of [0.5, 0.75, 1]) bar(y, 0.05, 0.025);
          const solid = sweep(road, i, end, [[x - 0.08, 0], [x + 0.08, 0], [x + 0.08, 1.4], [x - 0.08, 1.4], [x - 0.08, 0]], home);
          kit.mesh(solid.attributes.position.array as Float32Array, new Uint32Array(solid.index!.array));
          for (let k = i; k < end; k += seg) { const p = road.side(k, x); kit.box('metal', PAINT, 0.09, 1.05, 0.09, p.x, p.y + 0.7, p.z); }
        }
      });
    }
    if (road.def.id === 'bridge') stays(add, span, edge);
  } else for (const side of [-1, 1]) for (let i = from; i < to; i += seg) add(i, (kit) => {
    const p = road.side(i, side * (edge - 0.12)), q = road.side(Math.min(to, i + seg), side * (edge - 0.12)), d = q.clone().sub(p), len = d.length(), m = p.clone().add(q).multiplyScalar(0.5), rx = -Math.asin(d.y / len);
    kit.at(m.x, m.y + 0.2, m.z, heading(d), () => {
      kit.box('metal', PAINT, 0.09, 1.02, 0.09, 0, 0.5, -len / 2);
      kit.box('metal', PAINT, 0.13, 0.08, len + 0.04, 0, 1.04, 0, { rx });
      for (const y of [0.3, 0.55, 0.8]) kit.box('metal', PAINT, 0.05, 0.05, len + 0.02, 0, y, 0, { rx });
      kit.solid(0.16, 1.4, len, 0, 0.5, 0, { rx });
    });
  });
  for (let i = from + 12, k = 0; i < to - 6; i += long ? 40 : 28, k++) {
    const n = k;
    add(i, (kit) => {
    const side = n % 2 ? 1 : -1, p = road.side(i, side * (edge - 0.12)), ry = heading(road.dir(i));
    kit.at(p.x, p.y, p.z, ry, () => {
      const inward = side; // the kit's +x is to the left of travel
      kit.cyl('metal', PAINT, 0.05, 0.08, 5.4, 0, 2.7, 0, { seg: 9, thin: true });
      kit.box('metal', PAINT, 1.5, 0.06, 0.06, inward * 0.7, 5.36, 0, { rz: inward * 0.06 });
      kit.box('metal', '#a9b0ac', 0.62, 0.09, 0.2, inward * 1.5, 5.4, 0);
      kit.box('glow', '#fff3d8', 0.5, 0.04, 0.15, inward * 1.5, 5.34, 0);
      kit.lamp(inward * 1.5, 5.15, 0, 1.5, false, true);
    });
    });
  }
}

/** Two tall gateways and the cables that hang the deck from them. */
function stays(add: Add, span: Span, edge: number) {
  const { road, from, to } = span, WHITE = '#dfe3df', HIGH = 38, out = edge + 0.75;
  for (const t of [0.29, 0.71]) {
    const i = Math.round(from + (to - from) * t);
    add(i, (kit) => {
      const p = road.at(i), ry = heading(road.dir(i));
      kit.at(p.x, p.y, p.z, ry, () => {
        for (const s of [-1, 1]) {
          kit.box('concrete', WHITE, 1.5, p.y + 12, 2.4, s * (out + 0.5), -(p.y + 12) / 2 - 1.2, 0, { solid: true });
          kit.box('concrete', WHITE, 1.1, HIGH, 1.9, s * (out - 0.35), HIGH / 2 - 1.2, 0, { rz: s * 0.055, solid: true });
          kit.box('lit', '#ff6a4a', 0.3, 0.3, 0.3, s * (out - 1.35), HIGH - 1, 0);
        }
        kit.box('concrete', '#c6c9c3', out * 2 + 2.4, 1.4, 2.4, 0, -1.9, 0);
        kit.box('concrete', WHITE, out * 1.8, 1.3, 1.3, 0, HIGH * 0.52, 0); kit.box('concrete', WHITE, out * 1.65, 1.3, 1.3, 0, HIGH * 0.88, 0);
        kit.box('concrete', '#a9a598', out * 2 + 6, 2.2, 6, 0, -p.y - 0.4, 0, { solid: true });
      });
      kit.lamps.push({ at: new Vector3(p.x, p.y + HIGH - 1, p.z), power: 1.1, always: true, up: 40, deck: true });
      const a = new Vector3(), b = new Vector3();
      for (const s of [-1, 1]) for (const way of [-1, 1]) for (let k = 1; k <= 8; k++) {
        const j = i + way * (8 + k * 11);
        if (j <= from + 2 || j >= to - 2) continue;
        road.side(i, s * (out - 1.35), a).y += HIGH * (0.55 + k * 0.05); road.side(j, s * (edge - 0.05), b).y += 0.1;
        const d = b.clone().sub(a), mid = a.clone().add(b).multiplyScalar(0.5);
        kit.cyl('metal', '#e4e7e2', 0.055, 0.055, d.length(), mid.x, mid.y, mid.z, { seg: 5, ry: Math.atan2(d.x, d.z), rx: Math.acos(d.y / d.length()) });
      }
    });
  }
}

/** The opening: straight walls to shoulder height, then a round vault. */
function vault(half: number, spring: number, top: number) {
  const out: [number, number][] = [];
  for (let k = 0; k <= 14; k++) { const a = Math.PI - (k / 14) * Math.PI; out.push([Math.cos(a) * half, spring + Math.sin(a) * (top - spring)]); }
  return out;
}

function tunnel(add: Add, span: Span) {
  const road = span.road, from = span.from - span.out, to = span.to + span.out, half = road.half + 0.62, kerb = road.half + 0.12, spring = 2.3, arch = vault(half, spring, TUNNEL_HEIGHT);
  lay(add, span, [[-half, 0.18], ...arch, [half, 0.18], [kerb, 0.18], [kerb, 0.008], [-kerb, 0.008], [-kerb, 0.18], [-half, 0.18]], '#8d877a', from, to);

  // Lamps down one side of the vault, always lit
  const bays = Math.max(2, Math.round((to - from) / 13));
  for (let k = 0; k <= bays; k++) {
    const i = Math.round(from + 4 + ((to - from - 8) * k) / bays), p = road.at(i), side = k % 2 ? 1 : -1;
    add(i, (kit) => kit.at(p.x, p.y, p.z, heading(road.dir(i)), () => {
      kit.box('metal', '#6f6c66', 0.34, 0.16, 1.3, side * 1.55, TUNNEL_HEIGHT - 0.42, 0, { rz: side * 0.6 });
      kit.box('lit', '#ffd9a0', 0.24, 0.05, 1.15, side * 1.49, TUNNEL_HEIGHT - 0.51, 0, { rz: side * 0.6 });
      kit.lamp(side * 1.35, TUNNEL_HEIGHT - 0.95, 0, 0.62, true, true);
    }));
  }

  const name = span.road.def.names?.tunnel, plate = name ? registerSign(`tunnel-${name}`, signTexture(name, { bg: '#4b4a44', fg: '#efe9d8', w: 640, h: 150 })) : null;
  for (const [i, out] of [[from, -1], [to, 1]]) {
    const p = road.at(i), d = road.dir(i).multiplyScalar(out), W = 7.4, T = TUNNEL_HEIGHT + 2.1;
    const face = new Shape([[-W, -0.8], [W, -0.8], [W, T - 1.4], [W - 1.6, T], [1.6 - W, T], [-W, T - 1.4]].map(([x, y]) => ({ x, y })) as never);
    const mouth = new Path();
    mouth.moveTo(-half, -0.02);
    for (const [x, y] of arch) mouth.lineTo(x, y);
    mouth.lineTo(half, -0.02);
    face.holes.push(mouth);
    add(i, (kit) => kit.at(p.x, p.y, p.z, heading(d), () => {
      kit.geo('concrete', '#b4ae9f', new ExtrudeGeometry(face, { depth: 0.7, bevelEnabled: false }), 0, 0, -0.45);
      kit.box('stone', '#a29c8d', (W - 1.4) * 2, 0.3, 0.95, 0, T + 0.05, -0.08);
      // A turfed lid over the gap between the face and the hill
      kit.box('turf', '#7f8f50', half * 2 + 5, 0.5, 5.2, 0, TUNNEL_HEIGHT + 1.3, -3.1, { solid: true });
      for (const s of [-1, 1]) kit.solid(W - half, T, 0.7, s * (W + half) / 2, T / 2, -0.1);
      kit.solid(half * 2, T - TUNNEL_HEIGHT, 0.7, 0, (T + TUNNEL_HEIGHT) / 2, -0.1);
      if (plate) signFace(kit, plate, 3.4, 0.8, 0, TUNNEL_HEIGHT + 0.95, 0.29);
    }));
  }
}
