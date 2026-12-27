import { BufferAttribute, BufferGeometry, SphereGeometry, TorusGeometry } from 'three';
import type { Kit } from './Kit';
import { signFace } from './Buildings';
import { registerSign } from './materials';
import { signTexture } from './textures';

/**
 * The coast boat: a little double-ended car ferry with room for one kei truck. Drive on at one end
 * and off at the other. Her own origin is the middle of the deck, and either end can be the bow.
 */
export const FERRY = {
  /** Half her length and beam, and half the way through for a truck. */
  long: 7.5, beam: 3.15, lane: 1.72,
  /** From the deck down to the water, and to the keel. */
  freeboard: 1.72, keel: 2.55,
  /** Ramps: how long, and how far off the quay she lies. */
  ramp: 1.75, off: 1.3,
  /** Where you sit, facing out over the side. */
  bench: { x: -2.42, y: 0.46, z: 0.55 },
  wheel: { x: 2.36, z: 0, w: 1.24, d: 2.5, h: 2.25 },
};
const { long: L, beam: B, lane: LANE } = FERRY;

/** Round a rectangle with its corners taken off. */
function outline(hx: number, hz: number, r: number, inset = 0) {
  const out: [number, number][] = [], n = 7, x = hx - inset, z = hz - inset, c = Math.max(0.05, r - inset);
  const corners: [number, number, number][] = [[x - c, z - c, 0], [-(x - c), z - c, 1], [-(x - c), -(z - c), 2], [x - c, -(z - c), 3]];
  for (const [cx, cz, q] of corners) for (let i = 0; i <= n; i++) { const a = (q + i / n) * Math.PI / 2; out.push([cx + Math.cos(a) * c, cz + Math.sin(a) * c]); }
  return out;
}
type Ring = { y: number; hx: number; hz: number; r: number; inset?: number };
/** Skin stretched from one outline to the next one up. `keep` leaves openings. */
function skin(lo: Ring, hi: Ring, keep: (x: number, z: number) => boolean = () => true, inward = false) {
  const a = outline(lo.hx, lo.hz, lo.r, lo.inset), b = outline(hi.hx, hi.hz, hi.r, hi.inset), pos: number[] = [], uv: number[] = [];
  let run = 0;
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length, step = Math.hypot(b[j][0] - b[i][0], b[j][1] - b[i][1]);
    if (keep((b[i][0] + b[j][0]) / 2, (b[i][1] + b[j][1]) / 2)) {
      const p = [a[i][0], lo.y, a[i][1]], q = [a[j][0], lo.y, a[j][1]], r = [b[j][0], hi.y, b[j][1]], s = [b[i][0], hi.y, b[i][1]], h = hi.y - lo.y;
      const P: [number[], number[]] = [p, [run, 0]], Q: [number[], number[]] = [q, [run + step, 0]], R: [number[], number[]] = [r, [run + step, h]], S: [number[], number[]] = [s, [run, h]];
      for (const [v, t] of inward ? [P, Q, R, P, R, S] : [P, R, Q, P, S, R]) { pos.push(...v); uv.push(...t); }
    }
    run += step;
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.computeVertexNormals();
  return g;
}
/** A flat sheet filling an outline. */
function sheet(o: Ring) {
  const p = outline(o.hx, o.hz, o.r, o.inset), pos: number[] = [], uv: number[] = [];
  for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; for (const [x, z] of [[0, 0], q, p[i]]) { pos.push(x, o.y, z); uv.push(z, x); } }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.computeVertexNormals();
  return g;
}
const DECK: Ring = { y: 0, hx: B, hz: L, r: 1.5 }, WATER: Ring = { y: -FERRY.freeboard + 0.12, hx: B - 0.1, hz: L - 0.75, r: 1.6 }, KEEL: Ring = { y: -FERRY.keel, hx: B - 0.75, hz: L - 2.4, r: 1.2 };
/** The bulwark stops where trucks come through. */
const sides = (x: number, z: number) => Math.abs(x) > LANE || Math.abs(z) < L - 1.6;

/**
 * As far along as she's got: 0 a forgotten hull under a sheet, 1 sound again, 2 with an engine in her,
 * 3 decked, with a wheelhouse, 4 painted and lit.
 */
export function ferry(kit: Kit, built: number) {
  const done = built >= 4, old = built === 0, c = done ? { low: '#8f4336', hull: '#2f7180', band: '#efe8d6', wall: '#f3eedf' } : old ? { low: '#6f5a48', hull: '#7d857f', band: '#8f8a78', wall: '#9a9382' } : { low: '#8f4336', hull: '#a5563f', band: '#a5563f', wall: '#cfa877' };
  const mid: Ring = { ...DECK, y: -0.28 };
  kit.geo('plain', c.low, skin(KEEL, WATER));
  kit.geo('plain', c.hull, skin(WATER, mid)); kit.geo('plain', c.band, skin(mid, DECK));
  const TOP: Ring = { ...DECK, y: 0.86 }, keep = old ? (x: number, z: number) => sides(x, z) && Math.sin(z * 2.7 + x) > -0.35 : sides;
  const wood = built > 0 && !done;
  kit.geo(wood ? 'planks' : 'plain', c.wall, skin(DECK, TOP, keep)); kit.geo(wood ? 'planks' : 'plain', done ? '#e6dfcc' : c.wall, skin({ ...DECK, inset: 0.09 }, { ...TOP, inset: 0.09 }, keep, true));
  for (const [r, flip] of [[{ ...TOP, inset: 0.13 }, true], [{ ...TOP, inset: -0.05 }, false]] as const) kit.geo('timber', done ? '#a9713f' : '#8d7352', skin({ ...r, y: 0.84 }, { ...r, y: 0.93 }, keep, flip));
  { // the rail's flat top
    const a = outline(TOP.hx, TOP.hz, TOP.r, 0.13), b = outline(TOP.hx, TOP.hz, TOP.r, -0.05), pos: number[] = [];
    for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; if (!keep((b[i][0] + b[j][0]) / 2, (b[i][1] + b[j][1]) / 2)) continue; for (const [x, z] of [a[i], a[j], b[j], a[i], b[j], b[i]]) pos.push(x, 0.93, z); }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals();
    // Whichever way that came out, it should face the sky
    if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) { const t = pos[i + 3 + k]; pos[i + 3 + k] = pos[i + 6 + k]; pos[i + 6 + k] = t; } g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.computeVertexNormals(); }
    kit.geo('timber', done ? '#b47b46' : '#93785a', g);
  }
  // A rubbing strake, and old tyres where she leans on things
  for (const s of [-1, 1]) {
    kit.box('timber', old ? '#5f5140' : '#6b4a30', 0.12, 0.16, L * 2 - 3, s * (B + 0.04), -0.36, 0);
    if (built > 2) for (const z of [-4.6, -1.6, 1.6, 4.6]) kit.geo('plain', '#2b2c2d', new TorusGeometry(0.3, 0.115, 8, 18).rotateY(Math.PI / 2), s * (B + 0.14), -0.62, z);
  }
  if (old) {
    // Rust, weeds, and a sheet that somebody tied down properly a long time ago
    for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, z = ((i * 0.618) % 1 - 0.5) * (L * 2 - 4), y = -0.4 - ((i * 0.37) % 1) * 1; kit.box('plain', ['#8a5236', '#6e4630', '#9a6a48'][i % 3], 0.02, 0.16 + (i % 4) * 0.12, 0.2 + (i % 5) * 0.16, s * (B - 0.01 + (y + 0.28) * 0.07), y, z, { rz: s * 0.06 }); }
    const hump = [2.05, 2.5, 2.2, 1.5];
    for (const [i, h] of hump.entries()) for (const s of [-1, 1]) kit.box('plain', i % 2 ? '#3f6a8a' : '#44708f', 3.6, 0.05, 2.74, s * 1.62, 0.9 + (h - 0.9) / 2, -4 + i * 2.62, { rz: -s * Math.atan2(h - 0.9, 3.4), rx: (i - 1.5) * 0.02 });
    for (const [i, h] of hump.entries()) kit.cyl('plain', '#3f6a8a', 0.07, 0.07, 2.74, 0, h - 0.03, -4 + i * 2.62, { rx: Math.PI / 2, seg: 7 });
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) kit.cyl('plain', '#cfc6ae', 0.014, 0.014, 1.2, s * (B + 0.03), 0.32, -5 + i * 2.5, { rz: s * 0.03, seg: 5 });
  } else if (built < 3) {
    // Open to the sky: ribs, stringers, and the hole where the engine goes
    for (let i = -5; i <= 5; i++) { kit.box('timber', '#c49a68', B * 2 - 0.5, 0.14, 0.16, 0, -0.14, i * 1.16); for (const s of [-1, 1]) kit.box('timber', '#c49a68', 0.1, 0.9, 0.12, s * (B - 0.16), 0.36, i * 1.16); }
    for (const x of [-1.6, 1.6]) kit.box('timber', '#b98d60', 0.2, 0.16, L * 2 - 1.8, x, -0.06, 0);
    kit.geo('timber', '#9a7650', sheet({ ...DECK, y: -0.7, inset: 0.25 }));
    kit.geo('planks', '#c9a06c', skin({ ...DECK, y: -0.7, inset: 0.22 }, { ...DECK, inset: 0.12 }, undefined, true));
    if (built > 1) { // there she is
      kit.box('plain', '#4f7a5c', 0.75, 0.7, 1.35, 0, -0.3, 0); kit.box('plain', '#3f644a', 0.5, 0.24, 1.15, 0, 0.16, 0);
      for (let i = 0; i < 3; i++) kit.cyl('metal', '#b9bdb8', 0.09, 0.09, 0.14, 0, 0.33, -0.4 + i * 0.4, { seg: 10 });
      kit.cyl('metal', '#8f9693', 0.05, 0.05, 1.9, 0.45, 0.75, -0.5, { seg: 8 }); kit.cyl('metal', '#6f7674', 0.3, 0.3, 0.1, 0, -0.25, 0.78, { rx: Math.PI / 2, seg: 18 });
    }
  } else {
    kit.geo('planks', done ? '#b08a60' : '#cda673', sheet(DECK));
    // Bars for tyres to hold on to, and lines to park between
    for (let i = 0; i < 9; i++) kit.box('timber', '#8f6d49', LANE * 2 - 0.3, 0.016, 0.07, 0, 0.004, (i - 4) * 1.5);
    if (done) for (const s of [-1, 1]) kit.box('plain', '#efe8d6', 0.07, 0.008, L * 2 - 3, s * (LANE - 0.1), 0.003, 0);
    house(kit, done);
    seat(kit, done);
  }
  if (done) {
    for (const s of [-1, 1]) signFace(kit, registerSign('ferry-name', signTexture('潮 見 丸', { bg: '#efe8d6', fg: '#27505e', w: 512, h: 120 })), 1.9, 0.44, s * (B + 0.015), 0.44, s * 3.7, s * Math.PI / 2);
  }
}

function house(kit: Kit, done: boolean) {
  const { x, z, w, d, h } = FERRY.wheel, wall = done ? '#f3eedf' : '#cfa877', mat = done ? 'plain' : 'planks', trim = done ? '#2f7180' : '#a98256', sill = 1.12, head = 1.86;
  kit.at(x, 0, z, 0, () => {
    for (const s of [-1, 1]) {
      kit.box(mat, wall, 0.07, sill, d, s * (w / 2), sill / 2, 0); kit.box(mat, wall, 0.07, h - head, d, s * (w / 2), (h + head) / 2, 0);
      kit.box(mat, wall, w, sill, 0.07, 0, sill / 2, s * (d / 2)); kit.box(mat, wall, w, h - head, 0.07, 0, (h + head) / 2, s * (d / 2));
      for (const t of [-1, 0, 1]) kit.box('timber', trim, 0.09, head - sill, 0.1, s * (w / 2), (head + sill) / 2, t * (d / 2 - 0.04));
      if (done) kit.box('timber', trim, 0.11, 0.05, d + 0.05, s * (w / 2), sill, 0); // no glass: he likes the air
    }
    kit.box('plain', trim, w + 0.36, 0.09, d + 0.42, 0, h + 0.03, 0); kit.box(mat, wall, w + 0.16, 0.07, d + 0.2, 0, h + 0.1, 0);
    kit.box('timber', '#8a6238', 0.05, sill - 0.04, 0.7, -w / 2 - 0.02, sill / 2, -0.72); kit.cyl('timber', '#7a5638', 0.035, 0.035, 0.95, 0.06, 0.5, 0, { seg: 8 }); kit.geo('timber', '#9a6a3c', new TorusGeometry(0.2, 0.018, 7, 20), 0.06, 1.12, 0);
    if (!done) return;
    // Mast, lamps, funnel and the things that end up on a roof
    kit.cyl('metal', '#e9e4d6', 0.035, 0.05, 2.1, 0, h + 1.1, 0, { seg: 8 }); kit.box('metal', '#e9e4d6', 0.05, 0.05, 1.3, 0, h + 1.5, 0);
    kit.geo('glow', '#fff1cf', new SphereGeometry(0.09, 10, 8), 0, h + 2.18, 0); kit.lamp(0, h + 2.18, 0, 1.4);
    kit.cyl('plain', '#d8a53c', 0.17, 0.19, 0.8, 0.1, h + 0.5, -0.86, { seg: 16 }); kit.cyl('plain', '#2c3438', 0.175, 0.175, 0.14, 0.1, h + 0.93, -0.86, { seg: 16 });
    kit.box('plain', '#e9e4d6', 0.5, 0.2, 0.9, 0, h + 0.24, 0.8);
    for (const s of [-1, 1]) { kit.geo('plain', '#e8e2d2', new TorusGeometry(0.25, 0.062, 8, 22).clone(), 0, 0.72, s * (d / 2 + 0.08)); for (let i = 0; i < 4; i++) kit.geo('plain', '#c8412e', new TorusGeometry(0.25, 0.066, 8, 5, 0.42).rotateZ(i * Math.PI / 2 + 0.2), 0, 0.72, s * (d / 2 + 0.08)); }
    for (const s of [-1, 1]) { kit.box('glow', '#ffe9b8', 0.12, 0.07, 0.3, -w / 2 - 0.1, h - 0.1, s * 0.7); kit.lamp(-w / 2 - 0.2, h - 0.2, s * 0.7, 1); }
    // The bell
    kit.box('timber', '#8a6238', 0.05, 0.05, 0.26, -w / 2 - 0.05, 1.7, 0.62); kit.cyl('metal', '#d9a84a', 0.04, 0.1, 0.15, -w / 2 - 0.14, 1.58, 0.62, { seg: 12 });
  });
}

/** A bench along the side, under an awning. */
function seat(kit: Kit, done: boolean) {
  const { x, y } = FERRY.bench;
  for (const z of [-1.3, 0, 1.3]) { kit.box('timber', '#6e5138', 0.4, y - 0.03, 0.07, x, (y - 0.03) / 2, z); }
  for (let i = 0; i < 3; i++) kit.box('timber', '#a9713f', 0.13, 0.04, 3, x - 0.15 + i * 0.15, y - 0.02, 0);
  for (let i = 0; i < 2; i++) kit.box('timber', '#a9713f', 0.035, 0.11, 3, x + 0.25, y + 0.2 + i * 0.16, 0);
  if (!done) return;
  for (const z of [-1.7, 1.7]) for (const dx of [-0.42, 0.42]) kit.cyl('metal', '#e9e4d6', 0.024, 0.024, 2.15, x + dx, 1.08, z, { seg: 7 });
  for (let i = 0; i < 12; i++) kit.box('plain', i % 2 ? '#efe8d6' : '#c65a44', 1.3, 0.03, 0.31, x - 0.02, 2.17, -1.7 + i * 0.309, { rz: 0.07 });
  for (let i = 0; i < 12; i++) kit.box('plain', i % 2 ? '#efe8d6' : '#c65a44', 0.02, 0.15, 0.31, x - 0.66, 2.05, -1.7 + i * 0.309);
}

/** One ramp, hinged at its near edge and lying out along +z. */
export function ferryRamp(kit: Kit) {
  const w = LANE * 2 - 0.06, l = FERRY.ramp;
  kit.box('metal', '#5f6d70', w, 0.05, l, 0, -0.005, l / 2);
  for (let i = 0; i < 6; i++) kit.box('metal', '#8b9698', w - 0.2, 0.014, 0.045, 0, 0.022, 0.2 + i * 0.27);
  for (const s of [-1, 1]) kit.box('plain', '#d8a53c', 0.09, 0.055, l, s * (w / 2 - 0.045), 0.003, l / 2);
  kit.cyl('metal', '#40484c', 0.05, 0.05, w + 0.1, 0, -0.03, 0, { rz: Math.PI / 2, seg: 8 });
}

/** On the slip at Kitaura, propped up on timber. Stands on the ground at the origin, lying along z. */
export function onTheSlip(kit: Kit, built: number, launched: boolean) {
  const lift = FERRY.keel + 0.42;
  for (const z of [-4, 0, 4]) { kit.box('timber', '#6e5138', 4.6, 0.36, 0.36, 0, 0.18, z, { solid: launched }); if (launched) continue; for (const s of [-1, 1]) kit.box('timber', '#7d5f42', 0.16, 2.5, 0.16, s * (B - 0.06), 1.2, z, { rz: s * 0.2, thin: true }); }
  for (const x of [-1.1, 1.1]) kit.box('timber', '#5f4631', 0.24, 0.14, 13.5, x, 0.07, 0);
  if (launched) { for (let i = 0; i < 4; i++) kit.box('timber', '#c49a68', 0.24, 0.05, 2.6 + i * 0.3, 1.9 + i * 0.05, 0.08 + i * 0.055, -2 + i * 0.2, { ry: i * 0.04 }); return; }
  kit.at(0, lift, 0, 0, () => ferry(kit, built));
  kit.solid(B * 2 - 0.3, lift + 0.8, L * 2 - 1.6, 0, (lift + 0.8) / 2 + 0.35, 0);
  // A ladder, and whatever this week's work has left lying about
  for (const s of [-1, 1]) kit.box('timber', '#b98d60', 0.05, 3.7, 0.06, B + 0.5, 1.75, 2.4 + s * 0.24, { rz: 0.16 });
  for (let i = 0; i < 9; i++) kit.box('timber', '#b98d60', 0.04, 0.04, 0.44, B + 0.76 - i * 0.063, 0.3 + i * 0.38, 2.4);
  if (built > 0) { for (let i = 0; i < 5; i++) kit.box('timber', '#cda268', 0.2, 0.045, 2.2 + (i % 3) * 0.4, B + 1.5 + i * 0.03, 0.05 + i * 0.05, -3.6, { ry: i * 0.05 }); kit.box('timber', '#8a6238', 0.9, 0.06, 0.4, B + 1.5, 0.62, 4.6); for (const s of [-1, 1]) kit.box('timber', '#8a6238', 0.06, 0.62, 0.36, B + 1.5 + s * 0.38, 0.31, 4.6); kit.cyl('plain', '#8f4336', 0.1, 0.1, 0.17, B + 1.35, 0.74, 4.6, { seg: 12 }); }
}

/** At each landing: a post with a bell to ring, and a board saying where she goes. */
export function landingPost(kit: Kit, jp: string, en: string) {
  kit.box('timber', '#7a5a3e', 0.14, 2.7, 0.14, 0, 1.3, 0); kit.box('timber', '#7a5a3e', 0.1, 0.1, 0.7, 0, 2.5, 0.28);
  kit.cyl('metal', '#d9a84a', 0.05, 0.15, 0.22, 0, 2.28, 0.5, { seg: 14 }); kit.cyl('plain', '#cfc6ae', 0.01, 0.01, 0.7, 0, 1.85, 0.5, { seg: 5 });
  kit.box('timber', '#efe8d6', 0.06, 0.74, 1.24, 0.08, 1.62, -0.32);
  signFace(kit, registerSign(`landing-${en}`, signTexture(jp, { bg: '#efe8d6', fg: '#27505e', w: 512, h: 150 })), 1.14, 0.34, 0.115, 1.76, -0.32, Math.PI / 2);
  signFace(kit, registerSign(`landing-${en}-e`, signTexture(en, { bg: '#efe8d6', fg: '#6f6a5a', w: 512, h: 80 })), 1.14, 0.19, 0.115, 1.42, -0.32, Math.PI / 2);
  kit.box('glow', '#ffe2a4', 0.14, 0.2, 0.14, 0, 2.78, 0); kit.box('timber', '#5f4631', 0.24, 0.05, 0.24, 0, 2.91, 0); kit.lamp(0, 2.78, 0, 1.2);
}
