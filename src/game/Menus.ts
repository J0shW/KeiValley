import type { Game } from '../Game';
import type { CargoItem } from '../cargo/Cargo';
import { CHARACTER, TIERS } from '../people/bonds';
import { CAST, type VillagerId } from '../people/cast';
import { VIEWS, type DrivingView } from '../camera/CameraRig';
import { STATIONS } from '../audio/Music';
import type { Row, View } from '../ui/Panel';
import { CHAPTERS, ENDING, QUESTS } from '../story/quests';
import type { Task } from '../story/Story';
import { Deliveries, NAMES } from './Deliveries';
import { COSMETICS, HOME, UPGRADES, type Cosmetic, type Upgrade } from './garage';
import type { Choices } from './Settings';
import { boxValue, count, cropIds, CROPS, GOODS, goodIds, isGood, yen, type CropId, type GoodId } from './goods';
import { PLACE } from './places';
import { State } from './State';

type Tab = 'quests' | 'map' | 'bag' | 'people' | 'ledger' | 'options';
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const SOLD_FROM = 16; // metres: near enough to carry in

/** What's written on every counter, board and notebook page. Pure descriptions; Panel draws them. */
export class Menus {
  private tab: Tab = 'quests';
  /** Options has a second page. */
  private reading = false;
  constructor(private g: Game) {}

  private get s() { return this.g.state.s; }
  private get purse() { return yen(this.s.money); }
  private off(id: VillagerId, cost: number) {
    const cut = this.g.friends.tier(id) < 3 ? 0 : id === 'daigo' ? 0.15 : id === 'hayashi' ? 0.1 : 0;
    return Math.round((cost * (1 - cut)) / 10) * 10;
  }
  private buy(cost: number, then: () => void) { if (this.g.state.pay(cost)) { then(); this.g.sound.coin(); } }
  private earn(n: number) { this.s.money += n; this.g.sound.coin(); }

  // ---- deliveries ----

  board = (): View => {
    const d = this.g.deliveries, kinds = { standing: 'Standing order', parcel: 'Parcel', personal: 'Request' };
    const offers: Row[] = this.s.board.map((j) => {
      const tip = j.tip ? j.tip.by <= this.s.day ? `, plus ${yen(j.tip.yen)} if it's there today` : `, plus ${yen(j.tip.yen)} within ${j.tip.by - this.s.day} days` : '';
      const from = j.from ? ` from ${PLACE[j.from].name}` : ' that you\'ve grown, caught or picked, and boxed up'
      return {
        title: j.title, stamp: j.kind === 'personal' ? '願' : j.kind === 'parcel' ? '荷' : '商', detail: `${j.note}\n${cap(Deliveries.needs(j))}${from}, to ${PLACE[j.to].name}.\n${kinds[j.kind]}: ${yen(j.reward)}${tip}.`,
        buttons: [{ label: 'Take it', off: d.full, act: () => { d.accept(j.id); this.g.follow(j.title); this.g.sound.paper(); } }],
      };
    });
    return {
      title: 'Delivery board', aside: `${this.s.jobs.length} of 4 in hand`,
      rows: [...(offers.length ? [{ title: 'Pinned up today', head: true }, ...offers] : []), ...this.inHand()],
      empty: 'All done for today. New notes go up every morning.',
    };
  };
  private inHand(): Row[] {
    const d = this.g.deliveries;
    if (!this.s.jobs.length) return [];
    return [{ title: 'Yours', head: true }, ...this.s.jobs.map((j) => ({
      title: j.title, detail: `${cap(Deliveries.needs(j))}${j.from ? ` from ${PLACE[j.from].name}` : ''}, to ${PLACE[j.to].name}.${j.who ? ` Then find ${NAMES[j.who]}.` : ''}\n${yen(j.reward)}.`,
      buttons: [{ label: 'Hand back', act: () => d.handBack(j.id) }],
    }))];
  }

  // ---- buying and selling ----

  /** Loose goods and nearby boxes that this counter takes. */
  private selling(groups: string[], at: { x: number; z: number }): Row[] {
    const takes = (id: GoodId) => groups.includes(GOODS[id].group), rows: Row[] = [];
    for (const id of goodIds) {
      const n = this.g.state.has(id);
      if (n && takes(id)) rows.push({ title: cap(count(n, id)), detail: `${yen(GOODS[id].value)} each`, color: GOODS[id].color, buttons: [{ label: `Sell ${yen(n * GOODS[id].value)}`, act: () => { if (this.g.state.take(id, n)) this.earn(n * GOODS[id].value); } }] });
    }
    const boxes = this.g.cargo.items.filter((i) => {
      if (i.spent || i.job || i === this.g.cargo.held || !isGood(i.kind) || !takes(i.kind)) return false;
      const t = i.body.translation();
      return Math.hypot(t.x - at.x, t.z - at.z) < SOLD_FROM;
    });
    for (const i of boxes) rows.push({ title: cap(this.g.cargo.label(i)), detail: 'Outside. A full box fetches a little more', color: GOODS[i.kind as GoodId].color, buttons: [{ label: `Sell ${yen(boxValue(i.kind))}`, act: () => this.sellBox(i) }] });
    return rows.length ? [{ title: 'Sell', head: true }, ...rows] : [];
  }
  private sellBox(i: CargoItem) { this.earn(boxValue(i.kind)); this.g.cargo.remove(i); }

  private seedRows(from: VillagerId): Row[] {
    return cropIds.map((c) => {
      const cost = this.off(from, CROPS[c].seed), have = this.s.seeds[c] ?? 0;
      return {
        title: cap(GOODS[c].name) + ' seeds', color: GOODS[c].color, detail: `${CROPS[c].days} days, ${CROPS[c].yield} to a bed.${have ? ` You have ${have}.` : ''}`,
        buttons: [1, 5].map((n) => ({ label: `${n > 1 ? `${n} for ` : ''}${yen(cost * n)}`, off: this.s.money < cost * n, act: () => this.buy(cost * n, () => { this.s.seeds[c] = (this.s.seeds[c] ?? 0) + n; }) })),
      };
    });
  }

  shop = (): View => {
    const rods = [{ name: 'A better rod', note: 'More time to pull, and bigger fish', cost: 1300 }, { name: 'A very good rod', note: 'Genzo looked at it for a while and said nothing', cost: 3400 }][this.s.rod];
    return {
      title: 'Minato Shop', aside: this.purse,
      rows: [
        ...this.selling(['veg', 'wild'], PLACE.shop.drop),
        { title: 'Seeds', head: true }, ...this.seedRows('hayashi'),
        ...(rods ? [{ title: 'Fishing', head: true }, { title: rods.name, detail: rods.note, buttons: [{ label: yen(this.off('hayashi', rods.cost)), off: this.s.money < this.off('hayashi', rods.cost), act: () => this.buy(this.off('hayashi', rods.cost), () => { this.s.rod++; }) }] }] : []),
        { title: 'For the house', head: true }, ...this.fittings(HOME, this.s.home, 'hayashi', () => this.g.applyHome()),
      ],
    };
  };
  seeds = (): View => ({ title: "Tomoe's seeds", aside: this.purse, rows: [...this.selling(['veg'], PLACE.farm.drop), { title: 'Seeds', head: true }, ...this.seedRows('tomoe')] });
  fish = (): View => ({ title: 'Fish market', aside: this.purse, rows: this.selling(['fish'], PLACE.market.drop), empty: 'Nothing to sell yet. Cast a line off the quay, the beach or the rocks, and bring what you catch.' });

  private fittings(list: Upgrade[], owned: string[], from: VillagerId, apply: () => void): Row[] {
    return list.map((u) => {
      const cost = this.off(from, u.cost), have = owned.includes(u.id);
      return { title: u.name, detail: u.note, buttons: [{ label: have ? 'Fitted' : yen(cost), off: have || this.s.money < cost, act: () => this.buy(cost, () => { owned.push(u.id); apply(); }) }] };
    });
  }

  garage = (): View => {
    const part = (c: Cosmetic): Row => {
      const owned = this.s.owned.includes(c.id), on = this.s.worn.includes(c.id), cost = this.off('daigo', c.cost ?? 0);
      const wear = () => {
        const sameSlot = COSMETICS.filter((o) => o.slot === c.slot && c.slot !== 'extra').map((o) => o.id);
        this.s.worn = on ? (c.slot === 'paint' ? this.s.worn : this.s.worn.filter((w) => w !== c.id)) : [...this.s.worn.filter((w) => !sameSlot.includes(w)), c.id];
        this.g.applyTruck();
      };
      return {
        title: c.name, color: c.color, detail: owned || !c.from ? c.note : `${c.from} might know something about this one`,
        buttons: owned ? [{ label: on ? (c.slot === 'paint' ? 'On' : 'Take off') : 'Put on', off: on && c.slot === 'paint', act: wear }]
          : c.from ? [] : [{ label: yen(cost), off: this.s.money < cost, act: () => this.buy(cost, () => { this.s.owned.push(c.id); wear(); }) }],
      };
    };
    return {
      title: 'Daigo Motors', aside: this.purse,
      rows: [{ title: 'Under the bonnet', head: true }, ...this.fittings(UPGRADES, this.s.upgrades, 'daigo', () => this.g.applyTruck()), { title: 'Paint', head: true }, ...COSMETICS.filter((c) => c.slot === 'paint').map(part), { title: 'Dressing up', head: true }, ...COSMETICS.filter((c) => c.slot !== 'paint').map(part)],
    };
  };

  // ---- home ----

  store = (): View => {
    const { state } = this.g, s = this.s, move = (id: GoodId, n: number) => { s.bag[id] = state.has(id) - n; s.store[id] = (s.store[id] ?? 0) + n; };
    const held = State.total(s.store), rows: Row[] = [];
    for (const id of goodIds) {
      const bag = state.has(id), kept = s.store[id] ?? 0, box = GOODS[id].box ?? 0;
      if (!bag && !kept) continue;
      rows.push({
        title: cap(GOODS[id].many), color: GOODS[id].color, detail: `${bag} in your bag, ${kept} on the shelf${box ? `, ${box} fill a box` : ''}`,
        buttons: [
          { label: 'Put away', off: !bag || held >= state.storeRoom, act: () => move(id, Math.min(bag, state.storeRoom - held)) },
          { label: 'Take', off: !kept || State.total(s.bag) >= state.bagRoom, act: () => move(id, -Math.min(kept, state.bagRoom - State.total(s.bag))) },
          ...(box ? [{ label: 'Box up', off: bag + kept < box || !this.g.canPack, act: () => { const k = Math.min(kept, box); s.store[id] = kept - k; s.bag[id] = bag - (box - k); this.g.pack(id); } }] : []),
        ],
      });
    }
    return { title: 'Storage', aside: `${held} of ${state.storeRoom}`, rows, empty: 'Empty shelves. Pick, grow or catch something and it can live here.' };
  };

  gift = (id: VillagerId) => (): View => ({
    title: `For ${NAMES[id]}`,
    rows: goodIds.filter((g) => this.g.state.has(g)).map((g) => ({ title: cap(GOODS[g].name), color: GOODS[g].color, detail: `You have ${this.g.state.has(g)}`, buttons: [{ label: 'Give', act: () => this.g.give(id, g) }] })),
    empty: 'Your bag is empty.',
  });

  // ---- the notebook ----

  open(tab: Tab = 'quests') { this.tab = tab; this.reading = this.sure = false; this.g.panel.show(this.notebook, true); }

  private notebook = (): View => {
    const tabs = ([['quests', 'Quests'], ['map', 'Map'], ['bag', 'Bag'], ['people', 'People'], ['ledger', 'Ledger'], ['options', 'Options']] as [Tab, string][]).map(([id, label]) => ({ label, icon: id, on: this.tab === id, go: () => { this.tab = id; this.reading = this.sure = false; } }));
    return { tabs, ...(this.reading ? this.help() : this[this.tab]()) };
  };

  private bag(): View {
    const s = this.s, rows: Row[] = goodIds.filter((id) => this.g.state.has(id)).map((id) => {
      const n = this.g.state.has(id), box = GOODS[id].box;
      return { title: cap(count(n, id)), color: GOODS[id].color, detail: box ? n >= box ? 'Enough to fill a box' : `${box - n} more to fill a box` : 'Worth keeping, or giving', buttons: box ? [{ label: 'Box up', off: n < box || !this.g.canPack, act: () => { this.g.state.take(id, box); this.g.pack(id); } }] : [] };
    });
    const seeds = cropIds.filter((c: CropId) => s.seeds[c]);
    if (seeds.length) rows.push({ title: 'Seeds', head: true }, ...seeds.map((c) => ({ title: `${cap(GOODS[c].name)} seeds`, color: GOODS[c].color, detail: `${s.seeds[c]}` })));
    return { title: 'Your bag', aside: `${State.total(s.bag)} of ${this.g.state.bagRoom} · ${this.purse}`, rows, empty: 'Nothing in it yet. The hedgerows are a good place to start.' };
  }
  /** A row of buttons for one setting. */
  private choose<K extends keyof Choices>(key: K, title: string, from: [Choices[K], string][], detail?: string): Row {
    const { settings } = this.g;
    return { title, detail, pick: from.map(([value, label]) => ({ label, on: settings.now[key] === value, act: () => settings.set(key, value) })) };
  }
  /** Everything there is to do. The one being followed is the one on screen, with the arrow. */
  private quests(): View {
    const { g } = this, all = g.tasks();
    const row = (t: Task): Row => {
      const on = g.following(t), job = this.s.jobs.find((j) => j.title === t.title), far = g.away(t), show = () => { if (!on) { g.follow(t.title); g.sound.paper(); } };
      return {
        title: t.title, on, go: show,
        detail: `${cap(t.detail)}.${Number.isNaN(far) ? '' : far < 6 ? ' Right here.' : ` ${Math.round(far / 5) * 5} m away.`}${job ? ` Pays ${yen(job.reward)}.` : ''}`,
        buttons: [{ label: on ? 'Following' : 'Follow', off: on, act: show }, ...(job ? [{ label: 'Hand back', act: () => g.deliveries.handBack(job.id) }] : [])],
      };
    };
    const now = all.filter((t) => !t.lead), later = all.filter((t) => t.lead);
    return {
      title: 'Quests', aside: `Day ${this.s.day} · ${this.s.delivered} delivered`,
      rows: all.length ? [
        ...(now.length ? [{ title: 'In hand', head: true }, ...now.map(row)] : []),
        ...(later.length ? [{ title: 'Asking for you', head: true }, ...later.map(row)] : []),
        { title: 'On screen', head: true },
        this.choose('notes', 'Quest notes', [['one', 'Just this one'], ['all', 'All'], ['none', 'None']]),
      ] : [],
      empty: 'Nothing on. Try the board outside the community hall, or talk to someone who looks like they want to ask you something.',
    };
  }
  /** Grandpa's delivery ledger, which is also the story so far. */
  private ledger(): View {
    const { story } = this.g, rows: Row[] = [];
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
    if (story.finished) rows.push({ title: 'The next page', head: true }, { title: ENDING.title, detail: ENDING.opening.slice(1).join('\n') });
    return { title: 'The delivery ledger', aside: `${QUESTS.filter((q) => story.isDone(q.id)).length} of ${QUESTS.length}`, rows };
  }
  private people(): View {
    const met = CAST.filter((c) => this.s.bonds[c.id]);
    return {
      title: 'People', aside: `${met.length} of ${CAST.length} met`, empty: 'You have not met anyone yet. Haru is just next door.',
      rows: met.map((c) => {
        const b = this.g.friends.bond(c.id), t = this.g.friends.tier(c.id), next = TIERS[t], from = TIERS[t - 1] ?? 0, known = [...CHARACTER[c.id].loves, ...CHARACTER[c.id].likes].slice(0, 1 + t * 2).map((l) => GOODS[l].many).join(', ');
        return { title: c.name, face: this.g.portraits.of(c.id), hearts: next ? Math.floor(((b.points - from) / (next - from)) * 5) : 5, detail: `${this.g.friends.tierName(c.id)}. Likes ${known}.${t >= 3 && CHARACTER[c.id].perk ? `\n${CHARACTER[c.id].perk}.` : ''}` };
      }),
    };
  }
  private map(): View {
    const whole = this.whole ?? !this.g.onIsland;
    return { title: whole ? 'Shiomi Bay' : 'Shiomi Island', picture: this.g.drawMap(whole), rows: [{ title: 'Show', pick: ([['The island', false], ['Everywhere', true]] as const).map(([label, on]) => ({ label, on: whole === on, act: () => { this.whole = on; } })) }] };
  }
  /** Which map is out. Until you choose, the one you're on. */
  private whole: boolean | null = null;
  private options(): View {
    const { g } = this, { touch } = g.input;
    return {
      title: 'Options', rows: [
        { title: 'On the road', head: true },
        this.choose('view', 'Driving view', (Object.keys(VIEWS) as DrivingView[]).map((v) => [v, VIEWS[v].name]), touch ? 'The View button steps through these.' : 'V steps through these.'),
        { title: 'Radio', pick: STATIONS.map((label, n) => ({ label, on: this.s.radio === n, act: () => { this.s.radio = n; } })) },
        { title: 'The truck', detail: 'Stuck somewhere? The load comes too.', buttons: [{ label: 'Back to the road', act: () => g.toRoad() }] },
        { title: 'Screen and sound', head: true },
        this.choose('notes', 'Quest notes', [['one', 'One'], ['all', 'All'], ['none', 'None']]),
        ...(touch ? [] : [this.choose('guide', 'Keys in the corner', [[true, 'Show'], [false, 'Hide']])]),
        this.choose('look', 'Looking around', [[0.6, 'Slow'], [1, 'Normal'], [1.6, 'Fast']]),
        this.choose('sound', 'Sound', [[1, 'Full'], [0.45, 'Quiet'], [0, 'Off']]),
        { title: 'The game', head: true },
        { title: 'How to play', detail: 'Boxes, the garden, fishing and friends.', go: () => { this.reading = true; }, buttons: [{ label: 'Read', act: () => { this.reading = true; } }] },
        { title: 'Rest your eyes', detail: 'Until when? Crops keep growing.', pick: ([['Morning', 6], ['Noon', 12], ['Evening', 17], ['Night', 21]] as const).map(([label, h]) => ({ label, act: () => g.rest(h) })) },
        this.choose('day', 'Length of a day', [['long', 'Long'], ['medium', 'Medium'], ['short', 'Short']], 'About 90, 45 or 20 minutes from one morning to the next.'),
        { title: 'Start again', detail: 'Puts everything back to the first morning.', buttons: [{ label: this.sure ? 'Really?' : 'New game', act: () => { if (this.sure) g.startAgain(); this.sure = !this.sure; } }] },
      ],
    };
  }
  private help(): View {
    const touch = this.g.input.touch;
    return {
      title: 'How to play', rows: [
        { title: 'Back to options', go: () => { this.reading = false; }, buttons: [{ label: 'Back', act: () => { this.reading = false; } }] },
        { title: 'You have the only truck', detail: 'The bridge has just opened, the ferry has stopped, and yours is the only truck in the village. So people ask. A red mark over someone\'s head is part of the story, and a white one is a favour. Or read the board outside the community hall. Set the goods down inside the chalk ring and it\'s done. Goods are put out for you when you say yes.' },
        { title: 'Boxes', detail: 'Six tomatoes make a crate, three mackerel make a box. Box them up from your bag or the shelves at home, then load the truck.' },
        { title: 'The garden', detail: `Beds beside your house. Plant, water, and come back later. Things grow by the hour, as long as the ground is wet, and a watering lasts most of a day.${touch ? '' : ' R switches seeds.'} Nothing dies if you forget.` },
        { title: 'Fishing', detail: 'Face the sea, or the pool up on the mountain road, and cast. When the float goes under, pull.' },
        { title: 'Friends', detail: 'A chat a day, a present now and then. People remember.' },
        { title: 'Home', detail: 'Sleep at your front door to start the next day, or rest your eyes anywhere from the options page. The game saves as you go.' },
        { title: 'Following a quest', detail: `The arrow and the red marker lead to one quest at a time. ${touch ? 'Tap the note' : 'Press F for the next one, or L'} to pick another.` },
        ...(touch ? [] : [{ title: 'Other keys', detail: 'Esc menu, L quests, B bag, J map, F next quest, V change view and Q radio (in the truck), M mute, Tab hide the keys.' }]),
      ],
    };
  }
  private sure = false;
}
