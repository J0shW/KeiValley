import type { CargoKind } from '../cargo/CrateModels';
import type { Cargo } from '../cargo/Cargo';
import { FIXES } from './fixes';
import { SELLERS, yours, type Ware } from './market';
import type { State } from './State';
import type { Works } from './Works';

/** What the building yard will put on the morning lorry, and what that adds to each. */
export const SENDS: Ware[] = ['lumber', 'tiles', 'paint', 'bulbs'];
const CARRIAGE = 120, MOST = 12;

/**
 * Building materials without the drive. Once you've been to the yard in Hamasaki and bought something, Mrs. Hayashi
 * keeps an order book for it, and whatever's in the book by five is outside the shop in the morning.
 */
export class YardOrders {
  constructor(private state: State, private cargo: Cargo, private works: Works) {}

  /** Do they know you there? Anybody who has finished a repair has been. */
  get open() { const { s } = this.state; return !!s.yard || Object.values(s.fixes).includes('done') || Object.values(s.built).some((n) => n > 0); }
  meet() { this.state.s.yard ??= {}; }
  price(w: Ware) { return SELLERS.find((q) => q.place === 'depot' && q.ware === w)!.price + CARRIAGE; }
  coming(w: CargoKind) { return this.state.s.yard?.[w] ?? 0; }
  get total() { return Object.values(this.state.s.yard ?? {}).reduce((n, k) => n + k!, 0); }
  get full() { return this.total >= MOST; }
  order(w: Ware) { this.meet(); this.state.s.yard![w] = this.coming(w) + 1; }

  /** What everything you've said you'll do still wants for this round of it, less whatever you've already got or ordered. */
  list(): { ware: Ware; n: number }[] {
    const need = new Map<Ware, number>();
    for (const f of this.works.agreed) for (const [k, n] of Object.entries(this.works.stage(f).need) as [Ware, number][]) need.set(k, (need.get(k) ?? 0) + n);
    return [...need].filter(([ware]) => SELLERS.some((q) => q.place === 'depot' && q.ware === ware)).map(([ware, n]) => ({ ware, n: n - this.have(ware) })).filter((q) => q.n > 0);
  }
  /** For the rounds after this one, for anybody who'd rather only come once. */
  later() { const out: Partial<Record<CargoKind, number>> = {}; for (const f of FIXES) if (this.works.status(f) === 'on') for (const s of f.stages.slice(this.works.built(f) + 1)) for (const [k, n] of Object.entries(s.need) as [CargoKind, number][]) out[k] = (out[k] ?? 0) + n; return out; }
  private have(w: CargoKind) { return yours(this.cargo.items, null, null, 0, (k) => k === w).length + this.coming(w); }

  /** Five in the morning. Returns what the lorry left. */
  arrive(put: (k: Ware) => void) {
    const { yard } = this.state.s, came = Object.entries(yard ?? {}).filter(([, n]) => n! > 0) as [Ware, number][];
    for (const [k, n] of came) for (let i = 0; i < n; i++) put(k);
    if (yard) this.state.s.yard = {};
    return came;
  }
}
