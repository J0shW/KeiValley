import { SEASON_DAYS, type SeasonId } from '../world/Season';
import { glance, saves, type Trouble } from './Saves';
import type { Luck } from './Fortunes';
import type { CargoKind } from '../cargo/CrateModels';
import type { VillagerId } from '../people/cast';
import type { WeatherKind } from '../world/Weather';
import type { Deed } from '../story/quests';
import type { LandingId } from './CoastBoat';
import type { Job } from './Deliveries';
import type { Order } from './market';
import { goodIds, GROWING, isGood, type CropId, type FishId, type GoodId } from './goods';

/** `grown` and `wet` are hours: how long it has been growing, and how long the water will last. */
export interface Plot { crop: CropId; grown: number; wet: number; /** Planted at a good time of year, or a bad one. */ luck?: 1 | -1 }
export interface Bond { points: number; talked: number; gifted: number; told: number }

/** Everything worth remembering, as plain data. This object is exactly what gets saved. */
export interface GameState {
  version: 1;
  /** What shape the save is in, within the version. */
  rev: number;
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
  /** What's on whose shelves, in boxes. */
  stock: Record<string, number>;
  /** Handyman work: heard about, agreed to, or done for good. */
  fixes: Record<string, 'seen' | 'on' | 'done'>;
  /** Rounds of work finished on each of those. */
  built: Record<string, number>;
  /** Small things by the road you've stopped to look at. */
  found: string[];
  /** Grandpa's stamp book, once it's out of the glovebox: which pages you've filled, and the day. */
  stamps?: Record<string, number>;
  orders: Order[];
  /** Things only one place makes: boxes handed over towards each, which ones you've said you'll see about, and the ones that aren't parts of the truck. */
  brought?: Record<string, string[]>; after?: string[]; made?: string[];
  /** Seen through the big telescope. */
  sky?: string[];
  /** Kiyo's flask: cups left, and who has had one today. */
  flask?: { cups: number; day: number; had: VillagerId[] };
  /** Full of something hot until then, in hours since the start. */
  warm?: number;
  /** Goes on the toy machine today. */
  turns?: { day: number; n: number };
  stall: { boxes: CargoKind[]; cash: number; clock: number };
  /** Your shelf at the Okuyama store: as the stall, and what has gone since you last looked, and in all. */
  shelf?: { boxes: CargoKind[]; cash: number; clock: number; gone: CargoKind[]; sold: number };
  /** Hints that have done their job. */
  learned: string[];
  /** The day the harbour festival was held, or 0. */
  festival: number;
  upgrades: string[];
  /** Jobs agreed to before their materials changed, and which round each was on. */
  old?: Record<string, number>;
  /** Where the board has already sent you today, for the sake of a trip you were making anyway. */
  sent?: { day: number; to: string[] };
  /** Parts of those that have been left at the garage. */
  off?: string[];
  /** Which gates of the truck's bed are down. */
  gates?: ('left' | 'right' | 'tail')[];
  /** Cosmetics owned, and the ones on the truck. */
  owned: string[];
  worn: string[];
  /** Outfits of your own, and the one you have on. */
  clothes?: { owned: string[]; on: string };
  /** The tent: where it is, if it's up (x, z, which way it opens, and which side you sit), how many nights, and the places with a name. */
  camp?: { at?: [number, number, number, number]; count?: number; nights: string[] };
  home: string[];
  rod: number;
  /** Longest of each fish, in cm. */
  caught: Partial<Record<FishId, number>>;
  /** Gathering spots picked since they last grew back. */
  picked: number[];
  radio: number;
  /** Title of whatever the arrow points to. Empty for nothing at all. */
  following: string;
  cargo: { kind: CargoKind; p: number[]; q: number[]; job?: string; held?: boolean; /** Of the truck's load, on it or fallen off it. */ off?: boolean; /** Tied on the back of the bike. */ racked?: boolean; left?: number }[] | null;
  truck: number[] | null;
  /** Where you were, and whether that was behind the wheel. Missing from older saves. */
  you: { p: number[]; yaw: number; driving: boolean } | null;
  /** The welcome has been read. */
  met: boolean;
  /** Roads cleared of snow today. */
  ploughed?: { day: number; done: string[] };
  /** Today's ice: which orders are done, and which one is out. */
  ice?: { day: number; done: number[]; on: number | null; /** The stand at Hino Beach was open when the slate was written. */ stand?: boolean };
  /** Today's earth: which orders are done, which one is out, and what has been tipped where: [x, z, how much, its shape]. */
  earth?: { day: number; done: number[]; on: number | null; heaps: [number, number, number, number][] };
  /** How much earth is in the back of the truck, 0 to 1. */
  soil?: number;
  /** How soft the dirt roads are, and how much of them is on the truck, 0 to 1. */
  mud?: number; muck?: number;
  /** Shaved ice: flavours finished, the colour of your tongue and the day it was, and the last day you brought the ice. */
  shaved?: { tried: string[]; day: number; tongue: string; treat: number };
  /** Places to sit: what's been said about them today, and whether Sachiko has stood you that coffee. */
  sat?: { day: number; at: string[]; coffee?: boolean; /** Ono's stories heard, and the day of the last. */ tales?: number; tale?: number };
  /** The last paper fortune: the day it was drawn, and what it's good for. */
  fortune?: { day: number; luck?: 'sea' | 'road' | 'people' };
  /** The day you last saw the boar off, for which Tomoe says thank you in vegetables. */
  owedVeg?: number;
  /** Films seen to the end at the hall. */
  films?: number;
  /** The fox on the pass: times it has eaten, the last day it did, what's on the stone now, and whether it owes you something. */
  fox?: { times: number; day: number; out?: GoodId; owes?: boolean };
  /** The boar at Tomoe's: times seen off, the last night he came, whether you've met the young ones, and the last night you fed them. */
  boar?: { times: number; day: number; young?: boolean; fed?: number };
  /** Penalties: most scored out of five, and the last day you played. */
  goals?: { best: number; day: number };
  /** Today's sweet potatoes: how many are left, what they've made, and who has had one. `off` when the oven is at home. */
  oven?: { day: number; left: number; took: number; served: string[]; off?: boolean };
  /** Today's passengers: which parties have been, who is on the benches, and how they're finding it. */
  benches?: { day: number; done: number[]; on: number | null; ease: number };
  /** Families moved in, and the day the last one was. */
  moved?: { done: string[]; day: number };
  /** What there's been to hear today. */
  news?: { day: number; text: string; stamp: string }[];
  /** This summer's typhoon: what got tied down, and which trees are still across the road once it's been. */
  typhoon?: { day: number; tied: string[]; trees: number[]; down: boolean };
  /** How many things have changed in Minato, and how many of them you've been to see. */
  town?: number;
  townSeen?: number;
  /** Where the coast boat is tied up, once there is one. */
  boat?: LandingId;
  /** Days the calendar is ahead of the count of days, for saves from when seasons were longer. */
  shift?: number;
  /** Nagi's skiff: where she lies and which way she points, where you step aboard, and whether you're out in her. */
  skiff?: { at: number[]; tie: number[]; out?: boolean };
  /** The cats on their islet: times fed, and the last day. From the third time, one of them is crew. */
  cats?: { times: number; day: number };
  /** The last day you rang the bell on the rock. */
  rang?: number;
  /** How many times today the gulls have moved on. */
  gulls?: { day: number; moves: number; left: number };
  /** The fish auction: how many of today's lots have gone, and how many boxes of yours. */
  auction?: { day: number; lots: number; sold: number };
  /** The most you've counted in each season's meteor shower, and the last night you were there. */
  showers?: { best: Partial<Record<SeasonId, number>>; day: number };
  /** What you wished for, until the end of the next day. */
  wish?: { day: number; luck: Luck };
  /** Kiyo's tea: baskets in, how fresh they were all told, whose have been taken, how many pinches of your own row are done, and what it was called. */
  tea?: { day: number; in: number; good: number; taken: number[]; picked: number; done?: boolean; coal?: number; name?: string; named?: number; years?: number };
  /** Nagi's old bike: where it stands and which way it points, and whether it's in the back of the truck or you're on it. */
  bike?: { at: number[]; on?: 'truck' | 'me' };
  /** The mud race: the day of the last one, how many you've finished, won, and the best you've done. */
  race?: { day: number; years: number; won?: number; best?: number; place?: number };
  /** Kanbe's logs: how many are in, how many were dropped, and how far the big one has got. */
  logs?: { day: number; in: number; fed?: boolean; dropped?: number; big?: 'offered' | 'ride' | 'saw' | 'cut'; done?: boolean; years?: number };
  /** Okuyama's snow lanterns: how well each of yours was packed (-1 for one that has been driven over), and who the last was for. */
  snow?: { day: number; made: Record<number, number>; candles?: boolean; lit?: boolean; /** And the last one too. */ last?: boolean; years?: number; who?: 'grandpa' | 'folks' | 'next' };
  /** How many of Grandpa's postcards have been read. */
  cards: number;
  /** Letters opened, and the day of the last one. */
  mail?: { read: string[]; day: number };
}

export const REV = 5;
const fresh = (): GameState => ({
  version: 1, rev: REV, day: 1, hour: 7, weather: 'fair', money: 1200, bag: {}, seeds: { tomato: 3, negi: 3 }, store: {}, plots: [], board: [], jobs: [], delivered: 0,
  bonds: {}, quests: {}, deeds: {}, stock: {}, fixes: {}, built: {}, found: [], orders: [], stall: { boxes: [], cash: 0, clock: 0 }, learned: [], festival: 0, upgrades: [], owned: ['paint-white'], worn: ['paint-white'], home: [], rod: 0, caught: {}, picked: [], radio: 0, following: '', cargo: null, truck: null, you: null, met: false, cards: 0,
});

type Old = Omit<GameState, 'cargo'> & { favours?: Record<string, string>; cargo: { kind: CargoKind; p: number[]; q: number[]; lent?: boolean }[] | null };

/** Carrying room before any upgrades. */
export const BAG = 24, STORE = 40;

/** The one place game progress lives. Systems read and change `s`; saving is a single write. */
export class State {
  s = fresh();
  /** Why it isn't being saved, if it isn't. */
  trouble: Trouble | null = saves.works() ? null : 'blocked';
  /** Which day the spare copy was from, if the save itself couldn't be read. */
  rescued = 0;

  /** The shape the save was in when it was loaded, for whatever has to be put right in the world itself. */
  from = REV;

  /** Bring back the last save, or the spare if it won't open. */
  load(): boolean {
    const now = saves.now;
    if (!now) return false;
    if (this.open(now)) return true;
    saves.setAside();
    if (!this.open(saves.spare)) { this.s = fresh(); return false; }
    this.rescued = this.s.day;
    return true;
  }
  /** Carry on from a game kept as text. Unknown or damaged data is ignored rather than trusted. */
  open(text: string | null): boolean {
    try {
      const raw = JSON.parse(text ?? 'null') as Partial<GameState> | null;
      if (!raw || !glance(text)) return false;
      this.s = { ...fresh(), ...raw };
      if (!raw.quests) this.modernise(raw as unknown as Old);
      if ((raw.rev ?? 1) < 2) this.lengthen();
      if ((raw.rev ?? 1) < 3) this.shorten();
      if ((raw.rev ?? 1) < 5) this.s.old = Object.fromEntries(Object.entries(this.s.fixes).filter(([, v]) => v === 'on').map(([id]) => [id, this.s.built[id] ?? 0]));
      this.from = raw.rev ?? 1;
      this.s.rev = REV;
      return true;
    } catch { return false; }
  }
  /** Saves from when crops counted days, not hours. Anything already asked for has a new way to go, so it goes back on the board. */
  private lengthen() {
    const s = this.s;
    s.plots = s.plots.map((p) => (p ? { crop: p.crop, grown: p.grown * GROWING, wet: (p as unknown as { watered?: boolean }).watered ? GROWING * 2 : 0 } : null));
    s.board = [];
  }
  /** Saves from when a season was seven days. It stays the same season, about as far in, with the typhoon on the day it was. */
  private shorten() {
    const old = this.s.day - 1, into = [0, 1, 1, 2, 3, 3, 4][old % 7], now = (Math.floor(old / 7) % 4) * SEASON_DAYS + into, year = SEASON_DAYS * 4;
    this.s.shift = (((now - old) % year) + year) % year;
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
  get text() { return JSON.stringify(this.s); }
  save() { return !(this.trouble = saves.write(this.text, this.s.day)); }
  clear() { this.s = fresh(); saves.clear(); }

  // ---- bag ----
  /** Bought, and on the truck. */
  fits(part: string) { return this.s.upgrades.includes(part) && !this.s.off?.includes(part); }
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
