import type { Cargo, CargoItem } from '../cargo/Cargo';
import { howMany, type CargoKind } from '../cargo/CrateModels';
import { lineOf, nearestSeller, SELLERS, yours, type Ware } from './market';
import { PLACE, type PlaceId } from './places';
import { WANTS, type Want } from './specials';

/** Something wanted: a thing off a counter, or any box of a kind. */
export type Wanted = Ware | Want;
export interface Lack { of: Wanted; n: number }
/** What one job takes, and where it's all to end up. */
export interface Demand {
  title: string; at: { x: number; z: number }; /** Anything this near to it is for this job. */ r: number;
  now: Lack[]; /** For rounds of it that come after this one. */ later: Lack[];
  /** Not worth sending anyone for yet. */ waits?: boolean;
}
export interface Standing { title: string; /** Nowhere to be found: still to be got. */ missing: Lack[]; /** Got, wherever it is. */ held: Lack[]; later: Lack[]; demand: Demand }

/** Nobody sells these. You see to them yourself. */
const FOUND: Partial<Record<Wanted, { how: string; at?: PlaceId }>> = { veg: { how: 'grow', at: 'home' }, fish: { how: 'catch' }, wild: { how: 'gather' } };
export const fits = (of: Wanted) => (k: CargoKind) => (of in FOUND ? k !== 'tuna' && lineOf(k) === of : k === of);

const and = (parts: string[]) => (parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] ?? '');
export const listed = (list: Lack[]) => and(list.map(({ of, n }) => (of in FOUND ? WANTS[of as Want].box.toLowerCase() : howMany(of as CargoKind, n))));
export const total = (lists: Lack[][]) => {
  const sum = new Map<Wanted, number>();
  for (const { of, n } of lists.flat()) sum.set(of, (sum.get(of) ?? 0) + n);
  return [...sum].map(([of, n]): Lack => ({ of, n }));
};

/**
 * Everything every job you've taken on is short of, in one place, so that the notebook, the arrow and the counters all
 * say the same thing, and all of it at once. Each box you own is put down to one job and no other.
 */
export class ShoppingList {
  constructor(private cargo: Cargo, private demands: () => Demand[], private first: () => string) {}

  get standings(): Standing[] {
    const first = this.first(), all = this.demands().sort((a, b) => +(b.title === first) - +(a.title === first));
    const out = all.map((demand): Standing => ({ title: demand.title, demand, missing: demand.now.map((q) => ({ ...q })), held: [], later: demand.later.map((q) => ({ ...q })) }));
    if (!out.length) return out;
    let spare = yours(this.cargo.items, null, null, 0, (k) => out.some((s) => [...s.missing, ...s.later].some((q) => fits(q.of)(k))));
    const put = (from: (s: Standing) => Lack[], near: boolean) => { spare = spare.filter((i) => !out.some((s) => (!near || Math.hypot(this.at(i).x - s.demand.at.x, this.at(i).z - s.demand.at.z) < s.demand.r) && this.take(from(s), i, s.held, from(s) === s.missing))); };
    // What's lying at a job belongs to it. After that, whatever is wanted soonest
    put((s) => s.missing, true); put((s) => s.missing, false); put((s) => s.later, true); put((s) => s.later, false);
    for (const s of out) { s.missing = s.missing.filter((q) => q.n > 0); s.later = s.later.filter((q) => q.n > 0); }
    return out;
  }
  private at(i: CargoItem) { return i.body.translation(); }
  private take(list: Lack[], i: CargoItem, held: Lack[], note: boolean) {
    const q = list.find((l) => l.n > 0 && fits(l.of)(i.kind)); if (!q) return false;
    q.n--;
    if (note) { const h = held.find((l) => l.of === q.of); if (h) h.n++; else held.push({ of: q.of, n: 1 }); }
    return true;
  }
  of(title: string) { return this.standings.find((s) => s.title === title); }

  /** What's still wanted of the things one place sells, and what for. */
  sold(place: PlaceId, which: 'missing' | 'later' = 'missing') {
    const out = new Map<Ware, { ware: Ware; n: number; for: string[] }>();
    for (const s of this.standings) for (const { of, n } of s[which]) {
      if (!SELLERS.some((q) => q.place === place && q.ware === of)) continue;
      const row = out.get(of as Ware) ?? { ware: of as Ware, n: 0, for: [] };
      row.n += n; row.for.push(s.title); out.set(row.ware, row);
    }
    return [...out.values()];
  }
  /** Everywhere you'll have to go to buy something, and what. */
  get seeking() {
    const out = new Map<PlaceId, Lack[]>();
    for (const s of this.standings) if (!s.demand.waits) for (const [place, list] of this.sorted(s.missing, s.demand.at).bought) out.set(place, total([out.get(place) ?? [], list]));
    return [...out].map(([place, need]) => ({ place, need }));
  }
  private sorted(list: Lack[], to: { x: number; z: number }) {
    const bought = new Map<PlaceId, Lack[]>(), found: Lack[] = [];
    for (const q of list) {
      if (q.of in FOUND) { found.push(q); continue; }
      const { place } = nearestSeller(q.of as CargoKind, [to.x, to.z], (p) => PLACE[p].drop);
      bought.set(place, [...(bought.get(place) ?? []), q]);
    }
    return { bought, found };
  }
  /** The whole of what's left to get, in a sentence, and where to start. */
  plan(s: Standing): { detail: string; x: number; z: number } {
    const { bought, found } = this.sorted(s.missing, s.demand.at), shops = [...bought.keys()];
    const says = [...(shops.length ? [`buy ${and([...bought].map(([place, list]) => `${listed(list)} at ${PLACE[place].name}`))}`] : []), ...found.map((q) => `${FOUND[q.of]!.how} ${listed([q])}`)];
    const text = and(says), home = found.map((q) => FOUND[q.of]!.at).find(Boolean), to = shops[0] ?? home, at = to ? PLACE[to].drop : s.demand.at;
    return { detail: `${text[0].toUpperCase()}${text.slice(1)}${s.held.length ? `. You have ${listed(s.held)}` : ''}`, x: at.x, z: at.z };
  }
}
