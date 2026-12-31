import { CHARACTER, tierOf, TIER_NAMES, type Present } from '../people/bonds';
import { CAST, type VillagerId } from '../people/cast';
import { GOODS, type GoodId } from './goods';
import { season } from '../world/Season';
import { TALK } from './seasonal';
import type { Bond, State } from './State';

const THANKS = {
  love: ['For me? This is my favourite! How did you know?', 'You remembered! That\'s really kind of you.', 'I couldn\'t have picked better myself. Thank you.'],
  like: ['That\'s kind. I\'ll use this tonight.', 'Oh, lovely. Thank you.', 'I was just about to go out and get some.'],
  fine: ['Thank you. It\'s nice of you to think of me.', 'That\'s kind. I\'m sure I\'ll find a use for it.', 'A present! You didn\'t have to do that.'],
};

/** How well you know everyone. It only ever goes up. */
export class Friendship {
  onTier: (id: VillagerId, tier: number) => void = () => {};
  onPresent: (p: Present) => void = () => {};
  constructor(private state: State) {}

  bond(id: VillagerId): Bond { return (this.state.s.bonds[id] ??= { points: 0, talked: 0, gifted: 0, told: 0 }); }
  tier(id: VillagerId) { return tierOf(this.bond(id).points); }
  tierName(id: VillagerId) { return TIER_NAMES[this.tier(id)]; }
  /** People are taking to you quicker than usual. */
  warm = () => false;
  add(id: VillagerId, points: number) {
    const b = this.bond(id), before = tierOf(b.points);
    b.points += points + (points > 1 && this.warm() ? 1 : 0);
    if (tierOf(b.points) > before) this.onTier(id, tierOf(b.points));
  }

  /** Something they've been meaning to tell you. */
  storyFor(id: VillagerId) {
    const b = this.bond(id);
    if (b.told >= this.tier(id)) return null;
    const n = b.told;
    return { lines: CHARACTER[id].stories[n], after: () => { b.told = n + 1; if (n === 1) this.give(CHARACTER[id].present); } };
  }
  private give(p: Present) {
    const s = this.state.s;
    if (p.seeds) s.seeds[p.seeds[0]] = (s.seeds[p.seeds[0]] ?? 0) + p.seeds[1];
    if (p.goods) s.store[p.goods[0]] = (s.store[p.goods[0]] ?? 0) + p.goods[1] - this.state.add(...p.goods); // whatever won't fit goes home
    if (p.owned && !s.owned.includes(p.owned)) s.owned.push(p.owned);
    this.onPresent(p);
  }

  /** The first chat of the day counts for something. */
  smallTalk(id: VillagerId, mood: 'rain' | 'night' | null) {
    const b = this.bond(id), def = CAST.find((c) => c.id === id)!, first = b.talked !== this.state.s.day;
    if (first) { b.talked = this.state.s.day; this.add(id, 2); }
    const n = this.state.s.day + (first ? 0 : 1) + Math.floor(b.points / 7);
    if (first && !mood && (this.state.s.day + id.charCodeAt(0) + id.length) % 3 === 0) return TALK[season.id][(this.state.s.day * 2 + id.charCodeAt(1)) % TALK[season.id].length];
    return mood && n % 2 === 0 ? def[mood] : def.chat[n % def.chat.length];
  }

  canGive(id: VillagerId) { return this.bond(id).gifted !== this.state.s.day; }
  taste(id: VillagerId, good: GoodId) { const c = CHARACTER[id]; return c.loves.includes(good) ? 'love' : c.likes.includes(good) ? 'like' : 'fine'; }
  gift(id: VillagerId, good: GoodId): string | null {
    if (!this.canGive(id) || !this.state.take(good, 1)) return null;
    const how = this.taste(id, good), lines = THANKS[how];
    this.bond(id).gifted = this.state.s.day;
    this.add(id, { love: 10, like: 6, fine: 3 }[how]);
    return lines[(this.state.s.day + GOODS[good].value) % lines.length];
  }
}
