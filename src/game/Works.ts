import { Group, type Mesh, type Scene, Vector3 } from 'three';
import type { Cargo, CargoItem } from '../cargo/Cargo';
import { howMany, type CargoKind } from '../cargo/CrateModels';
import type { Physics } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import type { Paths } from '../people/Paths';
import type { VillagerId } from '../people/cast';
import type { Truck } from '../vehicle/Truck';
import { Kit, type Lamp } from '../world/Kit';
import type { Lamps } from '../world/Lamps';
import type { Task } from '../story/Story';
import { chalkRing, setDown } from './drops';
import { FIX_MODELS } from './fixModels';
import { FIXES, type Fix, type Need, type Stage } from './fixes';
import { yen } from './goods';
import { tidy, type Fares } from './fares';
import { nearestSeller, SELLERS, yours, type Ware } from './market';
import { PLACE, type PlaceId } from './places';
import type { State } from './State';
import { seating } from '../world/seats';

/** How close to the job the materials have to be. */
const REACH = 3.4;
/** How many goes with the hammer. */
const SWINGS = 4;
/** Beyond this nobody can see whether it's been mended. */
const SEEN = 260;

interface Shown { group: Group; kit: Kit; key: string }

/**
 * Handyman work. You notice something, or somebody asks; you fetch what it takes, set it down, and
 * put it right with your own hands. The place looks different from then on.
 */
export class Works {
  private shown = new Map<string, Shown>();
  private rings = new Map<string, Mesh>();
  private swings = new Map<string, number>();
  /** Someone wants to look at one of these. */
  onLook: (f: Fix) => void = () => {};
  onSwing: (f: Fix, at: Vector3) => void = () => {};
  onStage: (f: Fix, stage: Stage, earned: number, done: boolean) => void = () => {};

  constructor(private state: State, private scene: Scene, private cargo: Cargo, private truck: Truck, private physics: Physics, private lamps: Lamps, spots: Spots, private ground: (x: number, z: number) => number, private fares: Fares, private paths: Paths) {
    for (const f of FIXES) spots.add({ x: f.at.x, z: f.at.z, r: 2.6, prompt: () => this.prompt(f), keen: () => this.status(f) === 'on' && !this.here(f).missing.length && !this.short(f), use: () => this.use(f) });
  }

  // ---- where things stand ----
  status(f: Fix) { return this.state.s.fixes[f.id]; }
  isDone(id: string) { return this.state.s.fixes[id] === 'done'; }
  /** How many rounds of it are finished. */
  built(f: Fix) { return this.isDone(f.id) ? f.stages.length : this.state.s.built[f.id] ?? 0; }
  stage(f: Fix) { return f.stages[Math.min(this.built(f), f.stages.length - 1)]; }
  get agreed() { return FIXES.filter((f) => this.status(f) === 'on'); }
  get noticed() { return FIXES.filter((f) => this.status(f) === 'seen'); }
  /** Is it something this person would bring up, now they know you this well? */
  askFrom(id: VillagerId, tier: number) { return FIXES.find((f) => f.who === id && (!f.since || this.state.s.quests[f.since] === 'done') && (f.tier ?? 0) <= tier && (this.status(f) === undefined || this.status(f) === 'seen')); }

  /** What this round takes. If you'd bought what it used to take, that will still do. */
  need(f: Fix): Need {
    const st = this.stage(f);
    if (st.was && this.state.s.old?.[f.id] === this.built(f) && (Object.entries(st.was) as [CargoKind, number][]).every(([k, n]) => yours(this.cargo.items, null, null, 0, (q) => q === k).length >= n)) return st.was;
    return st.need;
  }
  here(f: Fix) {
    const need = this.need(f), all = setDown(this.cargo, this.truck, { ...f.at, r: REACH }, (k) => k in need).filter((i) => !i.job), use: CargoItem[] = [], missing: { kind: CargoKind; n: number }[] = [];
    for (const [kind, n] of Object.entries(need) as [CargoKind, number][]) {
      const got = all.filter((i) => i.kind === kind).slice(0, n);
      use.push(...got);
      if (got.length < n) missing.push({ kind, n: n - got.length });
    }
    return { use, missing };
  }
  /** What every job taken on still wants from one seller for this round of it, less whatever's already bought. */
  shopping(place: PlaceId): { ware: Ware; n: number }[] {
    const need = new Map<Ware, number>();
    for (const f of this.agreed) for (const [k, n] of Object.entries(this.need(f)) as [Ware, number][]) need.set(k, (need.get(k) ?? 0) + n);
    return [...need].filter(([ware]) => SELLERS.some((q) => q.place === place && q.ware === ware)).map(([ware, n]) => ({ ware, n: n - yours(this.cargo.items, null, null, 0, (k) => k === ware).length })).filter((q) => q.n > 0);
  }
  /** Everywhere that sells something you still need, nearest the job first asked, with what it is. */
  seeking(): { place: PlaceId; need: { kind: CargoKind; n: number }[] }[] {
    const have = new Map<CargoKind, number>(), out = new Map<PlaceId, Map<CargoKind, number>>();
    for (const f of this.agreed) if (!this.short(f)) for (const [k, n] of Object.entries(this.need(f)) as [CargoKind, number][]) {
      const got = have.get(k) ?? yours(this.cargo.items, null, null, 0, (q) => q === k).length, left = Math.max(0, n - got);
      have.set(k, Math.max(0, got - n));
      if (!left) continue;
      const { place } = nearestSeller(k, [f.at.x, f.at.z], (p) => PLACE[p].drop), at = out.get(place) ?? new Map<CargoKind, number>();
      at.set(k, (at.get(k) ?? 0) + left); out.set(place, at);
    }
    return [...out].map(([place, need]) => ({ place, need: [...need].map(([kind, n]) => ({ kind, n })) }));
  }
  static list(need: Need | { kind: CargoKind; n: number }[]) {
    const parts = (Array.isArray(need) ? need : (Object.entries(need) as [CargoKind, number][]).map(([kind, n]) => ({ kind, n }))).map((m) => howMany(m.kind, m.n));
    return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? '';
  }
  /** Materials at cost, and the trip, and something for your trouble. */
  pay(f: Fix, stage = this.stage(f)) {
    if (stage.cost) return 0;
    const list = Object.entries(stage.need) as [Ware, number][], trips = new Map<PlaceId, number>();
    for (const [ware, n] of list) { const { place } = nearestSeller(ware, [f.at.x, f.at.z], (p) => PLACE[p].drop); trips.set(place, (trips.get(place) ?? 0) + n); }
    const cost = list.reduce((sum, [ware, n]) => sum + n * Math.min(...SELLERS.filter((s) => s.ware === ware).map((s) => s.price)), 0), haul = [...trips].reduce((sum, [place, n]) => sum + this.fares.haul(place, [f.at.x, f.at.z], n), 0);
    return tidy(cost * 1.05 + haul + (f.kind === 'project' ? 0 : 260));
  }

  /** What you're letting yourself in for, in a sentence or two. */
  terms(f: Fix) {
    const s = this.stage(f), takes = Works.list(s.need);
    return s.cost ? `${f.stages.length > 1 ? `Stage ${this.built(f) + 1} of ${f.stages.length} takes` : 'It takes'} ${takes}, and ${yen(s.cost)}.` : `It takes ${takes}. Pays ${yen(this.pay(f))}, materials included.`;
  }
  /** Still to be saved up for this round. */
  short(f: Fix) { return Math.max(0, (this.stage(f).cost ?? 0) - this.state.s.money); }

  notice(f: Fix) { this.state.s.fixes[f.id] ??= 'seen'; }
  agree(f: Fix) { if (!this.isDone(f.id)) { this.state.s.fixes[f.id] = 'on'; this.ring(f); } }
  /** Changed your mind. It will still be there. */
  leave(f: Fix) { if (this.status(f) === 'on') { this.state.s.fixes[f.id] = 'seen'; this.unring(f.id); } }

  // ---- doing it ----
  private prompt(f: Fix) {
    if (this.isDone(f.id)) return null;
    if (this.status(f) === 'on' && !this.here(f).missing.length && !this.short(f)) { const k = this.swings.get(f.id) ?? 0; return k ? `Keep going (${k} of ${SWINGS})` : this.stage(f).verb; }
    return `Look at ${f.sight}`;
  }
  private use(f: Fix) {
    if (this.status(f) !== 'on') { this.notice(f); this.onLook(f); return; }
    const { use, missing } = this.here(f);
    if (missing.length || this.short(f)) { this.onLook(f); return; }
    const k = (this.swings.get(f.id) ?? 0) + 1;
    this.onSwing(f, new Vector3(f.at.x, this.ground(f.at.x, f.at.z), f.at.z));
    if (k < SWINGS) { this.swings.set(f.id, k); return; }
    this.swings.delete(f.id);
    const stage = this.stage(f), earned = this.pay(f, stage), n = this.built(f) + 1, done = n >= f.stages.length;
    for (const i of use) this.cargo.remove(i);
    this.state.s.built[f.id] = n;
    if (done) { this.state.s.fixes[f.id] = 'done'; this.unring(f.id); }
    this.state.s.money += earned - (stage.cost ?? 0);
    this.show(f, true);
    this.onStage(f, stage, earned, done);
  }

  private ring(f: Fix) { if (this.rings.has(f.id)) return; const r = chalkRing({ ...f.at, r: REACH }, this.ground); this.rings.set(f.id, r); this.scene.add(r); }
  private unring(id: string) { const r = this.rings.get(id); if (r) { this.scene.remove(r); r.geometry.dispose(); this.rings.delete(id); } }

  /** Make the world match the saved state. */
  restore() {
    for (const id of [...this.rings.keys()]) this.unring(id);
    for (const f of this.agreed) this.ring(f);
    this.swings.clear();
    this.eye.x = Infinity;
  }

  // ---- what it looks like ----
  private eye = new Vector3(Infinity, 0, 0);
  update(eye: Vector3) {
    if (eye.distanceTo(this.eye) < 15) return;
    this.eye.copy(eye);
    for (const f of FIXES) if (Math.hypot(f.at.x - eye.x, f.at.z - eye.z) < (f.seen ?? SEEN)) this.show(f); else this.hide(f.id);
  }
  private show(f: Fix, fresh = false) {
    const key = `${this.built(f)}${this.isDone(f.id)}`, was = this.shown.get(f.id);
    if (was?.key === key) return;
    if (was) this.hide(f.id);
    const kit = new Kit(this.physics, Infinity), group = new Group();
    FIX_MODELS[f.id]?.(kit, this.built(f), this.isDone(f.id), this.ground);
    kit.build(group);
    this.scene.add(group);
    this.lamps.add(kit.lamps as Lamp[]); seating.add(kit.seats);
    this.shown.set(f.id, { group, kit, key });
    if (fresh) this.cargo.wake();
  }
  private hide(id: string) {
    const s = this.shown.get(id);
    if (!s) return;
    this.scene.remove(s.group);
    s.group.traverse((o) => (o as Mesh).geometry?.dispose());
    for (const c of s.kit.colliders) this.physics.world.removeCollider(c, true);
    this.lamps.remove(s.kit.lamps as Lamp[]); seating.remove(s.kit.seats);
    this.shown.delete(id);
  }

  // ---- for the notebook ----
  tasks(): Task[] {
    return this.agreed.map((f) => {
      const { missing } = this.here(f), title = f.title, short = this.short(f), round = f.stages.length > 1 ? ` (${this.built(f) + 1} of ${f.stages.length})` : '';
      if (short) return { title, detail: `Save up ${yen(this.stage(f).cost!)} (${yen(this.state.s.money)} so far)${round}`, ready: false, ...f.at };
      if (!missing.length) return { title, detail: this.stage(f).verb + round, ready: true, ...f.at };
      // Bought already, and somewhere about? Then it's a matter of getting it there
      const have = (m: { kind: CargoKind; n: number }) => yours(this.cargo.items, null, null, 0, (k) => k === m.kind).length >= m.n, buy = missing.find((m) => !have(m));
      if (!buy) return { title, detail: `Take ${Works.list(missing)} to ${f.where}${round}`, ready: false, ...f.at };
      const from = nearestSeller(buy.kind, [f.at.x, f.at.z], (p) => PLACE[p].drop), at = PLACE[from.place].drop;
      return { title, detail: `Buy ${Works.list([buy])} at ${PLACE[from.place].name}`, ready: false, x: at.x, z: at.z };
    });
  }
  /** Metres by road, for anyone deciding whether it's worth it. */
  far(f: Fix, from: { x: number; z: number }) { return this.paths.distance([from.x, from.z], [f.at.x, f.at.z]); }
}
