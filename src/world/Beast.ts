import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshStandardMaterial, SphereGeometry, type Scene, type Vector3 } from 'three';
import { angleDelta, clamp, damp, lerp } from '../core/math';
import { ball, blend, limb, pair, sculpt, type Form, type V3 } from '../player/sculpt';

/** Four legs, a head and a tail. What makes it a fox or a boar is only numbers. */
interface Breed {
  /** Height of the middle of the body, and how much finer or coarser to model it. */
  tall: number; cell: number;
  torso: Form; head: Form; tail: Form;
  /** Where the neck starts, and where the head goes on the end of it. */
  nape: V3; neck: V3; rump: V3; throat?: Form; box: { torso: [V3, V3]; head: [V3, V3]; tail: [V3, V3] };
  coat: (part: 'torso' | 'head' | 'tail' | 'thigh' | 'shin', x: number, y: number, z: number) => string;
  leg: { front: V3; hind: V3; thigh: number; shin: number; r: [number, number, number]; paw: V3 };
  eye: { at: V3; r: number; color: string }; nose: { at: V3; r: V3; color: string };
  /** Length of a stride, in metres. */
  stride: number;
}
const noise = (x: number, y: number, z: number) => Math.sin(x * 91 + z * 37) * Math.sin(y * 83 - z * 29) * Math.sin(z * 61 + x * 23);

const FOX: Breed = {
  tall: 0.345, cell: 0.011, stride: 0.62,
  torso: blend(0.07, ball([0, 0, 0.16], [0.078, 0.1, 0.14]), ball([0, 0.012, -0.02], [0.062, 0.072, 0.18]), ball([0, 0.004, -0.19], [0.074, 0.09, 0.115]), ball([0, 0.028, 0.235], 0.068), ball([0, -0.01, 0.27], [0.05, 0.075, 0.05])),
  head: blend(0.022, ball([0, 0.022, 0.03], [0.06, 0.052, 0.066]), limb([0, 0.002, 0.07], [0, -0.014, 0.162], 0.032, 0.013), pair(ball([0.036, -0.008, 0.036], [0.033, 0.03, 0.036])), pair(blend(0.01, limb([0.034, 0.06, 0.012], [0.05, 0.132, 0.004], 0.023, 0.005), limb([0.045, 0.055, 0.004], [0.05, 0.1, 0], 0.02, 0.006)))),
  tail: blend(0.05, limb([0, 0, 0.02], [0, -0.05, -0.15], 0.026, 0.058), limb([0, -0.05, -0.15], [0, -0.115, -0.36], 0.062, 0.02)),
  nape: [0, 0.03, 0.235], neck: [0, 0.135, 0.1], rump: [0, 0.035, -0.275], throat: limb([0, 0, 0], [0, 0.128, 0.1], 0.069, 0.047),
  box: { torso: [[-0.12, -0.14, -0.35], [0.12, 0.24, 0.42]], head: [[-0.11, -0.07, -0.07], [0.11, 0.16, 0.2]], tail: [[-0.09, -0.21, -0.42], [0.09, 0.08, 0.07]] },
  coat: (part, x, y, z) => {
    const n = noise(x, y, z) * 0.02;
    if (part === 'shin') return '#2b211d';
    if (part === 'thigh') return y < -0.115 + n ? '#3a2a22' : '#c0622c';
    if (part === 'tail') return z < -0.27 + n * 2 ? '#f1e9dc' : z < -0.2 + n * 2 ? '#8a4a2a' : '#c0602a';
    if (part === 'head') return y > 0.098 + n ? '#33251f' : y < -0.004 + n * 0.5 - z * 0.03 && z > -0.02 ? '#f3ecdf' : Math.abs(x) > 0.052 && y < 0.02 ? '#ead8c2' : '#c9672e';
    return z > 0.2 && y < 0.05 + n && Math.abs(x) < 0.05 ? '#f1e9dc' : y < -0.055 + n ? '#ead9c5' : y > 0.055 + n ? '#b3562a' : '#c4652f';
  },
  leg: { front: [0.045, -0.03, 0.155], hind: [0.048, -0.015, -0.205], thigh: 0.155, shin: 0.145, r: [0.034, 0.018, 0.0135], paw: [0.017, 0.013, 0.027] },
  eye: { at: [0.0315, 0.03, 0.083], r: 0.0078, color: '#1b120c' }, nose: { at: [0, -0.01, 0.175], r: [0.0095, 0.008, 0.008], color: '#15100e' },
};

const hog = (piglet: boolean): Breed => ({
  tall: 0.47, cell: piglet ? 0.034 : 0.02, stride: 0.85,
  torso: blend(0.13, ball([0, 0.05, 0.2], [0.17, 0.225, 0.28]), ball([0, 0, -0.08], [0.165, 0.195, 0.3]), ball([0, 0, -0.27], [0.14, 0.175, 0.2]), ball([0, 0.06, 0.38], [0.12, 0.15, 0.17]), piglet ? ball([0, 0.1, 0], 0.1) : limb([0, 0.225, 0.36], [0, 0.17, -0.22], 0.042, 0.02)),
  head: blend(0.045, ball([0, 0.02, 0.05], [0.1, 0.115, 0.14]), limb([0, -0.02, 0.13], [0, -0.075, piglet ? 0.28 : 0.35], 0.078, 0.043), pair(limb([0.066, 0.1, 0.0], [0.115, 0.2, -0.015], 0.036, 0.01))),
  tail: limb([0, 0, 0.02], [0, -0.17, -0.05], 0.017, 0.009),
  nape: [0, 0.055, 0.46], neck: [0, 0, 0], rump: [0, 0.07, -0.44],
  box: { torso: [[-0.24, -0.28, -0.54], [0.24, 0.36, 0.62]], head: [[-0.17, -0.18, -0.15], [0.17, 0.25, 0.46]], tail: [[-0.05, -0.24, -0.12], [0.05, 0.05, 0.07]] },
  coat: (part, x, y, z) => {
    const n = noise(x * 0.8, y * 0.3, z * 0.7);
    if (piglet && part === 'torso') { const band = Math.sin(y * 62 + Math.sin(z * 5) * 0.5); return y < -0.1 ? '#a98a63' : band > 0.35 ? '#d9b884' : '#7d5433'; }
    if (piglet) return part === 'shin' ? '#6a4a30' : n > 0.2 ? '#a5794b' : '#94683f';
    if (part === 'shin') return '#2a221e';
    if (part === 'tail') return '#33291f';
    if (part === 'head') return z > 0.25 ? '#5b4a41' : y < -0.03 && z < 0.2 ? '#7a6653' : n > 0.15 ? '#5a4836' : '#463a2e';
    return y > 0.2 ? '#2c241d' : y < -0.13 ? '#4a3d33' : n > 0.12 ? '#665239' : n < -0.2 ? '#3d3228' : '#50422f';
  },
  leg: { front: [0.085, -0.1, 0.24], hind: [0.085, -0.08, -0.27], thigh: 0.19, shin: 0.17, r: [0.068, 0.036, 0.024], paw: [0.03, 0.022, 0.036] },
  eye: { at: [0.077, 0.045, 0.135], r: 0.0115, color: '#120d0a' }, nose: { at: [0, -0.077, piglet ? 0.318 : 0.388], r: [0.042, 0.037, 0.014], color: '#6d5148' },
});

/** Rounder in the face than a fox, longer in the tail, and entirely its own idea. */
type Coat = 'ginger' | 'tabby' | 'patch' | 'grey';
const cat = (coat: Coat): Breed => ({
  tall: 0.235, cell: 0.0085, stride: 0.42,
  torso: blend(0.05, ball([0, 0.004, 0.1], [0.055, 0.064, 0.085]), ball([0, 0, -0.02], [0.054, 0.06, 0.12]), ball([0, 0, -0.135], [0.06, 0.066, 0.08]), ball([0, 0.026, 0.155], 0.044)),
  head: blend(0.016, ball([0, 0.02, 0.012], [0.052, 0.046, 0.048]), ball([0, 0.004, 0.048], [0.025, 0.018, 0.02]), pair(ball([0.026, 0.008, 0.026], [0.024, 0.021, 0.022])), pair(blend(0.006, limb([0.029, 0.05, 0.004], [0.039, 0.089, 0], 0.016, 0.003), limb([0.017, 0.055, 0.004], [0.037, 0.082, 0], 0.01, 0.003)))),
  tail: blend(0.02, limb([0, 0, 0.01], [0, -0.03, -0.12], 0.0165, 0.0155), limb([0, -0.03, -0.12], [0, -0.012, -0.25], 0.0155, 0.0125)),
  nape: [0, 0.026, 0.152], neck: [0, 0.062, 0.046], rump: [0, 0.03, -0.2], throat: limb([0, 0, 0], [0, 0.066, 0.045], 0.043, 0.036),
  box: { torso: [[-0.09, -0.1, -0.25], [0.09, 0.12, 0.23]], head: [[-0.08, -0.05, -0.06], [0.08, 0.11, 0.09]], tail: [[-0.04, -0.07, -0.29], [0.04, 0.04, 0.05]] },
  coat: (part, x, y, z) => {
    const n = noise(x * 1.4, y * 1.4, z * 1.4) * 0.02, [base, dark, pale] = { ginger: ['#cf8440', '#b0662b', '#f4e6d2'], tabby: ['#8f8068', '#4c4236', '#d6c8ae'], patch: ['#f2ede2', '#2f2b2a', '#f2ede2'], grey: ['#7c838a', '#666d75', '#99a0a6'] }[coat];
    if (coat === 'patch') {
      if (part === 'head') return y > 0.03 + n + Math.abs(x) * -0.25 && z < 0.045 ? (x > 0.004 ? dark : '#c67a3c') : base;
      if (part === 'tail') return dark; if (part === 'thigh' || part === 'shin') return base;
      return Math.sin(z * 21 + 1.2) * Math.sin(x * 17 + y * 12 + 0.6) + n * 6 > 0.24 ? (z > 0 ? dark : '#c67a3c') : base;
    }
    const band = (v: number) => Math.sin(v) + n * 14 > 0.45;
    if (part === 'shin') return y < -0.075 + n && coat !== 'grey' ? pale : band(y * 170) ? dark : base;
    if (part === 'thigh') return band(y * 130) ? dark : base;
    if (part === 'tail') return z < -0.215 ? dark : band(z * 95) ? dark : base;
    if (part === 'head') return y < 0.006 + n && z > 0.012 ? pale : y > 0.034 && Math.abs(x) < 0.03 && band(x * 330) ? dark : base;
    return y < -0.036 + n ? pale : z > 0.15 && y < 0.03 ? pale : band(z * 92 + y * 14) && y > -0.02 ? dark : base;
  },
  leg: { front: [0.031, -0.02, 0.105], hind: [0.034, -0.012, -0.14], thigh: 0.105, shin: 0.1, r: [0.028, 0.0145, 0.0115], paw: [0.0145, 0.011, 0.02] },
  eye: { at: [0.0215, 0.024, 0.0525], r: 0.0082, color: coat === 'grey' ? '#7a6a1c' : coat === 'patch' ? '#54602a' : '#4d5220' }, nose: { at: [0, 0.011, 0.0675], r: [0.0052, 0.0038, 0.0038], color: '#b06a62' },
});

const FUR = new MeshStandardMaterial({ vertexColors: true, roughness: 0.92 });
const made = new Map<string, { torso: BufferGeometry; head: BufferGeometry; tail: BufferGeometry; throat?: BufferGeometry; thigh: BufferGeometry; shin: BufferGeometry; breed: Breed }>();
const c = new Color();
function flesh(f: Form, [min, max]: [V3, V3], cell: number, coat: (x: number, y: number, z: number) => string) {
  const s = sculpt(f, min, max, cell), g = new BufferGeometry(), rgb = new Float32Array(s.pos.length);
  for (let i = 0; i < s.pos.length; i += 3) c.set(coat(s.pos[i], s.pos[i + 1], s.pos[i + 2])).toArray(rgb, i);
  g.setAttribute('position', new BufferAttribute(new Float32Array(s.pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(s.nor), 3)); g.setAttribute('color', new BufferAttribute(rgb, 3));
  g.setIndex(s.idx);
  return g;
}
function shape(kind: BeastKind) {
  let m = made.get(kind);
  if (m) return m;
  const breed = kind === 'fox' ? FOX : kind.startsWith('cat-') ? cat(kind.slice(4) as Coat) : hog(kind === 'piglet'), { cell, box, coat, leg: { thigh, shin, r, paw } } = breed, w = r[0] + 0.02, on = (p: Parameters<Breed['coat']>[0]) => (x: number, y: number, z: number) => coat(p, x, y, z);
  m = {
    breed, throat: breed.throat && flesh(breed.throat, [[-0.09, -0.09, -0.09], [0.09, 0.2, 0.17]], cell, (x, y, z) => { const front = z - y * 0.75 > 0.012 + noise(x, y, z) * 0.012; return kind === 'fox' ? (front && Math.abs(x) < 0.043 ? '#f1e9dc' : '#c4652f') : coat('head', x, front ? 0 : 0.026, front ? 0.03 : -0.02); }), torso: flesh(breed.torso, box.torso, cell, on('torso')), head: flesh(breed.head, box.head, cell * 0.62, on('head')), tail: flesh(breed.tail, box.tail, cell * 0.9, on('tail')),
    thigh: flesh(limb([0, 0, 0], [0, -thigh, 0], r[0], r[1]), [[-w, -thigh - w, -w], [w, w, w]], cell * 0.7, on('thigh')),
    shin: flesh(blend(0.01, limb([0, 0, 0], [0, -shin, 0], r[1], r[2]), ball([0, -shin, paw[2] * 0.4], paw)), [[-w, -shin - w, -w], [w, w, w]], cell * 0.55, on('shin')),
  };
  made.set(kind, m);
  return m;
}

export type BeastKind = 'fox' | 'boar' | 'piglet' | `cat-${Coat}`;
/** What it's up to. `sit` is for foxes and cats, `curl` for cats with nowhere to be; `root` is nose down, `alert` is head up. */
export type Mood = 'idle' | 'sit' | 'root' | 'alert' | 'curl';

/** An animal. It goes where it's told, and its legs keep up. */
export class Beast {
  readonly group = new Group();
  mood: Mood = 'idle';
  speed = 0; yaw = 0;
  /** Where its nose is pointing, off to one side. */
  gaze = 0;
  private torso = new Group(); private nape = new Group(); private head = new Group(); private tail = new Group();
  private legs: { hip: Group; knee: Group; front: boolean; phase: number }[] = [];
  private breed: Breed; private step = 0; private clock = Math.random() * 9;
  private low = 0; private down = 0; private up = 0; private look = 0; private lean = 0; private loaf = 0;

  constructor(readonly kind: BeastKind, scene: Scene, readonly size = 1) {
    const s = shape(kind), { breed } = s, add = (to: Group, g: BufferGeometry, mat = FUR) => { const m = new Mesh(g, mat); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
    this.breed = breed;
    add(this.torso, s.torso); add(this.head, s.head); add(this.tail, s.tail);
    this.head.position.set(...breed.neck); this.tail.position.set(...breed.rump); this.nape.position.set(...breed.nape); this.nape.add(this.head); if (s.throat) add(this.nape, s.throat); this.torso.add(this.nape, this.tail);
    const shiny = (color: string) => new MeshStandardMaterial({ color, roughness: 0.22 }), eye = shiny(breed.eye.color), { eye: e, nose: n } = breed;
    for (const k of [1, -1]) add(this.head, new SphereGeometry(e.r, 10, 8).translate(k * e.at[0], e.at[1], e.at[2]), eye).castShadow = false;
    if (kind.startsWith('cat-')) for (const k of [1, -1]) add(this.head, new SphereGeometry(1, 8, 6).scale(0.0027, 0.0066, 0.002).translate(k * (e.at[0] + 0.0012), e.at[1], e.at[2] + e.r * 0.86), shiny('#0d0c0a')).castShadow = false;
    add(this.head, new SphereGeometry(1, 12, 8).scale(...n.r).translate(...n.at), shiny(n.color)).castShadow = false;
    if (kind === 'boar') { const ivory = new MeshStandardMaterial({ color: '#e6dcc3', roughness: 0.5 }); for (const k of [1, -1]) { const t = add(this.head, new SphereGeometry(1, 8, 6).scale(0.008, 0.034, 0.008), ivory); t.position.set(k * 0.05, -0.058, 0.3); t.rotation.set(-0.35, 0, -k * 0.5); } }
    for (const front of [true, false]) for (const k of [1, -1]) {
      const hip = new Group(), knee = new Group(), at = front ? breed.leg.front : breed.leg.hind;
      add(hip, s.thigh); add(knee, s.shin); hip.position.set(k * at[0], at[1], at[2]); knee.position.y = -breed.leg.thigh; hip.add(knee); this.torso.add(hip);
      this.legs.push({ hip, knee, front, phase: front === k > 0 ? 0 : Math.PI });
    }
    this.group.add(this.torso); this.group.scale.setScalar(size); this.group.visible = false;
    scene.add(this.group);
  }

  get at(): Vector3 { return this.group.position; }
  place(x: number, y: number, z: number, yaw: number) { this.group.position.set(x, y, z); this.yaw = yaw; this.speed = 0; this.group.rotation.set(0, yaw, 0); this.group.visible = true; }

  /** Head for a place. True once it's there. */
  go(x: number, z: number, pace: number, dt: number, ground: (x: number, z: number) => number) {
    const p = this.group.position, dx = x - p.x, dz = z - p.z, left = Math.hypot(dx, dz);
    if (left < 0.12) { this.speed *= 1 - damp(12, dt); return true; }
    this.turn(Math.atan2(dx, dz), dt, pace > 2.5 ? 9 : 5);
    this.speed += (Math.min(pace, 0.35 + left * 2.4) - this.speed) * damp(5, dt);
    const d = Math.min(left, this.speed * dt);
    p.x += (dx / left) * d; p.z += (dz / left) * d; p.y = ground(p.x, p.z);
    return false;
  }
  rest(dt: number) { this.speed *= 1 - damp(9, dt); }
  turn(to: number, dt: number, rate = 3) { this.yaw += angleDelta(this.yaw, to) * damp(rate, dt); }

  update(dt: number) {
    this.clock += dt;
    const { breed: b, clock: t } = this, moving = clamp(this.speed / (0.5 * this.size), 0, 1), run = clamp((this.speed / this.size - 2) / 3, 0, 1), k = damp(5, dt);
    this.step += (this.speed / this.size / (b.stride * (1 + run * 0.9))) * Math.PI * 2 * dt;
    this.low = lerp(this.low, moving < 0.2 ? (this.mood === 'sit' ? 1 : 0) : 0, damp(4, dt));
    this.down = lerp(this.down, this.mood === 'root' ? 1 : 0, k); this.up = lerp(this.up, this.mood === 'alert' ? 1 : 0, k);
    this.look = lerp(this.look, clamp(this.gaze, -1.1, 1.1), k);
    this.group.rotation.y = this.yaw;
    const curled = this.mood === 'curl' && moving < 0.2; this.loaf = lerp(this.loaf, curled ? 1 : 0, damp(3, dt));
    const sit = this.low, loaf = this.loaf, fox = this.kind !== 'boar' && this.kind !== 'piglet', swing = lerp(0.34, 0.62, run) * moving;
    this.lean = -0.72 * sit + (fox ? 0.1 : 0.05) * this.down * (1 - sit) + Math.sin(this.step * (run > 0.5 ? 1 : 2)) * 0.03 * moving * (1 + run);
    this.torso.rotation.x = this.lean;
    this.torso.position.y = b.tall * (1 - sit) + b.tall * 0.665 * sit + Math.sin(t * 1.9) * 0.002 + Math.abs(Math.sin(this.step)) * 0.012 * moving - this.down * b.tall * 0.05 - loaf * b.tall * 0.7;
    const sniff = this.down * Math.sin(t * 7) * 0.05;
    this.nape.rotation.x = fox ? this.down * 1.25 - sit * 0.1 : 0;
    this.head.rotation.set((fox ? -0.35 : 0.62) * this.down * (1 - sit * 0.4) + sniff - this.up * 0.18 - this.lean * 0.95 + (fox ? 0.05 : 0.2) * (1 - this.up) + loaf * (0.34 + Math.sin(t * 0.9) * 0.03), this.look, 0);
    this.head.position.y = b.neck[1] - this.down * b.tall * (fox ? 0 : 0.12);
    this.tail.rotation.set(fox ? 0.1 + sit * 0.75 - run * 0.35 : this.up * -0.9, Math.sin(t * (fox ? 1.3 : 6)) * (fox ? 0.18 + sit * 0.1 : 0.4) + (fox ? sit * 0.7 + loaf * 1.7 : 0), 0);
    for (const l of this.legs) {
      const ph = this.step + (run > 0.5 ? (l.front ? 0 : Math.PI * 0.85) + (l.phase ? 0.5 : 0) : l.phase), s = Math.sin(ph) * swing, lift = Math.max(0, Math.cos(ph)) * swing * 1.5;
      const stand = l.front ? 0.05 : -0.32, bend = l.front ? -0.08 : 0.56;
      // Sitting: the front legs stay upright under the chest, the back ones fold away
      l.hip.rotation.x = lerp(lerp(stand - s, l.front ? -this.lean : -1.25 - this.lean, sit), l.front ? -1.35 : -1.45, loaf); l.knee.rotation.x = lerp(lerp(bend + lift, l.front ? 0 : 2.55, sit), l.front ? 2.75 : 2.85, loaf);
    }
  }
}
