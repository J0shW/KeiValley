import type { Mesh, Scene } from 'three';
import type { Cargo } from '../cargo/Cargo';
import { howMany, type CargoKind } from '../cargo/CrateModels';
import { NAMES } from '../game/Deliveries';
import { chalkRing, setDown } from '../game/drops';
import { PLACE } from '../game/places';
import type { Fares } from '../game/fares';
import type { State } from '../game/State';
import type { VillagerId } from '../people/cast';
import type { Truck } from '../vehicle/Truck';
import { CHAPTERS, QUESTS, type Deed, type Quest, type Step } from './quests';

type Carry = Extract<Step, { kind: 'carry' }>;
type XZ = { x: number; z: number };
/** What sort of thing it is, for sorting the notebook. */
export type TaskKind = 'story' | 'delivery' | 'order' | 'repair' | 'day' | 'other' | 'errand';
export interface Task extends XZ {
  kind?: TaskKind;
  title: string; detail: string; ready: boolean;
  /** Not started yet: somebody would like a word. */
  lead?: boolean;
}
export interface Speech { lines: string[]; after?: () => void; idle?: boolean }

/**
 * Runs the quests. Goods only exist while the step that needs them is under way, and a step is
 * finished by what is physically true: the right boxes, in the right place, and the right person told.
 */
export class Story {
  readonly rings = new Map<string, Mesh>();
  onStep: (q: Quest) => void = () => {};
  onDone: (q: Quest) => void = () => {};
  /** Everyone pays for the truck, whatever else is going on. */
  onPaid: (q: Quest, earned: number) => void = () => {};
  onChapter: (n: number) => void = () => {};
  onArrive: (q: Quest, step: Step) => void = () => {};

  constructor(private state: State, private scene: Scene, private cargo: Cargo, private truck: Truck, private ground: (x: number, z: number) => number, private where: (id: VillagerId) => XZ, private fares: Fares) {}

  private get log() { return this.state.s.quests; }
  /** On offer, or under way. */
  open(id: string) { return typeof this.log[id] === 'number' || this.offers().some((q) => q.id === id); }
  isDone(id: string) { return this.log[id] === 'done'; }
  /** Which chapter we're in; past the last one once everything is finished. */
  get chapter() { const next = QUESTS.find((q) => !q.side && !this.isDone(q.id)); return next ? next.chapter : CHAPTERS.length; }
  get finished() { return this.chapter === CHAPTERS.length; }
  /** Lines of the ledger ticked off, not counting anything that was only on the way. */
  get ticked() { return QUESTS.filter((q) => !q.side && this.isDone(q.id)).length; }
  active() { return QUESTS.filter((q) => typeof this.log[q.id] === 'number'); }
  offers() { return QUESTS.filter((q) => this.log[q.id] === undefined && q.after.every((a) => this.isDone(a))); }
  step(q: Quest): Step { return q.steps[this.log[q.id] as number]; }

  /** Pick up where a save left off. */
  restore() {
    // Quests have been known to get shorter
    for (const q of this.active()) if ((this.log[q.id] as number) >= q.steps.length) this.log[q.id] = 'done';
    for (const id of [...this.rings.keys()]) this.unmark(id);
    for (const q of this.active()) { const s = this.step(q); if (s.kind === 'carry') this.mark(q.id, s); }
  }
  private mark(id: string, s: Carry) { const ring = chalkRing(PLACE[s.to].drop, this.ground); this.rings.set(id, ring); this.scene.add(ring); }
  private unmark(id: string) { const r = this.rings.get(id); if (r) { this.scene.remove(r); r.geometry.dispose(); this.rings.delete(id); } }

  // ---- where things stand ----
  pickup(s: Carry): [number, number] { return typeof s.from === 'string' ? PLACE[s.from].pickup! : s.from; }
  /** Boxes belonging to this quest that have arrived. */
  arrived(q: Quest, s: Carry) { return setDown(this.cargo, this.truck, PLACE[s.to].drop).filter((i) => i.job === q.id); }
  missing(q: Quest, s: Carry) {
    const here = this.arrived(q, s);
    return (Object.entries(s.need) as [CargoKind, number][]).map(([kind, n]) => ({ kind, n: n - here.filter((i) => i.kind === kind).length })).filter((m) => m.n > 0);
  }
  /** This person is part of what happens next, so they should be findable. */
  needs(id: VillagerId) {
    return this.active().some((q) => { const s = this.step(q); return s.kind === 'talk' ? s.who === id : s.kind === 'carry' && s.who === id && !this.missing(q, s).length; });
  }
  offering(id: VillagerId) { return this.offers().some((q) => q.from === id); }

  // ---- talking ----
  talk(id: VillagerId): Speech | null {
    for (const q of this.active()) {
      const s = this.step(q);
      if (s.kind === 'talk' && s.who === id) return { lines: s.says, after: () => this.next(q, s) };
      if (s.kind === 'carry' && s.who === id && !this.missing(q, s).length) return { lines: s.says, after: () => { this.arrived(q, s).forEach((i) => this.cargo.retire(i)); this.settle(q, s); this.next(q, s); } };
    }
    const offer = this.offers().find((q) => q.from === id);
    if (offer) return { lines: offer.offer, after: () => { if (this.log[offer.id] === undefined) { this.log[offer.id] = 0; this.begin(offer); } } };
    for (const q of this.active()) {
      const s = this.step(q);
      if (s.kind === 'carry' && (s.remind && this.handsOver(q) === id)) { this.supply(q, s); return { lines: [s.remind], idle: true }; }
      if (q.from === id && s.kind !== 'carry') return { lines: [`${s.task}, and I'll be here.`], idle: true };
    }
    return null;
  }
  /** Whoever the goods came from: the last person who spoke before this step. */
  private handsOver(q: Quest) { const before = q.steps[(this.log[q.id] as number) - 1]; return before?.kind === 'talk' ? before.who : q.from; }

  private settle(q: Quest, s: Carry) {
    const earned = this.fares.haul(s.from, s.to, Object.values(s.need).reduce((a, b) => a + b, 0));
    this.state.s.money += earned;
    this.onPaid(q, earned);
  }
  private begin(q: Quest) {
    const s = this.step(q);
    if (s.kind === 'carry') { this.supply(q, s); this.mark(q.id, s); }
    this.onStep(q);
  }
  private next(q: Quest, from: Step) {
    if (typeof this.log[q.id] !== 'number' || this.step(q) !== from) return;
    this.unmark(q.id);
    const n = (this.log[q.id] as number) + 1, chapter = this.chapter;
    if (n < q.steps.length) { this.log[q.id] = n; this.begin(q); return; }
    this.log[q.id] = 'done';
    this.onDone(q);
    if (this.chapter !== chapter) this.onChapter(this.chapter);
  }
  private supply(q: Quest, s: Carry) { this.cargo.supply(q.id, s.need, this.pickup(s), PLACE[s.to].drop, this.ground); }

  // ---- doing ----
  /** Something worth counting has happened. */
  deed(what: Deed, n = 1) { this.state.s.deeds[what] = (this.state.s.deeds[what] ?? 0) + n; }

  private still = new Map<string, number>();
  update(dt: number, player: XZ) {
    for (const q of this.active()) {
      const s = this.step(q);
      if (s.kind === 'do' && (this.state.s.deeds[s.deed] ?? 0) >= s.n) this.next(q, s);
      else if (s.kind === 'carry' && !s.who) {
        const t = this.cargo.busy || this.missing(q, s).length ? 0 : (this.still.get(q.id) ?? 0) + dt;
        this.still.set(q.id, t);
        if (t > 0.9) { this.still.delete(q.id); this.arrived(q, s).forEach((i) => this.cargo.retire(i)); this.settle(q, s); this.onArrive(q, s); this.next(q, s); }
      } else if (s.kind === 'go') {
        // Parking means the truck; looking means you
        const drop = PLACE[s.to].drop, t = s.whale ? player : this.truck.model.group.position;
        if (Math.hypot(t.x - drop.x, t.z - drop.z) < s.r && (s.whale || Math.abs(this.truck.speed) < 0.6)) { this.onArrive(q, s); this.next(q, s); }
      }
    }
  }

  // ---- for the corner of the screen ----
  tasks(): Task[] {
    const out: Task[] = this.active().map((q) => {
      const s = this.step(q), title = q.title;
      if (s.kind === 'talk') return { title, detail: s.task, ready: true, ...this.xz(s.who) };
      if (s.kind === 'go') return { title, detail: s.task, ready: false, ...PLACE[s.to].drop };
      if (s.kind === 'do') { const have = Math.min(s.n, this.state.s.deeds[s.deed] ?? 0); return { title, detail: s.task + (s.n > 1 ? ` (${have} of ${s.n})` : ''), ready: false, x: s.at?.[0] ?? NaN, z: s.at?.[1] ?? NaN }; }
      const missing = this.missing(q, s);
      if (!missing.length) return s.who ? { title, detail: `Tell ${NAMES[s.who]}`, ready: true, ...this.xz(s.who) } : { title, detail: 'Set down', ready: true, ...PLACE[s.to].drop };
      const left = this.cargo.astray(q.id, PLACE[s.to].drop), list = missing.map((m) => howMany(m.kind, m.n)).join(' and ');
      return left ? { title, detail: `Fetch ${list}`, ready: false, ...left } : { title, detail: `Take ${list} to ${PLACE[s.to].name}`, ready: false, ...PLACE[s.to].drop };
    });
    if (out.length < 3) for (const q of this.offers().slice(0, 3 - out.length)) out.push({ title: q.title, detail: `Talk to ${NAMES[q.from]}`, ready: false, lead: true, ...this.xz(q.from) });
    return out;
  }
  private xz(id: VillagerId) { const { x, z } = this.where(id); return { x, z }; }
}
