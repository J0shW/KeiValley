import type { Game } from '../Game';
import { CAST } from '../people/cast';
import { TIERS, TIER_NAMES } from '../people/bonds';
import { WEARS } from '../people/wardrobe';
import { CHAPTERS, QUESTS } from '../story/quests';
import type { Page, Row, View } from '../ui/Panel';
import { onIsland } from '../world/layout';
import { dayOfSeason, season, SEASON_DAYS, SEASON_NAMES, seasonOf, SEASONS } from '../world/Season';
import type { WeatherKind } from '../world/Weather';
import { EVENTS, eventIds, falls, type EventId } from './events';
import { FIXES } from './fixes';
import { COSMETICS, HOME, UPGRADES } from './garage';
import { goodIds, yen } from './goods';
import { GROWTH } from './growth';
import { PLACE, type PlaceId } from './places';
import { saves } from './Saves';
import { SPECIALS } from './specials';
import type { GameState } from './State';

/** Hours since five in the morning, which is when a day begins. */
const into = (h: number) => (h + 19) % 24;
const HOURS: [string, number][] = [['Dawn', 5.2], ['Morning', 9], ['Noon', 12], ['Late afternoon', 16.5], ['Dusk', 18.5], ['Night', 21], ['Small hours', 1]];
const SKIES: [string, WeatherKind][] = [['Fair', 'fair'], ['Cloudy', 'cloudy'], ['Overcast', 'overcast'], ['Rain or snow', 'rain'], ['Storm', 'storm'], ['Mist', 'mist']];
/** When to turn up for each of them. */
const TURN_UP: Record<EventId, number> = { auction: 5, stars: 20, snow: 10, logs: 7, tea: 6, race: 14.1 };
const PARTS = [...UPGRADES, ...SPECIALS.filter((q) => ['boards', 'net', 'winter', 'spots'].includes(q.id))];

/** The bottom of the lane up to the tea hills, below the first of the pickers. */
const LANE_END = { x: -118, z: -1482 };
/** Minato's main street, a little short of the line. */
const START = { x: 63, z: 121 };
interface Occasion { title: string; hour: number; at?: PlaceId; on: (days: number) => boolean; /** Only once this has been mended. */ fix?: string; clear?: boolean; event?: EventId; /** Where to turn up, if not at the door. */ to?: { x: number; z: number } }

/** Everything needed to try things out quickly. It works on a game of its own: see `saves.test`. */
export class TestMenu {
  private says = '';
  constructor(private g: Game, private back: () => void) {}

  private get s() { return this.g.state.s; }
  private get day() { return this.s.day + (this.s.shift ?? 0); }

  view(): View {
    const back: Row = { title: 'Back to options', go: () => this.back(), buttons: [{ label: 'Back', act: () => this.back() }] };
    if (!saves.testing) return { title: 'Testing', rows: [back,
      { title: 'Try things out', head: true },
      { title: 'Your own game is left alone', detail: this.says || 'Testing uses a separate save. Whatever you do there, your own game stays exactly as it is now, and comes back when you end the test.' },
      { title: 'With a copy of your game', detail: 'Same day, money and truck as now.', buttons: [{ label: 'Start', act: () => this.begin(true) }] },
      { title: 'With a new game', detail: 'From the first morning.', buttons: [{ label: 'Start', act: () => this.begin(false) }] },
    ] };
    return { title: 'Testing', aside: yen(this.s.money), pages: [
      { label: 'Time', rows: [
        { title: 'End the test', detail: 'Throws this test game away and goes back to your own.', buttons: [{ label: 'End', act: () => this.end() }] }, back,
        ...this.time()] },
      { label: 'Go', rows: this.places() },
      { label: 'Truck', rows: this.truck() },
      { label: 'Island', rows: this.island() },
      { label: 'Story', rows: this.story() },
    ] satisfies Page[] };
  }

  private begin(copy: boolean) { if (!this.g.startTest(copy)) this.says = 'There is no room in this browser for a second save, so nothing was started.'; }
  private end() { saves.endTest(); location.reload(); }

  // ---- time and weather ----
  private time(): Row[] {
    const { g } = this, { weather } = g, now = into(weather.hour);
    const days = (on: (n: number) => boolean, hour: number) => { for (let n = into(hour) > now + 0.05 ? 0 : 1; n <= SEASON_DAYS * 4; n++) if (on(n)) return n; return -1; };
    const inSeason = (id: string, d: number) => (n: number) => seasonOf(this.day + n) === id && dayOfSeason(this.day + n) === d;
    const occasions: Occasion[] = [
      ...eventIds.map((id): Occasion => ({ title: EVENTS[id].name, hour: TURN_UP[id], at: EVENTS[id].place, on: (n) => falls(id, g.state, n), clear: id === 'stars', event: id, to: id === 'tea' ? LANE_END : id === 'race' ? START : undefined })),
      { title: 'Film night', hour: 18.8, at: 'hall', on: (n) => (this.s.day + n) % 3 === 0 && !inSeason('summer', 3)(n) && !falls('snow', g.state, n), fix: 'hallroof' },
      { title: 'Day of the typhoon', hour: 8, at: 'hall', on: inSeason('summer', 3) },
      { title: 'The typhoon itself', hour: 17.6, on: inSeason('summer', 3) },
      { title: 'Morning after the typhoon', hour: 7, on: inSeason('summer', 4) },
    ];
    return [
      { title: 'Time', head: true },
      { title: `Day ${this.s.day}, ${weather.label}`, detail: `${SEASON_NAMES[season.id].name}, day ${season.day} of ${SEASON_DAYS}. Time only goes forward here, so an hour that has gone means tomorrow.`,
        pick: HOURS.map(([label, h]) => ({ label, act: () => this.jump(into(h) > now + 0.05 ? 0 : 1, h) })) },
      { title: 'Skip ahead', pick: [1, 2, 3, 5].map((n) => ({ label: n === 1 ? '1 day' : `${n} days`, act: () => this.jump(n, 7) })) },
      { title: 'First day of', pick: SEASONS.map((id) => ({ label: SEASON_NAMES[id].name, act: () => this.jump(days(inSeason(id, 1), 7), 7) })) },
      ...(season.held ? [{ title: 'The season is being held', detail: 'Set Season to "Goes by" in Options, or jumping to one will not change how things look.', quiet: true }] : []),
      { title: 'Weather', head: true },
      { title: 'Sky', detail: 'Stays for a good while.', pick: SKIES.map(([label, kind]) => ({ label, on: weather.kind === kind, act: () => weather.set(kind, true, 3600) })) },
      { title: 'Dirt roads', pick: ([['Dry', 0], ['Soft', 0.5], ['Mud', 1]] as const).map(([label, m]) => ({ label, on: Math.abs(weather.mud - m) < 0.2, act: () => { weather.mud = m; } })) },
      { title: 'Things that happen', head: true },
      ...occasions.map((o): Row => {
        const n = days(o.on, o.hour);
        return { title: o.title, detail: n < 0 ? 'Not while the season is held.' : n === 0 ? 'Today.' : n === 1 ? 'Tomorrow.' : `In ${n} days.`, buttons: n < 0 ? [] : [{ label: 'Go', act: () => this.jump(n, o.hour, o) }] };
      }),
      { title: 'The harbour festival', detail: 'Tonight, whatever the story says.', buttons: [{ label: 'Go', act: () => g.testFestival() }] },
    ];
  }
  private jump(days: number, hour: number, o?: Occasion) {
    if (days < 0) return;
    this.g.jump(days, hour, { fix: o?.fix, clear: o?.clear, event: o?.event, to: o?.to ?? (o?.at && PLACE[o.at].drop) });
  }

  // ---- places ----
  private places(): Row[] {
    const row = (id: PlaceId): Row => ({ title: PLACE[id].name.replace(/^./, (c) => c.toUpperCase()), buttons: [{ label: 'Go', act: () => this.g.visit(PLACE[id].drop) }] });
    const ids = Object.keys(PLACE) as PlaceId[], here = (id: PlaceId) => onIsland(PLACE[id].drop);
    return [
      { title: 'You arrive in the truck, on the nearest road, with whatever is in the back.', quiet: true },
      { title: 'On the island', head: true }, ...ids.filter(here).map(row),
      { title: 'Over the bridge', head: true }, ...ids.filter((id) => !here(id)).map(row),
    ];
  }

  // ---- things to have ----
  /** A yes or no for one thing in a list. */
  private toggle(title: string, has: boolean, set: (on: boolean) => void, detail?: string, more: Row['buttons'] = []): Row {
    return { title, detail, on: has, buttons: [...more, { label: has ? 'Remove' : 'Add', act: () => set(!has) }] };
  }
  private static put(list: string[], id: string, on: boolean) { const i = list.indexOf(id); if (on && i < 0) list.push(id); else if (!on && i >= 0) list.splice(i, 1); }

  private truck(): Row[] {
    const { g, s } = this;
    const fit = (ids: string[], on: boolean) => g.remake((s) => { for (const id of ids) TestMenu.put(s.upgrades, id, on); s.off = (s.off ?? []).filter((id) => !ids.includes(id)); });
    return [
      { title: 'Money', head: true },
      { title: yen(s.money), pick: [['+ 10,000', 1e4], ['+ 100,000', 1e5], ['None', 0]].map(([label, n]) => ({ label: label as string, act: () => { s.money = n ? s.money + (n as number) : 0; } })) },
      { title: 'Parts', head: true },
      { title: 'All of them', detail: 'Ones for a certain season still only show in that season.', buttons: [{ label: 'Add all', act: () => fit(PARTS.map((u) => u.id), true) }, { label: 'Remove all', act: () => fit(PARTS.map((u) => u.id), false) }] },
      ...PARTS.map((u) => this.toggle(u.name, s.upgrades.includes(u.id), (on) => fit([u.id], on))),
      { title: 'Looks', head: true },
      { title: 'Paint, stickers and dashboard things', detail: `${s.owned.length} of ${COSMETICS.length}. Put them on at the garage.`, buttons: [{ label: 'Add all', act: () => { s.owned = COSMETICS.map((c) => c.id); } }] },
      { title: 'Clothes', detail: 'Change at the wardrobe at home.', buttons: [{ label: 'Add all', act: () => { s.clothes = { on: s.clothes?.on ?? 'today', owned: WEARS.map((w) => w.id) }; } }] },
    ];
  }

  private island(): Row[] {
    const { g, s } = this, tier = Math.min(...CAST.map((c) => g.friends.tier(c.id)));
    const mend = (ids: string[], on: boolean) => g.remake((s) => { for (const id of ids) { if (on) s.fixes[id] = 'done'; else { delete s.fixes[id]; delete s.built[id]; } } });
    return [
      { title: 'Home', head: true },
      ...HOME.map((u) => this.toggle(u.name, s.home.includes(u.id), (on) => g.remake((s) => TestMenu.put(s.home, u.id, on)))),
      { title: 'Things to sell or give', detail: 'Ten of everything, on the shelves at home.', buttons: [{ label: 'Add', act: () => { for (const id of goodIds) s.store[id] = (s.store[id] ?? 0) + 10; } }] },
      { title: 'People', head: true },
      { title: 'How well everybody knows you', pick: TIER_NAMES.map((label, n) => ({ label, on: tier === n, act: () => { for (const c of CAST) g.friends.bond(c.id).points = n ? TIERS[n - 1] : 0; } })) },
      { title: 'How far Minato has grown', detail: s.town ? `${GROWTH[s.town - 1].title}, and everything before it.` : 'As it was on the day you came.', pick: [0, ...GROWTH.map((_, i) => i + 1)].map((n) => ({ label: String(n), on: (s.town ?? 0) === n, act: () => g.remake((s) => { s.town = s.townSeen = n; }) })) },
      { title: 'Repairs', head: true },
      { title: 'All of them', buttons: [{ label: 'Mend all', act: () => mend(FIXES.map((f) => f.id), true) }, { label: 'Undo all', act: () => mend(FIXES.map((f) => f.id), false) }] },
      ...FIXES.map((f): Row => { const done = s.fixes[f.id] === 'done'; return { title: f.title, on: done, buttons: [{ label: 'Go', act: () => g.visit(f.at) }, { label: done ? 'Undo' : 'Mend', act: () => mend([f.id], !done) }] }; }),
    ];
  }

  // ---- the story ----
  private story(): Row[] {
    const { quests } = this.s;
    return [
      { title: 'Starting somewhere counts everything before it as done, and everything after it as still to come.', quiet: true },
      ...CHAPTERS.flatMap((c, n): Row[] => [{ title: `${n + 1}. ${c.title}`, head: true }, ...QUESTS.filter((q) => q.chapter === n).map((q): Row => ({
        title: q.title, detail: quests[q.id] === 'done' ? 'Done' : quests[q.id] !== undefined ? 'Under way' : undefined, buttons: [{ label: 'Start here', act: () => this.startAt(q.id) }],
      }))]),
      { title: 'After the end', head: true },
      { title: 'The whole story done', buttons: [{ label: 'Finish', act: () => this.startAt(null) }] },
    ];
  }
  private startAt(id: string | null) {
    const at = id ? QUESTS.findIndex((q) => q.id === id) : QUESTS.length, needed = new Set<string>();
    const add = (q: string) => { if (needed.has(q)) return; needed.add(q); QUESTS.find((x) => x.id === q)!.after.forEach(add); };
    // Anything written down earlier is over with too, unless it hangs on this one
    if (id) QUESTS[at].after.forEach(add);
    QUESTS.slice(0, at).forEach((q) => add(q.id));
    this.g.remake((s: GameState) => {
      s.quests = Object.fromEntries([...needed].map((q) => [q, 'done' as const]));
      for (const q of QUESTS) if (!needed.has(q.id)) for (const st of q.steps) if (st.kind === 'do') delete s.deeds[st.deed];
      // What a quest had set out goes with it
      s.cargo = (s.cargo ?? []).filter((c) => !QUESTS.some((q) => q.id === c.job));
      const afloat = needed.has('coast');
      if (afloat) { s.fixes.coastboat = 'done'; s.deeds.boat = 1; } else { delete s.fixes.coastboat; delete s.built.coastboat; delete s.boat; }
      if (needed.has('festival')) s.festival ||= Math.max(1, s.day - 1); else s.festival = 0;
      s.met = true;
      s.following = id ? QUESTS[at].title : '';
    });
    this.g.panel.close();
    if (id) this.g.hud.toast(`${QUESTS[at].title}: follow the arrow`);
  }
}
