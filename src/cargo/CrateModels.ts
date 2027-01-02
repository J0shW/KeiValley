import {
  BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, Mesh, MeshLambertMaterial, MeshStandardMaterial, SphereGeometry, TorusGeometry, TubeGeometry, Vector3, type Material, type Texture,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { baked, type Baked } from '../core/baked';
import { mergeByMaterial } from '../core/merge';
import { isProduce, packOf, produce } from './produce';
import { canvasTexture, crateWood, JP_FONT } from '../world/textures';

export type CargoKind = 'log' | 'trunk' | 'basket' | 'beam' | 'tank' | 'dinghy' | 'mikan' | 'tomato' | 'crate' | 'longCrate' | 'parcel' | 'parcelSmall' | 'fish' | 'rice' | 'ice'
  | 'cucumber' | 'eggplant' | 'carrot' | 'daikon' | 'negi' | 'mackerel' | 'seabream' | 'sardine' | 'squid' | 'trout' | 'yellowtail' | 'tuna' | 'mushroom' | 'loquat' | 'flower' | 'herb' | 'shoot' | 'chestnut' | 'persimmon' | 'yuzu'
  | 'lumber' | 'tiles' | 'paint' | 'bulbs' | 'net' | 'tea' | 'diesel' | 'sandbag' | 'bamboo' | 'rope'
  | 'tansu' | 'fridge' | 'futon' | 'table' | 'clock' | 'plantpot';

export interface CargoSpec { size: [number, number, number]; mass: number; label: string; /** Carried over the head. */ aloft?: boolean; /** Nobody can lift it. */ fixed?: boolean }

/** Outer dimensions (x, y, z) in metres are also the collider, so what you see is what you stack. */
export const CARGO: Record<CargoKind, CargoSpec> = {
  mikan: { size: [0.6, 0.32, 0.42], mass: 14, label: 'mikan crate' },
  tomato: { size: [0.6, 0.32, 0.42], mass: 12, label: 'tomato crate' },
  crate: { size: [0.62, 0.55, 0.62], mass: 22, label: 'wooden crate' },
  longCrate: { size: [1.15, 0.36, 0.46], mass: 24, label: 'long crate' },
  parcel: { size: [0.52, 0.42, 0.42], mass: 9, label: 'parcel' },
  parcelSmall: { size: [0.36, 0.28, 0.3], mass: 5, label: 'small parcel' },
  fish: { size: [0.66, 0.26, 0.42], mass: 13, label: 'box of fish' },
  rice: { size: [0.48, 0.2, 0.74], mass: 26, label: 'sack of rice' },
  // Boxes you pack yourself
  cucumber: { size: [0.6, 0.3, 0.42], mass: 10, label: 'cucumber crate' },
  eggplant: { size: [0.6, 0.3, 0.42], mass: 10, label: 'aubergine crate' },
  carrot: { size: [0.6, 0.3, 0.42], mass: 11, label: 'carrot crate' },
  daikon: { size: [0.66, 0.28, 0.42], mass: 14, label: 'daikon crate' },
  negi: { size: [0.66, 0.26, 0.4], mass: 8, label: 'green onion crate' },
  mackerel: { size: [0.66, 0.26, 0.42], mass: 11, label: 'box of mackerel' },
  seabream: { size: [0.66, 0.26, 0.42], mass: 12, label: 'box of sea bream' },
  sardine: { size: [0.66, 0.26, 0.42], mass: 10, label: 'box of sardines' },
  squid: { size: [0.66, 0.26, 0.42], mass: 11, label: 'box of squid' },
  trout: { size: [0.66, 0.26, 0.42], mass: 11, label: 'box of trout' },
  yellowtail: { size: [0.66, 0.26, 0.42], mass: 14, label: 'box of yellowtail' },
  tuna: { size: [1.34, 0.36, 0.52], mass: 42, label: 'whole tuna' },
  mushroom: { size: [0.5, 0.26, 0.38], mass: 6, label: 'basket of mushrooms' },
  loquat: { size: [0.5, 0.26, 0.38], mass: 8, label: 'basket of loquats' },
  flower: { size: [0.46, 0.4, 0.38], mass: 5, label: 'basket of flowers' },
  herb: { size: [0.5, 0.26, 0.38], mass: 5, label: 'basket of herbs' },
  shoot: { size: [0.5, 0.26, 0.38], mass: 9, label: 'basket of bamboo shoots' },
  chestnut: { size: [0.5, 0.26, 0.38], mass: 7, label: 'basket of chestnuts' },
  persimmon: { size: [0.5, 0.26, 0.38], mass: 8, label: 'basket of persimmons' },
  yuzu: { size: [0.5, 0.26, 0.38], mass: 7, label: 'basket of yuzu' },
  ice: { size: [0.54, 0.3, 0.34], mass: 20, label: 'block of ice' },
  // Bought by the bundle, for building with or selling on
  lumber: { size: [0.42, 0.24, 1.7], mass: 24, label: 'bundle of timber' },
  bamboo: { size: [0.36, 0.24, 1.7], mass: 11, label: 'bundle of bamboo' },
  rope: { size: [0.5, 0.26, 0.5], mass: 9, label: 'coil of rope' },
  tiles: { size: [0.46, 0.3, 0.46], mass: 26, label: 'stack of tiles' },
  paint: { size: [0.5, 0.26, 0.34], mass: 11, label: 'tray of paint' },
  bulbs: { size: [0.44, 0.34, 0.44], mass: 6, label: 'box of lamps' },
  net: { size: [0.62, 0.3, 0.5], mass: 12, label: 'bundle of nets' },
  tea: { size: [0.46, 0.4, 0.4], mass: 9, label: 'chest of tea' },
  // Everything somebody owns
  tansu: { size: [0.86, 0.92, 0.42], mass: 34, label: 'chest of drawers' },
  fridge: { size: [0.5, 1.12, 0.52], mass: 36, label: 'fridge' },
  futon: { size: [0.86, 0.36, 0.58], mass: 9, label: 'bundle of bedding' },
  table: { size: [0.9, 0.34, 0.7], mass: 14, label: 'low table' },
  clock: { size: [0.36, 1.16, 0.26], mass: 15, label: 'tall clock' },
  plantpot: { size: [0.4, 0.86, 0.4], mass: 16, label: 'little pine in a pot' },
  sandbag: { size: [0.52, 0.18, 0.34], mass: 20, label: 'sandbag' },
  diesel: { size: [0.74, 0.66, 1], mass: 130, label: 'boat engine' },
  // Too big for the bed with everything shut
  beam: { size: [0.24, 0.22, 2.7], mass: 42, label: 'cedar beam', aloft: true },
  // The collider is a little less than round, so that the second row sits down into the first
  log: { size: [0.3, 0.26, 2.6], mass: 44, label: 'cedar log', aloft: true },
  trunk: { size: [0.62, 0.58, 2.6], mass: 210, label: 'big cedar', aloft: true, fixed: true },
  basket: { size: [0.54, 0.46, 0.54], mass: 9, label: 'basket of fresh tea' },
  tank: { size: [1.5, 0.86, 1.5], mass: 30, label: 'water tank', aloft: true },
  dinghy: { size: [1.46, 0.5, 2.5], mass: 46, label: 'rowing boat', aloft: true },
};

/** The way you'd say it: "a crate", "two boxes of fish". */
export function howMany(kind: CargoKind, n: number) {
  const { label } = CARGO[kind];
  if (n === 1) return `${/^[aeiou]/.test(label) ? 'an' : 'a'} ${label}`;
  const [head, ...rest] = label.split(' of '), more = /x$/.test(head) ? `${head}es` : `${head}s`;
  return `${['', '', 'two', 'three', 'four', 'five', 'six'][n] ?? n} ${[more, ...rest].join(' of ')}`;
}

const mats = new Map<string, Material>();
const lambert = (key: string, make: () => Texture | null, color = '#ffffff') => {
  let m = mats.get(key);
  if (!m) mats.set(key, (m = new MeshLambertMaterial({ map: make(), color, vertexColors: true })));
  return m;
};

function tint(g: BufferGeometry, color: string) {
  const c = new Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new BufferAttribute(a, 3));
  return g;
}
const leafy = new MeshStandardMaterial({ color: '#86b83c', roughness: 0.85, flatShading: true });
/** The leaf in a basket, which changes colour as it warms. */
export const leafOf = (model: Group) => model.getObjectByName('leaf') as Mesh | undefined;
/** A deep round picking basket, woven, with a rim. */
function wicker(w: number, h: number) {
  let g = woods.get('wicker'); if (g) return g; const r = w / 2, parts: BufferGeometry[] = [], rows = 8, n = 22;
  for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const k = (j + 0.5) / rows, a = ((i + 0.5) / n) * Math.PI * 2, at = r * (0.78 + 0.19 * k), over = (i + j) % 2; parts.push(tint(new BoxGeometry((at * 6.283) / n + 0.006, (h - 0.03) / rows - 0.004, 0.012).translate(0, -h / 2 + (h - 0.03) * k, at + (over ? 0.005 : -0.004)).rotateY(a), over ? '#c9a468' : '#ae8648')); }
  for (const [y, t] of [[h / 2 - 0.02, 0.018], [-h / 2 + 0.018, 0.016]]) parts.push(tint(new TorusGeometry(y > 0 ? r - 0.012 : r * 0.78, t, 6, 26).rotateX(Math.PI / 2).translate(0, y, 0), '#8f6b38'));
  parts.push(tint(new CylinderGeometry(r * 0.78, r * 0.78, 0.015, 20).translate(0, -h / 2 + 0.02, 0), '#8f6b38')); g = mergeGeometries(parts.map((p) => p.toNonIndexed()))!; woods.set('wicker', g); return g;
}
function heapOfLeaf(w: number, h: number) {
  let g = woods.get('leaf'); if (g) return g; const r = w / 2 - 0.02, dome = new SphereGeometry(r, 18, 6, 0, 6.2832, 0, Math.PI / 2).scale(1, 0.36, 1).translate(0, h / 2 - 0.07, 0), p = dome.attributes.position, parts: BufferGeometry[] = [];
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + Math.sin(p.getX(i) * 60) * Math.cos(p.getZ(i) * 53) * 0.008);
  for (let i = 0; i < 70; i++) { const a = i * 2.4, d = r * Math.sqrt((i + 0.5) / 70) * 0.96, y = h / 2 - 0.066 + 0.36 * Math.sqrt(Math.max(0, r * r - d * d)); parts.push(new SphereGeometry(0.036, 5, 3).scale(1, 0.16, 0.42).rotateZ(Math.sin(i * 3.1) * 0.8).rotateY(i * 1.9).translate(Math.cos(a) * d, y + 0.006, Math.sin(a) * d)); }
  g = mergeGeometries([dome, ...parts].map((q) => q.toNonIndexed()))!; woods.set('leaf', g); return g;
}
const woods = new Map<string, BufferGeometry>();
/** A length of cedar with the bark on. It stands a little proud of its box, which is flatter than it is. */
function roundwood(kind: string, w: number, h: number, d: number) {
  let g = woods.get(kind); if (g) return g;
  const r = w / 2, up = (w - h) / 2, n = kind === 'trunk' ? 34 : 20, bark = new CylinderGeometry(r, r, d, n, 6, true), p = bark.attributes.position, c = new Float32Array(p.count * 3), t = new Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + 0.025 * Math.sin(a * 7 + y * 1.3) * Math.sin(a * 3 - y * 2.1); p.setXYZ(i, x * k, y, z * k);
    t.set(['#6f5340', '#7d5f49', '#5f4636', '#86684f'][Math.floor(Math.abs(Math.sin(Math.round(a * n / 6.283) * 3.7)) * 4) % 4]); t.toArray(c, i * 3);
  }
  bark.setAttribute('color', new BufferAttribute(c, 3)); bark.computeVertexNormals();
  const ends = [-1, 1].flatMap((s) => [[1, '#8a6a50'], [0.93, '#e2bf8e'], [0.62, '#b9744d'], [0.6, '#c17d55'], [0.4, '#a9653f'], [0.38, '#bd7850'], [0.18, '#a05c38']].map(([k, col], i) => tint(new CylinderGeometry(r * (k as number), r * (k as number), 0.002, n).translate(0, s * (d / 2 + i * 0.0012), 0), col as string)));
  g = mergeGeometries([bark, ...ends].map((q) => q.toNonIndexed()))!.rotateX(Math.PI / 2).translate(0, up, 0); woods.set(kind, g); return g;
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string) => tint(new BoxGeometry(w, h, d).translate(x, y, z), color);

function slattedCrate([w, h, d]: number[], color: string) {
  const t = 0.022, parts: BufferGeometry[] = [], shade = (k: number) => '#' + new Color(color).multiplyScalar(0.88 + ((k * 7) % 5) * 0.05).getHexString();
  const slats = Math.max(2, Math.round(h / 0.13)), sh = h / slats;
  for (let i = 0; i < slats; i++) {
    const y = -h / 2 + sh * (i + 0.5);
    for (const s of [-1, 1]) {
      parts.push(box(w - 0.02, sh * 0.87, t, 0, y, s * (d / 2 - t / 2 - 0.012), shade(i + s)));
      parts.push(box(t, sh * 0.87, d - 0.02, s * (w / 2 - t / 2 - 0.012), y, 0, shade(i + s + 2)));
    }
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    parts.push(box(0.055, h, 0.014, x * (w / 2 - 0.045), 0, z * (d / 2 - 0.007), shade(3)));
    parts.push(box(0.014, h, 0.055, x * (w / 2 - 0.007), 0, z * (d / 2 - 0.045), shade(4)));
  }
  parts.push(box(w - 0.05, 0.02, d - 0.05, 0, -h / 2 + 0.012, 0, shade(2)));
  const n = Math.round(d / 0.14);
  for (let i = 0; i < n; i++) parts.push(box(w, 0.02, (d / n) * 0.93, 0, h / 2 - 0.01, -d / 2 + (d / n) * (i + 0.5), shade(i)));
  for (const x of [-1, 1]) parts.push(box(0.055, 0.008, d, x * (w / 2 - 0.09), h / 2 - 0.003, 0, shade(1)));
  return mergeGeometries(parts)!;
}

const stamp = (key: string, lines: string[], color: string, bg: string | null) => lambert(key, () => canvasTexture(256, 160, (g) => {
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 256, 160); }
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  const size = Math.min(66, 230 / Math.max(...lines.map((l) => l.length)));
  g.font = `bold ${size}px ${JP_FONT}`;
  lines.forEach((l, i) => g.fillText(l, 128, 80 + (i - (lines.length - 1) / 2) * size * 1.15));
}));

function label(key: string, lines: string[], color: string, bg: string | null, w: number, h: number) {
  const m = stamp(key, lines, color, bg) as MeshLambertMaterial;
  m.transparent = !bg; m.polygonOffset = true; m.polygonOffsetFactor = -1;
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-w / 2, -h / 2, 0, w / 2, -h / 2, 0, w / 2, h / 2, 0, -w / 2, h / 2, 0]), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  return new Mesh(tint(g, '#ffffff'), m);
}

/** A little clinker rowing boat: skin inside and out, two seats, and the oars laid along the bottom. */
function rowingBoat(w: number, h: number, d: number) {
  const N = 18, M = 14, parts: BufferGeometry[] = [];
  /** `u` 0 at the square stern to 1 at the bow; `v` −1 to 1 from gunwale to gunwale. */
  const at = (u: number, v: number, thin: number) => {
    const beam = (w / 2 - 0.03 - thin) * (u < 0.4 ? 0.74 + 0.26 * Math.sin((u / 0.4) * Math.PI / 2) : Math.cos(((u - 0.4) / 0.6) ** 1.7 * Math.PI / 2) + 0.012), sheer = h / 2 - 0.03 - 0.09 * (1 - (2 * u - 0.9) ** 2), keel = -h / 2 + 0.02 + thin + 0.16 * Math.max(0, u - 0.62) ** 2 * 6.9;
    const a = Math.abs(v);
    return new Vector3(Math.sign(v) * beam * Math.sin(Math.min(1, a) * Math.PI / 2) ** 0.8, keel + (sheer - keel) * a ** 2.6, -d / 2 + 0.03 + u * (d - 0.06));
  };
  for (const inside of [false, true]) {
    const pos: number[] = [], col: number[] = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]].map(([a, b]) => at(a / N, (b / M) * 2 - 1, inside ? 0.022 : 0)), c = new Color(inside ? (j % 2 ? '#c49a68' : '#b98d5b') : Math.abs(j - (M - 1) / 2) > M / 2 - 1.6 ? '#c7392c' : j % 2 ? '#eef0ea' : '#e2e5de');
      for (const k of inside ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { pos.push(...q[k].toArray()); col.push(c.r, c.g, c.b); }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals(); parts.push(g);
  }
  // Transom: a flat board cut to the shape of the hull
  const stern: number[] = [], top = at(0, 1, 0).y;
  for (let j = 0; j < M; j++) { const a = at(0, (j / M) * 2 - 1, 0), b = at(0, ((j + 1) / M) * 2 - 1, 0); for (const [z, flip] of [[a.z, false], [a.z + 0.03, true]] as const) { const q = [[a.x, a.y], [b.x, b.y], [b.x, top], [a.x, top]]; for (const k of flip ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) stern.push(q[k][0], q[k][1], z); } }
  const board = new BufferGeometry(); board.setAttribute('position', new BufferAttribute(new Float32Array(stern), 3)); board.setAttribute('uv', new BufferAttribute(new Float32Array(stern.length / 3 * 2), 2)); board.computeVertexNormals();
  parts.push(tint(board, '#a83226'), box(at(0, 1, 0).x * 2, 0.03, 0.06, 0, top, -d / 2 + 0.045, '#8d5a34'));
  for (const s of [-1, 1]) parts.push(tint(new TubeGeometry(new CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 12, s, 0))), 40, 0.022, 6), '#8d5a34'));
  for (const u of [0.24, 0.52]) { const e = at(u, 1, 0.03); parts.push(box(e.x * 1.86, 0.03, 0.2, 0, 0.06, e.z, '#a5733f')); }
  for (const s of [-1, 1]) { parts.push(tint(new CylinderGeometry(0.02, 0.02, 1.7, 8).rotateX(Math.PI / 2).translate(s * 0.15, 0.1, -0.12), '#d9b27c')); parts.push(box(0.12, 0.016, 0.42, s * 0.15, 0.1, -0.98 + 0.08, '#c7392c')); }
  return mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!;
}

/** These were sculpted for their pictures in the menus, so they're the same thing in both. See `tools/pictures`. */
const LOADS = new Set<CargoKind>(['rice', 'tea', 'lumber', 'beam', 'bamboo', 'rope', 'net', 'tiles', 'paint', 'bulbs', 'diesel']);
let ready: Baked | null = null;
const fetched = baked(new URL('./loads/all.bin', import.meta.url).href, new URL('./loads/all.webp', import.meta.url).href, true);
/** Asked for while the island's being built. Anything put out before they've come fills in when they do. */
export const loads = () => Promise.all([fetched().then((b) => (ready = b)), produce()]).then(([b]) => b);
function load(b: Baked, kind: CargoKind) { const g = b.part(kind); for (const m of g.children) m.castShadow = m.receiveShadow = true; return g; }

export function createCargoModel(kind: CargoKind) {
  const group = new Group(), { size } = CARGO[kind], [w, h, d] = size;
  const plain = lambert('plain', () => null);
  const wood = () => lambert('wood', crateWood);
  const bothSides = (make: () => Mesh, off = 0.002, ry = 0) => {
    for (const s of [0, Math.PI]) {
      const m = make(), half = ry ? w / 2 : d / 2;
      m.rotation.y = s + ry;
      m.position.set(Math.sin(s + ry) * (half + off), 0, Math.cos(s + ry) * (half + off));
      group.add(m);
    }
  };
  if (LOADS.has(kind)) { if (ready) group.add(load(ready, kind)); else void fetched().then((b) => group.add(load((ready = b), kind))); return group; }
  if (isProduce(kind)) return packOf(group, kind, size);
  switch (kind) {
    case 'crate':
      group.add(new Mesh(slattedCrate(size, '#c99a63'), wood()));
      bothSides(() => label('crate', ['潮見島', '港倉庫'], '#4a2f1e', null, 0.42, 0.27));
      break;
    case 'longCrate':
      group.add(new Mesh(slattedCrate(size, '#b98a5a'), wood()));
      bothSides(() => label('long', ['取扱注意'], '#8a2c20', null, 0.5, 0.31));
      break;
    case 'parcel': case 'parcelSmall': {
      group.add(new Mesh(tint(new RoundedBoxGeometry(w, h, d, 2, 0.008), '#cfa573'), plain));
      const tape = tint(new BoxGeometry(w + 0.003, h + 0.003, 0.06), '#e6cfa0');
      group.add(new Mesh(tape, plain));
      const slip = label('slip', ['お届け物', '港村'], '#3f4a52', '#fbf8ee', 0.17, 0.11);
      slip.rotation.x = -Math.PI / 2; slip.position.set(w * 0.2, h / 2 + 0.003, d * 0.28);
      group.add(slip);
      if (kind === 'parcel') bothSides(() => label('fragile', ['ワレモノ'], '#c8412e', null, 0.26, 0.16));
      break;
    }
    case 'fish': {
      const parts = [
        tint(new RoundedBoxGeometry(w, h * 0.74, d, 3, 0.02).translate(0, -h * 0.13, 0), '#f3f6f4'),
        tint(new RoundedBoxGeometry(w, h * 0.23, d, 3, 0.018).translate(0, h * 0.385, 0), '#fbfdfb'),
        box(w + 0.004, h + 0.004, 0.022, 0, 0, 0.1, '#4a8fc0'), box(w + 0.004, h + 0.004, 0.022, 0, 0, -0.1, '#4a8fc0'),
      ].map((g) => (g.index ? g.toNonIndexed() : g));
      group.add(new Mesh(mergeGeometries(parts)!, plain));
      bothSides(() => label('fish', ['鮮魚'], '#2a6a9c', null, 0.26, 0.16));
      break;
    }
    case 'ice': {
      // Clear at the edges, cloudy in the middle, and one group so that it can shrink where it sits
      const clear = new MeshStandardMaterial({ color: '#cfeaf4', roughness: 0.08, metalness: 0.05, transparent: true, opacity: 0.68, envMapIntensity: 1.3 }), body = new Group();
      const core = new Mesh(new RoundedBoxGeometry(w * 0.8, h * 0.62, d * 0.66, 4, 0.075), new MeshStandardMaterial({ color: '#f3fbfd', roughness: 0.9, transparent: true, opacity: 0.4 })), block = new Mesh(new RoundedBoxGeometry(w, h, d, 3, 0.035), clear);
      core.renderOrder = 1; block.renderOrder = 2; block.castShadow = true;
      body.add(core, block); group.add(body);
      return group;
    }
    case 'basket': { const leaf = new Mesh(heapOfLeaf(w, h), leafy); leaf.name = 'leaf'; group.add(new Mesh(wicker(w, h), plain), leaf); break; }
    case 'log': case 'trunk': group.add(new Mesh(roundwood(kind, w, h, d), plain)); break;
    case 'tank': { // the round cream sort that stands behind every farm
      const r = w / 2, parts = [tint(new CylinderGeometry(r - 0.02, r, h - 0.16, 36, 1, true).translate(0, -0.08, 0), '#e6dcbf'), tint(new CylinderGeometry(r, r, 0.012, 36).translate(0, -h / 2 + 0.006, 0), '#c9bfa2'), tint(new CylinderGeometry(0.24, r - 0.02, 0.12, 36).translate(0, h / 2 - 0.1, 0), '#ece3c9'), tint(new CylinderGeometry(0.23, 0.23, 0.07, 24).translate(0, h / 2 - 0.035, 0), '#4a7f96')];
      for (const y of [-0.3, -0.12, 0.06, 0.22]) parts.push(tint(new CylinderGeometry(r - 0.005, r - 0.005, 0.035, 36).translate(0, y, 0), '#d9cfb0'));
      parts.push(tint(new CylinderGeometry(0.04, 0.04, 0.1, 10).rotateX(Math.PI / 2).translate(0, -h / 2 + 0.09, r - 0.03), '#4a7f96'));
      group.add(new Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!, plain));
      const m = label('tank', ['貯水槽', '1000L'], '#4a7f96', null, 0.42, 0.26); m.position.set(0, -0.03, r + 0.004); group.add(m);
      break;
    }
    case 'dinghy': group.add(new Mesh(rowingBoat(w, h, d), plain)); break;
    case 'tansu': { // three long drawers and two short, in black iron
      const parts = [box(w, h, d, 0, 0, 0, '#7a4326')], z = d / 2, rows = [[-0.33, 0.22], [-0.1, 0.2], [0.11, 0.18]];
      for (const [y, t] of rows) { parts.push(box(w - 0.05, t, 0.012, 0, y, z, '#94552f')); for (const x of [-0.24, 0.24]) parts.push(box(0.11, 0.022, 0.03, x, y, z + 0.006, '#26262a'), box(0.15, 0.06, 0.008, x, y, z + 0.004, '#2f2f33')); }
      for (const x of [-0.205, 0.205]) parts.push(box(w / 2 - 0.035, 0.16, 0.012, x, 0.315, z, '#94552f'), box(0.09, 0.02, 0.03, x, 0.315, z + 0.006, '#26262a'));
      for (const x of [-1, 1]) for (const y of [-1, 1]) parts.push(box(0.07, 0.07, 0.006, x * (w / 2 - 0.035), y * (h / 2 - 0.035), z + 0.008, '#26262a'));
      parts.push(box(w + 0.012, 0.025, d + 0.012, 0, h / 2 - 0.0125, 0, '#6a3820'));
      group.add(new Mesh(mergeGeometries(parts)!, plain));
      break;
    }
    case 'fridge': {
      const cut = h * 0.2, z = d / 2, parts = [tint(new RoundedBoxGeometry(w, h, d - 0.05, 3, 0.03).translate(0, 0, -0.025), '#e8ebe4'), tint(new RoundedBoxGeometry(w, h * 0.29, 0.05, 2, 0.02).translate(0, h * 0.35, z - 0.025), '#f4f5ef'), tint(new RoundedBoxGeometry(w, h * 0.68, 0.05, 2, 0.02).translate(0, -cut + 0.045, z - 0.025), '#f4f5ef')].map((g) => (g.index ? g.toNonIndexed() : g));
      for (const [y, l] of [[h * 0.27, 0.14], [h * 0.06, 0.24]]) parts.push(box(0.022, l, 0.03, w / 2 - 0.05, y, z + 0.006, '#9aa2a2').toNonIndexed());
      for (const [x, y, c] of [[-0.12, 0.42, '#d9523c'], [-0.05, 0.36, '#efb73e'], [-0.15, 0.32, '#3f8a72']] as const) parts.push(box(0.035, 0.035, 0.01, x, y, z + 0.003, c).toNonIndexed());
      for (const y of [-0.3, 0.12]) parts.push(box(w + 0.006, 0.03, d + 0.006, 0, y, 0, '#d8c28e').toNonIndexed()); // roped shut
      group.add(new Mesh(mergeGeometries(parts)!, plain));
      break;
    }
    case 'futon': { // folded in three, tied up in a big cloth
      const parts = ['#6f8fb0', '#f1ece0', '#c98f8a'].map((c, i) => tint(new RoundedBoxGeometry(w - 0.02 - i * 0.03, h / 3 + 0.01, d - 0.02 - i * 0.02, 4, 0.055).translate(0, (i - 1) * (h / 3) * 0.98, 0), c)).map((g) => (g.index ? g.toNonIndexed() : g));
      for (const x of [-0.22, 0.22]) parts.push(box(0.03, h + 0.006, d + 0.004, x, 0, 0, '#3f5a78').toNonIndexed());
      group.add(new Mesh(mergeGeometries(parts)!, plain));
      break;
    }
    case 'table': {
      const parts = [box(w, 0.05, d, 0, h / 2 - 0.025, 0, '#8a5532'), box(w - 0.14, 0.05, d - 0.14, 0, h / 2 - 0.075, 0, '#74452a')];
      for (const x of [-1, 1]) for (const z of [-1, 1]) parts.push(box(0.065, h - 0.05, 0.065, x * (w / 2 - 0.07), -0.025, z * (d / 2 - 0.07), '#74452a'));
      parts.push(box(w * 0.72, 0.14, d * 0.66, 0, -h / 2 + 0.09, 0, '#cfa573'), box(w * 0.72 + 0.004, 0.142, 0.05, 0, -h / 2 + 0.09, 0, '#e6cfa0')); // a box of plates tied underneath
      group.add(new Mesh(mergeGeometries(parts)!, plain));
      break;
    }
    case 'clock': {
      const z = d / 2, parts = [box(w - 0.05, h - 0.1, d - 0.03, 0, -0.01, -0.01, '#5d3420'), box(w, 0.07, d, 0, -h / 2 + 0.035, 0, '#4b2918'), box(w, 0.06, d, 0, h / 2 - 0.03, 0, '#4b2918'), box(w - 0.13, 0.52, 0.01, 0, -0.17, z - 0.02, '#1d1512')].map((g) => g.toNonIndexed());
      parts.push(tint(new CylinderGeometry(0.115, 0.115, 0.014, 28).rotateX(Math.PI / 2).translate(0, 0.33, z - 0.018), '#c79a4a').toNonIndexed(), tint(new CylinderGeometry(0.1, 0.1, 0.014, 28).rotateX(Math.PI / 2).translate(0, 0.33, z - 0.014), '#f5efdc').toNonIndexed(), box(0.009, 0.075, 0.004, 0.014, 0.355, z - 0.004, '#1d1512').rotateZ(0).toNonIndexed(), box(0.055, 0.01, 0.004, -0.024, 0.328, z - 0.004, '#1d1512').toNonIndexed(),
        box(0.012, 0.32, 0.008, 0, -0.1, z - 0.01, '#c79a4a').toNonIndexed(), tint(new CylinderGeometry(0.05, 0.05, 0.012, 20).rotateX(Math.PI / 2).translate(0, -0.29, z - 0.008), '#d9ad58').toNonIndexed());
      group.add(new Mesh(mergeGeometries(parts)!, plain));
      break;
    }
    case 'plantpot': {
      const y = -h / 2, parts = [tint(new CylinderGeometry(0.2, 0.14, 0.26, 18).translate(0, y + 0.13, 0), '#3f6a86'), tint(new CylinderGeometry(0.18, 0.18, 0.02, 18).translate(0, y + 0.25, 0), '#4c3a2a'), tint(new CylinderGeometry(0.018, 0.03, 0.3, 8).rotateZ(0.35).translate(-0.03, y + 0.39, 0), '#6a4f42'), tint(new CylinderGeometry(0.012, 0.018, 0.24, 8).rotateZ(-0.5).translate(-0.03, y + 0.62, 0), '#6a4f42')];
      for (const [x, up, z, r] of [[-0.09, 0.5, 0.02, 0.105], [0.06, 0.62, -0.03, 0.12], [-0.03, 0.75, 0.02, 0.11], [0.07, 0.47, 0.06, 0.075]]) parts.push(tint(new SphereGeometry(r, 12, 8).scale(1.1, 0.5, 1).translate(x, y + up, z), r > 0.1 ? '#4f6f3c' : '#5b7d45'));
      group.add(new Mesh(mergeGeometries(parts.map((g) => (g.index ? g.toNonIndexed() : g)))!, plain));
      break;
    }
    case 'sandbag': {
      group.add(new Mesh(tint(new SphereGeometry(0.5, 16, 10).scale(w, h * 1.12, d * 1.06), '#cbb98c'), plain), new Mesh(box(0.05, h * 0.5, d * 0.34, w / 2 - 0.02, 0, 0, '#bba878'), plain), new Mesh(box(0.012, h * 0.3, d * 0.4, w / 2 - 0.045, 0.01, 0, '#5d7a96'), plain));
      break;
    }
  }
  group.traverse((o) => { if ((o as Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  mergeByMaterial(group);
  return group;
}
