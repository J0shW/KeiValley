import type { CargoKind } from '../cargo/CrateModels';
import type { VillagerId } from '../people/cast';
import type { WeatherKind } from '../world/Weather';
import type { Job } from './Deliveries';
import { goodIds, type CropId, type FishId, type GoodId } from './goods';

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
  favours: Record<string, 'new' | 'active' | 'done'>;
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
  cargo: { kind: CargoKind; p: number[]; q: number[]; lent?: boolean }[] | null;
  truck: number[] | null;
  /** The welcome has been read. */
  met: boolean;
}

const fresh = (): GameState => ({
  version: 1, day: 1, hour: 7, weather: 'fair', money: 1200, bag: {}, seeds: { tomato: 3, negi: 3 }, store: {}, plots: [], board: [], jobs: [], delivered: 0,
  bonds: {}, favours: {}, festival: 0, upgrades: [], owned: ['paint-white'], worn: ['paint-white'], home: [], rod: 0, caught: {}, picked: [], radio: 0, cargo: null, truck: null, met: false,
});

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
      return true;
    } catch { return false; }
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
