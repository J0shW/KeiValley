import type { Cargo, CargoItem } from '../cargo/Cargo';
import type { CargoKind } from '../cargo/CrateModels';
import type { VillagerId } from '../people/cast';
import type { Task } from '../story/Story';
import { season } from '../world/Season';
import { goodIds, GOODS, yen, type GoodId } from './goods';
import { lineOf, nearestSeller, yours } from './market';
import { PLACE } from './places';
import { SKY, upNow, type Sight } from './sky';
import { FLASK, SPECIALS, TOYS, TURNS_A_DAY, WANTS, type Special, type Want } from './specials';
import type { State } from './State';

/** Near enough to a counter to carry a box over to it. */
const REACH = 16;
const is = (w: Want) => (k: CargoKind) => (w === 'paint' || w === 'bulbs' ? k === w : k !== 'tuna' && lineOf(k) === w);

/** The things that are only made in one place each, what's been brought for them, and what they do once you have them. */
export class OnlyHere {
  /** Something finished: fit it, say thank you, and so on. */
  onMade: (q: Special) => void = () => {};
  constructor(private state: State, private cargo: Cargo) {}

  private get s() { return this.state.s; }
  has(q: Special | string) {
    const id = typeof q === 'string' ? q : q.id;
    return id === 'rod' ? this.s.rod > 1 : this.s.upgrades.includes(id) || !!this.s.made?.includes(id);
  }
  /** Boxes already handed over. */
  given(q: Special) { return this.s.brought?.[q.id] ?? []; }
  left(q: Special) { return q.wants.filter((w) => !this.given(q).includes(w.of)); }
  asked(q: Special) { return !!this.s.after?.includes(q.id); }
  /** Say you'll see about it, so it goes in the notebook. */
  ask(q: Special) { if (!this.asked(q)) (this.s.after ??= []).push(q.id); }
  drop(q: Special) { this.s.after = this.s.after?.filter((i) => i !== q.id); }

  /** A box by the counter that would do, or enough loose in the bag to make one up. */
  find(q: Special, of: Want): { box?: CargoItem; loose?: GoodId } | null {
    const box = yours(this.cargo.items, null, PLACE[q.place].drop, REACH, is(of))[0];
    if (box) return { box };
    const loose = goodIds.find((g) => GOODS[g].group === of && GOODS[g].box && this.state.has(g) >= GOODS[g].box!);
    return loose ? { loose } : null;
  }
  hand(q: Special, of: Want) {
    const it = this.find(q, of); if (!it) return false;
    if (it.box) this.cargo.remove(it.box); else this.state.take(it.loose!, GOODS[it.loose!].box!);
    ((this.s.brought ??= {})[q.id] ??= []).push(of); this.ask(q);
    return true;
  }
  make(q: Special, cost = q.cost) {
    if (this.has(q) || this.left(q).length || !this.state.pay(cost)) return false;
    if (q.id === 'rod') this.s.rod = 2; else if (['boards', 'net', 'winter', 'spots'].includes(q.id)) this.s.upgrades.push(q.id); else (this.s.made ??= []).push(q.id);
    if (q.id === 'flask') this.s.flask = { cups: FLASK.cups, day: 0, had: [] };
    this.drop(q); if (this.s.brought) delete this.s.brought[q.id];
    this.onMade(q);
    return true;
  }

  tasks(): Task[] {
    return SPECIALS.filter((q) => this.asked(q) && !this.has(q)).map((q) => {
      const left = this.left(q), at = PLACE[q.place].drop, there = { title: q.name, x: at.x, z: at.z };
      if (!left.length) return { ...there, detail: q.cost > this.s.money ? `Save up ${yen(q.cost)} for ${q.maker}` : `Everything is there. Go and see ${q.maker}`, ready: q.cost <= this.s.money };
      // Got one already, and somewhere about? Then it's a matter of driving it there
      const got = left.find((w) => this.find(q, w.of) || yours(this.cargo.items, null, null, 0, is(w.of)).length);
      if (got) return { ...there, detail: `Take ${WANTS[got.of].box.toLowerCase()} to ${PLACE[q.place].name}`, ready: !!this.find(q, got.of) };
      const [{ of }] = left, buy = of !== 'fish' && of !== 'veg' && of !== 'wild', from = buy ? PLACE[nearestSeller(of as CargoKind, [at.x, at.z], (p) => PLACE[p].drop).place] : of === 'veg' ? PLACE.home : null;
      return { ...there, ...(from ? { x: from.drop.x, z: from.drop.z } : {}), detail: `${q.maker} needs ${WANTS[of].box.toLowerCase()}. ${WANTS[of].from}`, ready: false };
    });
  }
  /** Something worth passing on, about a thing you haven't got. A different one each day. */
  word(id: VillagerId) {
    const open = SPECIALS.filter((q) => !this.has(q) && !this.asked(q) && q.who !== id);
    return open.length ? open[(this.s.day + id.length) % open.length].word : null;
  }

  // ---- the telescope ----
  private looks = 0;
  /** Whatever it's pointing at: something you haven't seen, if there is one up. */
  look(): { sight: Sight; fresh: boolean; all: boolean } {
    const up = upNow(season.id), seen = (this.s.sky ??= []), sight = up.find((q) => !seen.includes(q.id)) ?? up[this.looks++ % up.length], fresh = !seen.includes(sight.id);
    if (fresh) seen.push(sight.id);
    return { sight, fresh, all: fresh && seen.length === SKY.length };
  }

  // ---- the flask ----
  get cups() { return this.s.flask?.cups ?? 0; }
  canPour(id: VillagerId) { const f = this.s.flask; return !!f?.cups && !(f.day === this.s.day && f.had.includes(id)); }
  pour(id: VillagerId) {
    const f = this.s.flask!;
    if (f.day !== this.s.day) { f.day = this.s.day; f.had = []; }
    f.had.push(id); f.cups--; this.cheer(3);
  }
  fill() { if (this.s.flask && this.state.pay(FLASK.fill)) { this.s.flask.cups = FLASK.cups; return true; } return false; }

  // ---- something hot ----
  private get now() { return this.s.day * 24 + this.hour(); }
  hour = () => 0;
  /** Warm inside, for so many hours: quicker on your feet, and the snow is no trouble. */
  cheer(hours: number) { this.s.warm = Math.max(this.s.warm ?? 0, this.now + hours); }
  get warm() { return (this.s.warm ?? 0) > this.now; }

  // ---- the machine with the little toys in ----
  get toys() { return TOYS.filter((t) => this.s.owned.includes(t.id)); }
  get turns() { const m = this.s.turns; return m?.day === this.s.day ? TURNS_A_DAY - m.n : TURNS_A_DAY; }
  /** One toy, usually a new one. */
  turn() {
    const own = this.toys, rest = TOYS.filter((t) => !own.includes(t)), n = this.turns, again = own.length > 1 && Math.random() < 0.25;
    this.s.turns = { day: this.s.day, n: TURNS_A_DAY - n + 1 };
    const from = again ? own : rest, toy = from[Math.floor(Math.random() * from.length)], fresh = !again;
    if (fresh) { this.s.owned.push(toy.id); this.s.worn.push(toy.id); }
    return { toy, fresh, all: fresh && rest.length === 1 };
  }
}
