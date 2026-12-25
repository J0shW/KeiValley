import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, Group, Mesh, MeshLambertMaterial, SphereGeometry, type Material, type Texture,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeByMaterial } from '../core/merge';
import { canvasTexture, crateWood, JP_FONT } from '../world/textures';

export type CargoKind = 'mikan' | 'tomato' | 'crate' | 'longCrate' | 'parcel' | 'parcelSmall' | 'fish' | 'rice';

export interface CargoSpec { size: [number, number, number]; mass: number; label: string }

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
};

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
const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: string) => tint(new BoxGeometry(w, h, d).translate(x, y, z), color);

function slattedCrate([w, h, d]: number[], color: string, open: boolean) {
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
  if (!open) {
    const n = Math.round(d / 0.14);
    for (let i = 0; i < n; i++) parts.push(box(w, 0.02, (d / n) * 0.93, 0, h / 2 - 0.01, -d / 2 + (d / n) * (i + 0.5), shade(i)));
    for (const x of [-1, 1]) parts.push(box(0.055, 0.008, d, x * (w / 2 - 0.09), h / 2 - 0.003, 0, shade(1)));
  }
  return mergeGeometries(parts)!;
}

function fruit([w, h, d]: number[], color: string, leaf: string) {
  const parts: BufferGeometry[] = [], r = 0.05, nx = Math.floor((w - 0.07) / 0.098), nz = Math.floor((d - 0.07) / 0.098);
  parts.push(box(w - 0.06, 0.02, d - 0.06, 0, h / 2 - 0.13, 0, color));
  for (let x = 0; x < nx; x++) for (let z = 0; z < nz; z++) {
    const k = (x * 5 + z * 3) % 4, px = (x - (nx - 1) / 2) * 0.098, pz = (z - (nz - 1) / 2) * 0.098;
    parts.push(tint(new SphereGeometry(r, 9, 7).scale(1, 0.86, 1).translate(px, h / 2 - 0.075 + k * 0.007, pz), '#' + new Color(color).multiplyScalar(0.9 + k * 0.05).getHexString()));
    if (k === 0) parts.push(tint(new SphereGeometry(0.024, 5, 4).scale(1.4, 0.2, 0.7).translate(px + 0.01, h / 2 - 0.03, pz), leaf));
  }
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
  switch (kind) {
    case 'mikan':
      group.add(new Mesh(slattedCrate(size, '#e2bd86', true), wood()), new Mesh(fruit(size, '#f28c28', '#4e8a3a'), plain));
      bothSides(() => label('mikan', ['みかん'], '#c4581c', null, 0.32, 0.2));
      break;
    case 'tomato':
      group.add(new Mesh(slattedCrate(size, '#dcb27a', true), wood()), new Mesh(fruit(size, '#dd3f2c', '#4e8a3a'), plain));
      bothSides(() => label('tomato', ['トマト'], '#a92f22', null, 0.32, 0.2));
      break;
    case 'crate':
      group.add(new Mesh(slattedCrate(size, '#c99a63', false), wood()));
      bothSides(() => label('crate', ['潮見島', '港倉庫'], '#4a2f1e', null, 0.42, 0.27));
      break;
    case 'longCrate':
      group.add(new Mesh(slattedCrate(size, '#b98a5a', false), wood()));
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
    case 'rice': {
      const g = new RoundedBoxGeometry(w, h, d, 6, 0.085), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { // slump the middle outwards
        const z = p.getZ(i) / (d / 2), k = 1 - 0.13 * z * z * z * z;
        p.setXYZ(i, p.getX(i) * k, p.getY(i) * (1 - 0.3 * z * z * z * z), p.getZ(i));
      }
      g.computeVertexNormals();
      group.add(new Mesh(tint(g, '#e8dcbc'), plain));
      for (const s of [-1, 1]) group.add(new Mesh(tint(new CylinderGeometry(0.012, 0.012, w * 0.8, 6).rotateZ(Math.PI / 2).translate(0, 0.02, s * (d / 2 - 0.02)), '#c8412e'), plain));
      const l = label('rice', ['島の米'], '#2f6b45', null, 0.38, 0.24);
      l.rotation.x = -Math.PI / 2; l.position.y = h / 2 + 0.003;
      group.add(l);
      break;
    }
  }
  group.traverse((o) => { if ((o as Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  mergeByMaterial(group);
  return group;
}
