import { apple, fromHome } from '../core/home';
import { clock, ORDER } from './Race';
import { NIGHTS } from './campNights';
import { EVENTS } from './events';
import { season, SEASON_NAMES, type SeasonId } from '../world/Season';
import { sulks, thrives } from './seasonal';
import type { Game } from '../Game';
import { CARGO, howMany, type CargoKind } from '../cargo/CrateModels';
import { CHARACTER, TIERS } from '../people/bonds';
import { CAST, type VillagerId } from '../people/cast';
import { VIEWS, type DrivingView } from '../camera/CameraRig';
import { STATIONS } from '../audio/Music';
import { PRICE } from './IceStand';
import { atPlace, FLASK, SNACKS, SPECIALS, WANTS, type Special } from './specials';
import { SKY } from './sky';
import { WARDROBE, YOURS, type Outfit, type Tailor } from '../people/wardrobe';
import { pictureOf } from '../ui/outfitPictures';
import { KINDS, OWN, type Reception, type Station } from '../audio/Radio';
import type { Row, View, Page } from '../ui/Panel';
import { POSTCARDS } from '../story/postcards';
import { CHAPTERS, ENDING, QUESTS } from '../story/quests';
import type { Task, TaskKind } from '../story/Story';
import { Deliveries, NAMES, sameTrip } from './Deliveries';
import { giveFile, glance, pickFile, saves, type Copy } from './Saves';
import type { Part } from '../audio/Sound';
import { listed, total } from './ShoppingList';
import { COSMETICS, HOME, REMOVABLE, UPGRADES, WHEN, type Cosmetic, type Upgrade } from './garage';
import type { Choices } from './Settings';
import { FIXES } from './fixes';
import { FINDS } from './finds';
import { HIS, PAGES, STAMPS } from './stamps';
import { stampPicture } from '../ui/stampArt';
import { BONUS, BUYERS, buyerIds, EVERY, SOURCE, lineOf, LINES, SELLERS, yours, type BuyerId, type Line, type Ware, STALLS, type StallId } from './market';
import { LANDINGS, landingIds } from './CoastBoat';
import { count, cropIds, CROPS, GOODS, goodIds, isGood, yen, type CropId, type GoodId } from './goods';
import { PLACE, type PlaceId } from './places';
import { REV, State } from './State';
import { TestMenu } from './TestMenu';

/** Following this leads to the board itself. */
export const BOARD = 'The delivery board by the hall';
const SORTS: [TaskKind, string][] = [['story', 'Helping people'], ['delivery', 'Deliveries'], ['order', 'Regular orders'], ['repair', 'Things to mend'], ['day', 'Going on today'], ['other', 'Also waiting']];
const listed2 = (all: string[]) => (all.length > 1 ? `${all.slice(0, -1).join(', ')} and ${all.at(-1)}` : all[0] ?? '');
type Tab = 'quests' | 'map' | 'bag' | 'people' | 'ledger' | 'radio' | 'options';
/** How it's coming in, for beside the title. */
const RECEPTION: Record<Reception, string> = { off: 'Starts when you drive', tuning: 'Tuning in…', on: 'On air', tap: 'Tap to start', lost: 'Only static' };
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
/** One of each, for quoting a price. */
const SAMPLE: Record<Line, CargoKind> = { veg: 'tomato', fish: 'mackerel', wild: 'mushroom', rice: 'rice', tea: 'tea', lumber: 'lumber', net: 'net' };
/** Nagi's net for a truck bed isn't the sort you fish with. */
const part = (id: string) => (id === 'net' ? 'bed-net' : id);
const WARE_NOTE: Record<Ware, string> = { rice: 'New rice. Hamasaki and the mountains pay well for it.', tea: 'Second flush, straight off the hill.', lumber: 'For building. Lay it along the bed.', beam: 'The best timber, and very long. Let the tailgate down before you load.', bamboo: 'For fences, frames and posts. Light, and it bends before it breaks.', rope: 'For lashing things to other things.', net: 'For fishing, or for goals.', tiles: 'For roofs. Heavy.', tuna: 'All of it.', paint: 'Six colours to a tray.', bulbs: 'For anything that needs lighting. They break, so drive gently.', diesel: 'A second-hand boat engine. It\'s very heavy.' };
const SOLD_FROM = 16; // metres: near enough to carry in

/** What's written on every counter, board and notebook page. Pure descriptions; Panel draws them. */
const STUCK = 'On an iPhone this station can only be on or off. Any found by searching can be turned down.';

export class Menus {
  private tab: Tab = 'quests';
  /** When a job was last taken. The list closes up under your finger, and a second tap shouldn't take the next one too. */
  private took = -1e4;
  /** Options has a second page. */
  private reading: '' | 'help' | 'save' | 'home' | 'test' = '';
  private test: TestMenu;
  /** Touches of the word Options, and when the last was. Five in a row opens the testing page. */
  private taps = { n: 0, at: 0 };
  /** A copy that's been brought in, waiting for a yes. */
  private brought: (Copy & { from: string }) | null = null;
  private pasted = '';
  private saveSays = '';
  constructor(private g: Game) { this.test = new TestMenu(g, () => { this.reading = ''; }); }

  private get s() { return this.g.state.s; }
  private get purse() { return yen(this.s.money); }
  private off(id: VillagerId, cost: number) {
    const cut = this.g.friends.tier(id) < 3 ? 0 : id === 'daigo' ? 0.15 : id === 'hayashi' ? 0.1 : 0;
    return Math.round((cost * (1 - cut)) / 10) * 10;
  }
  private buy(cost: number, then: () => void) { if (this.g.state.pay(cost)) { then(); this.g.sound.coin(); } }
  private earn(n: number) { this.s.money += n; this.g.sound.coin(); }

  // ---- deliveries ----

  /** What nobody has asked you about in person. Anything personal, people keep for when they see you. */
  board = (): View => {
    const d = this.g.deliveries, kinds = { standing: 'Wanted', parcel: 'Parcel', personal: 'Request' };
    // Anything going where you have to go yourself is worth seeing first
    const seeking = this.g.list.seeking, way = (j: { from?: PlaceId; to: PlaceId }) => { const q = j.from && !seeking.some((k) => sameTrip(k.place, j.from!)) ? seeking.filter((k) => sameTrip(k.place, j.to)).flatMap((k) => k.need) : []; return q.length ? `\nOn your way to buy ${listed(total([q]))}.` : ''; };
    const offers: Row[] = this.s.board.filter((j) => j.kind !== 'personal').sort((a, b) => +!!way(b) - +!!way(a)).map((j) => {
      const tip = j.tip ? j.tip.by <= this.s.day ? `, plus ${yen(j.tip.yen)} if it's there today` : `, plus ${yen(j.tip.yen)} within ${j.tip.by - this.s.day} days` : '';
      const from = j.from ? ` from ${PLACE[j.from].name}` : ' that you\'ve grown, caught or picked, and boxed up'
      return {
        title: j.title, stamp: j.kind === 'personal' ? '願' : j.kind === 'parcel' ? '荷' : '商', detail: `${j.note}\n${cap(Deliveries.needs(j))}${from}, to ${PLACE[j.to].name}.\n${kinds[j.kind]}: ${yen(j.reward)}${tip}.${way(j)}`,
        buttons: [{ label: 'Take it', off: d.full || this.took > performance.now() - 900, act: () => { this.took = performance.now(); setTimeout(() => this.g.panel.refresh(), 950); d.accept(j.id); this.g.follow(j.title); this.g.sound.paper(); } }],
      };
    });
    return {
      title: 'Delivery board', aside: `${this.s.jobs.length} of 4 in hand`,
      rows: [{ title: 'Pinned up today', head: true }, ...(offers.length ? offers : [{ title: 'All done for today', detail: 'New notes go up every morning.', quiet: true }]), ...this.inHand(), ...this.wanted(), { title: 'Coming up', head: true }, ...this.days()],
    };
  };
  /** Work that needs doing somewhere, with nobody in particular to ask. */
  private wanted(): Row[] {
    const { works } = this.g, open = FIXES.filter((f) => !f.who && f.kind !== 'project' && works.status(f) === undefined), day = this.s.day;
    if (!open.length) return [];
    const some = [...new Set([open[day % open.length], open[(day * 3 + 1) % open.length]])];
    return [{ title: 'Handy with a hammer?', head: true }, ...some.map((f) => ({
      title: f.title, stamp: '直', detail: `${cap(f.where)} could use somebody with a truck. ${works.terms(f)}`,
      buttons: [{ label: 'Take it on', act: () => { this.g.takeOn(f); this.g.follow(f.title); } }],
    }))];
  }
  private inHand(): Row[] {
    const d = this.g.deliveries;
    if (!this.s.jobs.length) return [];
    return [{ title: 'Yours', head: true }, ...this.s.jobs.map((j) => ({
      title: j.title, detail: `${cap(Deliveries.needs(j))}${j.from ? ` from ${PLACE[j.from].name}` : ''}, to ${PLACE[j.to].name}.${j.who ? ` Then find ${NAMES[j.who]}.` : ''}\n${yen(j.reward)}.`,
      buttons: [{ label: 'Hand back', act: () => d.handBack(j.id) }],
    }))];
  }

  // ---- buying and selling ----

  /** Loose goods and nearby boxes that this counter takes, and how badly they're wanted. */
  private selling(b: BuyerId): Row[] {
    const { market } = this.g, at = PLACE[BUYERS[b].place].drop, rows: Row[] = [];
    const sold = (l: Line, boxes: number, price: number) => { market.sold(b, l, boxes); this.earn(price); if (this.s.following === market.name(b, l)) this.g.follow(''); };
    for (const i of yours(this.g.cargo.items, this.g.cargo.held, at, SOLD_FROM, (k) => !!market.box(b, k))) {
      const l = lineOf(i.kind)!, price = market.box(b, i.kind), due = market.order(b, l);
      rows.push({ title: cap(this.g.cargo.label(i)), item: i.kind, detail: due ? `For the regular order. ${due.left} to go` : 'Outside, ready to hand over', buttons: [{ label: `Sell ${yen(price)}`, act: () => {
        this.g.cargo.remove(i); sold(l, 1, price);
        if (due && market.filled(b, l)) this.g.orderFilled(b);
      } }] });
    }
    for (const id of goodIds) {
      const n = this.g.state.has(id), price = n ? market.loose(b, id, n) : 0;
      if (price) rows.push({ title: cap(count(n, id)), detail: `Loose, from your bag. About ${yen(price / n)} each`, item: id, buttons: [{ label: `Sell ${yen(price)}`, act: () => { if (this.g.state.take(id, n)) sold(GOODS[id].group, n / (GOODS[id].box ?? 6), price); } }] });
    }
    const wants = market.lines(b).map((l) => { const due = market.order(b, l); return { title: cap(LINES[l]), quiet: market.level(b, l) > 0.75, right: `about ${yen(market.box(b, SAMPLE[l]))} a box`, detail: `On their shelves: ${market.mood(b, l)}.${due ? ` Your regular order: ${due.left} ${due.left > 1 ? 'boxes' : 'box'}, a little extra for each.` : ''}` }; });
    return [{ title: 'Yours to sell', head: true }, ...(rows.length ? rows : [{ title: 'Nothing with you that they would take', quiet: true, detail: 'Bring boxes on the truck, or carry it loose in your bag.' }]), { title: 'What they buy', head: true }, ...wants];
  }
  private cost(s: (typeof SELLERS)[number]) { const at = (s.ware === 'lumber' && s.place === 'sawmill' && this.g.timberHalf) || (s.ware === 'tea' && this.g.teaHalf) ? s.price / 2 : s.price; return s.who ? this.off(s.who, at) : at; }
  /** One press for the lot, and another for what the later rounds of anything will take. */
  private lot(place: PlaceId): Row[] {
    const row = (list: { ware: Ware; n: number }[], title: string, why: string): Row[] => {
      const sum = list.reduce((n, q) => n + q.n * this.cost(SELLERS.find((s) => s.place === place && s.ware === q.ware)!), 0);
      return [{ title, detail: `${cap(list.map((q) => howMany(q.ware, q.n)).join(', '))}, ${why}`, buttons: [{ label: `Buy ${yen(sum)}`, off: this.s.money < sum, act: () => this.buy(sum, () => { for (const q of list) for (let i = 0; i < q.n; i++) this.g.setOut(q.ware, place); }) }] }];
    };
    const now = this.g.list.sold(place), later = this.g.list.sold(place, 'later');
    return [...(now.reduce((n, q) => n + q.n, 0) > 1 ? row(now, 'Everything on your list', 'for every job you\'ve taken.') : []), ...(later.length ? row(later, 'And for later on', 'for the rounds after this one. It saves a trip.') : [])];
  }
  private at: PlaceId | null = null;
  /** Walking away from a counter that has something else you need. */
  leaving() {
    const left = this.at ? this.g.list.sold(this.at) : []; this.at = null;
    if (left.length) this.g.hud.toast(`Still on your list, and sold here: ${listed(left.map((q) => ({ of: q.ware, n: q.n })))}`);
  }
  /** Boxes to buy, for building with or selling on. */
  private buying(place: PlaceId): Row[] {
    const list = SELLERS.filter((s) => s.place === place);
    if (!list.length) return [];
    this.at = place;
    const now = this.g.list.sold(place), later = this.g.list.sold(place, 'later');
    return [{ title: 'By the box, set down outside for you', head: true }, ...this.lot(place), ...list.map((s) => {
      const price = this.cost(s), needed = now.find((q) => q.ware === s.ware), soon = later.find((q) => q.ware === s.ware);
      return { title: s.ware === 'tea' && this.g.teaName ? `“${this.g.teaName}”, this year's tea` : cap(CARGO[s.ware].label), item: s.ware, detail: `${WARE_NOTE[s.ware]}${needed ? ` You still need ${howMany(s.ware, needed.n)}: ${needed.for.join(', ')}.` : ''}${soon ? ` ${needed ? 'And l' : 'L'}ater, ${howMany(s.ware, soon.n)}: ${soon.for.join(', ')}.` : ''}`, buttons: [{ label: `Buy ${yen(price)}`, off: this.s.money < price, act: () => this.buy(price, () => this.g.setOut(s.ware, place)) }] };
    })];
  }
  /** The bell on the coast boat. */
  boat = (): View => {
    const { boat, driving } = this.g, ready = boat.loaded;
    return {
      title: 'The Shiomi-maru', aside: `At ${LANDINGS[boat.at].name}`,
      rows: [
        ...landingIds.filter((id) => id !== boat.at).map((id) => ({ title: LANDINGS[id].name, detail: ready ? `${LANDINGS[id].says}.` : 'Drive the truck aboard first, and stop in the middle.', buttons: [{ label: 'Cast off', off: !ready, act: () => this.g.castOff(id) }] })),
        ...(driving ? [{ title: 'Stretch your legs', detail: 'She won\'t leave without you.', buttons: [{ label: 'Get out', act: () => { this.g.panel.close(); this.g.exitTruck(); } }] }] : []),
      ],
    };
  };
  /** Buying on one page and selling on another, so that neither can be mistaken for the other. */
  private counter(buy: Row[], sell: Row[]): Page[] {
    const mine = sell.filter((r) => r.buttons).length;
    return [...(buy.length ? [{ label: 'Buy', tone: 'buy' as const, rows: buy }] : []), ...(sell.length ? [{ label: 'Sell', count: mine, tone: 'sell' as const, rows: sell }] : [])];
  }
  /** Any counter where things change hands. */
  trade = (place: PlaceId) => (): View => {
    const b = buyerIds.find((k) => BUYERS[k].place === place && this.g.market.open(k));
    return { title: b ? BUYERS[b].title : cap(PLACE[place].name), aside: this.purse, pages: this.counter([...this.hot(place), ...this.special(place), ...this.refill(place), ...this.buying(place), ...this.clothing(place)], b ? this.selling(b) : []), empty: 'Closed.' };
  };

  /** The one thing that's only made here, and whatever it's still waiting for. */
  private special(place: PlaceId): Row[] {
    const q = atPlace(place), { only } = this.g;
    if (!q || (q.id === 'hotshelf' && only.has(q))) return [];
    const have = only.has(q), left = only.left(q), cost = this.price(q);
    return [{ title: 'Only made here', head: true },
      { title: q.name, item: part(q.id), detail: `${q.note}.${have || left.length === q.wants.length ? '' : left.length ? ' Half of it\'s here already.' : ' Everything\'s here.'}`,
        ...(have ? { stamp: '済' } : { right: cost ? yen(cost) : undefined, buttons: [left.length ? { label: only.asked(q) ? 'In your notebook' : 'Find what they need', off: only.asked(q), act: () => { only.ask(q); this.g.follow(q.name); this.g.sound.paper(); this.g.sendAlong(true); } } : { label: q.verb, off: this.s.money < cost, act: () => { if (only.make(q, cost) && cost) this.g.sound.coin(); } }] }) },
      ...(have ? [] : q.wants.map((w): Row => {
        const need = left.includes(w), near = need && only.find(q, w.of);
        return { title: `${need ? 'Wanted: ' : ''}${need ? WANTS[w.of].box.toLowerCase() : WANTS[w.of].box}`, item: WANTS[w.of].item, quiet: !need, detail: need ? `${w.why}\n${WANTS[w.of].from}.` : 'Handed over', buttons: need ? [{ label: 'Hand it over', off: !near, act: () => { if (only.hand(q, w.of)) this.g.sound.thud(1.1); } }] : [] };
      })),
    ];
  }
  private price(q: Special) { return q.who ? this.off(q.who, q.cost) : q.cost; }
  private refill(place: PlaceId): Row[] {
    const { only } = this.g;
    return place !== 'teahouse' || !only.has('flask') ? [] : [{ title: 'Your flask', item: 'flask', detail: `${only.cups} of ${FLASK.cups} cups left`, buttons: [{ label: `Fill it, ${yen(FLASK.fill)}`, off: only.cups >= FLASK.cups || this.s.money < FLASK.fill, act: () => { if (only.fill()) this.g.sound.coin(); } }] }];
  }
  private hot(place: PlaceId): Row[] {
    if (place !== 'konbini' || !this.g.only.has('hotshelf')) return [];
    return [{ title: 'The hot shelf', head: true }, ...SNACKS.map((f): Row => ({ title: f.name, item: f.id, detail: f.id === 'riceball' ? 'Your rice, and your fish, more or less' : f.id === 'bun' ? 'Out of the steamer' : 'Two minutes old', buttons: [{ label: `Have one, ${yen(f.price)}`, off: this.s.money < f.price, act: () => this.buy(f.price, () => this.g.haveHot(f.says)) }] }))];
  }
  /** Everything there's only one place for, and how far off having it you are. */
  worthTheDrive = (): View => {
    const { g } = this, { only } = g, row = (q: Special): Row => {
      const left = only.left(q), on = this.s.following === q.name;
      return { title: q.name, item: part(q.id), on, detail: `${cap(PLACE[q.place].name)}. ${only.has(q) ? `${q.note}.` : `${q.maker} still needs ${left.length ? left.map((w) => WANTS[w.of].box.toLowerCase()).join(' and ') : 'nothing. It\'s ready'}.`}`,
        ...(only.has(q) ? { stamp: '済' } : { buttons: [{ label: on ? 'Stop following' : 'Follow', act: () => { only.ask(q); g.follow(on ? '' : q.name); g.sound.paper(); if (!on) g.sendAlong(true); } }] }) };
    };
    const mine = SPECIALS.filter((q) => only.has(q)), rest = SPECIALS.filter((q) => !only.has(q)), sky = this.s.sky ?? [];
    return { title: 'Worth the drive', aside: `${mine.length} of ${SPECIALS.length}`, rows: [
      ...(rest.length ? [{ title: 'Only made in one place', head: true }, ...rest.map(row)] : []), ...(mine.length ? [{ title: 'Yours', head: true }, ...mine.map(row)] : []),
      ...(only.has('glass') ? [{ title: `Seen through the telescope: ${sky.length} of ${SKY.length}`, head: true }, ...SKY.map((q): Row => (sky.includes(q.id) ? { title: q.name, detail: q.says[0] } : { title: 'Something else', quiet: true, detail: q.when === 'any' ? 'Up at any time of year' : `Up in the ${q.when}` }))] : []),
    ] };
  };
  /** Your own table at the roadside station, or your shelf in Okuyama. */
  stall = (at: StallId = 'station') => (): View => {
    const { market, cargo } = this.g, own = market.own(at), { title, room } = STALLS[at], up = at === 'upstore', full = own.boxes.length >= room, shelf = this.s.shelf;
    const sells = (k: CargoKind) => !!lineOf(k) && lineOf(k) !== 'lumber' && lineOf(k) !== 'net', price = (k: CargoKind) => `${yen(market.stallPrice(k, at))}${up && lineOf(k) === market.asked ? ', and somebody has asked for it' : ''}`;
    const near = yours(cargo.items, cargo.held, PLACE[at].drop, SOLD_FROM, sells);
    // Enough loose in the bag to make up a box of it
    const loose = goodIds.filter((g) => GOODS[g].box && sells(g as CargoKind) && (this.s.bag[g] ?? 0) >= GOODS[g].box!);
    const collect = () => { this.earn(own.cash); own.cash = 0; if (up && shelf) shelf.gone = []; };
    return {
      title, aside: `${own.boxes.length} of ${room}`,
      rows: [
        ...(own.cash ? [{ title: 'In the honesty box', detail: up ? this.uphill() : 'Everybody has paid. Somebody left a sweet, too.', buttons: [{ label: `Take ${yen(own.cash)}`, act: collect }] }] : []),
        ...(up ? [{ title: `Asked for: ${LINES[market.asked]}`, detail: 'It\'s written on the slate by the door. It sells first, and for a third more.' }] : []),
        ...(near.length || loose.length ? [{ title: 'Set out', head: true }] : []),
        ...near.map((i) => ({ title: cap(cargo.label(i)), item: i.kind, detail: `Sells for ${price(i.kind)}`, buttons: [{ label: 'Set out', off: full, act: () => { own.boxes.push(i.kind); cargo.remove(i); this.g.sound.step(true); } }] })),
        ...loose.map((g) => ({ title: `${GOODS[g].box} ${GOODS[g].many}, from your bag`, item: g, detail: `Sells for ${price(g as CargoKind)}`, buttons: [{ label: 'Set out', off: full, act: () => { if (!this.g.state.take(g, GOODS[g].box!)) return; own.boxes.push(g as CargoKind); this.g.sound.rustle(); } }] })),
        ...(own.boxes.length ? [{ title: up ? 'On the shelf' : 'On the table', head: true }, ...own.boxes.map((k, n) => ({ title: cap(CARGO[k].label), detail: price(k), buttons: [{ label: 'Take back', off: !this.g.canPack, act: () => { own.boxes.splice(n, 1); this.g.pack(k); } }] }))] : []),
      ],
      empty: 'A table, some shade and an honesty box. Bring anything you\'ve boxed up, set it out, and come back later for the money. A box sells every couple of hours.',
    };
  };
  /** The note in the honesty box. Whoever keeps the store has never been seen, but has opinions. */
  private uphill() {
    const { gone, sold } = this.s.shelf!, first = gone[0] && lineOf(gone[0]), what = gone[0] && isGood(gone[0]) ? GOODS[gone[0]].many : 'rice';
    if (sold >= 9 && sold - gone.length < 9) return 'There\'s a note: "Mrs. Arai used to go down to the valley every Thursday for her shopping. Now she gets it here. Okuyama"';
    if (sold >= 30 && sold - gone.length < 30) return 'There\'s a note: "People have started writing down what they\'d like. Somebody\'s asked for squid, if you can get any. Okuyama"';
    if (first === 'fish') return `There's a note: "The ${what} went in eleven minutes. If you can get any more, please bring it. Okuyama"`;
    if (first === 'wild') return `There's a note: "Everybody liked the ${what}. Mrs. Arai wants to know where you found it. Okuyama"`;
    if (first === 'veg') return `There's a note: "The ${what} sold first. We can't grow much up here. Okuyama"`;
    return 'There\'s a note: "Everything sold. The roof\'s still dry. Thank you. Okuyama"';
  }

  private seedRows(from: VillagerId): Row[] {
    return cropIds.map((c) => {
      const cost = this.off(from, CROPS[c].seed), have = this.s.seeds[c] ?? 0;
      return {
        title: cap(GOODS[c].name) + ' seeds', item: `seed-${c}`, detail: `${CROPS[c].days} days, ${CROPS[c].yield} to a bed.${thrives(c, season.id) ? ' In season: one more.' : sulks(c, season.id) ? ' Slow in the cold, but scarce.' : ''}${have ? ` You have ${have}.` : ''}`,
        buttons: [1, 5].map((n) => ({ label: `${n} for ${yen(cost * n)}`, off: this.s.money < cost * n, act: () => this.buy(cost * n, () => { this.s.seeds[c] = (this.s.seeds[c] ?? 0) + n; }) })),
      };
    });
  }

  shop = (): View => {
    const rods = [{ name: 'A better rod', note: 'More time to pull, and bigger fish', cost: 1300 }][this.s.rod];
    return {
      title: 'Minato Shop', aside: this.purse,
      pages: this.counter([
        { title: 'Seeds', head: true }, ...this.seedRows('hayashi'),
        ...(rods ? [{ title: 'Fishing', head: true }, { title: rods.name, detail: rods.note, buttons: [{ label: `Buy ${yen(this.off('hayashi', rods.cost))}`, off: this.s.money < this.off('hayashi', rods.cost), act: () => this.buy(this.off('hayashi', rods.cost), () => { this.s.rod++; }) }] }] : []),
        { title: 'For the house', head: true }, ...this.fittings(HOME, this.s.home, 'hayashi', () => this.g.applyHome()), ...this.clothing('shop', 'hayashi'),
      ], this.selling('shop')),
    };
  };
  seeds = (): View => ({ title: "Tomoe's seeds", aside: this.purse, pages: this.counter([{ title: 'Seeds', head: true }, ...this.seedRows('tomoe'), ...this.clothing('farm', 'tomoe'), ...this.buying('farm')], []) });

  private fittings(list: Upgrade[], owned: string[], from: VillagerId, apply: () => void): Row[] {
    return list.map((u) => {
      const cost = this.off(from, u.cost), have = owned.includes(u.id);
      return { title: u.name, item: u.id, detail: u.note, buttons: [{ label: have ? 'Fitted' : `Buy ${yen(cost)}`, off: have || this.s.money < cost, act: () => this.buy(cost, () => { owned.push(u.id); apply(); }) }] };
    });
  }

  /** What Iwata has written on the back of an envelope. */
  earth = (): View => {
    const run = this.g.earthRun, on = run.current;
    return {
      title: "Iwata's earth yard",
      rows: [
        { title: 'The earth is free', head: true, detail: 'You\'re paid for getting it there.' },
        ...(on ? [{ title: on.title, stamp: '土', detail: `A bed of earth to ${PLACE[on.to].name}. Stop beside the digger to fill up, as often as you need.`, buttons: [{ label: 'Give it up', act: () => this.g.dropEarth() }] }] : []),
        ...run.orders.filter((o) => o.i !== on?.i).map((o): Row => ({
          title: o.title, quiet: o.done, detail: `${o.note}\nTo ${PLACE[o.to].name}. ${yen(o.pay)} for a full bed.`,
          buttons: [{ label: o.done ? 'Done' : 'Take it', off: o.done || !!on || !run.open || !run.fitted, act: () => this.g.takeEarth(o.i) }],
        })),
        ...(run.fitted ? [] : [{ title: 'Not with that bed', detail: 'It would take you all day with a shovel. Daigo fits a tipping bed at the garage in Minato.' }]),
        ...(run.open ? [] : [{ title: 'Finished for the day', detail: 'The digger starts up again at seven in the morning.' }]),
      ],
    };
  };

  /** The slate by the ice house door. */
  ice = (): View => {
    const run = this.g.iceRun, on = run.current;
    return {
      title: 'The ice house', aside: 'You\'re paid for what gets there',
      rows: [
        ...(on ? [{ title: on.title, stamp: '氷', detail: `${howMany('ice', on.n).replace(/^./, (c) => c.toUpperCase())}, out by the door. Trees, tunnels, cloud and cool hours all help.`, buttons: [{ label: 'Put it back', act: () => this.g.returnIce() }] }] : []),
        ...run.orders.filter((o) => o.i !== on?.i).map((o): Row => ({
          title: o.title, quiet: o.done, detail: `${o.note}\n${cap(howMany('ice', o.n))} to ${PLACE[o.to].name}. ${yen(o.pay)} if none of it melts.`,
          buttons: [{ label: o.done ? 'Done' : 'Take it', off: o.done || !!on || !run.open, act: () => this.g.takeIce(o.i) }],
        })),
        ...(run.open ? [] : [{ title: 'Shut for the day', detail: 'New orders go up on the slate at six in the morning.' }]),
      ],
    };
  };

  shavedIce = (): View => {
    const { stand } = this.g, free = stand.treat, { log } = stand;
    return {
      title: 'Shaved ice', aside: this.purse,
      rows: [
        ...(free ? [{ title: 'On the house', stamp: '氷', detail: '"Don\'t be silly, it\'s your ice. Which one would you like?"' }] : []),
        ...stand.flavours.map((f): Row => ({ title: f.name, item: `ice-${f.id}`, detail: f.note, stamp: log.tried.includes(f.id) ? '済' : undefined, buttons: [{ label: free ? 'Have it' : `Have it, ${yen(PRICE)}`, off: !free && this.s.money < PRICE, act: () => this.g.haveIce(f) }] })),
        { title: stand.flavours.length > 4 ? 'There\'s a bench round the back, facing the sea.' : 'Natsue says there\'s one more, once you\'ve tried all four.', quiet: true },
      ],
    };
  };

  /** What she has got on, and what has been left on Daigo's shelf. */
  private onTruck(): Row[] {
    const { s } = this, all = [...UPGRADES, ...SPECIALS], mine = REMOVABLE.filter((id) => s.upgrades.includes(id));
    if (!mine.length) return [{ title: 'Nothing that comes off', quiet: true, detail: 'The truck is just as he left it. Anything you\'ve fitted can come off again here, and go back on, for nothing.' }];
    return mine.map((id): Row => {
      const { name, note } = all.find((u) => u.id === id)!, on = this.g.state.fits(id), why = this.g.stuck(id), when = WHEN[id];
      return { title: name, item: part(id), on, quiet: !on, detail: !on ? 'On Daigo\'s shelf' : why ?? (when && !season.is(when as SeasonId) ? `Goes on by itself in ${when}` : note), buttons: [{ label: on ? 'Take off' : 'Put on', off: !!why, act: () => { s.off = on ? [...(s.off ?? []), id] : (s.off ?? []).filter((o) => o !== id); this.g.applyTruck(); this.g.refitted(); } }] };
    });
  }
  garage = (): View => {
    const extra = (c: Cosmetic): Row => {
      const owned = this.s.owned.includes(c.id), on = this.s.worn.includes(c.id), cost = this.off('daigo', c.cost ?? 0);
      const wear = () => {
        const sameSlot = COSMETICS.filter((o) => o.slot === c.slot && c.slot !== 'extra').map((o) => o.id);
        this.s.worn = on ? (c.slot === 'paint' ? this.s.worn : this.s.worn.filter((w) => w !== c.id)) : [...this.s.worn.filter((w) => !sameSlot.includes(w)), c.id];
        this.g.applyTruck();
      };
      return {
        title: c.name, item: c.id, quiet: !owned && !!c.from, detail: c.id === 'rack' && this.g.state.fits('camp') ? 'The camping rack is in the way of this one' : owned || !c.from ? c.note : `You can get this from ${c.from}`,
        buttons: owned ? [{ label: on ? (c.slot === 'paint' ? 'On' : 'Take off') : 'Put on', off: on && c.slot === 'paint', act: wear }]
          : c.from ? [] : [{ label: `Buy ${yen(cost)}`, off: this.s.money < cost, act: () => this.buy(cost, () => { this.s.owned.push(c.id); wear(); }) }],
      };
    };
    return {
      title: 'Daigo Motors', aside: this.purse,
      pages: [
        { label: 'Parts', tone: 'buy', rows: [...this.fittings(UPGRADES, this.s.upgrades, 'daigo', () => this.g.applyTruck()), { title: 'Not made here', head: true },
          ...SPECIALS.filter((q) => ['boards', 'net', 'winter', 'spots'].includes(q.id)).map((q): Row => ({ title: q.name, item: part(q.id), quiet: !this.g.only.has(q), detail: this.g.only.has(q) ? q.note : `Ask ${q.maker}, at ${PLACE[q.place].name}`, stamp: this.g.only.has(q) ? '済' : undefined }))] },
        { label: 'Fitted', picture: () => this.g.truckPicture.draw(), rows: this.onTruck() },
        { label: 'Paint', tone: 'buy', picture: () => this.g.truckPicture.draw(), rows: COSMETICS.filter((c) => c.slot === 'paint').map(extra) },
        { label: 'Extras', tone: 'buy', picture: () => this.g.truckPicture.draw(), rows: COSMETICS.filter((c) => c.slot !== 'paint').map(extra) },
        { label: 'To wear', tone: 'buy', rows: this.clothing('garage', 'daigo') },
      ],
    };
  };

  // ---- clothes ----

  private get clothes() { return (this.s.clothes ??= { owned: [...YOURS], on: 'today' }); }
  private has(o: Outfit) { return !o.at || this.clothes.owned.includes(o.id); }
  private outfit(o: Outfit, from?: VillagerId): Row {
    const { clothes } = this, put = (id: string) => this.g.dress(id), now = o.wears.find((w) => w.id === clothes.on), have = this.has(o), cost = from ? this.off(from, o.cost ?? 0) : o.cost ?? 0;
    const row = { title: o.name, detail: o.note, face: pictureOf((now ?? o.wears[0]).id, o.name), on: !!now };
    if (have && o.wears.length > 1) return { ...row, pick: o.wears.map((w) => ({ label: w.name, on: w === now, act: () => put(w.id) })) };
    return { ...row, buttons: [have ? { label: now ? 'Wearing it' : 'Put it on', off: !!now, act: () => put(o.wears[0].id) }
      : { label: `Buy ${yen(cost)}`, off: this.s.money < cost, act: () => this.buy(cost, () => { clothes.owned.push(o.id); put(o.wears[0].id); this.g.applyHome(); }) }] };
  }
  /** What a shop has on its rail. */
  private clothing(at: PlaceId, from?: VillagerId): Row[] {
    const list = WARDROBE.filter((o) => o.at === (at as Tailor));
    return list.length ? [{ title: 'To wear', head: true }, ...list.map((o) => this.outfit(o, from))] : [];
  }
  wardrobe = (): View => {
    const mine = WARDROBE.filter((o) => this.has(o)), rest = WARDROBE.filter((o) => !this.has(o));
    return { title: 'Wardrobe', aside: `${mine.length} of ${WARDROBE.length}`, rows: [...mine.map((o) => this.outfit(o)), ...(rest.length ? [{ title: 'Room on the rail for', head: true }, ...rest.map((o) => ({ title: o.name, quiet: true, face: pictureOf(o.wears[0].id, o.name), detail: `Sold at ${o.where}` }))] : [])] };
  };

  // ---- home ----

  store = (): View => {
    const { state } = this.g, s = this.s, move = (id: GoodId, n: number) => { s.bag[id] = state.has(id) - n; s.store[id] = (s.store[id] ?? 0) + n; };
    const held = State.total(s.store), rows: Row[] = [];
    for (const id of goodIds) {
      const bag = state.has(id), kept = s.store[id] ?? 0, box = GOODS[id].box ?? 0;
      if (!bag && !kept) continue;
      rows.push({
        title: cap(GOODS[id].many), item: id, detail: `${bag} in your bag, ${kept} on the shelf${box ? `, ${box} fill a box` : ''}`,
        buttons: [
          { label: 'Put away', off: !bag || held >= state.storeRoom, act: () => move(id, Math.min(bag, state.storeRoom - held)) },
          { label: 'Take', off: !kept || State.total(s.bag) >= state.bagRoom, act: () => move(id, -Math.min(kept, state.bagRoom - State.total(s.bag))) },
          ...(box ? [{ label: 'Box up', off: bag + kept < box || !this.g.canPack, act: () => { const k = Math.min(kept, box); s.store[id] = kept - k; s.bag[id] = bag - (box - k); this.g.pack(id); } }] : []),
        ],
      });
    }
    return { title: 'Storage', aside: `${held} of ${state.storeRoom}`, rows, empty: 'Empty shelves. Things you pick, grow or catch can go here.' };
  };

  gift = (id: VillagerId) => (): View => ({
    title: `For ${NAMES[id]}`,
    rows: goodIds.filter((g) => this.g.state.has(g)).map((g) => ({ title: cap(GOODS[g].name), item: g, detail: `You have ${this.g.state.has(g)}`, buttons: [{ label: 'Give', act: () => this.g.give(id, g) }] })),
    empty: 'Your bag is empty.',
  });

  // ---- the notebook ----

  open(tab: Tab = 'quests') { this.tab = tab; this.reading = ''; this.sure = false; this.brought = null; this.pasted = this.saveSays = ''; if (tab === 'map') this.g.mapView.home(); this.g.panel.show(this.notebook, true); }

  /** Opened from the title, where there isn't a game going on to do anything to. */
  front = false;
  private notebook = (): View => {
    const tabs = ([['quests', 'Notes'], ['map', 'Map'], ['bag', 'Bag'], ['people', 'People'], ['ledger', 'Ledger'], ['radio', 'Radio'], ['options', 'Options']] as [Tab, string][]).map(([id, label]) => ({ label, icon: id, on: this.tab === id, go: () => { this.tab = id; this.reading = ''; this.sure = false; if (id === 'map') this.g.mapView.home(); } }));
    if (this.reading === 'test' && saves.testing) return this.test.view(); // has a row of its own
    return { tabs: this.front ? undefined : tabs, ...(this.reading === 'help' ? this.help() : this.reading === 'home' ? this.homeScreen() : this.reading === 'save' ? this.saving() : this.reading === 'test' ? this.test.view() : this[this.tab]()) };
  };

  private bag(): View {
    const s = this.s, rows: Row[] = goodIds.filter((id) => this.g.state.has(id)).map((id) => {
      const n = this.g.state.has(id), box = GOODS[id].box;
      return { title: cap(count(n, id)), item: id, detail: box ? n >= box ? 'Enough to fill a box' : `${box - n} more to fill a box` : 'Worth keeping, or giving', buttons: box ? [{ label: 'Box up', off: n < box || !this.g.canPack, act: () => { this.g.state.take(id, box); this.g.pack(id); } }] : [] };
    });
    if (s.flask) rows.push({ title: 'Flask of mountain tea', item: 'flask', detail: s.flask.cups ? `${s.flask.cups} of ${FLASK.cups} cups left. Pour one for somebody when you stop to talk` : 'Empty. Kiyo fills it, up at the tea hills' });
    const seeds = cropIds.filter((c: CropId) => s.seeds[c]);
    if (seeds.length) rows.push({ title: 'Seeds', head: true }, ...seeds.map((c) => ({ title: `${cap(GOODS[c].name)} seeds`, item: `seed-${c}`, detail: `${s.seeds[c]}` })));
    return { title: 'Your bag', aside: `${State.total(s.bag)} of ${this.g.state.bagRoom} · ${this.purse}`, rows, empty: 'Nothing in it yet. The hedgerows are a good place to start.' };
  }
  /** A row of buttons for one setting. */
  private choose<K extends keyof Choices>(key: K, title: string, from: [Choices[K], string][], detail?: string): Row {
    const { settings } = this.g;
    return { title, detail, pick: from.map(([value, label]) => ({ label, on: settings.now[key] === value, act: () => settings.set(key, value) })) };
  }
  private volume(key: 'sound' | Part, title: string, detail?: string): Row {
    const { settings, sound, radio } = this.g;
    // A station that's playing speaks for itself
    return { title, detail, slide: { value: settings.now[key], set: (v) => settings.set(key, v), done: () => { if (!(key === 'music' && radio.reception === 'on')) sound.sample(key === 'sound' ? 'all' : key); } } };
  }
  /** What you've said you'll do, where to find more, and what's behind you. The arrow only follows something if you ask it to. */
  private quests(): View {
    this.g.hud.read();
    return { title: 'Notebook', aside: `Day ${this.s.day} · ${this.purse}`, pages: [{ label: 'To do', rows: this.todo() }, { label: 'Find work', rows: this.findWork() }, { label: 'Done', rows: this.behind() }] };
  }
  private follows(title: string) { const on = this.s.following === title; return { on, flip: () => { this.g.follow(on ? '' : title); this.g.sound.paper(); } }; }
  private task(t: Task): Row {
    const { g } = this, { works } = g, { on, flip } = this.follows(t.title), job = this.s.jobs.find((j) => j.title === t.title), fix = works.agreed.find((f) => f.title === t.title), far = g.away(t);
    return {
      title: t.title, on, go: flip,
      detail: `${cap(t.detail)}.${Number.isNaN(far) ? '' : far < 6 ? ' Right here.' : ` ${far > 950 ? `${(far / 1000).toFixed(1)} km` : `${Math.round(far / 5) * 5} m`} away.`}${job ? ` Pays ${yen(job.reward)}.` : fix && !works.stage(fix).cost ? ` Pays ${yen(works.pay(fix))}, materials included.` : ''}`,
      buttons: [{ label: on ? 'Stop following' : 'Follow', act: flip }, ...(job ? [{ label: 'Hand back', act: () => g.deliveries.handBack(job.id) }] : fix ? [{ label: 'Not now', act: () => works.leave(fix) }] : [])],
    };
  }
  /** What the arrow is on comes first, and the rest by what sort of work it is. */
  private todo(): Row[] {
    const all = this.g.tasks(), on = this.g.tracked(all), rest = all.filter((t) => t !== on && !(t.lead && t.kind === 'story')), leads = all.filter((t) => t !== on && t.lead && t.kind === 'story');
    const rows: Row[] = on ? [{ title: 'Following now', head: true }, this.task(on)] : [];
    for (const [kind, title] of SORTS) { const some = rest.filter((t) => t.kind === kind); if (some.length) rows.push({ title, head: true }, ...some.map((t) => this.task(t))); }
    const find = () => this.g.panel.turn(1);
    const news = (this.s.news ?? []).filter((n) => n.day === this.s.day).reverse();
    if (news.length) rows.push({ title: 'Today so far', head: true }, ...news.map((n): Row => ({ title: n.text, stamp: n.stamp || undefined, small: true })));
    rows.push({ title: rows.length ? 'Looking for more?' : 'Nothing on at the moment', head: true }, {
      title: leads.length ? `${leads.length === 1 ? 'Somebody has' : 'Some people have'} something to ask you` : 'There\'s always something that needs moving', go: find,
      detail: leads.length ? `${listed2(leads.map((t) => t.detail.replace(/^Talk to /, '')))}. The next page has other kinds of work too.` : this.g.story.isDone('board') ? 'The next page has every kind of work there is.' : 'More kinds of work turn up after your first delivery or two.', buttons: [{ label: 'Find work', act: find }],
    });
    rows.push({ title: 'On screen', head: true }, this.choose('notes', 'Notes', [['one', 'What I follow'], ['all', 'All'], ['none', 'None']]));
    return rows;
  }
  /** Every kind of work there is, how it goes, and what there is of it today. New kinds turn up once the first delivery is behind you. */
  private findWork(): Row[] {
    const { g } = this, { works, market, town, story, friends } = g, { s } = this, leads = g.tasks().filter((t) => t.lead && t.kind === 'story');
    const rows: Row[] = [{ title: 'Bringing Minato back', head: true }, { title: `${town.people} people live here now`, detail: town.mood, bar: town.along }];
    const follow = (title: string, detail: string): Row => { const { on, flip } = this.follows(title); return { title, detail, on, go: flip, buttons: [{ label: on ? 'Stop following' : 'Follow', act: flip }] }; };

    rows.push({ title: 'People with something to ask', head: true, detail: 'A red mark over somebody\'s head is part of the story. A white one is a favour.' }, ...(leads.length ? leads.map((t) => this.task(t)) : [{ title: 'Nobody in the story is waiting for you', quiet: true }]));
    const more: Row[] = [{ title: 'More to come', head: true }, { title: 'There are other kinds of work too', quiet: true, detail: 'They\'ll be listed here after your first delivery or two.' }];
    if (!story.isDone('mikan')) return [...rows, ...more];
    const n = s.board.filter((j) => j.kind !== 'personal').length;
    rows.push({ title: 'Deliveries', head: true, detail: 'People pin up whatever they need moved. You collect it, drive it there, and you\'re paid when it arrives.' }, follow(BOARD, `${n ? `${n} ${n > 1 ? 'notes' : 'note'} up today` : 'Nothing left today'}, outside the community hall. New ones go up every morning.`));
    if (!story.isDone('board')) return [...rows, ...more];

    const short = market.short().slice(0, 4);
    rows.push({ title: 'Shops that have run out', head: true, detail: 'Nobody has to ask you. Turn up with a box and they\'ll buy it, and an empty shelf pays the most.' }, ...(short.length ? short.map((q) => {
      const have = yours(g.cargo.items, null, null, 0, (k) => lineOf(k) === q.line).length, from = SELLERS.filter((k) => lineOf(k.ware) === q.line).sort((a, b) => a.price - b.price)[0];
      return follow(market.name(q.buyer, q.line), `Pays about ${yen(market.box(q.buyer, SAMPLE[q.line]))} a box. ${have ? `You have ${have > 1 ? `${have} boxes` : 'a box'} already.` : from ? `One costs ${yen(from.price)} at ${PLACE[from.place].name}.` : `${SOURCE[q.line]}.`}`);
    }) : [{ title: 'Every shop has enough for now', quiet: true }]));

    // Whoever keeps a shop and likes you best, out of those who haven't asked yet
    const keepers = buyerIds.filter((b) => BUYERS[b].who && market.open(b) && s.bonds[BUYERS[b].who!] && !s.orders.some((o) => o.buyer === b)).map((b) => BUYERS[b].who!).sort((a, b) => friends.bond(b).points - friends.bond(a).points), who = keepers[0];
    rows.push({ title: 'Regular orders', head: true, detail: `When a shopkeeper counts you as a friend, they may ask for the same thing every ${EVERY} days. It pays ${Math.round(BONUS * 100)}% extra, and it doesn't matter if you miss one.` }, ...s.orders.map((o): Row => {
      const due = o.left > 0 && s.day >= o.due, wants = `${o.left} ${o.left > 1 ? 'boxes' : 'box'} of ${LINES[o.line]}`;
      return due ? follow(`Regular order: ${BUYERS[o.buyer].title}`, `${cap(wants)}, wanted now.`) : { title: BUYERS[o.buyer].title, detail: `${cap(wants)}.`, right: o.due - s.day === 1 ? 'tomorrow' : `in ${o.due - s.day} days` };
    }), ...(who ? [friends.tier(who) >= 2 ? { title: `${NAMES[who]} may have one for you`, detail: 'Stop for a chat and see.' } : { title: s.orders.length ? 'Nobody else has asked yet' : 'Nobody has asked yet', quiet: true, detail: `${NAMES[who]} knows you best so far. Chats, presents and deliveries all help.` }] : s.orders.length ? [] : [{ title: 'Nobody has asked yet', quiet: true, detail: 'Get to know the people who run the shops.' }]));

    rows.push({ title: 'Things to mend', head: true, detail: 'Look out for a dark lamp, a tarpaulin on a roof, or a note on a door. You bring what it takes and do the work yourself.' }, ...(works.noticed.length ? works.noticed.map((f): Row => ({ title: f.title, detail: `${cap(f.where)}. ${works.terms(f)}`, buttons: [{ label: 'Take it on', act: () => { works.agree(f); g.sound.paper(); } }] })) : [{ title: 'Nothing noticed yet', quiet: true, detail: 'There\'s usually one or two on the delivery board.' }]));
    rows.push({ title: 'Special days', head: true, detail: 'These happen in one place, whether or not you turn up.' }, ...this.days());
    return rows;
  }
  private days(): Row[] { return this.g.coming.map((e): Row => ({ title: e.title, stamp: EVENTS[e.id].stamp, right: e.days === 0 ? 'today' : e.days === 1 ? 'tomorrow' : `in ${e.days} days`, detail: `${cap(e.place)}, ${e.when}. ${e.about}` })); }
  private behind(): Row[] {
    const done = FIXES.filter((f) => this.g.works.isDone(f.id)), { delivered, found } = this.s;
    return [
      { title: 'So far', head: true }, { title: delivered ? `${delivered} ${delivered > 1 ? 'deliveries' : 'delivery'} made` : 'No deliveries yet', detail: 'The story is written up in the ledger.', buttons: [{ label: 'Ledger', act: () => { this.tab = 'ledger'; } }] },
      ...(done.length ? [{ title: 'Put right', head: true }, ...done.map((f) => ({ title: f.title, detail: f.after, stamp: '直' }))] : []),
      ...(found.length ? [{ title: `Found along the way: ${found.length} of ${FINDS.length}`, head: true }, ...FINDS.filter((f) => found.includes(f.id)).map((f) => ({ title: f.title, detail: f.says[0] }))] : []),
    ];
  }
  /** Grandpa's delivery ledger, which is also the story so far. */
  private ledger(): View {
    const { story, town } = this.g, rows: Row[] = [{ title: 'Minato', head: true }, { title: `${town.people} people`, detail: town.mood }];
    CHAPTERS.forEach((c, n) => {
      if (n > story.chapter) return;
      rows.push({ title: `${n + 1}. ${c.title}`, head: true });
      for (const q of QUESTS.filter((q) => q.chapter === n)) {
        const done = story.isDone(q.id), on = story.active().includes(q), open = story.offers().includes(q);
        if (done) rows.push({ title: q.title, detail: q.entry, stamp: '済' });
        else if (on) rows.push({ title: q.title, detail: `${story.tasks().find((t) => t.title === q.title)?.detail ?? ''}.` });
        else if (open) rows.push({ title: q.title, detail: `Ask ${NAMES[q.from]}.`, quiet: true });
      }
    });
    const cards = POSTCARDS.slice(0, this.s.cards);
    if (cards.length) rows.push({ title: 'Postcards from Grandpa', head: true }, ...cards.map((c) => ({ title: c.from, detail: c.lines.slice(1, -1).join(' ') })));
    const { read } = this.g.mail;
    if (read.length) rows.push({ title: 'Letters', head: true }, ...read.map((l) => ({ title: l.from, detail: l.lines.slice(1, -1).join(' ') })));
    const out = this.s.camp?.nights ?? [];
    if (this.s.camp?.count) rows.push({ title: 'Nights in the tent', head: true }, { title: `${this.s.camp.count} so far`, detail: out.length ? 'And what you woke up to.' : 'Nowhere with a name yet.' }, ...out.map((p) => ({ title: p, detail: NIGHTS[p]?.dawn ?? '' })));
    const run = this.s.race;
    if (run?.years) rows.push({ title: 'The mud race', head: true }, { title: `Best finish: ${ORDER[(run.place ?? 6) - 1]}`, detail: `Your quickest lap is ${clock(run.best ?? 0)}. Entered ${run.years === 1 ? 'once' : `${run.years} times`}${run.won ? `, won ${run.won === 1 ? 'once' : `${run.won} times`}` : ''}.`, stamp: '泥' });
    if (story.finished) rows.push({ title: 'The next page', head: true }, { title: ENDING.title, detail: ENDING.opening.slice(1).join('\n') });
    const moved = this.g.families;
    if (town.count || moved.length) rows.push({ title: 'Minato, since you came', head: true }, ...[...moved].reverse().map((f) => ({ title: `${f.name[0].toUpperCase()}${f.name.slice(1)} moved in`, detail: `${f.news}.`, stamp: '新' })), ...[...town.done].reverse().map((c) => ({ title: c.title, detail: c.note, stamp: '新' })));
    if (this.g.story.isDone('line') || this.s.after?.length || this.s.made?.length) rows.unshift({ title: 'Over the bridge', head: true }, { title: 'Worth the drive', detail: `Things that are only made in one place. You have ${SPECIALS.filter((q) => this.g.only.has(q)).length} of ${SPECIALS.length}.`, buttons: [{ label: 'Have a look', act: () => this.g.panel.show(this.worthTheDrive) }] });
    if (this.g.book.found) rows.unshift({ title: 'In the glovebox', head: true }, { title: 'The other book', detail: `${this.g.book.count + HIS.length} of ${PAGES} pages stamped.`, face: stampPicture('station', STAMPS[0].jp, '', 44), buttons: [{ label: 'Open it', act: () => this.g.panel.show(this.stampBook) }] });
    return { title: 'The delivery ledger', aside: `${story.ticked} of ${QUESTS.filter((q) => !q.side).length}`, rows };
  }
  /** Grandpa's travelling book: what's left, and then every page so far. */
  stampBook = (): View => {
    const { g } = this, { book } = g, left = STAMPS.filter((s) => !book.has(s)), mine = STAMPS.filter((s) => book.has(s));
    const blank = () => { const e = document.createElement('div'); e.className = 'unstamped'; return e; };
    return {
      title: 'The other book', aside: `${book.count + HIS.length} of ${PAGES}`,
      rows: [
        ...(left.length ? [{ title: 'Empty pages, with a note in pencil', head: true }, ...left.map((s): Row => {
          const title = book.titleOf(s), on = this.s.following === title, flip = () => { g.follow(on ? '' : title); g.sound.paper(); };
          return { title: s.name, detail: `"${s.note}"`, face: blank(), on, buttons: [{ label: on ? 'Stop following' : 'Follow', act: flip }] };
        })] : []),
        ...(mine.length ? [{ title: 'Yours', head: true }, ...mine.map((s): Row => ({ title: s.name, detail: `${s.mine}\nDay ${this.s.stamps![s.id]}.`, face: stampPicture(s.id, s.jp, s.name, 72) }))] : []),
        { title: 'His', head: true }, ...HIS.map((s): Row => ({ title: s.name, detail: s.mine, face: stampPicture(s.id, s.jp, s.name, 72, { old: true }) })),
      ],
    };
  };
  private people(): View {
    const met = CAST.filter((c) => { const b = this.s.bonds[c.id]; return b && (b.talked || b.points || b.gifted); }); // looked up isn't met
    return {
      title: 'People', aside: `${met.length} of ${CAST.length} met`, empty: 'You haven\'t met anyone yet. Haru is just next door.',
      rows: met.map((c) => {
        const b = this.g.friends.bond(c.id), t = this.g.friends.tier(c.id), next = TIERS[t], from = TIERS[t - 1] ?? 0, known = [...CHARACTER[c.id].loves, ...CHARACTER[c.id].likes].slice(0, 1 + t * 2).map((l) => GOODS[l].many).join(', ');
        return { title: c.name, face: this.g.portraits.of(c.id), hearts: next ? Math.floor(((b.points - from) / (next - from)) * 5) : 5, detail: `${this.g.friends.tierName(c.id)}. Likes ${known}.${t >= 3 && CHARACTER[c.id].perk ? `\n${CHARACTER[c.id].perk}.` : ''}` };
      }),
    };
  }
  private map(): View { this.g.mapView.draw(); return { title: 'Map', picture: this.g.mapView.root }; }
  /** What's typed in the box on the radio page, and what was wrong with it. */
  private wanting = ''; private wrong = '';
  private radio(): View {
    const { radio } = this.g, { kept, station } = radio, island = !radio.outside;
    const row = (s: Station): Row => {
      const on = station?.id === s.id, mine = radio.has(s), play = () => radio.tune(on ? null : s);
      return { title: s.name, detail: on ? `${RECEPTION[radio.reception]}. ${radio.song ? `♪ ${[radio.song.artist, radio.song.title].filter(Boolean).join(' · ')}` : s.about}` : s.about, on, go: play, buttons: [{ label: on ? 'Stop' : 'Listen', act: play }, mine ? { label: 'Forget', act: () => radio.forget(s) } : { label: 'Keep', act: () => radio.keep(s) }] };
    };
    const ask = () => {
      const q = this.wanting.trim(); this.wrong = '';
      if (!q) return;
      if (/^\w+:\/\//.test(q)) { const wrong = radio.address(q); this.wrong = wrong ?? ''; if (!wrong) this.wanting = ''; } else void radio.look({ name: q });
    };
    const guest = kept.guest && !radio.found.some((f) => f.id === kept.guest!.id) ? [kept.guest] : [], mine = [...guest, ...kept.mine];
    const state = { idle: '', busy: 'Turning the dial…', none: 'Nobody by that name. Try something shorter.', failed: 'The station directory didn\'t answer. Are you online?' }[radio.search];
    return {
      title: 'Radio', aside: radio.own ? 'Your own music' : station ? RECEPTION[radio.reception] : this.s.radio ? STATIONS[this.s.radio] : 'Off',
      rows: [
        { title: 'On the island', pick: STATIONS.map((label, n) => ({ label, on: island && this.s.radio === n, act: () => { radio.tune(null); this.s.radio = n; } })) },
        { title: 'Your own music app', detail: 'The game won\'t play any music. Start Spotify or whatever you like, then come back here.', on: radio.own, buttons: [{ label: radio.own ? 'Stop' : 'Use it', act: () => radio.tune(radio.own ? null : OWN) }] },
        ...(mine.length ? [{ title: 'Your stations', head: true }, ...mine.map(row)] : []),
        { title: 'Find a station', head: true },
        { title: 'Real radio, from all over the world', detail: this.wrong || 'Search by name, or paste the address of a stream. It uses your internet, about 60 MB an hour.', field: { value: this.wanting, hint: 'Name or address', go: 'Search', input: (v) => { this.wanting = v; }, submit: ask } },
        { title: 'Or by kind', pick: KINDS.map((k) => ({ label: k.label, on: false, act: () => { this.wrong = ''; void radio.look(k.ask); } })) },
        ...(state ? [{ title: state, quiet: true }] : []),
        ...radio.found.filter((s) => !radio.has(s)).map(row),
        { title: 'Listening', head: true },
        this.volume('music', 'Loudness', radio.adjustable ? 'For the island\'s own music too. The rest is in Options.' : STUCK),
        this.choose('songs', 'Song titles', [[true, 'Show'], [false, 'Hide']], 'Along the bottom of the screen when the song changes. Some stations don\'t send it.'),
        { title: 'When you get out', pick: ([['It stays in the truck', false], ['It comes with you', true]] as const).map(([label, keep]) => ({ label, on: kept.keep === keep, act: () => radio.set({ keep }) })) },
      ],
    };
  }
  /** The radio page is up, so whatever is picked ought to be heard. */
  get tuning() { return this.tab === 'radio' && !this.reading && this.g.panel.pausing; }
  private options(): View {
    const { g, front } = this, { touch } = g.input;
    return {
      title: 'Options', onTitle: front ? undefined : () => this.knock(), rows: [
        ...(saves.testing && !front ? [{ title: 'Testing', detail: 'This is a test game. Your own is safe.', buttons: [{ label: 'Open', act: () => { this.reading = 'test'; } }] }] : []),
        { title: 'On the road', head: true },
        this.choose('view', 'Driving view', (Object.keys(VIEWS) as DrivingView[]).map((v) => [v, VIEWS[v].name]), touch ? 'The View button steps through these.' : 'V steps through these.'),
        ...(front ? [] : [{ title: 'The truck', detail: 'Stuck somewhere? The load comes too.', buttons: [{ label: 'Back to the road', act: () => g.toRoad() }] }]),
        { title: 'Screen', head: true },
        this.choose('calm', touch ? 'Buttons and notes' : 'Keys, map and notes', [['auto', 'Settle'], ['show', 'Always show'], ['quiet', 'Hide']], `Settle fades them once you're moving. ${touch ? 'Tap the view' : 'Tab'} brings them back.`),
        this.choose('picture', 'Light and air', [['full', 'Full'], ['simple', 'Simple']], 'Simple leaves out the haze, glow and lens flare. It\'s easier on an older computer or a warm phone.'),
        ...(front ? [] : [{ title: 'Speed check', detail: g.speed.result.length ? g.speed.result.join('\n') : 'Draws the spot you\'re in over and over, a few different ways, and times them. About fifteen seconds.', buttons: [{ label: g.speed.result.length ? 'Again' : 'Check', act: () => { g.panel.close(); g.hud.toast('Checking the speed. Back in a moment'); setTimeout(() => g.speed.start(() => this.open('options')), 350); } }] }]),
        this.choose('notes', 'Notes on screen', [['one', 'What I follow'], ['all', 'All'], ['none', 'None']]),
        this.choose('lead', 'Directions', [['road', 'Follow the road'], ['straight', 'Point straight']], 'Follow the road leads you turn by turn and draws the way on the map. Point straight leaves the way to you.'),
        this.choose('corner', 'Small map', [[true, 'Show'], [false, 'Hide']], touch ? 'Tap it to open the big one.' : 'G shows and hides it.'),
        this.choose('rear', 'Reversing camera', [[true, 'Show'], [false, 'Hide']]),
        this.choose('songs', 'Song titles', [[true, 'Show'], [false, 'Hide']]),
        ...(touch ? [] : [this.choose('guide', 'Row of keys', [[true, 'Show'], [false, 'Hide']])]),
        this.choose('look', 'Looking around', [[0.6, 'Slow'], [1, 'Normal'], [1.6, 'Fast']]),
        { title: 'Volume', head: true },
        this.volume('sound', 'Everything', g.radio.adjustable ? undefined : 'Except this radio station, on an iPhone.'),
        this.volume('music', 'Music and radio', g.radio.adjustable ? (g.radio.direct ? 'Only the radio. Everything else stays as it is.' : undefined) : STUCK),
        this.volume('truck', 'Truck and traffic', 'Engines, tyres and horns.'),
        this.volume('effects', 'Effects', 'Footsteps, doors, boxes and coins.'),
        this.volume('nature', 'Outdoors', 'Sea, birds, insects, wind and rain.'),
        { title: 'The game', head: true },
        ...(touch && !fromHome() ? [{ title: 'On your Home Screen', detail: 'Its own icon, and the whole screen.', go: () => { this.reading = 'home'; }, buttons: [{ label: 'How', act: () => { this.reading = 'home'; } }] }] : []),
        { title: 'How to play', detail: 'Boxes, the garden, fishing and friends.', go: () => { this.reading = 'help'; }, buttons: [{ label: 'Read', act: () => { this.reading = 'help'; } }] },
        { title: 'Your save', detail: g.state.trouble ? 'It isn\'t saving just now. Keep a copy.' : 'Keep a copy, take it to another device, or go back to yesterday.', go: () => { this.reading = 'save'; }, buttons: [{ label: 'Open', act: () => { this.reading = 'save'; } }] },
        ...(front ? [] : [{ title: 'Rest your eyes', detail: `${SEASON_NAMES[season.id].name} ${season.day}, ${g.weather.sort.toLowerCase()}. Until when? Crops keep growing.`, pick: ([['Morning', 6], ['Noon', 12], ['Evening', 17], ['Night', 21]] as const).map(([label, h]) => ({ label, act: () => g.rest(h) })) }]),
        this.choose('day', 'Length of a day', [['long', 'Long'], ['medium', 'Medium'], ['short', 'Short']], 'About 90, 45 or 20 minutes from one morning to the next.'),
        this.choose('season', 'Season', [['auto', 'Goes by'], ['spring', 'Spring'], ['summer', 'Summer'], ['autumn', 'Autumn'], ['winter', 'Winter']], 'Five days of each. Or stay in the one you like best.'),
        ...(front ? [] : [{ title: 'Start again', detail: 'Puts everything back to the first morning. This game is put aside, under Your save.', buttons: [{ label: this.sure ? 'Really?' : 'New game', act: () => { if (this.sure) g.startAgain(); this.sure = !this.sure; } }] }]),
      ],
    };
  }
  openTest() { this.open('options'); this.reading = 'test'; this.g.panel.refresh(); }
  private knock() {
    const now = performance.now(), t = this.taps;
    t.n = now - t.at < 900 ? t.n + 1 : 1; t.at = now;
    if (t.n === 5) { t.n = 0; this.openTest(); }
  }
  openSave() { this.open('options'); this.reading = 'save'; this.g.panel.refresh(); }
  private bring(text: string, from: string) {
    const c = saves.unpack(text, REV);
    if (typeof c === 'string') { this.saveSays = c; this.brought = null; } else { this.saveSays = ''; this.brought = { ...c, from }; }
  }
  private saving(): View {
    const g = this.g, { state } = g, touch = g.input.touch, c = this.brought, about = (t: string | null) => { const q = glance(t); return q && `Day ${q.day}, with ${yen(q.money)}.`; };
    const name = `keitora-days-day-${state.s.day}.json`, back = { title: 'Back to options', go: () => { this.reading = ''; this.brought = null; }, buttons: [{ label: 'Back', act: () => { this.reading = ''; this.brought = null; } }] };
    const say = (t: string) => { this.saveSays = t; g.panel.refresh(); };
    if (c) return { title: 'Your save', rows: [back, { title: 'Use this one?', head: true },
      { title: `Day ${c.day}, with ${yen(c.money)}`, detail: `${c.from}${c.made ? `, made ${c.made.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}` : ''}. ${saves.now ? `It takes the place of the game you're in, day ${state.s.day} with ${yen(state.s.money)}, which is put aside in case you want it back.` : 'You\'ll carry on from there.'}`,
        buttons: [{ label: 'Yes, use it', act: () => g.goBackTo(c) }, { label: 'No', act: () => { this.brought = null; } }] }] };
    const old: Row[] = ([[saves.spare, 'The end of the day before', 'A spare from the day before'], [saves.before, 'The game before this one', 'The game put aside']] as const).flatMap(([t, title, from]) => {
      const detail = about(t);
      return t && detail ? [{ title, detail, buttons: [{ label: 'Go back', act: () => this.bring(t, from) }] }] : [];
    });
    const bring: Row[] = [
      { title: 'Bring a copy back', head: true },
      { title: 'From a file', detail: 'One you kept from here, or from another device.', buttons: [{ label: 'Choose a file', act: () => void pickFile().then((t) => { if (t === null) return; this.bring(t, 'From your file'); g.panel.refresh(); }) }] },
      { title: 'From text', detail: 'Paste it all in, however long it looks.', field: { value: this.pasted, hint: 'Paste it here', go: 'Look', input: (v) => { this.pasted = v; }, submit: () => { this.bring(this.pasted, 'From your text'); this.pasted = ''; } } },
    ];
    // On the title, before there's a game to keep
    if (this.front && !saves.now) return { title: 'Bring my game', rows: [back, { title: 'From the browser', detail: this.saveSays || `The game you've been playing in ${apple ? 'Safari' : 'the browser'} is still there. Open it there, go to Options, then Your save, and copy it as text or save a file.` }, ...bring] };
    return { title: 'Your save', aside: `Day ${state.s.day}`, rows: [
      back,
      { title: state.trouble ? 'This browser isn\'t keeping your game' : 'It saves by itself', detail: this.saveSays || (state.trouble ? 'It may be a private window, or out of room. Keep a copy before you close the page.' : `But only in this browser, on this ${touch ? 'device' : 'computer'}. Some browsers clear out games that haven't been opened for a while, so keep a copy now and then.`) },
      { title: 'Keep a copy', head: true },
      { title: 'As a file', detail: touch ? 'Save it to your files, or send it to yourself.' : 'Put it somewhere safe.', buttons: [{ label: 'Save a file', act: () => void giveFile(name, g.copy(), touch).then((ok) => { if (ok) say(touch ? 'Handed over.' : `Look for ${name} with your downloads.`); }) }] },
      { title: 'As text', detail: 'To paste into a note or a message.', buttons: [{ label: 'Copy', act: () => this.copyOut('Copied. Paste it somewhere safe.') }] },
      ...bring,
      ...(old.length ? [{ title: 'Go back', head: true }, ...old] : []),
    ] };
  }
  private copyOut(done: string) {
    const say = (t: string) => { this.saveSays = t; this.g.panel.refresh(); };
    void (navigator.clipboard?.writeText(this.g.copy()) ?? Promise.reject()).then(() => say(done), () => say('This browser won\'t copy text. Try a file, from Your save.'));
  }
  private homeScreen(): View {
    return { title: 'On your Home Screen', rows: [
      { title: 'Back to options', go: () => { this.reading = ''; this.saveSays = ''; }, buttons: [{ label: 'Back', act: () => { this.reading = ''; this.saveSays = ''; } }] },
      ...(apple ? [
        ...(saves.now ? [{ title: '1. Copy your game', detail: this.saveSays || 'The one on your Home Screen starts out empty. It can\'t see the game you have here, so take a copy with you.', buttons: [{ label: 'Copy', act: () => this.copyOut('Copied. Don\'t copy anything else until you\'ve pasted it.') }] }] : []),
        { title: `${saves.now ? '2. ' : ''}Add it`, detail: 'Tap Share in Safari, then Add to Home Screen. Leave Open as Web App on, if it asks.' },
        ...(saves.now ? [{ title: '3. Bring your game', detail: 'Open it from your Home Screen, tap Bring my game, and paste.' }] : []),
      ] : [{ title: 'Add it', detail: 'Open the browser\'s menu, then tap Add to Home screen or Install. Your game comes with it.' }]),
    ] };
  }
  private help(): View {
    const touch = this.g.input.touch;
    return {
      title: 'How to play', rows: [
        { title: 'Back to options', go: () => { this.reading = ''; }, buttons: [{ label: 'Back', act: () => { this.reading = ''; } }] },
        { title: 'You have the only truck', detail: 'The bridge has just opened, the ferry has stopped, and yours is the only truck in the village. So people ask. A red mark over someone\'s head is part of the story, and a white one is a favour. Nothing has to be done first, or by any particular day. Set the goods down inside the chalk ring and it\'s done. Goods are put out for you when you say yes.' },
        { title: 'Finding work', detail: 'The notebook lists every kind under Find work: people with something to ask, the delivery board, shops that have run out, regular orders, things to mend, and special days. Whatever you take on moves to To do.' },
        { title: 'Putting things right', detail: 'A dark lamp, a tarpaulin on a roof, a note on a door: walk up and look. Buy what it takes, mostly at the building yard in Hamasaki or the sawmill, set it down in the chalk ring, and get to work. It stays mended.' },
        { title: 'Buying and selling', detail: 'Every shop has its own shelves. The emptier they are, the more a box fetches, and it fetches least where they\'ve already got plenty. Fish is worth most up in the mountains. Your stall at the Nogawa roadside station sells while you\'re away, and so does your shelf in Okuyama, once the roof there is mended.' },
        { title: 'Boxes', detail: 'Six tomatoes make a crate, three mackerel make a box. Box them up from your bag or the shelves at home, then load the truck.' },
        { title: 'The garden', detail: `Beds beside your house. Plant, water, and come back later. Things grow by the hour, as long as the ground is wet, and a watering lasts most of a day.${touch ? '' : ' R switches seeds.'} Nothing dies if you forget.` },
        { title: 'Fishing', detail: 'Face the sea, or the pool up on the mountain road, and cast. When the float goes under, pull.' },
        { title: 'Friends', detail: 'A chat a day, a present now and then. People remember.' },
        { title: 'Home', detail: 'Sleep at your front door to start the next day, or rest your eyes anywhere from the options page. The game saves as you go.' },
        { title: 'Camping', detail: `Daigo sells a tent that rides over the cab. Park, stand by the cab and hold ${touch ? 'the button' : 'X'} to take it down, then walk to some flat ground off the road. You can sit by the stove, or sleep there until dawn.` },
        { title: 'Clothes', detail: 'Several shops sell something to wear. Change at the wardrobe on your veranda. In snow, a winter jacket keeps you walking at full pace.' },
        { title: 'The arrow', detail: `It leads to whatever you follow in the notebook, one thing at a time, or nothing at all. ${touch ? 'Tap the note' : 'Press F for the next one, or L'} to pick another.` },
        ...(touch ? [] : [{ title: 'Other keys', detail: 'Esc menu, L notebook, B bag, J map, G small map, F next thing to follow, V change view and Q next station (in the truck), M mute, Tab hide or show the keys, map and notes.' }]),
      ],
    };
  }
  private sure = false;
}
