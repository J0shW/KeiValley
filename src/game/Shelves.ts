import { Group, type Mesh, type Scene, type Vector3 } from 'three';
import { createCargoModel, CARGO, type CargoKind } from '../cargo/CrateModels';
import { Kit } from '../world/Kit';
import { registerSign } from '../world/materials';
import { signTexture } from '../world/textures';
import { signFace } from '../world/Buildings';
import { BUYERS, buyerIds, Market, type BuyerId, type Line } from './market';
import type { State } from './State';
import { PLACE } from './places';
import { by } from '../world/layout';

/** What a shop has on its table for each line, when it has any. */
const FACE: Partial<Record<Line, CargoKind[]>> = { veg: ['daikon', 'tomato', 'cucumber'], fish: ['mackerel', 'squid', 'sardine'], wild: ['mushroom', 'loquat', 'herb'], rice: ['rice', 'rice', 'rice'], tea: ['tea', 'tea', 'tea'] };
const SEEN = 70;
/** Your own shelf at the Okuyama store, in the dry under the window. */
export const SHELF = { x: 2.72, z: 1.12 };
const TIER = [0.2, 0.67, 1.14];
interface Table { group: Group; rows: { line: Line; boxes: Group[]; out: Mesh | Group }[] }

/** Trestle tables outside the shops. You can see from the road who's running out of what. */
export class Shelves {
  private tables = new Map<BuyerId | 'stall', Table>();
  private stall: { group: Group; key: string } | null = null;
  private rack: Group | null = null; private onRack: { group: Group; key: string } | null = null;
  constructor(private scene: Scene, private market: Market, private state: State, private ground: (x: number, z: number) => number) {}

  update(eye: Vector3) {
    for (const b of buyerIds) {
      const at = BUYERS[b].table;
      if (!at) continue;
      const near = Math.hypot(at.x - eye.x, at.z - eye.z) < SEEN;
      let t = this.tables.get(b);
      if (near && !t) { t = this.lay(b, at); this.tables.set(b, t); }
      if (!t) continue;
      t.group.visible = near;
      if (near) for (const r of t.rows) { const n = this.market.level(b, r.line) * r.boxes.length; r.boxes.forEach((g, i) => { g.visible = n > i + 0.4; }); r.out.visible = !r.boxes[0].visible; }
    }
    this.stock(eye);
    this.fill(eye);
  }

  private lay(b: BuyerId, at: { x: number; z: number; yaw: number }): Table {
    const lines = this.market.lines(b).filter((l) => FACE[l]).slice(0, 2), group = new Group(), kit = new Kit(null, Infinity), w = lines.length * 2.05;
    kit.box('planks', '#a97d55', w, 0.06, 0.62, 0, 0.62, 0); for (const s of [-1, 1]) for (const z of [-0.22, 0.22]) kit.box('timber', '#8a6a4c', 0.07, 0.6, 0.07, s * (w / 2 - 0.2), 0.3, z);
    kit.box('plain', '#f2ead6', w + 0.04, 0.3, 0.02, 0, 0.5, 0.33);
    kit.build(group);
    const rows = lines.map((line, k) => {
      const x = (k - (lines.length - 1) / 2) * 2.05, boxes = FACE[line]!.map((kind, i) => { const m = createCargoModel(kind); m.position.set(x + (i - 1) * 0.67, 0.65 + CARGO[kind].size[1] / 2, 0); if (kind === 'rice') m.rotation.y = 0; group.add(m); return m; });
      const card = new Kit(null, Infinity), out = new Group();
      card.box('plain', '#fbf6e6', 0.64, 0.34, 0.02, x, 0.86, 0, { rx: -0.2 }); signFace(card, registerSign('soldout', signTexture('売切れ', { bg: '#fbf6e6', fg: '#c8412e', w: 320, h: 170 })), 0.6, 0.3, x, 0.862, 0.014);
      card.build(out); group.add(out);
      return { line, boxes, out };
    });
    group.position.set(at.x, this.ground(at.x, at.z), at.z); group.rotation.y = at.yaw;
    this.scene.add(group);
    return { group, rows };
  }

  /** Your shelf in the mountains, and what's left on it. */
  private fill(eye: Vector3) {
    const at = by('upstore', SHELF.x, SHELF.z), near = Math.hypot(at.x - eye.x, at.z - eye.z) < SEEN, mine = this.state.s.fixes.upstoreroof === 'done';
    if (this.rack) this.rack.visible = near && mine;
    const key = near && mine ? (this.state.s.shelf?.boxes ?? []).join() : '';
    if (near && mine && !this.rack) {
      const kit = new Kit(null, Infinity), g = (this.rack = new Group());
      for (const s of [-1, 1]) for (const z of [-0.24, 0.24]) kit.box('timber', '#8a6a4c', 0.07, 1.62, 0.07, s * 1.13, 0.81, z);
      for (const y of [...TIER, 1.6]) kit.box('planks', '#a97d55', 2.34, 0.05, 0.58, 0, y - 0.025, 0);
      kit.box('timber', '#8a6a4c', 2.2, 0.06, 0.04, 0, 0.9, -0.27, { rz: 0.32 });
      // A slate, a tin with a slot in it, and a sign somebody has taken trouble over
      kit.box('plain', '#fbf6e6', 1.5, 0.3, 0.03, 0, 1.77, 0.2, { rx: -0.08 }); signFace(kit, registerSign('mountainshelf', signTexture('軽トラ便 入荷', { bg: '#fbf6e6', fg: '#2f5b4a', w: 640, h: 128, size: 84 })), 1.42, 0.26, 0, 1.77, 0.222);
      kit.box('metal', '#9a4a34', 0.2, 0.17, 0.15, 0.98, 1.69, -0.08); kit.box('plain', '#1c1917', 0.09, 0.006, 0.012, 0.98, 1.778, -0.08);
      kit.build(g); g.traverse((m) => { m.castShadow = m.receiveShadow = true; });
      g.position.set(at.x, this.ground(at.x, at.z), at.z); g.rotation.y = at.yaw; this.scene.add(g);
    }
    if (key === (this.onRack?.key ?? '')) return;
    if (this.onRack) this.scene.remove(this.onRack.group);
    this.onRack = null;
    if (!key) return;
    const group = new Group();
    this.state.s.shelf!.boxes.forEach((kind, i) => { const m = createCargoModel(kind), row = Math.floor(i / 3), [w, h, d] = CARGO[kind].size, turn = d > 0.6, k = Math.min(1, 0.7 / (turn ? d : w)); m.position.set(-0.73 + (i % 3) * 0.73, TIER[2 - row] + (h * k) / 2, 0.02); m.scale.setScalar(k); if (turn) m.rotation.y = Math.PI / 2; group.add(m); });
    group.position.set(at.x, this.ground(at.x, at.z), at.z); group.rotation.y = at.yaw; this.scene.add(group);
    this.onRack = { group, key };
  }

  /** What's out on your own stall. */
  private stock(eye: Vector3) {
    const p = PLACE.station.drop, near = Math.hypot(p.x - eye.x, p.z - eye.z) < SEEN, { boxes } = this.state.s.stall, key = near ? boxes.join() : '';
    if (key === (this.stall?.key ?? '')) return;
    if (this.stall) this.scene.remove(this.stall.group);
    this.stall = null;
    if (!key) return;
    const group = new Group(), at = by('station', 11.6, -2.9, -0.12);
    boxes.forEach((kind, i) => { const m = createCargoModel(kind); m.position.set(-1 + (i % 3) * 1, 0.87 + CARGO[kind].size[1] / 2 + Math.floor(i / 3) * 0.33, 0); if (CARGO[kind].size[2] > 0.6) m.rotation.y = Math.PI / 2; group.add(m); });
    group.position.set(at.x, this.ground(at.x, at.z), at.z); group.rotation.y = at.yaw;
    this.scene.add(group);
    this.stall = { group, key };
  }
}
