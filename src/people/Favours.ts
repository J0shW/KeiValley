import { CanvasTexture, Group, Mesh, Sprite, SpriteMaterial, Vector3, type Scene } from 'three';
import { chalkRing, setDown } from '../game/drops';
import type { Cargo } from '../cargo/Cargo';
import { CARGO, type CargoKind } from '../cargo/CrateModels';
import type { Truck } from '../vehicle/Truck';
import { canvasTexture } from '../world/textures';
import { FAVOURS, type Favour } from './favours-list';
import type { Villager } from './Villager';
import type { VillagerId } from './cast';

export type Progress = 'new' | 'active' | 'done';
export interface Task { title: string; detail: string; ready: boolean; x: number; z: number }

/**
 * Keeps track of who needs what. Nothing is abstract: a favour is finished when the right
 * things are physically sitting in the right place and you tell the person waiting for them.
 */
export class Favours {
  private state = new Map<string, Progress>(FAVOURS.map((f) => [f.id, 'new']));
  private rings = new Map<string, Mesh>();
  private bubbles = new Map<VillagerId, Sprite>();
  private icons = { offer: bubble('…'), ready: bubble('✓') };
  /** Fired when a favour is finished. */
  onDone: (f: Favour) => void = () => {};

  constructor(private scene: Scene, private cargo: Cargo, private truck: Truck, private villagers: Map<VillagerId, Villager>, private ground: (x: number, z: number) => number) {
    const layer = new Group();
    for (const [id, v] of villagers) {
      const s = new Sprite(new SpriteMaterial({ map: this.icons.offer, depthWrite: false, transparent: true }));
      s.scale.setScalar(0.34);
      s.visible = false;
      layer.add(s);
      this.bubbles.set(id, s);
      scene.add(v.model.group);
    }
    scene.add(layer);
  }

  /** Finished and waiting for this person to hear about it. */
  waitingOn(id: VillagerId) { return !!this.activeFor(id); }
  /** Someone would like to ask about a delivery. */
  alsoAsks: (id: VillagerId) => boolean = () => false;
  /** Someone has a delivery waiting for them, as well as any favours. */
  alsoReady: (id: VillagerId) => boolean = () => false;

  get progress() { return Object.fromEntries(this.state); }
  /** Pick up where a save left off. */
  restore(saved: Record<string, Progress>) {
    for (const ring of this.rings.values()) this.scene.remove(ring);
    this.rings.clear();
    for (const f of FAVOURS) {
      this.state.set(f.id, saved[f.id] ?? 'new');
      if (saved[f.id] === 'active') this.mark(f);
    }
  }
  private mark(f: Favour) {
    const ring = chalkRing(f.drop, this.ground);
    this.rings.set(f.id, ring);
    this.scene.add(ring);
  }

  get finished() { return [...this.state.values()].filter((s) => s === 'done').length; }
  get total() { return FAVOURS.length; }

  private offerFrom(id: VillagerId) {
    return FAVOURS.find((f) => f.from === id && this.state.get(f.id) === 'new' && (f.after ?? []).every((a) => this.state.get(a) === 'done'));
  }
  private activeFor(id: VillagerId) { return FAVOURS.find((f) => f.to === id && this.state.get(f.id) === 'active' && this.missing(f).length === 0); }
  private activeFrom(id: VillagerId) { return FAVOURS.find((f) => f.from === id && this.state.get(f.id) === 'active'); }

  /** Things of this kind set down inside the drop area. */
  private arrived(f: Favour, kind: CargoKind) {
    return setDown(this.cargo, this.truck, f.drop, (k) => k === kind);
  }
  private missing(f: Favour) {
    return (Object.entries(f.need) as [CargoKind, number][])
      .map(([kind, n]) => ({ kind, n: n - this.arrived(f, kind).length })).filter((m) => m.n > 0);
  }

  /** What this person has to say, and what happens once they've said it. */
  talk(id: VillagerId): { lines: string[]; after?: () => void; idle?: boolean } | null {
    const ready = this.activeFor(id);
    if (ready) return { lines: ready.thanks, after: () => this.finish(ready) };
    const offer = this.offerFrom(id);
    if (offer) return { lines: offer.offer, after: () => this.accept(offer) };
    const pending = this.activeFrom(id);
    if (pending) { this.supply(pending); return { lines: [pending.remind], idle: true }; }
    return null;
  }

  private accept(f: Favour) {
    if (this.state.get(f.id) !== 'new') return;
    this.state.set(f.id, 'active');
    this.supply(f);
    this.mark(f);
  }

  private finish(f: Favour) {
    if (this.state.get(f.id) !== 'active') return;
    for (const [kind, n] of Object.entries(f.need) as [CargoKind, number][]) this.arrived(f, kind).slice(0, n).forEach((i) => this.cargo.retire(i));
    this.state.set(f.id, 'done');
    this.scene.remove(this.rings.get(f.id)!);
    this.rings.delete(f.id);
    this.onDone(f);
  }

  /** Make sure enough of everything exists: at the pickup, in your truck or hands, or delivered. */
  private supply(f: Favour) {
    for (const { kind, n } of this.missing(f)) {
      const handy = this.cargo.items.filter((i) => {
        if (i.kind !== kind || i.spent) return false;
        if (i === this.cargo.held) return true;
        const t = i.body.translation();
        return Math.hypot(t.x - f.pickup[0], t.z - f.pickup[1]) < 14 || this.truck.inBed(this.truck.toLocal(new Vector3().copy(t)), 0.1);
      }).filter((i) => !this.arrived(f, kind).includes(i)).length;
      const y = CARGO[kind].size[1];
      for (let k = handy; k < n; k++) {
        const [x, z] = f.pickup;
        this.cargo.spawn(kind, x + 1.1, z + 0.4, 0.2, this.ground(x + 1.1, z + 0.4) - this.cargo.terrainHeight(x + 1.1, z + 0.4) + (k - handy) * (y + 0.05) + 0.5).lent = true;
      }
    }
  }

  /** Active favours for the on-screen note. */
  tasks(): Task[] {
    return FAVOURS.filter((f) => this.state.get(f.id) === 'active').map((f) => {
      const missing = this.missing(f), who = this.villagers.get(f.to)!;
      if (!missing.length) return { title: f.title, detail: `Tell ${who.def.name}`, ready: true, x: who.position.x, z: who.position.z };
      // Point at the goods until they're with you, then at where they're going.
      const loaded = this.cargo.loaded(), withYou = missing.every((m) => loaded.filter((i) => i.kind === m.kind).length + (this.cargo.held?.kind === m.kind ? 1 : 0) >= m.n);
      const list = missing.map((m) => `${m.n} × ${CARGO[m.kind].label}`).join(', ');
      return { title: f.title, detail: `${list} ${withYou ? 'to' : 'for'} ${who.def.name}`, ready: false, x: withYou ? f.drop.x : f.pickup[0], z: withYou ? f.drop.z : f.pickup[1] };
    });
  }

  update(time: number, eye: Vector3) {
    for (const [id, s] of this.bubbles) {
      const v = this.villagers.get(id)!, ready = !!this.activeFor(id) || this.alsoReady(id), offer = !ready && (!!this.offerFrom(id) || this.alsoAsks(id));
      s.visible = (ready || offer) && !v.talking && !v.indoors && v.position.distanceTo(eye) < 60;
      if (!s.visible) continue;
      s.material.map = ready ? this.icons.ready : this.icons.offer;
      s.position.copy(v.position).setY(v.position.y + 2.02 * (v.def.look.height ?? 1) + Math.sin(time * 2) * 0.025);
    }
  }
}

const bubble = (mark: string): CanvasTexture => canvasTexture(128, 128, (g) => {
  g.fillStyle = 'rgba(251,245,228,0.95)';
  g.beginPath(); g.roundRect(14, 16, 100, 74, 26); g.fill();
  g.beginPath(); g.moveTo(52, 86); g.lineTo(64, 112); g.lineTo(78, 86); g.fill();
  g.fillStyle = '#33413d'; g.textAlign = 'center'; g.textBaseline = 'middle';
  if (mark === '…') for (const x of [42, 64, 86]) { g.beginPath(); g.arc(x, 53, 7, 0, 7); g.fill(); }
  else { g.strokeStyle = '#4c7a4a'; g.lineWidth = 11; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(44, 54); g.lineTo(58, 68); g.lineTo(86, 38); g.stroke(); }
});
