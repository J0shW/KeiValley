import type { CargoItem } from '../cargo/Cargo';
import type { CargoKind } from '../cargo/CrateModels';
import type { VillagerId } from '../people/cast';
import { by, type XZ } from '../world/layout';
import { boxValue, GOODS, isGood, type GoodId } from './goods';
import { PLACE, type PlaceId } from './places';
import { GROWTH, type ChangeId } from './growth';
import type { State } from './State';
import { season } from '../world/Season';
import { dearness } from './seasonal';

/** The heading something is sold under. Shelves fill and empty by the line. */
export type Line = 'veg' | 'fish' | 'wild' | 'rice' | 'tea' | 'lumber' | 'net';
export const LINES: Record<Line, string> = { veg: 'vegetables', fish: 'fish', wild: 'wild things', rice: 'rice', tea: 'tea', lumber: 'timber', net: 'nets' };
/** Boxes that are bought by the box, for selling on or for building with. What one is usually worth. */
export const WARES = { rice: 640, tea: 560, lumber: 420, beam: 640, bamboo: 320, rope: 320, net: 520, tiles: 400, paint: 300, bulbs: 640, diesel: 3800, tuna: 3600 } satisfies Partial<Record<CargoKind, number>>;
export type Ware = keyof typeof WARES;
const isWare = (k: CargoKind): k is Ware => k in WARES;

export const lineOf = (kind: CargoKind): Line | null => (isGood(kind) ? GOODS[kind].group : kind === 'tuna' ? 'fish' : isWare(kind) && kind in LINES ? (kind as Line) : null);
export const worth = (kind: CargoKind) => (isGood(kind) ? boxValue(kind) * dearness(kind, season.id) : isWare(kind) ? WARES[kind] : 0);

/** Where a box of it comes from, for anybody wondering. */
export const SOURCE: Record<Line, string> = {
  veg: 'You grow these at home', fish: 'You catch these yourself', wild: 'You pick these in the hills',
  rice: 'Nogawa roadside station sells it', tea: 'Kiyo sells it, up at the tea hills', lumber: 'Kanbe sells it at the sawmill', net: 'Nagi sells them in Kitaura',
};

export type BuyerId = 'shop' | 'cafe' | 'restaurant' | 'market' | 'station' | 'fishhall' | 'upstore' | 'onsen' | 'boatyard' | 'depot' | 'grocer' | 'morning' | 'sawmill' | 'observatory' | 'teahouse' | 'konbini' | 'petrol';
export interface Buyer {
  title: string;
  /** Where the counter is. */
  place: PlaceId;
  who?: VillagerId;
  /** What it takes, and how dearly: fish is worth most where there is no sea. */
  takes: Partial<Record<Line, number>>;
  /** Boxes of each line it has room for. */
  shelf: number;
  /** Closed until this has been put right. */
  after?: string;
  /** Or until the village has got that far. */
  grown?: ChangeId;
  /** A trestle table outside, showing how things stand. */
  table?: { x: number; z: number; yaw: number };
}

export const BUYERS: Record<BuyerId, Buyer> = {
  shop: { title: 'Minato Shop', place: 'shop', who: 'hayashi', takes: { veg: 0.85, wild: 0.85, rice: 0.8 }, shelf: 4, table: by('shop', 4.6, 6.2, 0) },
  market: { title: 'Minato fish market', place: 'market', who: 'genzo', takes: { fish: 0.8, net: 1 }, shelf: 4 },
  cafe: { title: 'Café Minato', place: 'cafe', who: 'sachiko', takes: { veg: 0.9, wild: 0.9, tea: 1.1 }, shelf: 3 },
  restaurant: { title: 'Shiokaze', place: 'restaurant', who: 'umeda', takes: { fish: 0.85, veg: 0.88, rice: 0.85 }, shelf: 3 },
  station: { title: 'Nogawa roadside station', place: 'station', takes: { fish: 1.2, wild: 1.1, tea: 1.15 }, shelf: 5, table: by('station', 6.4, 1.6, 0) },
  fishhall: { title: 'Hamasaki market', place: 'fishhall', takes: { veg: 1.2, fish: 1.05, rice: 1.3, wild: 1.1 }, shelf: 6, table: by('fishhall', 8, 7.2, 0) },
  upstore: { title: 'Okuyama store', place: 'upstore', takes: { fish: 1.38, rice: 1.3, tea: 1.25, veg: 1.15 }, shelf: 4, table: by('upstore', -6.4, 4.6, 0.2) },
  onsen: { title: 'Hot spring inn', place: 'onsen', who: 'setsu', takes: { fish: 1.12, veg: 1.08, tea: 1.05 }, shelf: 3 },
  boatyard: { title: 'Kitaura boatyard', place: 'boatyard', who: 'nagi', takes: { lumber: 2.1, wild: 0.9 }, shelf: 5 },
  depot: { title: 'Hamasaki building yard', place: 'depot', takes: { lumber: 0.68 }, shelf: 6 },
  grocer: { title: 'Arcade greengrocer', place: 'grocer', takes: { veg: 1.3, wild: 1.3, tea: 1.2 }, shelf: 4, after: 'grocer' },
  // Places that make things, and have to eat
  sawmill: { title: 'Kanbe\'s mill', place: 'sawmill', who: 'kanbe', takes: { rice: 1.25, fish: 1.3, tea: 1.2 }, shelf: 3 },
  observatory: { title: 'The observatory', place: 'observatory', who: 'hoshino', takes: { tea: 1.4, wild: 1.25, veg: 1.2 }, shelf: 3 },
  teahouse: { title: 'The tea hills', place: 'teahouse', who: 'kiyo', takes: { rice: 1.15, wild: 1.2 }, shelf: 3 },
  konbini: { title: 'Maruhama, open all hours', place: 'konbini', takes: { rice: 1.2, fish: 1.1, veg: 1.1 }, shelf: 4 },
  petrol: { title: 'Hamasaki Petrol', place: 'petrol', takes: { veg: 1.15, tea: 1.2 }, shelf: 2 },
  morning: { title: 'The morning market', place: 'morning', takes: { veg: 0.95, fish: 0.95, wild: 1 }, shelf: 4, grown: 'morning' },
};
export const buyerIds = Object.keys(BUYERS) as BuyerId[];

/** Where boxes can be bought, and for how much. Always cheapest where they're made. */
export const SELLERS: { place: PlaceId; ware: Ware; price: number; who?: VillagerId }[] = [
  { place: 'depot', ware: 'lumber', price: 400 }, { place: 'depot', ware: 'paint', price: 280 }, { place: 'depot', ware: 'diesel', price: 3800 },
  { place: 'pit', ware: 'tiles', price: 380 }, { place: 'sawmill', ware: 'beam', price: 520, who: 'kanbe' }, { place: 'teahouse', ware: 'bamboo', price: 240, who: 'kiyo' },
  { place: 'boatyard', ware: 'bulbs', price: 600, who: 'nagi' }, { place: 'boatyard', ware: 'rope', price: 260, who: 'nagi' },
  { place: 'sawmill', ware: 'lumber', price: 270, who: 'kanbe' }, { place: 'farm', ware: 'rice', price: 420, who: 'tomoe' }, { place: 'station', ware: 'rice', price: 400 },
  { place: 'teahouse', ware: 'tea', price: 360, who: 'kiyo' }, { place: 'boatyard', ware: 'net', price: 360, who: 'nagi' },
];

/** A regular order. Missing one costs nothing; they buy elsewhere until the next. */
export interface Order { buyer: BuyerId; line: Line; n: number; left: number; due: number }
export const EVERY = 3;
export const BONUS = 0.3;

const FULL = 0.7, EMPTY = 1.4, RECOVER = 30;
const key = (b: BuyerId, l: Line) => `${b}:${l}`;
/** A steady number for a buyer, a line and a day, 0 to 1. */
const luck = (b: BuyerId, l: Line, day: number) => { let h = day * 374761393; for (const c of key(b, l)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

/** Places that sell your boxes while you're away: how many they hold, and how many hours it takes to sell one. */
export type StallId = 'station' | 'upstore';
export const STALLS: Record<StallId, { title: string; room: number; pace: number }> = { station: { title: 'Your stall', room: 6, pace: 2.2 }, upstore: { title: 'Your shelf in Okuyama', room: 9, pace: 2.8 } };
/** Fish is worth most where there is no sea. */
const UPHILL: Partial<Record<Line, number>> = { fish: 1.3, veg: 1.1, wild: 1.12, rice: 1, tea: 1 };
const FEASTS: BuyerId[] = ['onsen', 'upstore', 'sawmill', 'restaurant'];
const ASKED: Line[] = ['fish', 'veg', 'wild', 'fish', 'veg'];

/** Who wants what, and what they'll give for it. Filling a shelf brings the price down; time brings it back. */
export class Market {
  constructor(private state: State, private friendly: (id: VillagerId) => number) {}

  open(b: BuyerId) { const { after, grown } = BUYERS[b]; if (grown) return GROWTH.findIndex((c) => c.id === grown) < (this.state.s.town ?? 0); return !after || this.state.s.fixes[after] === 'done'; }
  lines(b: BuyerId) { return Object.keys(BUYERS[b].takes) as Line[]; }
  /** What other people have brought in by now. */
  private usual(b: BuyerId, l: Line) { const k = luck(b, l, Math.floor(this.state.s.day / 2)); return k < 0.3 ? 0 : 0.1 + k * 0.55; }
  /** How full, 0 to 1. */
  level(b: BuyerId, l: Line) { return (this.state.s.stock[key(b, l)] ??= this.usual(b, l) * BUYERS[b].shelf) / BUYERS[b].shelf; }
  pass(hours: number) {
    const k = 1 - Math.exp(-hours / RECOVER), s = this.state.s;
    for (const b of buyerIds) for (const l of this.lines(b)) { const now = this.level(b, l) * BUYERS[b].shelf; s.stock[key(b, l)] = now + (this.usual(b, l) * BUYERS[b].shelf - now) * k; }
    for (const o of s.orders) if (s.day >= o.due + EVERY) { o.due = s.day; o.left = o.n; }
  }
  /** Everywhere that has run out of something, emptiest first. */
  short() {
    return buyerIds.filter((b) => this.open(b)).flatMap((b) => this.lines(b).map((line) => ({ buyer: b, line, level: this.level(b, line) }))).filter((q) => q.level < 0.16).sort((a, b) => a.level - b.level || (BUYERS[b.buyer].takes[b.line]! - BUYERS[a.buyer].takes[a.line]!));
  }

  /** What one of those is called when you follow it, and which it was. */
  name(b: BuyerId, l: Line) { return `${LINES[l][0].toUpperCase()}${LINES[l].slice(1)} for ${b === 'shop' ? BUYERS[b].title : PLACE[BUYERS[b].place].name}`; }
  named(title: string) { for (const buyer of buyerIds) for (const line of this.lines(buyer)) if (this.name(buyer, line) === title) return { buyer, line }; return null; }

  /** Who is having a big dinner, and has asked at the auction for a whole tuna. The same place until the next auction. */
  get feast(): BuyerId { const d = this.state.s.day; return FEASTS[Math.floor(luck('fishhall', 'fish', Math.floor((d - 1) / 5) * 2 + ((d - 1) % 5 >= 3 ? 1 : 0)) * FEASTS.length)]; }
  /** Price against the usual, averaged over what's being added to the shelf. */
  private rate(b: BuyerId, l: Line, boxes: number) {
    const from = this.level(b, l), mid = Math.min(1, from + boxes / BUYERS[b].shelf / 2), who = BUYERS[b].who;
    return (EMPTY + (FULL - EMPTY) * mid) * BUYERS[b].takes[l]! * (who ? 1 + 0.03 * this.friendly(who) : 1);
  }
  box(b: BuyerId, kind: CargoKind) { const l = lineOf(kind); if (kind === 'tuna' && b === 'fishhall') return 0; return l && BUYERS[b].takes[l] ? Math.round((worth(kind) * (kind === 'tuna' && b === this.feast ? 1.2 : 1) * this.rate(b, l, 1) * (this.order(b, l) ? 1 + BONUS : 1)) / 10) * 10 : 0; }
  loose(b: BuyerId, id: GoodId, n: number) { const g = GOODS[id]; return BUYERS[b].takes[g.group] ? Math.round((g.value * n * dearness(id, season.id) * this.rate(b, g.group, n / (g.box ?? 6))) / 10) * 10 : 0; }
  sold(b: BuyerId, l: Line, boxes: number) {
    this.state.s.stock[key(b, l)] = Math.min(BUYERS[b].shelf * 1.05, this.level(b, l) * BUYERS[b].shelf + boxes);
  }
  /** In words, for the counter. */
  mood(b: BuyerId, l: Line) { const k = this.level(b, l); return k < 0.16 ? 'none left' : k < 0.4 ? 'running low' : k < 0.75 ? 'enough for now' : 'plenty already'; }

  // ---- regular orders ----
  /** One that's waiting to be filled. */
  order(b: BuyerId, l: Line) { return this.state.s.orders.find((o) => o.buyer === b && o.line === l && o.left > 0 && this.state.s.day >= o.due); }
  due() { return this.state.s.orders.filter((o) => o.left > 0 && this.state.s.day >= o.due); }
  /** Would this person like something regularly? Friends only, one each. */
  offer(id: VillagerId): Order | null {
    const b = buyerIds.find((k) => BUYERS[k].who === id);
    if (!b || this.friendly(id) < 2 || this.state.s.orders.some((o) => o.buyer === b)) return null;
    const lines = this.lines(b).filter((l) => l !== 'net'), line = lines[Math.floor(luck(b, lines[0], this.state.s.day) * lines.length)];
    return { buyer: b, line, n: 2, left: 2, due: this.state.s.day };
  }
  /** A box went over the counter. True if that filled an order. */
  filled(b: BuyerId, l: Line) {
    const o = this.order(b, l);
    if (!o || --o.left > 0) return false;
    o.due = this.state.s.day + EVERY; o.left = o.n;
    return true;
  }

  // ---- places that sell for you while you're elsewhere ----
  own(at: StallId) { const s = this.state.s; return at === 'station' ? s.stall : (s.shelf ??= { boxes: [], cash: 0, clock: 0, gone: [], sold: 0 }); }
  /** What somebody in Okuyama has asked for, for the next few days. */
  get asked(): Line { return ASKED[Math.floor(luck('upstore', 'veg', Math.floor((this.state.s.day - 1) / 3) + 7) * ASKED.length)]; }
  /** The station has its own rice on sale, so nobody pays much for yours. Up the mountain, they've been waiting. */
  stallPrice(kind: CargoKind, at: StallId = 'station') {
    const line = lineOf(kind), rate = at === 'station' ? (kind === 'rice' ? 0.62 : 0.94) : (UPHILL[line!] ?? 0.9) * (line === this.asked ? 1.35 : 1);
    return Math.round((worth(kind) * rate) / 10) * 10;
  }
  /** What's been sold, by place. */
  tend(hours: number) {
    const n: Record<StallId, number> = { station: 0, upstore: 0 };
    for (const at of Object.keys(STALLS) as StallId[]) {
      if (at === 'upstore' && !this.state.s.shelf) continue;
      const s = this.own(at), { pace } = STALLS[at];
      if (!s.boxes.length) { s.clock = 0; continue; }
      s.clock += hours;
      while (s.clock >= pace && s.boxes.length) {
        // People take what they came for first
        const i = at === 'upstore' ? Math.max(0, s.boxes.findIndex((k) => lineOf(k) === this.asked)) : 0, kind = s.boxes[i];
        s.clock -= pace; s.cash += this.stallPrice(kind, at); s.boxes.splice(i, 1); n[at]++;
        if (at === 'upstore') { const { shelf } = this.state.s; shelf!.gone.push(kind); shelf!.sold++; }
      }
    }
    return n;
  }
}

/** Boxes that are yours to sell or build with, within reach of a spot. */
export const yours = (items: CargoItem[], held: CargoItem | null, at: { x: number; z: number } | null, r: number, want: (k: CargoKind) => boolean) => items.filter((i) => {
  if (i.spent || i.job || i === held || !want(i.kind)) return false;
  const t = i.body.translation();
  return !at || Math.hypot(t.x - at.x, t.z - at.z) < r;
});
export const nearestSeller = (ware: CargoKind, from: XZ, where: (p: PlaceId) => { x: number; z: number }) => SELLERS.filter((s) => s.ware === ware).sort((a, b) => Math.hypot(where(a.place).x - from[0], where(a.place).z - from[1]) - Math.hypot(where(b.place).x - from[0], where(b.place).z - from[1]))[0];
