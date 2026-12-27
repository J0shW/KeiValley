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
interface Table { group: Group; rows: { line: Line; boxes: Group[]; out: Mesh | Group }[] }

/** Trestle tables outside the shops. You can see from the road who's running out of what. */
export class Shelves {
  private tables = new Map<BuyerId | 'stall', Table>();
  private stall: { group: Group; key: string } | null = null;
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
