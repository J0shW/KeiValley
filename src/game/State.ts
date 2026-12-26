import type { CargoKind } from '../cargo/CrateModels';
import type { VillagerId } from '../people/cast';
import type { WeatherKind } from '../world/Weather';
import type { Deed } from '../story/quests';
import type { Job } from './Deliveries';
import { goodIds, isGood, type CropId, type FishId, type GoodId } from './goods';

export interface Plot { crop: CropId; grown: number; watered: boolean }
export interface Bond { points: number; talked: number; gifted: number; told: number }

/** Everything worth remembering, as plain data. This object is exactly what gets saved. */
export interface GameState {
  version: 1;
  day: number;
  hour: number;
  weather: WeatherKind;
  money: number;
  bag: Partial<Record<GoodId, number>>;
  seeds: Partial<Record<CropId, number>>;
  store: Partial<Record<GoodId, number>>;
  plots: (Plot | null)[];
  board: Job[];
  jobs: Job[];
  delivered: number;
  bonds: Partial<Record<VillagerId, Bond>>;
  /** Story quests: the step you're on, or done. */
  quests: Record<string, number | 'done'>;
  deeds: Partial<Record<Deed, number>>;
  /** Hints that have done their job. */
  learned: string[];
  /** The day the harbour festival was held, or 0. */
  festival: number;
  upgrades: string[];
  /** Cosmetics owned, and the ones on the truck. */
  owned: string[];
  worn: string[];
  home: string[];
  rod: number;
  /** Longest of each fish, in cm. */
  caught: Partial<Record<FishId, number>>;
  /** Gathering spots already picked today. */
  picked: number[];
  radio: number;
  /** Title of the quest or job the arrow points to. */
  following: string;
  cargo: { kind: CargoKind; p: number[]; q: number[]; job?: string; held?: boolean }[] | null;
  truck: number[] | null;
  /** Where you were, and whether that was behind the wheel. Missing from older saves. */
  you: { p: number[]; yaw: number; driving: boolean } | null;
  /** The welcome has been read. */
  met: boolean;
}

const fresh = (): GameState => ({
  version: 1, day: 1, hour: 7, weather: 'fair', money: 1200, bag: {}, seeds: { tomato: 3, negi: 3 }, store: {}, plots: [], board: [], jobs: [], delivered: 0,
  bonds: {}, quests: {}, deeds: {}, learned: [], festival: 0, upgrades: [], owned: ['paint-white'], worn: ['paint-white'], home: [], rod: 0, caught: {}, picked: [], radio: 0, following: '', cargo: null, truck: null, you: null, met: false,
});

type Old = Omit<GameState, 'cargo'> & { favours?: Record<string, string>; cargo: { kind: CargoKind; p: number[]; q: number[]; lent?: boolean }[] | null };

const KEY = 'kei-truck-island';
/** Carrying room before any upgrades. */
export const BAG = 24, STORE = 40;

/** The one place game progress lives. Systems read and change `s`; saving is a single write. */
export class State {
  s = fresh();
  /** False when the browser won't keep anything (private windows, some embeds). */
  canSave = true;

  constructor() {
    try { localStorage.setItem(`${KEY}-test`, '1'); localStorage.removeItem(`${KEY}-test`); } catch { this.canSave = false; }
  }

  /** Bring back the last save. Unknown or damaged data is ignored rather than trusted. */
  load(): boolean {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<GameState> | null;
      if (!raw || raw.version !== 1 || typeof raw.day !== 'number' || typeof raw.money !== 'number') return false;
      this.s = { ...fresh(), ...raw };
      if (!raw.quests) this.modernise(raw as unknown as Old);
      return true;
    } catch { return false; }
  }
  /** Saves from before the story: keep the money, friends and truck, and find a fair place to join in. */
  private modernise(old: Old) {
    const s = this.s, done = (id: string) => old.favours?.[id] === 'done';
    if (done('mikan')) for (const id of ['mikan', 'board', 'garden', 'line']) s.quests[id] = 'done';
    for (const id of ['fish', 'bento', 'lamp', 'rice', 'tools']) if (done(id)) { s.quests[id] = 'done'; s.quests.ledger = 'done'; }
    s.festival = 0;
    s.deeds = { deliver: s.delivered, accept: s.delivered };
    // Crates used to lie about the island waiting for someone. Only what you packed yourself stays.
    s.cargo = (old.cargo ?? []).filter((c) => !c.lent && isGood(c.kind) && c.kind !== 'tomato').map(({ kind, p, q }) => ({ kind, p, q }));
    s.board = []; s.jobs = s.jobs.filter((j) => !j.from);
    delete (s as unknown as Partial<Old>).favours;
  }
  save() {
    if (!this.canSave) return false;
    try { localStorage.setItem(KEY, JSON.stringify(this.s)); return true; } catch { return false; }
  }
  clear() {
    this.s = fresh();
    try { localStorage.removeItem(KEY); } catch { /* nothing was kept */ }
  }

  // ---- bag ----
  get bagRoom() { return BAG + (this.s.upgrades.includes('bag') ? 24 : 0); }
  get storeRoom() { return STORE + (this.s.home.includes('shelves') ? 120 : 0); }
  static total(of: Partial<Record<GoodId, number>>) { return goodIds.reduce((n, id) => n + (of[id] ?? 0), 0); }
  has(id: GoodId) { return this.s.bag[id] ?? 0; }
  /** Puts in as many as fit and says how many that was. */
  add(id: GoodId, n: number) {
    const fits = Math.max(0, Math.min(n, this.bagRoom - State.total(this.s.bag)));
    this.s.bag[id] = this.has(id) + fits;
    return fits;
  }
  take(id: GoodId, n: number) {
    if (this.has(id) < n) return false;
    this.s.bag[id] = this.has(id) - n;
    return true;
  }
  pay(cost: number) {
    if (this.s.money < cost) return false;
    this.s.money -= cost;
    return true;
  }
}
