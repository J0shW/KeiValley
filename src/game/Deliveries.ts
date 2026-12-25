import type { Mesh, Scene } from 'three';
import type { Cargo, CargoItem } from '../cargo/Cargo';
import { CARGO, type CargoKind } from '../cargo/CrateModels';
import { seeded, type Rng } from '../core/math';
import type { VillagerId } from '../people/cast';
import type { Truck } from '../vehicle/Truck';
import { chalkRing, setDown } from './drops';
import { boxValue, isGood } from './goods';
import { apart, PLACE, type PlaceId } from './places';
import type { State } from './State';

export type JobKind = 'standing' | 'personal' | 'parcel';
/** A delivery. Plain data, so accepted jobs survive in the save as they are. */
export interface Job {
  id: string;
  kind: JobKind;
  title: string;
  note: string;
  need: Partial<Record<CargoKind, number>>;
  /** Where the goods are waiting. Without one, finding them is up to you. */
  from?: PlaceId;
  to: PlaceId;
  /** Personal requests are finished by telling this person. */
  who?: VillagerId;
  thanks?: string;
  reward: number;
  /** Extra for being quick. There's never a penalty for taking your time. */
  tip?: { by: number; yen: number };
}

const VEG: CargoKind[] = ['tomato', 'cucumber', 'eggplant', 'carrot', 'daikon', 'negi'];
const SEA: CargoKind[] = ['mackerel', 'seabream', 'sardine', 'squid'];

type Draft = Omit<Job, 'id' | 'reward' | 'tip'> & { fee?: number };
type Template = (r: Rng) => Draft | null;
const pick = <T>(r: Rng, from: readonly T[]) => from[Math.floor(r() * from.length)];

/** Standing orders from the island's businesses. */
const STANDING: Template[] = [
  (r) => ({ kind: 'standing', title: 'Café vegetables', note: 'For the lunch menu. Whatever is freshest, so long as it is this.', need: { [pick(r, VEG)]: 1 }, to: 'cafe' }),
  (r) => ({ kind: 'standing', title: 'Catch of the day', note: 'Chef Umeda writes the menu after the box arrives.', need: { [pick(r, SEA)]: 1 }, to: 'restaurant' }),
  () => ({ kind: 'standing', title: 'Stock for the shop', note: 'The ferry left it on the quay. The shop is up the hill. Someone has to.', need: { crate: 2 }, from: 'market', to: 'shop' }),
  (r) => ({ kind: 'standing', title: 'Vegetables for the shop', note: 'The stand out front is looking thin.', need: { [pick(r, VEG)]: 1 }, to: 'shop' }),
  () => ({ kind: 'standing', title: 'Rice for the café', note: 'One sack from the farm. Lift with your knees.', need: { rice: 1 }, from: 'farm', to: 'cafe' }),
  () => ({ kind: 'standing', title: 'Rice for the restaurant', note: 'They get through a sack in a week.', need: { rice: 1 }, from: 'farm', to: 'restaurant' }),
  (r) => ({ kind: 'standing', title: 'Mountain garnish', note: 'Wild things from the woods, for the tempura.', need: { [pick(r, ['mushroom', 'herb'] as const)]: 1 }, to: 'restaurant' }),
];

/** Parcels: the goods are waiting, you bring the truck. */
const PARCELS: Template[] = [
  (r) => { const to = pick(r, ['lighthouse', 'farm', 'beach', 'lookout'] as const); return { kind: 'parcel', title: `Post for ${PLACE[to].name.replace(/^the /, '')}`, note: 'Came in on the morning ferry.', need: { [pick(r, ['parcel', 'parcelSmall'] as const)]: 1 }, from: 'hall', to }; },
  (r) => { const to = pick(r, ['haru', 'northhouse', 'easthouse', 'garage'] as const); return { kind: 'parcel', title: 'Round the village', note: `Two parcels for ${PLACE[to].name}.`, need: { parcel: 1, parcelSmall: 1 }, from: 'hall', to }; },
  () => ({ kind: 'parcel', title: 'Parts for the garage', note: 'Heavy, oily and overdue, says Daigo.', need: { crate: 1 }, from: 'market', to: 'garage' }),
  () => ({ kind: 'parcel', title: 'Timber for the farm', note: 'Long crate. Sits best across the bed, against the cab.', need: { longCrate: 1 }, from: 'market', to: 'farm' }),
  () => ({ kind: 'parcel', title: 'Supplies for the cape', note: 'A crate and a parcel for Mr. Shimizu. The gravel is rough past the turning.', need: { crate: 1, parcel: 1 }, from: 'shop', to: 'lighthouse' }),
  () => ({ kind: 'parcel', title: 'Shrine offerings', note: 'Small parcel. Large number of steps.', need: { parcelSmall: 1 }, from: 'cafe', to: 'shrine' }),
];

interface Ask { who: VillagerId; to: PlaceId; need: CargoKind; note: string; thanks: string }
/** Personal requests: less money, more friendship. */
const ASKS: Ask[] = [
  { who: 'haru', to: 'haru', need: 'daikon', note: 'I want to pickle something. Anything that holds still long enough.', thanks: 'Look at these! Come back in a month. Bring rice.' },
  { who: 'haru', to: 'haru', need: 'flower', note: 'It is an anniversary. Not a sad one. Just one that likes flowers.', thanks: 'He always brought the blue ones. Thank you, dear.' },
  { who: 'genzo', to: 'market', need: 'tomato', note: 'Fish every day. Every day. Bring me a tomato.', thanks: 'Now that is a tomato. Do not tell the fish.' },
  { who: 'genzo', to: 'market', need: 'negi', note: 'Mackerel without green onion is just an argument.', thanks: 'Good. Now it is dinner.' },
  { who: 'mika', to: 'lookout', need: 'flower', note: 'I need something to paint that is not the sea. The sea is getting smug.', thanks: 'Oh, these are perfect. Hold still. No, not you.' },
  { who: 'mika', to: 'lookout', need: 'loquat', note: 'Still life. It will be a still life for about an hour, then lunch.', thanks: 'That orange! I have been trying to mix that orange since May.' },
  { who: 'tomoe', to: 'farm', need: 'sardine', note: 'My cat has opinions about the last delivery. She would like to give it another chance.', thanks: 'She approves. You have no idea how rare that is.' },
  { who: 'keeper', to: 'lighthouse', need: 'mackerel', note: 'I can see the whole sea from here and not one fish will come up the stairs.', thanks: 'Grilled, with salt, at the top, at sunset. That is the plan.' },
  { who: 'ono', to: 'beach', need: 'cucumber', note: 'Cold cucumber, warm bench. That is a summer.', thanks: 'There. Now I have everything. Sit down, you are blocking the sea.' },
  { who: 'priest', to: 'shrine', need: 'herb', note: 'For tea. The kind you drink slowly on purpose.', thanks: 'I will brew it this evening. The cedar may have a little too.' },
  { who: 'sachiko', to: 'cafe', need: 'loquat', note: 'Loquat cake. I have told people already, so now it has to happen.', thanks: 'You have saved my reputation. There will be a slice with your name on it.' },
  { who: 'umeda', to: 'restaurant', need: 'seabream', note: 'A wedding party on the mainland boat. They asked for bream. I said of course. I do not have bream.', thanks: 'Beautiful. Look at the eye on it. You have a talent for this.' },
  { who: 'daigo', to: 'garage', need: 'eggplant', note: 'I can fix anything on wheels and cook one thing. It needs aubergines.', thanks: 'Great. If you smell smoke later, that is on purpose.' },
  { who: 'hayashi', to: 'shop', need: 'mushroom', note: 'The dried ones come in a packet with a picture of a forest. I would like some from the forest.', thanks: 'Smell that! You cannot put that in a packet.' },
  { who: 'riku', to: 'hall', need: 'carrot', note: 'The school is making curry on Friday. There are nine children. They count the carrots.', thanks: 'Nine happy children. Well, eight. Kenta does not like carrots.' },
];

const pay = (n: number) => Math.round(n / 10) * 10;
const MAX_JOBS = 4;

/**
 * The delivery board. Jobs are offered each morning and finished by physically setting the right
 * goods down in the right place. Nothing expires while it's yours.
 */
export class Deliveries {
  private rings = new Map<string, Mesh>();
  private settle = new Map<string, number>();
  onDone: (job: Job, earned: number) => void = () => {};

  constructor(private state: State, private scene: Scene, private cargo: Cargo, private truck: Truck, private ground: (x: number, z: number) => number, private supply: (kind: CargoKind, at: [number, number], n: number) => void) {}

  get full() { return this.state.s.jobs.length >= MAX_JOBS; }

  /** Pin up today's offers. The same day always gets the same board. */
  post(day: number) {
    const s = this.state.s, r = seeded(day * 7919 + 13), taken = new Set(s.jobs.map((j) => j.title)), out: Job[] = [];
    const push = (d: Draft | null) => {
      if (!d || taken.has(d.title)) return false;
      taken.add(d.title);
      const value = (Object.entries(d.need) as [CargoKind, number][]).reduce((n, [k, c]) => n + (isGood(k) ? boxValue(k) * c : 0), 0);
      const far = d.from ? apart(d.from, d.to) : apart('home', d.to);
      const base = d.from ? 240 + far * 1.35 + Object.values(d.need).reduce((a, b) => a + b, 0) * 70 : value * (d.kind === 'personal' ? 1.15 : 1.45) + far * 0.7;
      const quick = d.kind !== 'personal' && r() < 0.55;
      out.push({ ...d, id: `${day}-${out.length}`, reward: pay(base), ...(quick ? { tip: { by: day + (d.from ? 0 : 3), yen: pay(base * 0.25) } } : {}) });
      return true;
    };
    const some = (from: Template[], n: number) => { for (let tries = 0; n > 0 && tries < 20; tries++) if (push(pick(r, from)(r))) n--; };
    some(PARCELS, 2);
    some(STANDING, 2);
    for (let tries = 0, n = day === 1 ? 1 : 2; n > 0 && tries < 20; tries++) {
      const a = pick(r, ASKS), title = `A request from ${NAMES[a.who]}`;
      if (push({ kind: 'personal', title, note: a.note, need: { [a.need]: 1 }, to: a.to, who: a.who, thanks: a.thanks })) n--;
    }
    s.board = out;
  }

  accept(id: string) {
    const s = this.state.s, i = s.board.findIndex((j) => j.id === id);
    if (i < 0 || this.full) return;
    const [job] = s.board.splice(i, 1);
    s.jobs.push(job);
    this.lay(job);
  }
  /** Changed your mind: it goes back on the board. */
  handBack(id: string) {
    const s = this.state.s, i = s.jobs.findIndex((j) => j.id === id);
    if (i < 0) return;
    s.board.push(...s.jobs.splice(i, 1));
    this.lift(id);
  }

  /** Put out the goods and the chalk for a job in hand (also after loading a save). */
  private lay(job: Job, goods = true) {
    if (!this.rings.has(job.id)) {
      const ring = chalkRing(PLACE[job.to].drop, this.ground);
      this.scene.add(ring);
      this.rings.set(job.id, ring);
    }
    const at = job.from && PLACE[job.from].pickup;
    if (goods && at) for (const [kind, n] of Object.entries(job.need) as [CargoKind, number][]) this.supply(kind, at, n);
  }
  private lift(id: string) {
    const ring = this.rings.get(id);
    if (ring) { this.scene.remove(ring); ring.geometry.dispose(); }
    this.rings.delete(id);
    this.settle.delete(id);
  }
  restore() {
    for (const id of [...this.rings.keys()]) this.lift(id);
    for (const j of this.state.s.jobs) this.lay(j, false);
  }

  /** People ask in person, too. There's only one truck, so they keep an eye out for it. */
  askFrom(who: VillagerId) { return this.full ? undefined : this.state.s.board.find((j) => j.who === who); }

  /** What's still to come, and the boxes that count so far. */
  progress(job: Job) {
    const here = setDown(this.cargo, this.truck, PLACE[job.to].drop), use: CargoItem[] = [], missing: { kind: CargoKind; n: number }[] = [];
    for (const [kind, n] of Object.entries(job.need) as [CargoKind, number][]) {
      const got = here.filter((i) => i.kind === kind).slice(0, n);
      use.push(...got);
      if (got.length < n) missing.push({ kind, n: n - got.length });
    }
    return { use, missing };
  }

  /** A personal request ready to be handed over to this person. */
  readyFor(who: VillagerId) { return this.state.s.jobs.find((j) => j.who === who && !this.progress(j).missing.length); }

  finish(job: Job) {
    const s = this.state.s, i = s.jobs.indexOf(job);
    if (i < 0) return;
    const { use, missing } = this.progress(job);
    if (missing.length) return;
    s.jobs.splice(i, 1);
    for (const item of use) this.cargo.retire(item);
    const earned = job.reward + (job.tip && s.day <= job.tip.by ? job.tip.yen : 0);
    s.money += earned;
    s.delivered++;
    this.lift(job.id);
    this.onDone(job, earned);
  }

  update(dt: number) {
    for (const job of [...this.state.s.jobs]) {
      if (job.who) continue; // these are finished in person
      const ready = !this.cargo.busy && !this.progress(job).missing.length, t = ready ? (this.settle.get(job.id) ?? 0) + dt : 0;
      this.settle.set(job.id, t);
      if (t > 0.9) this.finish(job);
    }
  }

  static list(need: { kind: CargoKind; n: number }[]) { return need.map((m) => `${m.n} × ${CARGO[m.kind].label}`).join(', '); }
  static needs(job: Job) { return Deliveries.list((Object.entries(job.need) as [CargoKind, number][]).map(([kind, n]) => ({ kind, n }))); }

  /** Notes for the corner of the screen. */
  tasks(where: (who: VillagerId) => { x: number; z: number }) {
    return this.state.s.jobs.map((j) => {
      const { missing } = this.progress(j), drop = PLACE[j.to].drop, title = j.title;
      if (!missing.length) return j.who ? { title, detail: `Tell ${NAMES[j.who]}`, ready: true, ...where(j.who) } : { title, detail: 'Set down', ready: true, x: drop.x, z: drop.z };
      const loaded = this.cargo.loaded(), withYou = missing.every((m) => loaded.filter((i) => i.kind === m.kind && !i.spent).length + (this.cargo.held?.kind === m.kind ? 1 : 0) >= m.n);
      const at = j.from && !withYou ? PLACE[j.from].pickup! : [drop.x, drop.z];
      const detail = `${Deliveries.list(missing)} ${j.from && !withYou ? `at ${PLACE[j.from].name}` : `to ${PLACE[j.to].name}`}`;
      return { title, detail, ready: false, x: at[0], z: at[1] };
    });
  }
}

/** Short names, kept here so jobs don't need the whole cast. */
export const NAMES: Record<VillagerId, string> = {
  haru: 'Haru', hayashi: 'Mrs. Hayashi', genzo: 'Genzo', tomoe: 'Tomoe', priest: 'Father Asahi', keeper: 'Mr. Shimizu', mika: 'Mika', ono: 'Old Ono',
  sachiko: 'Sachiko', umeda: 'Chef Umeda', daigo: 'Daigo', riku: 'Riku',
};
