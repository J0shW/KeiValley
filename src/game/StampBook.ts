import { CanvasTexture, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, type BufferGeometry, type Material, type Scene, type Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeByMaterial } from '../core/merge';
import { RAPIER, type Physics } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import type { Task } from '../story/Story';
import { canvasTexture } from '../world/textures';
import { by } from '../world/layout';
import type { State } from './State';
import { STAMPS, type Stamp } from './stamps';

export const STAMPS_LABEL = 'sticker-stamps';
const SEEN = 150;
const titleOf = (s: Stamp) => `A stamp: ${s.name}`;

/** Grandpa's travelling book, and a stamp on a chain at each of the places he never stopped. */
export class StampBook {
  private stands: { g: Group; x: number; z: number }[] = [];
  onStamp: (s: Stamp, all: boolean) => void = () => {};
  /** A stamp, and nothing to put it in. */
  onEmptyHanded: () => void = () => {};
  onLook: () => void = () => {};

  constructor(private state: State, physics: Physics, scene: Scene, spots: Spots, ground: (x: number, z: number) => number) {
    const model = stand();
    for (const s of STAMPS) {
      const [site, x, z, yaw] = s.at, p = by(site, x, z, yaw), y = ground(p.x, p.z), g = model.clone();
      g.position.set(p.x, y, p.z); g.rotation.y = p.yaw; g.visible = false; scene.add(g);
      this.stands.push({ g, x: p.x, z: p.z });
      physics.addStatic(RAPIER.ColliderDesc.cuboid(0.27, 0.9, 0.2).setTranslation(p.x, y + 0.9, p.z).setRotation({ x: 0, y: Math.sin(p.yaw / 2), z: 0, w: Math.cos(p.yaw / 2) }), true);
      spots.add({
        x: p.x + Math.sin(p.yaw) * 0.35, z: p.z + Math.cos(p.yaw) * 0.35, y, r: 1.7,
        prompt: () => (!this.found ? 'Look at the stamp' : this.has(s) ? 'Look through the stamp book' : 'Stamp the book'),
        use: () => { if (!this.found) this.onEmptyHanded(); else if (this.has(s)) this.onLook(); else this.press(s); },
      });
    }
  }

  /** Is it out of the glovebox yet? */
  get found() { return !!this.state.s.stamps; }
  find() { this.state.s.stamps ??= {}; }
  has(s: Stamp) { return this.state.s.stamps?.[s.id] !== undefined; }
  get count() { return STAMPS.filter((s) => this.has(s)).length; }
  titleOf = titleOf;

  private press(s: Stamp) {
    this.state.s.stamps![s.id] = this.state.s.day;
    this.onStamp(s, this.count === STAMPS.length);
  }

  /** Only the one you've asked to be shown to. */
  tasks(following: string): Task[] {
    return this.found ? STAMPS.filter((s) => !this.has(s) && titleOf(s) === following).map((s) => { const p = by(...s.at); return { title: titleOf(s), detail: 'Look for a little roof with a stamp under it', ready: false, x: p.x, z: p.z }; }) : [];
  }

  update(eye: Vector3) { for (const s of this.stands) s.g.visible = Math.hypot(s.x - eye.x, s.z - eye.z) < SEEN; }
}

/** A sloping desk under a roof of its own, an ink pad, and a fat wooden stamp that's chained on so nobody walks off with it. */
function stand() {
  const g = new Group(), m = (color: string, roughness = 0.85, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
  const wood = m('#8a6242'), dark = m('#5d4230'), pale = m('#c9a273'), roof = m('#4c5a5e', 0.6), red = m('#b8301d', 0.7), tin = m('#3a3f42', 0.45, 0.5), paper = m('#f3ead3', 0.95), brass = m('#b08f4c', 0.35, 0.7);
  const add = (geo: BufferGeometry, mat: Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { const o = new Mesh(geo, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  const box = (w: number, h: number, d: number, r = 0.012) => new RoundedBoxGeometry(w, h, d, 2, r);
  for (const s of [-1, 1]) {
    add(box(0.07, 1.86, 0.07), wood, s * 0.27, 0.93, -0.1); add(box(0.06, 0.07, 0.42), dark, s * 0.27, 0.06, 0);
    add(box(0.05, 0.05, 0.34), dark, s * 0.27, 0.86, 0.06);
    // Two slopes of roof, meeting along the middle
    add(box(0.46, 0.035, 0.62), roof, s * 0.2, 1.93, 0, 0, 0, -s * 0.5); add(box(0.46, 0.05, 0.03), dark, s * 0.2, 1.905, 0.29, 0, 0, -s * 0.5);
  }
  add(new CylinderGeometry(0.03, 0.03, 0.66, 10), dark, 0, 2.045, 0, Math.PI / 2);
  add(box(0.62, 0.035, 0.42), pale, 0, 0.92, 0.07, 0.16); add(box(0.62, 0.05, 0.03), wood, 0, 0.905, 0.28, 0.16); add(box(0.48, 0.05, 0.05), dark, 0, 0.3, -0.1);
  // The board behind, with what it's for painted on it
  add(box(0.48, 0.42, 0.025), pale, 0, 1.42, -0.1);
  add(box(0.42, 0.36, 0.006, 0.002), new MeshStandardMaterial({ map: board(), roughness: 0.9 }), 0, 1.42, -0.085);
  // Pad, stamp and chain, and a sheet somebody tried it on first
  add(box(0.17, 0.028, 0.13), tin, -0.17, 0.955, 0.06, 0.16); add(box(0.14, 0.012, 0.1, 0.004), red, -0.17, 0.97, 0.06, 0.16);
  add(box(0.17, 0.004, 0.22, 0.001), paper, 0.17, 0.943, 0.09, 0.16, 0.12); add(new TorusGeometry(0.036, 0.006, 6, 20), red, 0.17, 0.945, 0.1, Math.PI / 2 + 0.16);
  add(new CylinderGeometry(0.042, 0.045, 0.035, 18), dark, 0.02, 0.965, 0.0, 0.16); add(new CylinderGeometry(0.018, 0.026, 0.07, 14), pale, 0.02, 1.012, -0.007, 0.16); add(new SphereGeometry(0.03, 14, 10), pale, 0.02, 1.06, -0.014);
  for (let i = 0; i < 9; i++) { const k = i / 8; add(new TorusGeometry(0.011, 0.003, 5, 9), brass, 0.02 + k * 0.23, 1.06 - Math.sin(k * Math.PI) * 0.06 + k * 0.1, -0.02 - k * 0.05, 0, i % 2 ? 0 : Math.PI / 2); }
  mergeByMaterial(g); g.traverse((o) => { o.castShadow = o.receiveShadow = true; });
  return g;
}
const board = (): CanvasTexture => canvasTexture(336, 288, (g) => {
  g.fillStyle = '#f3ead3'; g.fillRect(0, 0, 336, 288); g.strokeStyle = g.fillStyle = '#b8301d'; g.lineWidth = 9; g.beginPath(); g.arc(168, 112, 78, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(168, 112, 66, 0, 7); g.stroke();
  g.beginPath(); g.moveTo(108, 132); g.lineTo(150, 72); g.lineTo(176, 106); g.lineTo(196, 84); g.lineTo(228, 132); g.closePath(); g.fill(); g.fillRect(122, 142, 92, 6);
  g.fillStyle = '#3b3026'; g.font = "900 48px 'Zen Maru', 'Segoe UI', sans-serif"; g.textAlign = 'center'; g.fillText('STAMP', 168, 258);
}) as CanvasTexture;
