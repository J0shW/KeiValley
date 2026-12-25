import {
  BufferAttribute, BufferGeometry, CapsuleGeometry, CylinderGeometry, DoubleSide, Group, LatheGeometry, Mesh, MeshStandardMaterial, SphereGeometry,
  TorusGeometry, Vector2, type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { clamp, damp, lerp, smoothstep } from '../core/math';
import { mergeByMaterial } from '../core/merge';
import { cloth, heightOf } from '../world/textures';
import { lifelike } from './skin';

export interface Pose {
  speed: number; grounded: boolean; rising: number; carrying: boolean; seated: boolean; steer: number;
  /** 0..1, hands moving as they speak. */
  talking?: number;
  /** Turn of the head relative to the body. */
  gaze?: number;
  /** Umbrella up. */
  umbrella?: boolean;
}

/** What someone looks like. Everything is optional; the defaults are the player. */
export interface Look {
  skin?: string; hair?: string; hairStyle?: 'short' | 'bob' | 'bun' | 'none';
  hat?: 'straw' | 'cap' | 'scarf' | 'none'; hatColor?: string;
  top?: string; sleeves?: 'short' | 'long'; bottoms?: string; outfit?: 'overalls' | 'trousers' | 'apron' | 'robe'; accent?: string;
  shoes?: string; boots?: boolean; towel?: string | null; beard?: string; glasses?: boolean;
  height?: number; girth?: number;
  /** Forward lean of an older back, in radians. */
  stoop?: number;
  umbrella?: string;
  hands?: 'loose' | 'behind' | 'hips' | 'lap';
}

const HIP = 0.84, THIGH = 0.39, SHIN = 0.39;
let weave: ReturnType<typeof cloth> | null = null;

/** A sphere pushed into the rough planes of a face: cheekbones, jaw, brow, nose. */
function headShape(cover?: (x: number, y: number, z: number) => number, thick = 0.07) {
  const g = new SphereGeometry(1, 44, 34), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    // Hair and beards are the same form, standing proud where they grow and sunk under the skin elsewhere
    const k = cover ? 0.95 + (thick + 0.05) * smoothstep(-0.09, 0.09, cover(x, y, z)) : 1;
    const front = Math.max(0, z), low = Math.max(0, -y);
    x *= 1 - low * low * 0.36 - Math.max(0, y) * 0.05;
    z *= z > 0 ? 1 - low * 0.05 : 1.08 - low * 0.42;
    y *= 1.06 + low * 0.14;
    // Flatten the face, then add brow, sockets, nose, lips and chin back on
    z -= front * front * 0.1;
    const bump = (cx: number, cy: number, sx: number, sy: number, k: number) => (front > 0.2 ? k * Math.exp(-(((x - cx) / sx) ** 2) - ((y - cy) / sy) ** 2) : 0);
    z += bump(0, 0.2, 0.5, 0.1, 0.05) + bump(0, -0.2, 0.1, 0.13, 0.17) + bump(0, 0, 0.07, 0.2, 0.1) + bump(0, -0.55, 0.22, 0.06, 0.05) + bump(0, -0.93, 0.26, 0.14, 0.1);
    for (const s of [-1, 1]) z += bump(s * 0.36, 0.05, 0.17, 0.1, -0.075) + bump(s * 0.46, -0.24, 0.2, 0.16, 0.04);
    p.setXYZ(i, x * 0.082 * k, y * 0.107 * k, z * 0.098 * k);
  }
  g.computeVertexNormals();
  return g;
}

/** Ribcage radius by height above the waist. */
const TORSO = [[0, -0.02], [0.146, 0], [0.142, 0.08], [0.158, 0.2], [0.168, 0.3], [0.166, 0.355], [0.148, 0.402], [0.105, 0.437], [0.06, 0.462], [0.052, 0.48], [0, 0.48]];
const torsoRadius = (y: number) => {
  const i = Math.max(2, TORSO.findIndex((p) => p[1] >= y)), [a, b] = [TORSO[i - 1], TORSO[i]];
  return lerp(a[0], b[0], clamp((y - a[1]) / (b[1] - a[1] || 1), 0, 1));
};

/** Cloth lying on the torso: a strip from height y0 to y1, centred on angle a0..a1 (0 = front). */
function drape(girth: number, y0: number, y1: number, a0: number, a1: number, half: number, lift = 0.008) {
  const NX = 10, NY = 12, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) {
    const t = j / NY, u = i / NX, y = lerp(y0, y1, t), a = lerp(a0, a1, t) + (u * 2 - 1) * half;
    const edge = i === 0 || i === NX || j === 0 || j === NY ? 0 : lift, q = torsoRadius(y);
    pos.push(Math.sin(a) * (q * 1.1 * girth + edge), y, Math.cos(a) * (q * 0.7 * girth + edge));
    uv.push(u * half, t * (y1 - y0) * 5);
    if (i < NX && j < NY) { const k = j * (NX + 1) + i; idx.push(k, k + 1, k + NX + 1, k + 1, k + NX + 2, k + NX + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Lathe with folds that deepen towards the hem. `wrap` is how far round it goes from the front, in radians each way. */
function skirt(pts: number[][], sx: number, sz: number, wrap = Math.PI) {
  const curve = pts.flatMap((p, i) => (i ? [0.34, 0.67, 1].map((t) => [lerp(pts[i - 1][0], p[0], t), lerp(pts[i - 1][1], p[1], t)]) : [p]));
  const g = new LatheGeometry(curve.map(([x, y]) => new Vector2(x, y)), 54, -wrap, wrap * 2), p = g.attributes.position, low = pts[0][1], high = pts[pts.length - 1][1];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(x, z), t = (high - p.getY(i)) / (high - low), k = 1 + t * t * (Math.sin(a * 9 + 0.6) * 0.045 + Math.sin(a * 5 + 2) * 0.035);
    p.setXYZ(i, x * k * sx, p.getY(i), z * k * sz);
  }
  g.computeVertexNormals();
  return g;
}

/**
 * A person, about seven heads tall, built from simple forms and animated procedurally from a
 * handful of joints. Origin at the feet, facing +z. Used for the player and the villagers.
 */
export class CharacterModel {
  readonly group = new Group();
  private root = new Group();
  private torso = new Group();
  private head = new Group();
  private arms: { upper: Group; lower: Group; side: number }[] = [];
  private legs: { upper: Group; lower: Group; side: number }[] = [];
  private phase = 0;
  private time = Math.random() * 20;
  private run = 0;
  private air = 0;
  private carry = 0;
  private sit = 0;
  private talk = 0;
  private gaze = 0;
  private brolly: Group | null = null;
  private shelter = 0;
  /** Stepped on each footfall, for audio. */
  footfalls = 0;

  constructor(private look: Look = {}) {
    weave ??= cloth();
    const L = look, height = heightOf(weave);
    const mat = (color: string, o: { fabric?: boolean; rough?: number; kind?: 'skin' | 'hair' } = {}) => {
      const m = new MeshStandardMaterial({ color, roughness: o.rough ?? 0.92, envMapIntensity: 0.4, side: DoubleSide, ...(o.fabric ? { map: weave, bumpMap: height, bumpScale: 1.2 } : {}) });
      return o.fabric ? lifelike(m, 'cloth') : o.kind ? lifelike(m, o.kind) : m;
    };
    const skin = mat(L.skin ?? '#d6a27c', { rough: 0.62, kind: 'skin' }), shirt = mat(L.top ?? '#e6e0d0', { fabric: true }), trousers = mat(L.bottoms ?? '#3d4f68', { fabric: true });
    const boots = mat(L.shoes ?? '#2f3d36', { rough: 0.45 }), hair = mat(L.hair ?? '#251c18', { rough: 0.55, kind: 'hair' }), dark = mat('#1b1512', { rough: 0.25 });
    const white = mat('#e9e4da', { rough: 0.3 }), lips = mat('#a9675a', { rough: 0.6 }), accent = mat(L.accent ?? '#a8402f', { fabric: true });
    const outfit = L.outfit ?? 'overalls', girth = L.girth ?? 1;
    const add = (g: BufferGeometry, m: Material, p: Group, x = 0, y = 0, z = 0) => {
      if (!g.attributes.uv) g.setAttribute('uv', new BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      const o = new Mesh(g, m);
      o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true;
      p.add(o);
      return o;
    };
    const lathe = (pts: number[][], sx: number, sz: number) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), 24).scale(sx, 1, sz);
    this.group.add(this.root);
    this.group.scale.setScalar(L.height ?? 1);
    this.root.position.y = HIP;

    // Pelvis and torso: ribcage, waist, sloped shoulders
    add(lathe([[0, -0.1], [0.1, -0.09], [0.15, -0.03], [0.157, 0.06], [0.154, 0.125], [0.13, 0.135], [0, 0.135]], 1.08 * girth, 0.76 * girth), trousers, this.root);
    this.root.add(this.torso);
    this.torso.position.y = 0.08;
    add(lathe(TORSO, 1.1 * girth, 0.7 * girth), shirt, this.torso);
    const chest = 0.108 * girth;
    if (outfit === 'overalls') {
      add(drape(girth, 0, 0.3, 0, 0, 0.78, 0.012), trousers, this.torso);
      add(drape(girth, 0.16, 0.24, 0, 0, 0.34, 0.018), trousers, this.torso);
      add(drape(girth, 0, 0.12, Math.PI, Math.PI, 0.7, 0.01), trousers, this.torso);
      for (const s of [-1, 1]) {
        add(drape(girth, 0.27, 0.445, s * 0.62, s * 0.95, 0.12, 0.012), trousers, this.torso);
        add(drape(girth, 0.08, 0.445, Math.PI - s * 0.3, Math.PI - s * 0.95, 0.12, 0.012), trousers, this.torso);
        add(new CylinderGeometry(0.01, 0.01, 0.008, 10).rotateX(Math.PI / 2), mat('#a8894a', { rough: 0.35 }), this.torso, s * 0.103, 0.282, chest - 0.006);
      }
    } else if (outfit === 'apron') {
add(drape(girth, 0.02, 0.32, 0, 0, 0.72, 0.011), accent, this.torso);
      for (const s of [-1, 1]) add(drape(girth, 0.3, 0.45, s * 0.5, s * 0.95, 0.09, 0.011), accent, this.torso);
      // The apron wraps the front and leaves the trousers showing behind
      add(skirt([[0.19, -0.42], [0.178, -0.22], [0.166, -0.02], [0.156, 0.12]], 1.1 * girth, 0.88 * girth, 2.05), accent, this.root);
      add(new CylinderGeometry(0.158, 0.159, 0.022, 30, 1, true).scale(1.1 * girth, 1, 0.8 * girth), accent, this.root, 0, 0.115, 0);
      for (const s of [-1, 1]) add(new CapsuleGeometry(0.008, 0.15, 3, 8).scale(1, 1, 0.5), accent, this.root, s * 0.03, 0.02, -0.132 * girth).rotation.z = s * 0.22;
      add(new RoundedBoxGeometry(0.13, 0.1, 0.012, 3, 0.005), accent, this.root, 0, -0.04, 0.153 * girth).rotation.x = -0.05;
    } else if (outfit === 'robe') {
      add(skirt([[0.25, -0.72], [0.215, -0.4], [0.17, -0.05], [0.155, 0.13]], 1.06 * girth, 0.84 * girth), trousers, this.root);
      add(new CylinderGeometry(0.16, 0.162, 0.06, 24, 1, true).scale(1.08 * girth, 1, 0.75 * girth), accent, this.torso, 0, 0.05, 0);
      for (const s of [-1, 1]) add(drape(girth, 0.07, 0.445, s * -0.12, s * 0.75, 0.13, 0.012), white, this.torso);
    } else {
      add(new CylinderGeometry(0.154, 0.154, 0.03, 24, 1, true).scale(1.08 * girth, 1, 0.74 * girth), dark, this.torso, 0, 0.02, 0);
      for (let i = 0; i < 4; i++) add(new SphereGeometry(0.007, 8, 6), white, this.torso, 0, 0.1 + i * 0.08, chest + 0.003 + i * 0.002);
      for (const s of [-1, 1]) add(new RoundedBoxGeometry(0.05, 0.02, 0.05, 2, 0.008), shirt, this.torso, s * 0.032, 0.462, 0.04).rotation.set(0.5, 0, s * -0.5);
    }
    const towel = L.towel === undefined ? '#8fa9b0' : L.towel;
    if (towel) {
      const t = mat(towel, { fabric: true });
      add(new TorusGeometry(0.072, 0.021, 10, 24).rotateX(Math.PI / 2).scale(1.15, 1.1, 1), t, this.torso, 0, 0.462, 0.006);
      add(drape(girth, 0.27, 0.445, 0.33, 0.4, 0.2, 0.02), t, this.torso);
    }

    add(new TorusGeometry(0.06, 0.009, 8, 22).rotateX(Math.PI / 2).scale(1.05, 1, 0.95), shirt, this.torso, 0, 0.464, -0.004); // collar

    // Head
    this.torso.add(this.head);
    this.head.position.y = 0.475;
    add(new CylinderGeometry(0.046, 0.054, 0.12, 14), skin, this.head, 0, 0.01, -0.012);
    const face = new Group();
    face.position.set(0, 0.148, 0.004);
    this.head.add(face);
    add(headShape(), skin, face);
    for (const s of [-1, 1]) {
      add(new SphereGeometry(0.02, 10, 8).scale(0.4, 1.15, 0.75), skin, face, s * 0.082, -0.006, -0.006);
      add(new SphereGeometry(0.0118, 14, 10).scale(1.25, 0.78, 0.7), white, face, s * 0.03, 0.006, 0.0815);
      add(new SphereGeometry(0.0062, 10, 8).scale(1, 1.1, 0.6), dark, face, s * 0.03, 0.0055, 0.0885);
      add(new CapsuleGeometry(0.0024, 0.021, 3, 8).rotateZ(Math.PI / 2), hair, face, s * 0.031, 0.0225, 0.0895).rotation.set(0, s * 0.28, s * -0.1);
      add(new CapsuleGeometry(0.0021, 0.021, 3, 8).rotateZ(Math.PI / 2), dark, face, s * 0.03, 0.0138, 0.0888).rotation.y = s * 0.25; // lash line
      if (L.glasses) {
        add(new TorusGeometry(0.0195, 0.0017, 6, 22), dark, face, s * 0.031, 0.004, 0.0985);
        add(new CylinderGeometry(0.0014, 0.0014, 0.09, 5).rotateX(Math.PI / 2), dark, face, s * 0.07, 0.008, 0.052).rotation.y = s * -0.3;
      }
    }
    if (L.glasses) add(new CylinderGeometry(0.0015, 0.0015, 0.024, 5).rotateZ(Math.PI / 2), dark, face, 0, 0.008, 0.1);
    add(new TorusGeometry(0.03, 0.0032, 8, 16, 0.95).rotateZ(-Math.PI / 2 - 0.475).scale(1, 1, 0.8), lips, face, 0, -0.0275, 0.0868);
    const style = L.hairStyle ?? 'short';
    // Hairline: high on the brow, down past the ears, low at the nape. Balding heads keep the sides.
    const line = (x: number, z: number) => lerp(-0.5, 0.62 - x * x * 0.5, smoothstep(-0.25, 0.42, z));
    add(headShape((x, y, z) => (style === 'none' ? Math.min(y - line(x, z), 0.38 - y, 0.35 - z) : y - line(x, z)), style === 'none' ? 0.03 : 0.085), hair, face);
    if (style === 'bob') add(headShape((x, y, z) => Math.min(0.34 - z, y + 0.8, Math.abs(x) - 0.42 + Math.max(0, -z) * 3 + Math.max(0, y + 0.25) * 3), 0.14).scale(1.02, 1.08, 1), hair, face, 0, 0, -0.004);
    if (style === 'bun') add(new SphereGeometry(0.04, 16, 12), hair, face, 0, 0.055, -0.118);
    if (L.beard) add(headShape((x, y, z) => Math.min(-0.38 - y + Math.abs(x) * 0.35, z + 0.05, Math.hypot(x / 0.3, (y + 0.52) / 0.09) - 1), 0.13), mat(L.beard, { rough: 1, kind: 'hair' }), face);

    const hatKind = L.hat ?? 'straw', hat = new Group();
    hat.position.set(0, 0.052, -0.008);
    hat.rotation.x = -0.12;
    face.add(hat);
    if (hatKind === 'straw') {
      const straw = mat(L.hatColor ?? '#cdb071', { fabric: true });
      add(lathe([[0, 0.098], [0.05, 0.096], [0.084, 0.076], [0.096, 0.03], [0.1, 0], [0.15, -0.008], [0.205, -0.028], [0.207, -0.023], [0.15, -0.001], [0.101, 0.008]], 1, 1.06), straw, hat);
      add(new CylinderGeometry(0.0975, 0.102, 0.026, 28, 1, true).scale(1, 1, 1.06), accent, hat, 0, 0.016, 0);
    } else if (hatKind === 'cap') {
      const c = mat(L.hatColor ?? '#2f4a63', { fabric: true });
      add(new SphereGeometry(0.095, 26, 14, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.84, 1.1), c, hat, 0, 0, 0);
      add(new CylinderGeometry(0.082, 0.082, 0.007, 24, 1, false, -Math.PI / 2, Math.PI).scale(0.95, 1, 1.05), c, hat, 0, 0.004, 0.075).rotation.x = 0.16;
    } else if (hatKind === 'scarf') {
      const c = mat(L.hatColor ?? '#d9d2c0', { fabric: true });
      add(new SphereGeometry(0.098, 26, 18, 0, Math.PI * 2, 0, Math.PI * 0.58).scale(1, 1.02, 1.1).rotateX(-0.42), c, hat, 0, -0.03, 0);
      add(new SphereGeometry(0.02, 10, 8).scale(1.6, 0.8, 1), c, hat, 0, -0.06, -0.105);
    }

    if (L.umbrella) {
      const u = (this.brolly = new Group()), cloth = mat(L.umbrella, { rough: 0.55 });
      u.position.set(-0.15, 0.27, 0.31);
      u.rotation.set(-0.3, 0, -0.12);
      add(new CylinderGeometry(0.006, 0.006, 0.86, 8), dark, u, 0, 0.33, 0);
      add(new CylinderGeometry(0.013, 0.013, 0.12, 10), mat('#6b4a32'), u, 0, -0.02, 0);
      add(new SphereGeometry(0.62, 8, 5, 0, Math.PI * 2, 0, 0.95).scale(1, 0.72, 1), cloth, u, 0, 0.3, 0);
      add(new CylinderGeometry(0.004, 0.006, 0.06, 6), dark, u, 0, 0.77, 0);
      u.visible = false;
      this.torso.add(u);
    }

    const long = L.sleeves === 'long' || outfit === 'robe';
    for (const s of [-1, 1]) {
      const upper = new Group(), lower = new Group();
      upper.position.set(s * 0.163 * (0.5 + girth * 0.5), 0.375, 0);
      upper.rotation.order = 'XZY';
      lower.position.y = -0.255;
      add(new SphereGeometry(0.052, 16, 12).scale(1, 0.95, 1), shirt, upper, 0, -0.012, 0);
      add(new CylinderGeometry(0.051, 0.043, long ? 0.26 : 0.17, 16), shirt, upper, 0, long ? -0.13 : -0.09, 0);
      if (!long) { // rolled up, past the elbow of an ordinary day
        add(new CylinderGeometry(0.036, 0.032, 0.13, 14), skin, upper, 0, -0.2, 0);
        add(new TorusGeometry(0.0405, 0.0065, 7, 20).rotateX(Math.PI / 2), shirt, upper, 0, -0.17, 0); add(new TorusGeometry(0.0415, 0.0065, 7, 20).rotateX(Math.PI / 2), shirt, upper, 0, -0.159, 0);
      } else add(new TorusGeometry(outfit === 'robe' ? 0.074 : 0.034, 0.0055, 7, 20).rotateX(Math.PI / 2), shirt, lower, 0, -0.214, 0);
      add(new SphereGeometry(long ? 0.044 : 0.033, 12, 10), long ? shirt : skin, lower);
      add(new CylinderGeometry(long ? 0.044 : 0.034, long ? (outfit === 'robe' ? 0.075 : 0.034) : 0.023, 0.22, 14), long ? shirt : skin, lower, 0, -0.11, 0);
      // Mitten of palm, fingers and thumb
      add(new RoundedBoxGeometry(0.028, 0.085, 0.066, 3, 0.013), skin, lower, 0, -0.258, 0.004);
      add(new RoundedBoxGeometry(0.022, 0.07, 0.058, 3, 0.01), skin, lower, s * -0.006, -0.322, 0.008).rotation.z = s * -0.18;
      add(new CapsuleGeometry(0.0095, 0.04, 4, 8), skin, lower, s * -0.008, -0.262, 0.045).rotation.x = -0.45;
      if (s < 0 && outfit !== 'robe') { add(new TorusGeometry(0.026, 0.0045, 6, 18).rotateX(Math.PI / 2), dark, lower, 0, -0.196, 0); add(new CylinderGeometry(0.014, 0.014, 0.008, 16).rotateZ(Math.PI / 2), white, lower, s * 0.029, -0.196, 0); } // watch
      upper.add(lower); this.torso.add(upper);
      this.arms.push({ upper, lower, side: s });
    }
    for (const s of [-1, 1]) {
      const upper = new Group(), lower = new Group();
      upper.position.set(s * 0.082 * girth, 0, 0);
      lower.position.y = -THIGH;
      add(new CylinderGeometry(0.083 * girth, 0.06, THIGH, 16), trousers, upper, 0, -THIGH / 2 + 0.01, 0);
      add(new SphereGeometry(0.06, 14, 10), trousers, lower);
      const boot = L.boots !== false;
      add(new CylinderGeometry(0.059, boot ? 0.05 : 0.053, boot ? 0.16 : 0.37, 16), trousers, lower, 0, boot ? -0.07 : -0.18, 0);
      if (!boot) { add(new TorusGeometry(0.0535, 0.005, 6, 20).rotateX(Math.PI / 2), trousers, lower, 0, -0.362, 0); for (let i = 0; i < 3; i++) add(new CapsuleGeometry(0.0028, 0.036, 3, 6).rotateZ(Math.PI / 2), white, lower, 0, -SHIN + 0.026 - i * 0.008, 0.07 + i * 0.016); } // turn-ups and laces
      if (boot) { add(new CylinderGeometry(0.061, 0.05, 0.27, 16), boots, lower, 0, -0.24, 0); add(new TorusGeometry(0.06, 0.005, 6, 20).rotateX(Math.PI / 2), boots, lower, 0, -0.108, 0); }
      add(new SphereGeometry(0.048, 16, 10).scale(1, 0.95, 1.1), boots, lower, 0, -SHIN + 0.002, 0.002);
      add(new SphereGeometry(0.05, 18, 12).scale(0.9, 0.86, 1.7), boots, lower, 0, -SHIN - 0.015, 0.055);
      add(new CapsuleGeometry(0.041, 0.115, 6, 16).rotateX(Math.PI / 2).scale(1, 0.26, 1), dark, lower, 0, -SHIN - 0.049, 0.047);
      upper.add(lower); this.root.add(upper);
      this.legs.push({ upper, lower, side: s });
    }
    mergeByMaterial(this.group);
  }

  update(dt: number, p: Pose) {
    this.time += dt;
    const k = (rate: number) => damp(rate, dt);
    this.run = lerp(this.run, p.speed, k(10));
    this.air = lerp(this.air, p.grounded || p.seated ? 0 : 1, k(p.grounded ? 16 : 10));
    this.carry = lerp(this.carry, p.carrying ? 1 : 0, k(11));
    this.sit = lerp(this.sit, p.seated ? 1 : 0, k(9));
    this.talk = lerp(this.talk, p.talking ?? 0, k(5));
    this.gaze = lerp(this.gaze, clamp(p.gaze ?? 0, -1.1, 1.1), k(4));

    this.shelter = lerp(this.shelter, p.umbrella ? 1 : 0, k(5));
    if (this.brolly) { this.brolly.visible = this.shelter > 0.05; this.brolly.scale.setScalar(0.2 + this.shelter * 0.8); }
    const move = clamp(this.run / 2.2, 0, 1), sprint = clamp((this.run - 3.4) / 2.6, 0, 1);
    const before = Math.floor(this.phase / Math.PI);
    this.phase += dt * (this.run < 0.1 ? 0 : 3.6 + this.run * 1.5);
    if (Math.floor(this.phase / Math.PI) !== before && p.grounded && !p.seated && move > 0.3) this.footfalls++;
    const s = Math.sin(this.phase), c = Math.cos(this.phase), walk = move * (1 - this.air) * (1 - this.sit);
    const still = 1 - move, breathe = Math.sin(this.time * 1.6) * still, shift = Math.sin(this.time * 0.37) * still * (1 - this.sit);
    const stoop = this.look.stoop ?? 0;

    const bob = Math.abs(c) * 0.03 * walk * (1 + sprint * 0.7);
    this.root.position.y = lerp(HIP - 0.02 * walk + bob, HIP, this.sit);
    this.root.position.x = shift * 0.012;
    this.root.rotation.y = s * 0.1 * walk;
    this.root.rotation.z = c * 0.02 * walk + shift * 0.018;
    this.torso.rotation.x = lerp(stoop + (0.03 + sprint * 0.15) * walk - this.carry * 0.09 + breathe * 0.007, stoop * 0.5 - 0.06, this.sit);
    this.torso.rotation.y = -s * (0.15 + sprint * 0.1) * walk * (1 - this.carry * 0.8) + this.gaze * 0.22;
    this.torso.rotation.z = -shift * 0.02;
    this.torso.scale.y = 1 + breathe * 0.006;
    this.head.rotation.y = lerp(s * 0.05 * walk + Math.sin(this.time * 0.43) * 0.14 * still * (1 - this.talk), p.steer * 0.7, p.steer ? this.sit : 0) + this.gaze * 0.8;
    this.head.rotation.x = -this.torso.rotation.x * 0.75 + Math.sin(this.time * 5.2) * 0.035 * this.talk;

    this.legs.forEach((leg, i) => {
      const f = i ? 1 : -1, swing = s * f, lift = Math.max(0, c * f);
      const amp = 0.48 + sprint * 0.36;
      const jump = i ? -0.75 : 0.15;
      leg.upper.rotation.x = lerp(lerp(-swing * amp * walk, jump * (p.rising > 0 ? 1 : 0.5), this.air), -1.45, this.sit);
      leg.lower.rotation.x = lerp(lerp((lift * (0.8 + sprint * 0.6) + 0.06) * walk, i ? 1.1 : 0.55, this.air), 1.3, this.sit);
      leg.upper.rotation.z = lerp(leg.side * 0.03, leg.side * 0.13, this.sit);
    });
    const hands = this.look.hands ?? 'loose';
    this.arms.forEach((arm, i) => {
      const f = i ? -1 : 1, swing = s * f;
      let ux = -swing * (0.42 + sprint * 0.5) * walk, uy = 0, uz = arm.side * (0.1 + breathe * 0.01 + sprint * 0.06), lx = -0.16 - (0.2 + sprint * 1.1) * walk;
      if (hands === 'behind') { ux = lerp(0.52, ux, move); uz = lerp(arm.side * -0.12, uz, move); lx = lerp(0.35, lx, move); }
      if (hands === 'hips') { ux = lerp(0.28, ux, move); uz = lerp(arm.side * 0.62, uz, move); uy = arm.side * -1.4 * still; lx = lerp(-1.2, lx, move); }
      // Small, unhurried gestures while speaking
      const wave = Math.sin(this.time * 2.3 + i * 1.9) * 0.5 + 0.5, t = this.talk * (i ? 1 : 0.55);
      ux = lerp(ux, -0.35 - wave * 0.25, t); uy = lerp(uy, 0, t); uz = lerp(uz, arm.side * 0.14, t); lx = lerp(lx, -1.15 - wave * 0.35, t);
      ux = lerp(ux, -0.5, this.air * 0.8); uz = lerp(uz, arm.side * 0.6, this.air * 0.8);
      ux = lerp(ux, -0.6 + Math.abs(c) * 0.03 * walk, this.carry); uz = lerp(uz, arm.side * 0.1, this.carry); lx = lerp(lx, -0.95, this.carry);
      if (this.brolly && i === 0) { const h = this.shelter; ux = lerp(ux, -0.42, h); uy = lerp(uy, 0, h); uz = lerp(uz, arm.side * 0.06, h); lx = lerp(lx, -1.72, h); }
      const lap = hands === 'lap';
      ux = lerp(ux, lap ? -0.52 : -0.9 - p.steer * arm.side * 0.35, this.sit * (1 - t)); uz = lerp(uz, -arm.side * 0.05, this.sit); lx = lerp(lx, lap ? -0.95 : -0.62 + p.steer * arm.side * 0.25, this.sit * (1 - t));
      arm.upper.rotation.set(ux, uy, uz);
      arm.lower.rotation.x = lx;
    });
  }
}
