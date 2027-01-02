import { waysOf } from './world/Signposts';
import { Camp } from './game/Camp';
import { Film } from './look/Film';
import { Mood } from './look/Mood';
import { SpeedCheck } from './game/SpeedCheck';
import { film, filmed, grown } from './look/look';
import { underTruck } from './look/under';
import { NIGHTS, sitting, waking } from './game/campNights';
import { ACESFilmicToneMapping, PCFShadowMap, Quaternion, Scene, Vector3, WebGLRenderer } from 'three';
import { PARTS, Sound } from './audio/Sound';
import { Route } from './game/Route';
import { saves, type Copy } from './game/Saves';
import { crash, steady, tripped } from './ui/Crash';
import { SaveNote } from './ui/SaveNote';
import { testBadge } from './ui/testBadge';
import { RearView } from './camera/RearView';
import { CameraRig, VIEWS, type DrivingView } from './camera/CameraRig';
import { Cargo, type CargoItem } from './cargo/Cargo';
import { CARGO, type CargoKind, loads } from './cargo/CrateModels';
import { Input } from './core/Input';
import { STATIONS } from './audio/Music';
import { Radio } from './audio/Radio';
import { CANDLES, CHARCOAL, Deliveries, LUNCHES } from './game/Deliveries';
import { FLASK } from './game/specials';
import { LogDay } from './game/LogDay';
import { knock } from './vehicle/shunt';
import { ORDER, Race, type Result as RaceResult } from './game/Race';
import { TeaDays } from './game/TeaDays';
import { TeaLane } from './world/TeaLane';
import { Fares } from './game/fares';
import { FINDS } from './game/finds';
import { StampBook, STAMPS_LABEL } from './game/StampBook';
import { OnlyHere } from './game/OnlyHere';
import { TOYS, TURN, type Special } from './game/specials';
import { eyepiece } from './ui/skyArt';
import { HIS, PAGES, type Stamp } from './game/stamps';
import { stampPicture } from './ui/stampArt';
import { PACE, Settings, type Choices } from './game/Settings';
import { PLACE, type PlaceId } from './game/places';
import { Counters } from './game/Counters';
import { Road } from './world/Road';
import { OLD_TRACKS } from './world/oldTracks';
import { COUNTERS, type Counter } from './world/counters';
import { BUYERS, buyerIds, EVERY, lineOf, LINES, Market, nearestSeller, SELLERS, SOURCE, yours, type BuyerId } from './game/market';
import { SHELF, Shelves } from './game/Shelves';
import { Gulls } from './game/Gulls';
import { Islets } from './game/Islets';
import { Bike } from './game/Bike';
import { Skiff } from './game/Skiff';
import { listed, ShoppingList } from './game/ShoppingList';
import { Works } from './game/Works';
import type { Fix } from './game/fixes';
import { Fishing } from './game/Fishing';
import { Friendship } from './game/Friendship';
import { BED_PARTS, COSMETICS, tune } from './game/garage';
import { Garden } from './game/Garden';
import { Gates } from './game/Gates';
import { EarthRun } from './game/EarthRun';
import { Wash } from './game/Wash';
import { IceRun } from './game/IceRun';
import { ISAMU, IceStand, PRICE, type Flavour } from './game/IceStand';
import { Boar } from './game/Boar';
import { FilmNight } from './game/FilmNight';
import { Auction } from './game/Auction';
import { MeteorNight } from './game/MeteorNight';
import { SnowNight, type For } from './game/SnowNight';
import { daysTo, eventIds, EVENTS, eveOf, falls, HAMMER, morningOf, SHOWERS, titleOf, type EventId } from './game/events';
import { Lots } from './ui/Lots';
import { Meteors } from './world/Meteors';
import type { Luck } from './game/Fortunes';
import { Fox } from './game/Fox';
import { Penalties } from './game/Penalties';
import { FORTUNE, Fortunes } from './game/Fortunes';
import { COFFEE, CONE, Rests } from './game/Rests';
import { ONO } from './people/tales';
import { Squid } from './world/Squid';
import { Plough } from './game/Plough';
import { ROUND, SweetPotato } from './game/SweetPotato';
import { about, TURNS } from './game/seasonal';
import { Gathering } from './game/Gathering';
import { cropIds, goodIds, GOODS, yen, type CropId, type GoodId } from './game/goods';
import { HomeYard, LETTERS, WARDROBE_AT } from './game/HomeYard';
import { bodyFor, outfitOf, WEARS } from './people/wardrobe';
import { BOARD, Menus } from './game/Menus';
import { State } from './game/State';
import { Spots, type Spot } from './interaction/Spots';
import { TIER_NAMES } from './people/bonds';
import { clamp, damp } from './core/math';
import { ROAD_LIFT } from './world/Roadside';
import { Life } from './Life';
import { ALL, groups, Layer, Physics, RAPIER } from './core/Physics';
import { findAction, type Wanted, type Action } from './interaction/Interaction';
import { CAST, type VillagerId } from './people/cast';
import { bark } from './people/barks';
import { Grandpa, ON_THE_WATER } from './people/Grandpa';
import { Town } from './game/Town';
import { CoastBoat, LANDINGS, type LandingId } from './game/CoastBoat';
import { Bubbles } from './people/Bubbles';
import { createFestival } from './people/Festival';
import { Paths } from './people/Paths';
import { CharacterModel } from './player/CharacterModel';
import { HIP } from './player/rig';
import { Villager } from './people/Villager';
import { Player } from './player/Player';
import { WheelGrip } from './player/WheelGrip';
import { Coach } from './story/Coach';
import { Mail, mailed } from './story/letters';
import { POSTCARDS } from './story/postcards';
import { CHAPTERS, ENDING } from './story/quests';
import { Story, type Task, type TaskKind } from './story/Story';
import { Whale } from './story/Whale';
import { Card } from './ui/Card';
import { Dialogue, type Choice } from './ui/Dialogue';
import { fromHome } from './core/home';
import { Opening } from './game/Opening';
import { Hud, type Slip } from './ui/Hud';
import { IslandMap, type Marks } from './ui/IslandMap';
import { CornerMap } from './ui/CornerMap';
import { MapView } from './ui/MapView';
import { Ticker } from './ui/Ticker';
import { Update } from './ui/Update';
import { Calm } from './ui/Calm';
import { Panel } from './ui/Panel';
import { TruckPicture } from './ui/TruckPicture';
import { Portraits } from './ui/Portraits';
import { TouchControls } from './ui/TouchControls';
import { HANDLING, Truck } from './vehicle/Truck';
import { Ride } from './vehicle/Ride';
import { TRUCK } from './vehicle/TruckModel';
import { Dust } from './world/Dust';
import { Island } from './world/Island';
import { quayAt } from './world/Land';
import { openness } from './world/mainland';
import { pullIn } from './world/Verge';
import { FishTables } from './world/FishTables';
import { by, onIsland, PLACES, site, SITES, type SiteId } from './world/layout';
import { BOARD_AT } from './world/VillageBuildings';
import { shared } from './world/materials';
import { season, seasonOf, SEASON_DAYS, year, SEASON_NAMES, type SeasonId } from './world/Season';
import { PICNICS, Seasonal } from './world/Seasonal';
import { Sky } from './world/Sky';
import { tracks } from './world/Tracks';
import { Weather } from './world/Weather';
import { Benches } from './game/Benches';
import { Moves } from './game/Moves';
import { AFTER, BEFORE, CLEARED, TIED, Typhoon } from './game/Typhoon';

/**
 * Best first; the game steps down this list when frames run long. `light` draws simpler plants,
 * people and shadows, so it is only for machines that have shown they need it.
 */
const QUALITY = [
  { pixelRatio: 1.75, grass: 1, shadow: 2048, every: 1, light: false, film: 2 },
  { pixelRatio: 1.25, grass: 0.8, shadow: 2048, every: 1, light: false, film: 1 },
  { pixelRatio: 1.1, grass: 0.55, shadow: 2048, every: 1, light: false, film: 1 },
  { pixelRatio: 1, grass: 0.4, shadow: 1024, every: 2, light: true, film: 0 },
  { pixelRatio: 0.75, grass: 0.25, shadow: 512, every: 3, light: true, film: 0 },
];

const WASHED = ['Good as old', 'It was white all along', 'You found the number plate', 'Some of that was rust, so it\'s still there'];
/** What Iwata says over the engine. */
const IWATA = [
  ['I\'ve been moving this hill for thirty years. My wife says I should give it a name.', 'Pull up alongside me, and I\'ll do the rest.'],
  ['You always wave when you go past. Thank you. It\'s a quiet job, apart from the digger.'],
  ['Take the corners slowly with a full bed. If it slides out, somebody\'s garden goes without.'],
  ['My wife made me a cake in the shape of the digger. I didn\'t like to cut it.'],
];
const LANDSLIP = { x: 541.4, z: -1364.9, r: 7 };
const TRUCK_SPAWN = by('home', 6.4, 2.5);
const PLAYER_SPAWN = by('home', 3.2, 6.6, 0.9);
/** The view over the yard that a new game opens on. */
const FIRST_VIEW = Math.PI * 0.68;

/** What people call out when the island's only truck goes past. */
const CALLS = ['Oh, the truck! Have you got a minute?', 'Over here! I was hoping you\'d come by.', 'Are you carrying anything? Could you help me with something?', 'Just the person I wanted to see.'];
const MORNING = 6.5;
/** When the sun wakes you, if there's only a tent between you and it. */
const DAWN = 6.1;
/** What the note says when there's something to go and see. */
const NEWS = 'Something new in Minato';
/** The chapter about the coast boat. */
const BY_SEA = 4;
/** Where Grandpa waits, at the cape landing. */
const MEET = { x: 2330.5, z: -668.4, yaw: -1.9 };
type Passing = { near: number; speed: number; big: number };
const louder = (a: Passing, b: Passing) => (b.near > a.near ? b : a);
/** What the hall piano plays under each film: semitones from an A, with rests. */
const TUNES: (number | null)[][] = [
  [0, 4, 7, 4, 9, 7, 4, null, 2, 5, 9, 5, 7, 4, 0, null], [0, null, 0, 1, 0, null, 6, null, 0, null, 0, 1, 8, 6, 1, null],
  [0, null, 3, null, 7, null, 5, 3, 2, null, 0, null, -5, null, null, null], [0, 4, 7, 12, 11, 7, 4, 7, 9, 12, 9, 5, 7, 4, 2, null],
];
/** How far into the day (which starts at five) the evening's new notes go up. */
const EVENING = 12;
/** Hours since the island's day began, at five in the morning. */
const intoDay = (hour: number) => (hour + 19) % 24;

export class Game {
  /** Automated tests start from a clean slate, unless they're testing saves. */
  private debug = (new URLSearchParams(location.search).get('debug') ?? 'keep') !== 'keep';
  renderer!: WebGLRenderer;
  readonly scene = new Scene();
  private film: Film | null = null;
  private mood = new Mood();
  private darkUnder = underTruck();
  readonly physics = new Physics();
  input!: Input;
  sky!: Sky;
  readonly weather = new Weather();
  island!: Island;
  player!: Player;
  truck!: Truck;
  cargo!: Cargo;
  rig!: CameraRig;
  hud!: Hud;
  touch!: TouchControls;
  readonly villagers = new Map<VillagerId, Villager>();
  story!: Story;
  readonly coach = new Coach(this);
  readonly card = new Card();
  portraits!: Portraits;
  truckPicture!: TruckPicture;
  private bubbles!: Bubbles;
  private whale!: Whale;
  /** The task the marker is showing, by title. */
  readonly settings = new Settings();
  dialogue!: Dialogue;
  readonly state = new State();
  readonly spots = new Spots();
  readonly friends = new Friendship(this.state);
  deliveries!: Deliveries;
  readonly market = new Market(this.state, (id) => this.friends.tier(id));
  works!: Works;
  boat!: CoastBoat;
  town!: Town;
  grandpa!: Grandpa;
  private life!: Life;
  private paths!: Paths;
  private ways!: Paths;
  private route!: Route;
  /** What the mist goes by. */
  private get air() { const w = this.weather; return [w.hour, w.wet, w.now.rain, w.now.wind, w.now.mist] as const; }
  private shelves!: Shelves;
  private fishTables!: FishTables;
  garden!: Garden;
  private gates!: Gates;
  gathering!: Gathering;
  fishing!: Fishing;
  private rear!: RearView;
  readonly panel = new Panel();
  menus!: Menus;
  private yard!: HomeYard;
  private map!: IslandMap;
  mapView!: MapView;
  private corner!: CornerMap;
  private readonly ticker = new Ticker();
  private readonly calm = new Calm();
  /** What's being followed, as of this frame. */
  private goal: Task | undefined;
  private called = new Set<VillagerId>();
  private refused = new Set<VillagerId>();
  private saveIn = 30;
  private playing = false;
  private lastHour = 0;
  private birdsIn = 6;
  private festival = createFestival();
  private speaker: Villager | null = null;
  readonly sound = new Sound();
  readonly radio = new Radio();
  private dust = new Dust();
  driving = false;
  private wheelGrip = new WheelGrip();
  private gripAt = [new Vector3(), new Vector3()];
  action: Action | null = null;
  private seatBlend = 0;
  private seatFrom = { p: new Vector3(), q: new Quaternion() };
  private fading = false;
  private time = 0;
  private last = 0;
  private where = '';
  private puff = 0;
  private footfalls = 0;
  private frames = 0;
  private frameTime = 0;
  private quality = 0;
  private slowRun = 0;
  private before = 0;
  private from = 0;
  private settled = false;

  /** Everything, a piece at a time, so there's room to show how it's coming along. Each yield is how far through that is. */
  private *raise(canvas: HTMLCanvasElement): Generator<number, void> {
    const r = (this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(devicePixelRatio, QUALITY[0].pixelRatio));
    r.setSize(innerWidth, innerHeight);
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 0.82;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;

    this.input = new Input(canvas);
    this.touch = new TouchControls(this.input, canvas, document.getElementById('prompt')!);
    this.touch.onStir = () => this.calm.stir();
    canvas.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') this.calm.stir(); });
    if (this.input.touch) this.setQuality(1); // phones start a step down
    this.sky = new Sky(this.scene, r);
    this.weather.onThunder = (delay, near) => this.sound.thunder(delay, near);
    const sky = [...this.scene.children];
    yield 0.01;
    this.island = new Island(this.physics);
    yield* this.island.raise(this.physics, this.input.touch ? 1 : 3);
    this.setQuality(this.quality);
    this.scene.add(this.island.group);

    const t = this.island.terrain, ground = (x: number, z: number) => new Vector3(x, t.heightAt(x, z) + 0.05, z);
    yield 0.82;
    this.truck = new Truck(this.physics, t, ground(TRUCK_SPAWN.x, TRUCK_SPAWN.z), TRUCK_SPAWN.yaw);
    this.island.prepare(ground(PLAYER_SPAWN.x, PLAYER_SPAWN.z));
    this.player = new Player(this.physics, t, ground(PLAYER_SPAWN.x, PLAYER_SPAWN.z), PLAYER_SPAWN.yaw);
    this.cargo = new Cargo(this.physics, t, this.scene, this.truck, this.player);
    this.scene.add(this.truck.model.group, this.player.model.group, this.dust.points, this.darkUnder);

    // The quay slab sits above the terrain beneath it.
    const base = (x: number, z: number, near?: number) => quayAt(x, z)?.y ?? t.groundAt(x, z, near);
    // Given a height to look from, porches, steps and decks count too
    const ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 }), solid = groups(ALL, Layer.Static);
    // Never the truck, except for you: anybody standing on it as well as in its way would climb it as they pushed it up
    const floor = (x: number, z: number, near?: number, on = solid) => {
      const step = this.race?.tread(x, z); if (step) return step;
      const under = base(x, z, near);
      if (near === undefined) {
        if (under > 0.5) return under;
        // Over water there ought to be a pier
        ray.origin.x = x; ray.origin.y = 5; ray.origin.z = z;
        const deck = this.physics.world.castRay(ray, 5 - under, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, solid);
        return deck ? 5 - deck.timeOfImpact : under;
      }
      ray.origin.x = x; ray.origin.y = near + 0.4; ray.origin.z = z;
      const hit = this.physics.world.castRay(ray, 0.8, true, RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, on);
      if (hit && hit.timeOfImpact > 0) return Math.max(under, near + 0.4 - hit.timeOfImpact);
      return Math.abs(under - near) < 0.4 ? under : near;
    };
    // The surface of a road is drawn a little above the ground it lies on, and shoes belong on top of it
    this.player.raise = (x, z) => { const on = clamp(-t.roadClearance(x, z) / 0.3, 0, 1); return on && on * ROAD_LIFT * (t.surfaceAt(x, z) === 'paved' ? 1 : 0.35); };
    this.player.model.floor = (x, z, near) => floor(x, z, near, groups(ALL, Layer.Static | Layer.Truck)) + this.player.raise(x, z);
    const paths = (this.paths = new Paths(t));
    this.ways = waysOf(t); this.route = new Route(this.ways, paths);
    for (const def of CAST) {
      const v = new Villager(def, this.physics, floor, paths);
      this.villagers.set(def.id, v);
      v.model.floor = floor;
      v.onBark = (who, what) => { if (!this.festival.visible || what !== 'hello') this.bubbles.say(who, bark(def.id, what, this.friends.tier(def.id), Math.floor(Math.random() * 97))); };
    }
    this.life = new Life(t, this.physics, floor, () => {
      const v = this.truck.body.linvel(), at = this.truck.model.group.position;
      return {
        look: this.rig.look.setY(0).normalize(), hour: this.clock, dark: this.weather.dark, rain: this.weather.now.rain, wet: this.weather.wet, light: this.input.touch || this.quality > 1,
        truck: { x: at.x, y: at.y, z: at.z, yaw: this.truck.yaw, speed: this.truck.speed, velocity: v }, under: this.under, you: this.driving ? null : this.player.position, people: this.villagers.values(), blocked: [...(this.landslid ? [LANDSLIP] : []), ...(this.typhoon?.blocked ?? []), ...(this.snow?.blocked ?? [])],
      };
    });
    this.life.traffic.onHorn = (where) => { const d = where.distanceTo(this.driving ? this.truck.model.group.position : this.player.position); if (d < 70) this.sound.toot(1 / (1 + d / 12)); };
    this.scene.add(this.life.group);
    yield 0.88;
    this.bubbles = new Bubbles(this.scene, this.villagers);
    this.portraits = new Portraits(r, this.villagers);
    this.truckPicture = new TruckPicture(r, this.truck.model.group);
    this.whale = new Whale(this.scene);
    const fares = new Fares(paths, floor);
    this.story = new Story(this.state, this.scene, this.cargo, this.truck, floor, (id) => this.villagers.get(id)!.position, fares);
    this.story.onPaid = (_, earned) => { this.hud.toast(`For the delivery: ${yen(earned)}`); this.sound.coin(); };
    this.floor = floor;
    this.story.onDone = (q) => {
      // The first chapter shows you round; after that, what to follow is up to you
      if (this.story.chapter === 0 && this.state.s.following === q.title) this.follow(this.story.offers()[0]?.title ?? '');
      this.hud.toast(q.title, '済');
      if (q.id === 'board') setTimeout(() => this.hud.news('New in your notebook: other ways to find work', '受'), 7000);
      if (this.mailbox) { this.yard.post(true); if (!q.side && POSTCARDS.some((c) => c.done === this.story.ticked)) setTimeout(() => this.hud.news('There\'s a postcard from Grandpa in the letterbox by the road'), 6000); }
      this.yard.settle(this.story.chapter);
      this.sound.done();
      for (const id of new Set([q.from, ...q.steps.flatMap((s) => ('who' in s && s.who ? [s.who] : []))])) { this.friends.add(id, id === q.from ? 8 : 12); this.villagers.get(id)!.cheer(); }
      this.save();
    };
    this.story.onStep = (q) => {
      if (!this.state.s.quests[q.id] && this.story.chapter === 0) this.follow(q.title);
      this.sound.paper();
      const s = this.story.step(q);
      if (q.id === 'stamps' && !this.book.found) { this.book.find(); setTimeout(() => this.panel.show(this.menus.stampBook), 350); }
      if (q.id === 'garden' && s.kind === 'do' && s.deed === 'plant' && (['tomato', 'negi', 'cucumber', 'carrot'] as const).reduce((n, c) => n + (this.state.s.seeds[c] ?? 0), 0) < 3) this.state.s.seeds.tomato = (this.state.s.seeds.tomato ?? 0) + 3;
      if (q.id === 'festival' && this.state.s.quests.festival === 1) this.transition(() => this.holdFestival());
    };
    this.story.onArrive = (_, s) => { if (s.kind === 'carry') this.dialogue.start(this.counters.at(s.to)?.name ?? '', s.says); if (s.kind === 'go' && s.whale) this.whale.surface(() => this.sound.splash(true)); };
    this.story.onChapter = (n) => { if (n < CHAPTERS.length) this.openChapter(n); else this.finale(); };
    this.dialogue = new Dialogue(() => this.dialogue.next());
    this.scene.add(this.festival);

    this.deliveries = new Deliveries(this.state, this.scene, this.cargo, this.truck, floor, fares);
    this.deliveries.short = () => this.market.short().filter((q) => q.line !== 'net' && q.line !== 'lumber' && q.line !== 'rice' && q.line !== 'tea').map(({ buyer, line }) => {
      const to = BUYERS[buyer].place, all = goodIds.filter((g) => GOODS[g].group === line && GOODS[g].box && g !== 'trout' && g !== 'yellowtail' && about(g, season.id)), kind = all[(this.state.s.day * 7 + buyer.length * 3) % all.length] as CargoKind;
      return { to, kind, title: `${LINES[line][0].toUpperCase()}${LINES[line].slice(1)} for ${to === 'shop' ? 'Minato Shop' : PLACE[to].name}`, note: 'Your shelf\'s empty, and people have been asking.' };
    });
    this.mail = new Mail(this.state, (id) => this.story.isDone(id));
    this.deliveries.onBack = (job) => { if (!mailed(job.id)) return false; this.mail.refold(job.id); return true; };
    this.deliveries.onAccept = () => { this.story.deed('accept'); };
    this.deliveries.onDone = (job, earned) => {
      if (job.title === CANDLES) this.snow.candles(); if (job.title === LUNCHES) this.logs.fed(); if (job.title === CHARCOAL) this.tea.coal();
      this.hud.toast(`${job.title}: ${yen(earned)}`, '済');
      this.story.deed('deliver');
      const buyer = buyerIds.find((b) => BUYERS[b].place === job.to);
      if (buyer) for (const [k, n] of Object.entries(job.need) as [CargoKind, number][]) { const l = lineOf(k); if (l && BUYERS[buyer].takes[l]) this.market.sold(buyer, l, n); }
      this.sound.done();
      const who = job.who ?? PLACE[job.to].who;
      if (who) this.friends.add(who, job.who ? 12 : 4);
      this.save();
    };
    this.friends.onTier = (id, tier) => this.hud.toast(`${this.villagers.get(id)!.def.name}: ${TIER_NAMES[tier].toLowerCase()}`);
    this.friends.onPresent = (p) => { this.hud.toast(p.says); this.sound.done(); this.applyTruck(); };

    this.works = new Works(this.state, this.scene, this.cargo, this.truck, this.physics, this.island.lamps, this.spots, floor, fares, paths);
    this.town = new Town(this.state, this.physics, this.island.lamps, this.island.terrain, this.scene, this.spots, floor, () => [...this.villagers.keys()].reduce((n, id) => n + (this.state.s.bonds[id] ? this.friends.tier(id) : 0), 0));
    this.town.onSeen = (c) => { this.sound.done(); this.hud.announce(c.jp, c.title); if (c.people) this.hud.news(`${this.town.people} people live in Minato now`, '新'); if (this.state.s.following === NEWS) this.follow(''); };
    this.town.onTalk = (r, lines) => { r.talking = true; this.dialogue.start(r.who.name, lines, () => { r.talking = false; }); };
    this.spots.add({ x: 82.8, z: 135.9, r: 3.2, prompt: () => (this.town.has('morning') && !this.town.hush && this.weather.hour >= 6 && this.weather.hour < 13 ? 'Look round the market' : null), use: () => this.panel.show(this.menus.trade('morning')) });
    this.spots.add({ x: 66.1, z: 136.6, r: 1.7, prompt: () => (this.town.has('noodles') && !this.town.hush && this.weather.hour >= 17 && this.weather.hour < 23.4 ? 'Have a bowl of noodles (¥400)' : null), use: () => this.noodles() });
    yield 0.9;
    this.boat = new CoastBoat(this.physics, this.scene, this.truck, this.cargo, this.island.lamps, this.spots);
    this.boat.onBell = () => { if (this.typhoon.raging) { this.hud.toast('It\'s too rough to go out'); return; } this.sound.bell(); this.panel.show(this.menus.boat); };
    this.boat.onRing = (at) => { if (this.typhoon.raging) { this.hud.toast('It\'s too rough to go out'); return; } this.sound.bell(); this.transition(() => { this.boat.summon(at); this.state.s.boat = at; this.later(0.4); }); };
    this.grandpa = new Grandpa(this.scene, floor);
    this.grandpa.onSay = (text) => this.bubbles.say(this.grandpa, text);
    this.spots.add({ x: MEET.x, z: MEET.z, r: 2.4, prompt: () => (this.grandpa.whereabouts === 'landing' ? 'Talk to Grandpa' : null), use: () => this.meetGrandpa() });
    this.spots.add({ x: this.grandpa.step.x, z: this.grandpa.step.z, r: 2.1, prompt: () => (this.grandpa.whereabouts === 'home' && !this.grandpa.indoors ? 'Sit with Grandpa' : null), use: () => { this.grandpa.talking = true; this.dialogue.start('Grandpa', this.grandpa.chat(this.state.s.day), () => { this.grandpa.talking = false; }); } });
    this.shelves = new Shelves(this.scene, this.market, this.state, floor);
    this.fishTables = new FishTables(this.scene, (id) => this.island.terrain.siteHeight(site(id)));
    this.works.onLook = (f) => this.lookAt(f);
    this.works.onSwing = (_, at) => { this.sound.knock(); for (let i = 0; i < 5; i++) this.dust.emit(at.clone().add(new Vector3(Math.random() - 0.5, 0.2, Math.random() - 0.5)), new Vector3(0, 0.5, 0), '#cbb994', 0.3, 0.4, 0.9); };
    this.works.onStage = (f, stage, earned, done) => {
      this.sound.done(); this.sound.coin();
      this.hud.toast(stage.cost ? `${f.title}: ${done ? 'finished' : `${this.works.built(f)} of ${f.stages.length} done`}` : `${f.title}: ${yen(earned)}`, done ? '直' : undefined);
      if (done && f.id === 'coastboat') { this.story.deed('boat'); this.sound.foghorn(); }
      if (f.who) { this.friends.add(f.who, 18); if (done) this.villagers.get(f.who)!.cheer(); }
      for (const id of f.all ?? []) this.friends.add(id, 6);
      if (done && this.state.s.following === f.title) this.follow('');
      const v = f.who && this.villagers.get(f.who), near = v && !v.indoors && v.position.distanceTo(this.player.position) < 25;
      const says = done ? f.thanks : stage.says ? [stage.says] : [];
      if (says.length) setTimeout(() => { if (near && v) { this.speaker = v; v.talking = true; this.speak(v, says); } else this.dialogue.start(f.title, says); }, 900);
      this.applyWorks();
      this.sendAlong(true);
      this.save();
    };
    this.rear = new RearView(this.truck, [this.island.lamps.scale, this.dust.scale], () => [...this.island.small, this.player.model.group]);
    this.gates = new Gates(this.state, this.truck, this.cargo);
    this.gates.onMove = (open) => { this.sound.gate(open); };
    this.gates.onRefuse = (why) => { this.sound.knock(); this.hud.toast(why); };
    this.garden = new Garden(this.state, this.scene, t, this.spots);
    this.plough = new Plough(this.state, t, this.truck);
    this.plough.onDone = (title, pay) => { this.hud.toast(`${title}: ${yen(pay)}`, '済'); this.sound.done(); this.friends.add('riku', 2); };
    this.ice = new IceRun(this.state, this.physics, t, this.truck, this.cargo, this.weather, this.scene, this.island.lamps, this.spots, floor, fares, () => this.iceHouse(), () => this.stand.trading);
    this.earth = new EarthRun(this.state, this.physics, this.truck, this.cargo, this.scene, this.spots, floor, fares);
    this.earth.onSay = (what) => this.hud.toast(what);
    this.earth.onScoop = (part, near) => { if (part === 'dig') this.sound.dig(); else { this.sound.pour(); this.sound.thud(2.2 * near); } };
    this.earth.onSlump = (near) => this.sound.slump(near); this.earth.onLand = (near) => this.sound.thud(3 * near);
    this.earth.onDust = (at, v) => this.dust.emit(at, v, '#8a6d50', 0.55, 0.3, 1.1);
    this.earth.onDone = (title, pay, much, thanks) => { this.hud.toast(`${title}: ${much > 0.93 ? 'a full bed, tipped out' : `${Math.round(much * 100)}% of a bed got here`}. ${yen(pay)}`, '済'); this.hud.toast(thanks); this.sound.done(); if (this.state.s.following === title) this.follow(''); this.save(); };
    this.earth.onTalk = (r) => { r.talking = true; const lines = this.earth.fitted ? IWATA[this.state.s.day % IWATA.length] : ['Are you after some earth? This is good black stuff, all the way down. You\'ll be shovelling for a week with that bed, though.', 'Ask Daigo to fit a tipping bed. Then you only have to stop and pull a lever.']; this.dialogue.start('Iwata', lines, () => { r.talking = false; }, [{ label: 'Who wants earth?', act: () => this.panel.show(this.menus.earth) }, { label: 'Goodbye' }]); };
    this.book = new StampBook(this.state, this.physics, this.scene, this.spots, floor);
    this.book.onLook = () => this.panel.show(this.menus.stampBook);
    this.book.onEmptyHanded = () => this.dialogue.start('A stamp on a chain', ['There\'s a little roof here, with an ink pad and a wooden stamp under it.', 'It\'s for a travelling stamp book, and you haven\'t got one. Haru might know something about it.']);
    this.only = new OnlyHere(this.state, this.cargo);
    this.list = this.works.list = this.only.list = new ShoppingList(this.cargo, () => [...this.works.demands, ...this.only.demands], () => this.state.s.following);
    this.only.hour = () => intoDay(this.weather.hour); this.only.onMade = (q) => this.made(q);
    this.spots.add({ ...by('observatory', 1.2, 5.3), r: 1.6, prompt: () => (!this.only.has('glass') ? 'Look at the telescope' : this.clearNight ? 'Look through the telescope' : null), use: () => this.stargaze() });
    this.spots.add({ ...by('konbini', 1.5, 0.95), r: 1.7, prompt: () => (this.only.turns ? `Turn the handle (${yen(TURN)})` : 'Look at the toy machine'), use: () => this.capsule() });
    this.book.onStamp = (s, all) => this.stamped(s, all);
    this.wash = new Wash(this.state, this.truck, this.dust, this.scene, this.spots, floor);
    this.wash.onStart = () => this.sound.hose(3); this.wash.onDone = () => { this.hud.toast(WASHED[this.state.s.day % WASHED.length]); this.sound.done(); this.save(); };
    this.stand = new IceStand(this.state, this.physics, this.scene, this.spots, floor, () => this.weather.hour, () => this.works.isDone('beachhut'), () => this.typhoon.raging);
    this.stand.onTalk = this.town.onTalk;
    this.counters = new Counters(this.physics, this.scene, this.spots, floor, () => this.weather.hour, () => this.state.s.day, (shop) => shop !== 'grocer' || this.market.open('grocer'), (who) => { const v = this.villagers.get(who)!; return !v.indoors && (v.atWork || v.position.distanceTo(this.player.position) < 3); });
    this.counters.onTalk = (r, lines, shop) => { r.talking = true; this.dialogue.start(r.who.name, lines, () => { r.talking = false; }, [{ label: !buyerIds.some((b) => BUYERS[b].place === shop) ? 'Buy something' : SELLERS.some((s) => s.place === shop) ? 'Buy and sell' : 'Sell something', act: () => this.serve(shop) }, { label: 'Goodbye' }]); };
    this.counters.onBell = (shop) => { this.sound.bell(); this.serve(shop); };
    this.stand.onLook = () => { this.stand.natsue.talking = true; this.panel.show(this.menus.shavedIce); };
    this.stand.onSign = () => this.dialogue.start('The ice stand', season.is('summer') ? ['"Open half past nine until half past five. If it\'s pouring, I\'ve gone home."'] : ['"Closed until the summer. See you then! Natsue."']);
    this.stand.onSit = (at) => this.stay(at, 0.3, 0.16);
    this.stand.onUp = (to, yaw, f, done) => {
      this.getUp(to, yaw);
      if (!done) return;
      this.hud.toast(f.after, '氷');
      if (f !== ISAMU && this.stand.flavours.includes(ISAMU) && !this.state.s.shaved!.tried.includes('isamu')) this.hud.toast('That\'s all four flavours. Natsue is pointing at a bigger bowl');
      this.save();
    };
    Villager.mended = (id) => (id.startsWith('quest:') ? this.story.open(id.slice(6)) : this.works.isDone(id));
    const kenta = this.villagers.get('kenta')!;
    this.penalties = new Penalties(this.state, this.scene, this.spots, this.player.model, kenta, floor, () => this.works.isDone('goals'), () => this.typhoon.raging || this.festival.visible);
    this.penalties.onStart = (at) => { if (!this.cargo.held) this.stay(at, 0, 0.12); };
    this.penalties.onUp = (to, yaw) => this.getUp(to, yaw);
    const over = by('playground', 0.5, 12.6), voice = { position: new Vector3(over.x, floor(over.x, over.z), over.z), tall: 2, indoors: false, talking: false }; // over the goal, or he'd be hidden by his own remarks
    this.penalties.onSay = (line) => this.bubbles.say(voice, line);
    this.penalties.onKick = () => this.sound.thud(1.8);
    this.penalties.onResult = (r) => { if (r === 'goal') this.sound.coin(); else if (r === 'post') this.sound.knock(); else if (r === 'save') this.sound.thud(1.2); };
    this.penalties.onEnd = (n, best) => {
      this.hud.toast(`${n} out of 5${best && n ? ', your best yet' : ''}`, '球');
      if (n >= 4) this.sound.done();
      const log = this.state.s.goals!; if (log.day !== this.state.s.day) { log.day = this.state.s.day; this.friends.add('kenta', 4); }
      this.save();
    };
    this.penalties.onNobody = () => this.hud.toast('You need somebody in goal. Kenta\'s here before school, from noon until four, and after tea');
    this.rests = new Rests(this.state, this.scene, this.spots, this.player.model, this.dust, floor, () => this.weather.hour, (id) => this.works.isDone(id), () => this.typhoon.raging);
    const camp = (this.camp = new Camp(this.state, this.physics, t, this.truck, this.scene, this.spots, this.island.lamps, this.dust, (x, z) => this.floor(x, z)));
    camp.onSay = (text) => this.hud.toast(text, '野'); camp.onChange = () => { this.applyTruck(); this.save(); }; camp.fade = (fn) => this.transition(fn);
    camp.onSound = (what) => { this.sound.rustle(); if (what === 'pegs') { this.sound.knock(); setTimeout(() => this.sound.knock(), 420); } };
    camp.bad = () => (this.typhoon.eve || this.typhoon.raging ? 'Not tonight. There\'s a typhoon coming' : null);
    camp.onUp = () => { const { x, z, yaw } = camp.outside; this.player.teleport(new Vector3(x, this.floor(x, z) + 0.05, z), yaw + Math.PI); this.rig.cut(yaw + Math.PI, false); };
    camp.onSleep = () => this.bedtime(true);
    this.gates.other = (who) => (this.cargo.held ? null : camp.atRack(who));
    this.rests.camp = (p) => (camp.seat(p) ? camp.side : 0);
    this.rests.campThought = () => { const l = camp.at!; return sitting(l.x, l.z, { night: this.weather.night > 0.6, rain: this.weather.now.rain > 0.12, fireflies: this.rests.glowing() }); };
    this.rests.onChoose = (settle) => { if (!this.fading && !this.cargo.held) this.transition(settle); };
    this.rests.onSettle = (at, side, pitch) => this.stay(at, side, pitch);
    this.rests.onUp = (to, yaw) => this.getUp(to, yaw);
    this.rests.onCoffee = (first) => {
      if (this.cargo.held) return false;
      const v = this.villagers.get('sachiko')!;
      if (first) { this.friends.add('sachiko', 4); this.bubbles.say(v, 'Sit down! It\'s nearly ready.'); return true; }
      if (!this.state.pay(COFFEE)) { this.hud.toast('You can\'t afford a coffee just now'); return false; }
      this.sound.coin(); return true;
    };
    this.rests.look = () => this.rig.yaw;
    this.rests.others = () => this.people();
    this.rests.onMove = (at) => this.player.position.set(at.x, at.y + 0.1, at.z);
    this.rests.onCone = () => {
      if (this.cargo.held) return false;
      if (!this.state.pay(CONE)) { this.hud.toast('You can\'t afford an ice cream just now'); return false; }
      this.sound.coin(); return true;
    };
    const ono = this.villagers.get('ono')!;
    this.rests.company = () => ono.sitting;
    this.rests.glowing = () => this.island.fireflies > 0.3 && this.weather.now.rain < 0.2;
    this.fortunes = new Fortunes(this.state, this.spots, () => this.weather.hour, () => this.works.isDone('shrinelights') && !this.typhoon.raging);
    this.fortunes.onDraw = (title, lines) => { this.sound.coin(); this.dialogue.start(title, lines); };
    this.fortunes.onShort = () => this.hud.toast(`A fortune is ${yen(FORTUNE)}, and you can't afford one just now`);
    this.deliveries.bonus = () => (this.fortunes.has('road') ? 1.1 : 1);
    this.friends.warm = () => this.fortunes.has('people');
    this.squid = new Squid(this.scene);
    this.wildAndFilms(); this.gatherings();
    this.waterside(); this.dirtbike();
    this.rests.onBath = () => { this.sound.splash(true); if (this.bathed !== this.state.s.day) { this.bathed = this.state.s.day; this.friends.add('setsu', 3); } };
    this.rests.onThought = (line, stamp, id) => {
      if (id === 'tower') this.friends.add('keeper', 2);
      // Ono has a story, one a day until he runs out
      const sat = this.rests.log, told = sat.tales ?? 0;
      if (id === 'stop' && ono.sitting) {
        this.friends.add('ono', 3);
        if (told < ONO.length && sat.tale !== this.state.s.day && !this.dialogue.open && !this.panel.open) { sat.tales = told + 1; sat.tale = this.state.s.day; this.speak(ono, ONO[told]); return; }
      }
      this.hud.toast(line, stamp);
      // Whoever is sitting nearby has something to say too
      const next = [...this.villagers].find(([, v]) => !v.indoors && !v.walking && v.position.distanceTo(this.player.position) < 3.4);
      if (next) setTimeout(() => { if (this.rests.on) this.bubbles.say(next[1], this.friends.smallTalk(next[0], this.weather.now.rain > 0.12 ? 'rain' : this.weather.night > 0.6 ? 'night' : null)); }, 3500);
    };
    this.ice.onDone = (title, pay, left, thanks, to) => { if (to === 'icehut') this.stand.thank(); this.hud.toast(`${title}: ${Math.round(left * 100)}% of it got here. ${yen(pay)}`, '済'); this.hud.toast(thanks); this.sound.done(); if (this.state.s.following === title) this.follow(''); this.save(); };
    this.ice.onLost = (title) => { this.hud.toast(`${title}: nothing left but a wet truck`); if (this.state.s.following === title) this.follow(''); };
    this.ice.onDrip = (at) => this.dust.emit(at.clone().add(new Vector3((Math.random() - 0.5) * 0.5, -0.1, (Math.random() - 0.5) * 0.4)), new Vector3(0, -0.6, 0), '#cfe6ee', 0.07, 0.55, 0.5);
    this.potato = new SweetPotato(this.state, t, this.truck, this.cargo, this.life.walkers, this.scene, this.spots, floor);
    this.potato.onSay = (who, text) => this.bubbles.say(who, text);
    this.potato.onSold = () => this.sound.coin();
    this.potato.onOut = (took) => { this.hud.toast(`Sold out. ${yen(took)} today`, '芋'); this.sound.done(); if (this.state.s.following === ROUND) this.follow(''); this.save(); };
    this.potato.onVillager = (v) => { this.friends.add(v.def.id, 2); this.bubbles.say(v, 'Could I have one, please? A big one!'); };
    this.potato.onSmoke = (at) => this.dust.emit(at, new Vector3((Math.random() - 0.5) * 0.15, 0.55, (Math.random() - 0.5) * 0.15), '#d9d9d6', 0.17, 0.2, 2.2);
    this.potato.crowd = () => this.snow.crowd && Math.hypot(this.truck.model.group.position.x - PLACE.upstore.drop.x, this.truck.model.group.position.z - PLACE.upstore.drop.z) < 90;
    this.potato.onFit = () => { this.applyTruck(); this.sound.thud(2.2); this.save(); };
    this.potato.onBlocked = () => this.hud.toast('Clear the front of the bed first. It goes behind the cab');
    yield 0.93;
    this.ride = new Ride(this.truck);
    this.benches = new Benches(this.state, this.truck, this.ride, this.cargo, this.scene, fares, floor);
    this.benches.onSay = (who, text) => this.bubbles.say(who, text);
    this.benches.onNote = (text) => this.hud.toast(text);
    this.benches.onFit = () => this.applyTruck();
    this.benches.onDone = ({ title, pay, ease, to }) => { this.hud.toast(`${title}: ${yen(pay)}${ease >= 0.9 ? ', with something extra for the driving' : ''}`, '済'); this.sound.done(); const { who } = PLACE[to]; if (who) this.friends.add(who, 3); if (this.state.s.following === title) this.follow(this.benches.tasks(this.weather.hour)[0]?.title ?? ''); this.save(); };
    this.moves = new Moves(this.state, this.physics, this.island.lamps, this.truck, this.ride, this.cargo, this.scene, this.spots, fares, floor);
    this.town.others = () => this.moves.people;
    this.moves.onSay = (text) => this.hud.toast(text);
    this.moves.onKnock = () => this.sound.knock();
    this.moves.onTalk = this.town.onTalk;
    this.moves.onDone = (f, pay, whole) => {
      if (this.state.s.following.startsWith('Moving day')) this.follow('');
      this.transition(() => {
        this.moves.restore(); this.town.look(); this.sound.done(); this.hud.announce('引越し', `Home, for ${f.name}`);
        setTimeout(() => this.dialogue.start(f.folk[0].name, f.thanks), 1400);
        // Once the title has gone, since on a phone they'd sit on top of it
        setTimeout(() => { this.hud.toast(`${Math.round(whole * 100)}% in one piece. ${yen(pay)}`, '済'); this.hud.news(`${this.town.people} people live here now`, '新'); }, 3600); this.save();
      });
    };
    this.typhoon = new Typhoon(this.state, this.physics, t, this.truck, this.cargo, this.weather, this.scene, this.spots, floor);
    this.typhoon.onSay = (text) => this.hud.toast(text);
    this.typhoon.onKnot = () => this.sound.thud(1.2);
    this.typhoon.onTied = (l) => { this.hud.toast(`Tied down ${l.name}: ${yen(TIED)}`, '済'); this.sound.done(); this.friends.add(l.who, 8); if (!this.typhoon.tasks().length) { this.hud.toast('That\'s everything. Get home before the typhoon arrives'); if (this.state.s.following === BEFORE) this.follow(''); } this.save(); };
    this.typhoon.onCleared = (left) => { this.hud.toast(`Off the road: ${yen(CLEARED)}`, '済'); this.sound.done(); this.friends.add('riku', 4); if (!left) { this.hud.toast('Every road on the island is open again'); if (this.state.s.following === AFTER) this.follow(''); } this.save(); };
    this.scene.add((this.seasonal = new Seasonal(t)).group);
    for (const p of PICNICS) this.spots.add({ ...p, r: 2.2, prompt: () => (year.uBloom.value > 0.5 ? 'Sit a while under the blossom' : null), use: () => this.hanami() });
    this.gathering = new Gathering(this.state, this.island.group, t, this.spots);
    this.fishing = new Fishing(this.state, this.scene, this.player, t);
    this.yard = new HomeYard(this.scene, t);
    yield 0.97;
    this.map = new IslandMap(t);
    this.corner = new CornerMap(this.map, () => { if (this.free) this.menus.open('map'); });
    this.mapView = new MapView(this.map, () => this.marks, { get: () => this.settings.now.corner, flip: () => this.settings.set('corner', !this.settings.now.corner) });
    this.menus = new Menus(this);
    if (saves.testing) testBadge(() => { if (this.free) this.menus.openTest(); });
    for (const s of [this.garden, this.gathering, this.fishing]) s.say = (text) => this.hud.toast(text);
    this.garden.onWork = (what) => { if (what === 'water') this.sound.pour(); else if (what === 'plant') this.sound.dig(); else this.sound.rustle(); if (what !== 'harvest') this.story.deed(what); };
    this.fishing.onCatch = () => { this.story.deed('catch'); if (this.skiff.aboard && this.fishing.amongBirds) this.gulls.took(); };
    this.gathering.onPick = () => this.sound.rustle();
    this.fishing.onSplash = (big) => this.sound.splash(big);
    this.panel.onClose = () => { if (this.opening) { this.hud.aside(false); this.menus.front = false; return; } this.input.lockPointer(); this.menus.leaving(); };
    // Escape belongs to the browser while it holds the mouse; letting go of the mouse is how we hear about it
    document.addEventListener('pointerlockchange', () => { if (!this.input.locked && !this.input.touch && this.free && !this.auction.on) this.menus.open(); });
    this.dialogue.onAnswered = () => { if (!this.panel.open && !this.dialogue.open) this.input.lockPointer(); };
    this.placeSpots();

    this.rig = new CameraRig(this.physics, t);
    // The radio's own knob is the same one as everybody else's now
    if (this.radio.kept.volume !== 1) { this.settings.set('music', Math.round(Math.sqrt(this.radio.kept.volume) * 10) / 10); this.radio.set({ volume: 1 }); }
    this.settings.onChange = () => this.applySettings();
    this.rig.view = this.settings.now.view; // before you're put back in your seat
    const saved = this.state.load(), found = saves.now;
    if (saved && this.debug) this.state.clear();
    yield 0.98;
    this.applyState();
    if (!this.debug) this.opening = new Opening(this.island.terrain, this.scene, this.rig.camera, this.truck.model.group, [...sky, this.island.group, this.darkUnder, this.seasonal.group]);
    const front = () => { this.hud.aside(true); this.menus.front = true; };
    this.hud = new Hud(saved && !this.debug ? `day ${this.state.s.day}` : null, (fresh) => {
    this.hud.onNews = (text, stamp) => { const s = this.state.s, day = (s.news ?? []).filter((n) => n.day === s.day && n.text !== text); s.news = [...day, { day: s.day, text, stamp }].slice(-14); };
      // Played somewhere else since this page was opened
      if (!fresh && !this.debug && saves.now !== found) { location.reload(); return; }
      // These want the tap itself
      this.input.lockPointer(); this.sound.start(); this.radio.begin();
      if (!this.opening) { this.begin(fresh); return; }
      this.transition(() => { this.opening!.end(); this.opening = null; this.island.adrift = 0.12; if (!fresh) this.applyState(); this.begin(fresh); });
    }, () => { front(); this.menus.open('options'); }, saved || this.debug || !fromHome() ? null : () => { front(); this.menus.openSave(); });
    if (!saved && !this.debug) void this.radio.fresh();
    this.radio.onChange = () => { if (this.menus.tuning) this.panel.refresh(); };
    // Two pictures it would be a pity to stop and draw on the road
    const warm = () => { if (this.island.terrain.charted) this.map.warm(); else setTimeout(warm, 500); };
    if (!this.debug) setTimeout(warm, 300);
    this.radio.onAir = (station, song) => { if (this.settings.now.songs) this.ticker.say(song ? [song.artist, song.title].filter(Boolean).join(' · ') : station.name, song ? station.name : 'On the radio'); };
    this.radio.mixer = () => this.sound.mixer;
    this.radio.onNews = (text) => { if (!this.menus.tuning) this.hud.toast(text); };
    this.applySettings();
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    addEventListener('pagehide', () => this.save());
    canvas.addEventListener('webglcontextlost', () => this.blackout());
    new Update(() => (this.boat.voyage ? 'Once the boat has tied up' : this.save() ? true : 'Not while it can\'t save'));
    addEventListener('resize', () => { r.setSize(innerWidth, innerHeight); this.rig.resize(); });
    this.physics.world.step(); // prime the query structures before the first frame
  }

  /** Off you go, from wherever the game was left or from the first morning. */
  private begin(fresh: boolean) {
    if (fresh) this.startAgain();
    saves.claim(); this.unsaved.show(this.state.trouble);
    if (this.state.rescued) this.hud.toast(`Your last save wouldn't open, so this is the spare copy, from day ${this.state.rescued}`);
    this.playing = true;
    if (this.state.rescued) this.save();
    if (this.debug) return;
    if (!this.state.s.met) setTimeout(() => this.openChapter(0), 700);
    // Finished before there was any more of it: his last letter has come since
    else if (this.story.chapter === BY_SEA && this.story.offers()[0]?.id === 'coast' && this.state.s.following !== this.story.offers()[0].title) setTimeout(() => this.openChapter(BY_SEA), 1200);
  }

  /** Build it all. `on` hears how far along it is, and can hold things up while that's shown. */
  async build(canvas: HTMLCanvasElement, on: (done: number) => Promise<void>) { void loads(); for (const done of this.raise(canvas)) await on(done); await on(1); }

  /** Fetch whoever is needed for the first look round. */
  async meet() {
    const at = this.player.position;
    await Promise.all([Promise.race([loads(), new Promise((r) => setTimeout(r, 4000))]), this.player.model.sketch(), this.player.model.refine(), ...[...this.villagers.values()].filter((v) => v.position.distanceTo(at) < 60).map((v) => v.model.sketch())]);
  }

  // ---- days, saves and starting over -------------------------------------------------

  /** What a shop has to show you. */
  private serve(shop: PlaceId) { this.panel.show(shop === 'shop' ? this.menus.shop : shop === 'farm' ? this.menus.seeds : this.menus.trade(shop)); }
  /** Doors, boards and shelves around the village. */
  private placeSpots() {
    const T = this.island.terrain, home = SITES.find((s) => s.kind === 'home')!, hall = SITES.find((s) => s.kind === 'hall')!, y = T.siteHeight(home);
    this.spots.add({ ...by('home', -0.5, 1.2), y, r: 1.9, prompt: () => 'Sleep until morning', use: () => this.bedtime() });
    this.spots.add({ ...by('home', LETTERS.x, LETTERS.z), y, r: 1.7, prompt: () => (this.post > 0 ? 'Read the postcard' : this.mail.waiting ? 'Read the letter' : null), use: () => (this.post > 0 ? this.readPost() : this.readLetter()) });
    this.spots.add({ ...by('home', 3.4, -2), y, r: 1.7, prompt: () => 'Open the storage', use: () => this.panel.show(this.menus.store) });
    this.spots.add({ ...by('home', WARDROBE_AT.x, WARDROBE_AT.z + 1.3), y, r: 1.7, prompt: () => (this.cargo.held ? null : 'Open the wardrobe'), use: () => this.panel.show(this.menus.wardrobe) });
    const c = Math.cos(hall.rot), s = Math.sin(hall.rot);
    for (const f of FINDS) {
      const { p } = pullIn(T, f);
      this.spots.add({ x: p.x, z: p.z, r: 2.9, prompt: () => f.prompt, use: () => {
        this.dialogue.start(f.title, f.says);
        if (this.state.s.found.includes(f.id)) return;
        this.state.s.found.push(f.id); this.sound.paper();
        const n = this.state.s.found.length;
        this.hud.toast(n === FINDS.length ? 'That was the last page. You\'ve stopped at all of them' : `Found along the way: ${n} of ${FINDS.length}`);
      } });
    }
    this.spots.add({ ...by('station', 11.6, -1.8), r: 2.2, prompt: () => (this.state.s.stall.cash ? 'See how your stall has done' : 'Set up your stall'), use: () => this.panel.show(this.menus.stall()) });
    this.spots.add({ ...by('upstore', SHELF.x, SHELF.z + 1.05), r: 1.9, prompt: () => (!this.works.isDone('upstoreroof') || this.cargo.held ? null : this.state.s.shelf?.cash ? 'See what has sold' : 'Fill your shelf'), use: () => this.panel.show(this.menus.stall('upstore')) });
    this.spots.add({ x: hall.x + BOARD_AT.x * c + BOARD_AT.z * s, z: hall.z - BOARD_AT.x * s + BOARD_AT.z * c, y: T.siteHeight(hall), r: 2.2, prompt: () => 'Read the delivery board', use: () => { if (this.state.s.following === BOARD) this.follow(''); this.panel.show(this.menus.board); } });
  }

  /** A truck that was saved up in the air comes down, with whatever was on it. */
  private bringDown() {
    const s = this.state.s, at = s.truck;
    if (this.state.from < 4) this.offOldTracks();
    if (!at) return;
    // Shops have put counters out since some saves were made, and it may have been parked just there
    for (const [id, c] of Object.entries(COUNTERS) as [SiteId, Counter][]) {
      const q = by(id, c.x, c.z, c.yaw);
      if (c.window || (id === 'grocer' && !this.market.open('grocer')) || Math.hypot(q.x - at[0], q.z - at[2]) > 2.9) continue;
      const dx = q.x + Math.sin(q.yaw) * 3.4 - at[0], dz = q.z + Math.cos(q.yaw) * 3.4 - at[2];
      for (const k of s.cargo ?? []) if (Math.hypot(k.p[0] - at[0], k.p[2] - at[2]) < 3) { k.p[0] += dx; k.p[2] += dz; }
      at[0] += dx; at[2] += dz;
    }
    const [x, y, z] = at, ground = quayAt(x, z)?.y ?? this.island.terrain.groundAt(x, z, y + 1), drop = y - ground;
    if (drop < 1.6 || ground < 0.4 || this.boat.carries({ x, y, z })) return;
    for (const c of s.cargo ?? []) if (Math.hypot(c.p[0] - x, c.p[2] - z) < 3 && Math.abs(c.p[1] - y) < 3) c.p[1] -= drop - 0.05;
    at[1] = ground + 0.05;
    const yaw = new Vector3(0, 0, 1).applyQuaternion(new Quaternion(at[3], at[4], at[5], at[6]));
    if (new Vector3(0, 1, 0).applyQuaternion(new Quaternion(at[3], at[4], at[5], at[6])).y < 0.9) { const a = Math.atan2(yaw.x, yaw.z) / 2; at.splice(3, 4, 0, Math.sin(a), 0, Math.cos(a)); }
  }

  /** Make the world match the saved state. Used for loading, and for starting again. */
  /** The two summit tracks don't go where they did. Whatever was left on the old ones goes to the nearest bit of the new, facing along it. */
  private offOldTracks() {
    const s = this.state.s, t = this.island.terrain, turn = new Quaternion(), q = new Quaternion(), v = new Vector3();
    this.state.from = 4;
    for (const id of ['summit', 'star'] as const) {
      const old = new Road({ id, kind: 'gravel', width: 3.4, points: OLD_TRACKS[id] }), road = t.road(id);
      const lost = (x: number, z: number) => !!old.within(x, z, 7) && t.clearance(x, z) > 0;
      const put = (x: number, z: number) => { const i = Math.max(6, Math.min(road.count - 16, road.nearest(x, z).i)); return { p: road.at(i), d: road.dir(i) }; };
      const at = s.truck;
      if (at && lost(at[0], at[2])) {
        const { p, d } = put(at[0], at[2]), [x, y, z] = at; q.set(at[3], at[4], at[5], at[6]); v.set(0, 0, 1).applyQuaternion(q);
        const now = Math.atan2(v.x, v.z), way = v.x * d.x + v.z * d.z < 0 ? Math.PI : 0, h = t.groundAt(p.x, p.z, p.y + 1) + 0.25;
        turn.setFromAxisAngle(v.set(0, 1, 0), Math.atan2(d.x, d.z) + way - now);
        const move = (o: number[]) => { v.set(o[0] - x, o[1] - y, o[2] - z).applyQuaternion(turn); o[0] = p.x + v.x; o[1] = h + v.y; o[2] = p.z + v.z; };
        for (const c of s.cargo ?? []) if (Math.hypot(c.p[0] - x, c.p[2] - z) < 3 && Math.abs(c.p[1] - y) < 3) { move(c.p); q.set(c.q[0], c.q[1], c.q[2], c.q[3]).premultiply(turn); c.q = q.toArray(); }
        q.set(at[3], at[4], at[5], at[6]).premultiply(turn); move(at); at.splice(3, 4, ...q.toArray());
      }
      const you = s.you?.p;
      if (you && lost(you[0], you[2])) {
        const near = put(at?.[0] ?? you[0], at?.[2] ?? you[2]), by = at && Math.hypot(at[0] - near.p.x, at[2] - near.p.z) < 3 ? 2 : 0;
        you[0] = near.p.x - near.d.z * by; you[2] = near.p.z + near.d.x * by; you[1] = t.groundAt(you[0], you[2], near.p.y + 1);
      }
      for (const c of s.cargo ?? []) if (lost(c.p[0], c.p[2])) { const { p } = put(c.p[0], c.p[2]); c.p[0] = p.x; c.p[2] = p.z; c.p[1] = t.groundAt(p.x, p.z, p.y + 1) + 0.5; }
    }
  }
  private applyState() {
    const s = this.state.s, t = this.island.terrain;
    this.boat.launch(this.works.isDone('coastboat'), s.boat);
    if (!this.debug || s.day > 1) { this.weather.hour = s.hour; this.weather.set(s.weather, true); this.weather.mud = s.mud ?? this.weather.mud; }
    this.lastHour = this.weather.hour;
    this.calendar(); this.weather.settle();
    this.island.mist.settle(...this.air);
    if (this.staying || this.skiff.aboard || this.bike.riding) this.player.setActive(true);
    this.stand.forget(this.player.model); this.rests.forget(); this.penalties.forget(); this.films.forget(); this.fox.forget(); this.boar.forget(); this.auction.forget(); this.stars.forget(); this.snow.forget(); this.logs.forget(); this.tea.forget(); this.race.forget();
    if (this.driving) { this.driving = this.truck.occupied = false; this.player.setActive(true); }
    this.truck.model.group.updateMatrixWorld();
    // The ground has been reshaped here and there, so nothing is left buried in it
    this.bringDown();
    if (s.truck) s.truck[1] = Math.max(s.truck[1], t.groundAt(s.truck[0], s.truck[2], s.truck[1] + 1) + 0.02);
    if (s.you) s.you.p[1] = Math.max(s.you.p[1], t.groundAt(s.you.p[0], s.you.p[2], s.you.p[1] + 1));
    const [x, h, z, ax, ay, az, aw] = s.truck ?? [TRUCK_SPAWN.x, t.heightAt(TRUCK_SPAWN.x, TRUCK_SPAWN.z) + 0.05, TRUCK_SPAWN.z, 0, 0, 0, 1], b = this.truck.body;
    b.setTranslation({ x, y: h, z }, true); b.setRotation({ x: ax, y: ay, z: az, w: aw }, true);
    b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.physics.snap(b);
    // Saves from before your own place was kept: if the truck is out somewhere, you're in it, not stranded at home.
    const you = s.you, driving = you?.driving ?? (!!s.truck && Math.hypot(x - PLAYER_SPAWN.x, z - PLAYER_SPAWN.z) > 25);
    if (driving) this.player.teleport(new Vector3(x, h, z), this.truck.yaw);
    else if (you) this.player.teleport(new Vector3(you.p[0], you.p[1] + 0.05, you.p[2]), you.yaw);
    else this.player.teleport(new Vector3(PLAYER_SPAWN.x, t.heightAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z) + 0.05, PLAYER_SPAWN.z), PLAYER_SPAWN.yaw);
    if (driving) { this.takeSeat(); this.seatBlend = 1; }
    this.rig.cut(driving ? this.truck.yaw : you?.yaw ?? FIRST_VIEW, driving);
    this.island.prepare(this.player.position);
    for (const i of [...this.cargo.items]) this.cargo.remove(i);
    let held: CargoItem | null = null;
    if (s.cargo) for (const c of s.cargo) {
      const item = this.cargo.create(c.kind, new Vector3(...c.p), new Quaternion(...c.q));
      item.job = c.job; item.left = c.left; if (c.off) this.cargo.own(item); if (c.racked) item.racked = true;
      if (c.held && !driving) held = item;
    }
    this.told = season.id;
    this.story.restore();
    this.coach.reset();
    if (!s.board.length && !s.jobs.length && !s.delivered) this.deliveries.post(s.day);
    this.gates.restore();
    // Before the truck's parts go on, since some of them need the bed to themselves
    const out = this.bike.out && !driving; this.bike.restore();
    this.camp.restore(); this.applyTruck();
    this.deliveries.restore();
    this.works.restore();
    if (this.list.seeking.length) this.sendAlong();
    this.ice.restore();
    this.earth.restore(); this.wash.restore();
    this.typhoon.restore();
    this.ride.settle();
    this.benches.restore();
    this.moves.restore();
    this.potato.reset();
    this.town.restore();
    this.applyWorks();
    this.skiff.restore(); this.islets.forget();
    if (out) { this.island.prepare(this.bike.at); this.bike.mount(); this.rig.cut(this.bike.yaw, true, true); }
    // Won before there was a bike to win
    if (!s.bike && s.race?.won) { this.island.prepare(new Vector3(TRUCK_SPAWN.x, 0, TRUCK_SPAWN.z)); this.bike.leave(TRUCK_SPAWN.x, TRUCK_SPAWN.z, TRUCK_SPAWN.yaw); this.hud.toast('Nagi has left a bike outside your house. You won it in the mud race', '泥'); }
    if (s.skiff?.out && this.works.isDone('skiff') && !driving) { this.skiff.board(); this.rig.cut(this.skiff.yaw, false); this.island.prepare(this.player.position); }
    if (!s.met && !s.following) s.following = this.story.offers()[0]?.title ?? '';
    if (held && this.cargo.items.includes(held)) this.cargo.pickUp(held);
    this.applyTruck();
    this.applyHome(); this.applyClothes();
    this.festival.visible = s.festival === s.day;
    if (this.festival.visible) for (const v of this.villagers.values()) v.gather(...v.def.festival);
    else for (const v of this.villagers.values()) v.follow(this.weather.hour, this.player.position, false, true);
    this.makeWay();
  }
  private under = (p: Vector3) => this.truck.clear(p);
  /** Everybody has just been put where they belong. Not underneath the truck. */
  private makeWay() { for (const v of this.villagers.values()) v.makeWay((p) => this.truck.clear(p)); }
  applyTruck() {
    const { state } = this, { s } = state;
    tune(s.upgrades);
    this.cargo.netted = state.fits('net');
    this.truck.studded = state.fits('winter'); this.truck.lugged = state.fits('tyres');
    const lift = this.lifts && state.fits('benches'), winter = season.is('winter'), on: Record<string, boolean> = { tipper: (this.earth.fitted = state.fits('tipper')), 'camp-out': !!this.camp && (this.camp.up || this.camp.placing), plough: (this.plough.fitted = state.fits('plough') && winter), oven: this.potato.fit(winter && !lift), icebed: (this.ice.fitted = state.fits('icebed') && season.is('summer')) && !lift, benches: (this.benches.fitted = state.fits('benches') && (season.is('spring') || lift)) || !this.benches.clear, removal: this.moves.fitted && !lift };
    this.truck.fit([...s.upgrades.filter((u) => state.fits(u) && (on[u] ?? true)), ...(on['camp-out'] ? ['camp-out'] : []), ...(this.benches.aboard || !this.benches.clear ? ['riders'] : [])], s.worn, COSMETICS.find((c) => c.slot === 'paint' && s.worn.includes(c.id))?.color ?? '#eceae2');
  }
  refitted() { this.sound.knock(); this.save(); }
  /** Why a part can't be taken off or put on just now, if it can't. */
  stuck(part: string) { return part === 'camp' && this.camp.up ? 'Pack up the tent first' : BED_PARTS.includes(part) && (this.cargo.loaded().length || this.truck.bike || this.truck.soil > 0 || this.benches.aboard || !this.benches.clear) ? 'Empty the bed first' : null; }
  /** From five o'clock on the night of a shower, the benches go on, whatever else was there. */
  private get lifts() { return falls('stars', this.state) && (this.dusk === this.state.s.day || intoDay(this.weather.hour) >= EVENING); }
  private dusk = 0;
  /** Is the bay road still blocked? */
  private landslid = true;
  /** Things that change elsewhere because of what's been put right. */
  private applyWorks() {
    this.island.lamps.setBeacon(this.works.isDone('lamp') ? 1 : 0.12);
    this.landslid = !this.works.isDone('landslip') && (this.state.s.built.landslip ?? 0) < 2;
    for (const p of [this.paths, this.ways]) p.shut(LANDSLIP.x, LANDSLIP.z, 9, this.landslid);
    this.deliveries.reckon();
    if (this.works.isDone('coastboat') !== this.boat.afloat) this.boat.launch(this.works.isDone('coastboat'), this.state.s.boat);
  }
  list!: ShoppingList;
  /** Say you'll do it. */
  takeOn(f: Fix) { this.works.agree(f); this.sound.paper(); this.sendAlong(true); }
  /** Whatever has to be fetched, the board has something going the same way. */
  sendAlong(tell = false) {
    const to = this.deliveries.errands(this.list.seeking.map((q) => q.place));
    if (tell && to.length) this.hud.news(`On the board: something for ${PLACE[to[0]].name}, if you're going that way`, '荷');
  }
  /** Stand and look at something that wants doing. */
  private lookAt(f: Fix) {
    const { missing } = this.works.here(f);
    if (this.works.status(f) === 'on') {
      const { cost } = this.works.stage(f), short = this.works.short(f), later = this.list.of(f.title)?.later ?? [];
      if (short && !missing.length) { this.dialogue.start(f.title, [`This round takes ${yen(cost!)}, and you have ${yen(this.state.s.money)}. There's no hurry. She's waited this long.`]); return; }
      const where = missing.map((m) => `${CARGO[m.kind].label.replace(/^\w+ of /, '')} from ${PLACE[nearestSeller(m.kind, [f.at.x, f.at.z], (p) => PLACE[p].drop).place].name}`);
      this.dialogue.start(f.title, [`It still needs ${Works.list(missing)}. Set ${missing.reduce((n, m) => n + m.n, 0) > 1 ? 'them' : 'it'} down inside the chalk, and then get to work.${cost ? ` You'll need ${yen(cost)} as well.` : ''}`, `${where.join(', ').replace(/^./, (c) => c.toUpperCase())}.`, ...(later.length ? [`After that it'll need ${listed(later)}. You can bring that on the same trip, if there's room.`] : [])]);
      return;
    }
    this.dialogue.start(f.title, [...f.notice, this.works.terms(f)], undefined, [
      { label: 'I can put that right', act: () => { this.takeOn(f); this.hud.toast(f.title, '受'); } }, { label: 'Another day' },
    ]);
  }
  /** Something bought over a counter, put out by the door. */
  setOut(kind: CargoKind, place: PlaceId) { this.cargo.setOut(kind, PLACE[place].pickup!, this.floor); this.sound.thud(1.2); }
  /** A regular order, filled in full. */
  orderFilled(b: BuyerId) { const { who, title } = BUYERS[b]; if (who) this.friends.add(who, 8); this.hud.toast(`${title}: order filled. Same again in ${EVERY} days`, '済'); }
  private floor: (x: number, z: number, near?: number) => number = () => 0;
  applyHome() { this.yard.show(this.state.s.home); this.yard.settle(this.story.chapter); this.yard.post(this.mailbox); this.yard.hang(this.state.s.clothes?.owned ?? [], this.wearing); }
  private get wearing() { const on = this.state.s.clothes?.on ?? 'today'; return WEARS.some((w) => w.id === on) ? on : 'today'; }
  /** Get changed, and turn round so you can see. */
  dress(wear: string) {
    (this.state.s.clothes ??= { owned: [], on: wear }).on = wear;
    this.applyClothes(); this.sound.rustle();
    if (!this.driving && !this.staying) this.player.yaw = this.rig.heading + Math.PI;
  }
  private applyClothes() { const w = WEARS.find((x) => x.id === this.wearing)!; this.player.model.dress(bodyFor(w.id), w.look); this.yard.hang(this.state.s.clothes?.owned ?? [], w.id); }
  private chilled = 0;
  /** Snow is hard going without the right coat: a little slower on foot, and nothing worse. */
  private wrapUp(dt: number) {
    const s = this.state.s, p = this.player.position, warm = this.only.warm || outfitOf(this.wearing)?.id === 'winter';
    const cold = this.weather.snow > 0.2 && !warm && !this.rolling && !this.skiff.aboard && !this.island.terrain.indoors(p.x, p.y, p.z);
    this.player.ease = cold ? 0.86 : this.only.warm ? 1.12 : 1;
    this.chilled = cold && this.player.speed > 1 ? this.chilled + dt : 0;
    const word = s.clothes?.owned.includes('winter') ? 'coat' : 'cold';
    if (this.chilled < 3 || s.learned.includes(word)) return;
    s.learned.push(word);
    this.hud.toast(word === 'coat' ? 'You\'re cold. Your winter jacket is in the wardrobe at home' : 'You walk slowly when you\'re cold. The Minato shop sells a winter jacket');
  }

  private save() {
    if (!this.playing) return false;
    if (this.boat.voyage) return true; // there's nowhere to come back to until she ties up
    const s = this.state.s, p = this.truck.body.translation(), q = this.truck.body.rotation();
    s.hour = this.weather.hour; s.weather = this.weather.kind; s.mud = +this.weather.mud.toFixed(3);
    s.truck = [p.x, p.y, p.z, q.x, q.y, q.z, q.w];
    this.skiff.note(); this.bike.note();
    const f = this.player.footing;
    s.you = { p: [f.x, f.y, f.z], yaw: this.player.yaw, driving: this.driving };
    s.cargo = this.cargo.items.filter((i) => !i.spent).map((i) => {
      const held = i === this.cargo.held, a = held ? f : i.body.translation(), r = held ? { x: 0, y: 0, z: 0, w: 1 } : i.body.rotation();
      return { kind: i.kind, p: [a.x, a.y + (held ? 0.6 : 0), a.z], q: [r.x, r.y, r.z, r.w], ...(i.job ? { job: i.job } : {}), ...(i.left !== undefined ? { left: +i.left.toFixed(3) } : {}), ...(held ? { held } : {}), ...(this.cargo.owns(i) ? { off: true } : {}), ...(i.racked ? { racked: true } : {}) };
    });
    const ok = this.state.save();
    this.unsaved.show(this.state.trouble);
    return ok;
  }
  private unsaved = new SaveNote((t) => { if (t === 'elsewhere') location.reload(); else if (this.free) this.menus.openSave(); });
  /** The game as it is this moment, to keep somewhere. */
  copy() { this.save(); return saves.pack(this.state.text); }
  /** Change this game for another. It starts afresh from there, or carries straight on if there's nowhere to put it down. */
  goBackTo(c: { text: string; along?: Copy['along'] }) {
    if (saves.swap(c.text, c.along)) { location.reload(); return; }
    if (!this.state.open(c.text)) return;
    this.panel.close(); this.boat.abandon(); this.applyState(); this.called.clear(); this.refused.clear();
  }
  // ---- for trying things out, from TestMenu ----
  /** Leave this game as it is, and open a copy or a new one beside it. */
  startTest(copy: boolean) {
    this.save();
    if (!saves.startTest(copy ? this.state.text : null)) return false;
    location.reload();
    return true;
  }
  /** Change what has been done, and put the whole world in order to match. */
  remake(change: (s: State['s']) => void) {
    this.save(); this.boat.abandon();
    change(this.state.s);
    this.applyState(); this.save();
    this.called.clear(); this.refused.clear();
  }
  /** Whatever you were in the middle of, you're behind the wheel now. */
  private toWheel() {
    if (this.driving && !this.boat.voyage) return;
    this.remake((s) => { if (s.skiff) s.skiff.out = false; if (s.bike?.on === 'me') delete s.bike.on; if (s.you) s.you.driving = true; for (const c of s.cargo ?? []) delete c.held; });
  }
  private arrive(at: { x: number; z: number }) {
    this.toWheel();
    this.cargo.carryAcross(() => this.truck.arrive(at));
    this.truck.model.group.position.copy(this.truck.body.translation());
    this.island.prepare(this.truck.model.group.position);
    this.rig.cut(this.truck.yaw, true);
    this.save();
  }
  visit(at: { x: number; z: number }) { this.panel.close(); this.transition(() => this.arrive(at)); }
  /** On to a certain hour, so many days from now, living through each one on the way. */
  jump(days: number, hour: number, o: { fix?: string; clear?: boolean; event?: EventId; to?: { x: number; z: number } } = {}) {
    this.panel.close();
    this.transition(() => {
      if (this.staying || this.boat.voyage) this.toWheel();
      if (o.fix && !this.works.isDone(o.fix)) this.remake((s) => { s.fixes[o.fix!] = 'done'; });
      if (!days) this.pass(hour);
      try { for (let k = 1; k <= days; k++) { this.hud.hush = k < days; this.pass(k < days ? MORNING : hour, true, false); } } finally { this.hud.hush = false; }
      if (o.clear) this.weather.set('fair', true, 900);
      if (o.event) this.follow(titleOf(o.event));
      if (o.to) this.arrive(o.to);
    });
  }
  testFestival() { this.panel.close(); this.transition(() => { this.arrive(PLACE.quay.drop); this.holdFestival(); }); }

  startAgain() {
    this.save(); // so what's put aside is how it was just now
    this.panel.close();
    this.boat.abandon();
    this.state.clear();
    this.applyState();
    this.called.clear(); this.refused.clear();
    if (!this.debug) void this.radio.fresh();
    if (this.playing) setTimeout(() => this.openChapter(0), 600);
  }

  /** A page turns. The first one is a letter. */
  private openChapter(n: number) {
    const c = CHAPTERS[n];
    if (n === BY_SEA) this.follow(this.story.offers()[0]?.title ?? '');
    this.card.show({ jp: c.jp, title: c.title, over: n ? `Chapter ${n + 1}` : undefined, lines: c.opening, letter: c.letter, button: c.letter ? 'Fold it away' : 'Turn the page' }, () => { this.state.s.met = true; this.input.lockPointer(); });
    this.sound.paper();
  }
  /** Something that's only made in one place, made. */
  private made(q: Special) {
    if (this.state.s.following === q.name) this.follow('');
    this.applyTruck(); this.sound.done(); this.panel.close(); this.hud.toast(q.name, '済');
    if (q.who) this.friends.add(q.who, 10);
    this.dialogue.start(q.maker, q.thanks);
    this.save();
  }
  private get clearNight() { return this.weather.night > 0.6 && this.weather.now.cover < 0.68 && this.weather.now.rain < 0.05 && this.weather.now.mist < 0.3; }
  /** One eye shut. */
  private stargaze() {
    if (!this.only.has('glass')) { this.dialogue.start('The telescope', ['There\'s a label on it, in small, neat writing.', '"NOT READY YET, sorry! I still need red lamps and a net for the swallows. I\'m here every night. Dr. Hoshino"'], undefined, [{ label: 'I can help with that', act: () => this.panel.show(this.menus.trade('observatory')) }, { label: 'Leave it' }]); return; }
    const { sight, fresh, all } = this.only.look();
    this.card.show({ jp: '', title: sight.name, lines: sight.says, dark: true, button: 'Open the other eye', print: eyepiece(sight.id, 300) }, () => {
      if (all) {
        this.state.s.owned.push('cab-stars'); this.state.s.worn.push('cab-stars'); this.applyTruck(); this.friends.add('hoshino', 15);
        this.dialogue.start('Dr. Hoshino', ['That\'s all of them! Every season! Nobody\'s ever stayed for the whole year!', 'Here, these are for you. They\'re stars, and they glow! I\'ve marked which way is north. They go on the ceiling of the truck.']); this.hud.toast('Stars on the ceiling of the cab', '済');
      } else this.input.lockPointer();
    });
    if (fresh) this.sound.paper();
    this.save();
  }
  private pourFor(id: VillagerId) {
    this.only.pour(id); this.friends.add(id, 5); this.sound.pour();
    const v = this.villagers.get(id)!; this.speaker = v; v.talking = true;
    const said = ['Tea? Out here? Oh, that\'s Kiyo\'s, isn\'t it? I\'d know it anywhere.', 'You sit on the edge of the truck together and drink it.', 'It\'s still hot! How long have you had that?', 'Thank you. I needed that. Let me rinse the cup.', 'That\'s from the tea hills. You can\'t get that in a packet.'];
    this.speak(v, [said[(this.state.s.day + id.length * 2 + this.only.cups) % said.length]]);
  }
  /** Something off the hot shelf. */
  haveHot(says: string) { this.panel.close(); this.only.cheer(6); this.dialogue.start('Something hot', [says, this.weather.snow > 0.2 ? 'You\'re warm right through. The cold won\'t bother you for a while.' : 'You feel wide awake. You\'ll walk faster for a while.']); this.save(); }
  private capsule() {
    if (!this.only.turns) { this.dialogue.start('The toy machine', ['There\'s a card in the window. "Two turns each, please, so there are enough for the children. Back tomorrow."']); return; }
    if (!this.state.pay(TURN)) { this.hud.toast(`It takes ${yen(TURN)}, in coins`); return; }
    const { toy, fresh, all } = this.only.turn();
    this.sound.coin(); setTimeout(() => this.sound.knock(), 420);
    this.dialogue.start(toy.name, fresh ? [`Clunk. ${toy.note}.`, all ? 'That\'s all six. They fill the whole dashboard.' : `On the dashboard, with ${this.only.toys.length > 1 ? 'the others' : 'plenty of room for more'}. ${this.only.toys.length} of ${TOYS.length}.`] : [`You've got this one already.`, 'You\'ve got that one, so you leave it on the machine for somebody else.']);
    if (fresh) this.applyTruck();
    this.save();
  }

  /** Postcards that have come and not been read. */
  mail!: Mail;
  private get mailbox() { return this.post > 0 || !!this.mail.waiting; }
  private get post() { return POSTCARDS.filter((c) => c.done <= this.story.ticked).length - this.state.s.cards; }
  private readPost() {
    const c = POSTCARDS[this.state.s.cards];
    this.state.s.cards++;
    this.card.show({ jp: c.jp, title: c.from, over: 'A postcard', lines: c.lines, letter: true, button: this.post ? 'And the next one' : 'Keep it' }, () => { if (this.post) this.readPost(); else this.input.lockPointer(); });
    this.sound.paper(); this.yard.post(this.mailbox); this.save();
  }
  /** Ink on paper. */
  private stamped(s: Stamp, all: boolean) {
    if (this.state.s.following === this.book.titleOf(s)) this.follow('');
    this.story.deed('stamp'); this.sound.paper(); setTimeout(() => this.sound.stamp(), 620);
    this.card.show({ jp: s.jp, title: s.name, over: `Page ${this.book.count + HIS.length} of ${PAGES}`, lines: [`In pencil: "${s.note}"`, s.mine], button: all ? 'Turn to the back' : 'Close the book', print: stampPicture(s.id, s.jp, s.name, 230, { turn: -0.06 }) }, () => {
      if (all) this.lastPage(); else this.input.lockPointer();
    });
    this.save();
  }
  /** Inside the back cover, where nobody looks until the rest of it is full. */
  private lastPage() {
    const { s } = this.state;
    if (!s.owned.includes(STAMPS_LABEL)) s.owned.push(STAMPS_LABEL);
    s.worn = [...s.worn.filter((w) => COSMETICS.find((c) => c.id === w)?.slot !== 'side'), STAMPS_LABEL]; this.applyTruck();
    this.card.show({ jp: '', title: 'The last page', letter: true, button: 'Close the book', lines: ['To whoever got this far,', 'If you\'re reading this, then the book is full, and it wasn\'t me who filled it.', 'I always had something in the back that somebody was waiting for. So I\'d stamp my foot, and drive on, and tell myself next week.', 'There\'s an envelope at the back of the book, with a label for every page. They go on the side of the truck. I had them printed in 1989. I thought I\'d be quicker.', 'Go round again some time. Take somebody with you.', 'Isamu'] }, () => {
      this.hud.toast('Labels from everywhere, down both sides of the truck. Daigo can take them off again', '済'); this.sound.done(); this.input.lockPointer();
    });
    this.sound.paper(); this.save();
  }
  /** Not a card this time: somebody wants something, and not the sort of thing that goes on a board. */
  private readLetter() {
    const l = this.mail.waiting; if (!l) return;
    this.card.show({ jp: l.jp, title: l.from, over: 'A letter', lines: l.lines, letter: true, button: 'I\'ll see to it' }, () => {
      const job = this.deliveries.take(this.mail.open(l));
      this.follow(job.title); this.hud.toast(job.title, '受'); this.yard.post(this.mailbox); this.save(); this.input.lockPointer();
    });
    this.sound.paper();
  }
  private finale() {
    this.card.show({ jp: ENDING.jp, title: ENDING.title, lines: ENDING.opening, button: 'Take the pencil' }, () => {
      this.hud.announce('おかえり', 'Welcome home');
      this.hud.toast('There\'ll be new notes on the board in the morning.');
      for (const v of this.villagers.values()) v.cheer();
      this.input.lockPointer();
    });
  }

  /** Where the year has got to. */
  private calendar() { const { season: held } = this.settings.now; season.set(this.state.s.day + (this.state.s.shift ?? 0), intoDay(this.weather.hour), held === 'auto' ? null : held); }
  private sleep(out = false) { this.transition(() => { this.pass(out ? DAWN : MORNING, true); this.story.deed('sleep'); if (out) this.wake(); }); }
  /** Out of the tent, on another morning. */
  private wake() {
    const { camp } = this, { x, z, yaw } = camp.outside, { at, first } = camp.slept(), line = waking(at, this.weather.now.rain > 0.12), left = at ? NIGHTS[at].left : undefined;
    this.player.teleport(new Vector3(x, this.floor(x, z) + 0.05, z), yaw); this.rig.cut(yaw - camp.side * 0.6, false);
    this.hud.toast(line, '朝');
    if (left && this.state.add(left, 2)) this.hud.toast(`2 ${GOODS[left].many} for the bag`);
    if (first) this.hud.toast(`${at}: your first night here is in the ledger`, '野');
    this.save();
  }
  /** If there's something on at dawn, there's an alarm clock. */
  private bedtime(out = false) {
    const h = this.weather.hour, early = this.settings.now.day === 'short' ? 3 : 4, away = h < 5 ? h < early : h >= HAMMER;
    if (!falls('auction', this.state, 1) || !away) { this.sleep(out); return; }
    this.dialogue.start('The alarm clock', ['It\'s the fish auction in Hamasaki tomorrow, from five in the morning.'], undefined, [
      { label: `Up at ${early === 3 ? 'three' : 'four'}`, act: () => this.transition(() => { this.pass(early); this.story.deed('sleep'); if (out) this.camp.slept(); this.follow(titleOf('auction')); this.hud.toast(`${early === 3 ? 'Three' : 'Four'} in the morning. Even the birds are asleep`, '朝'); }) }, { label: 'Sleep in', act: () => this.sleep(out) }]);
  }
  /** Shut your eyes until a certain hour, wherever you are. */
  rest(until: number) { this.panel.close(); this.transition(() => this.pass(until)); }

  /** Let the hours go by, with everything that happens in them. `overnight` always ends on another day. */
  private pass(until: number, overnight = false, slept = overnight) {
    const from = this.weather.hour;
    let hours = (until - from + 24) % 24 || 24;
    if (overnight && intoDay(from) + hours < 24) hours += 24;
    this.market.pass(hours); this.market.tend(hours); this.ice.wait(hours); this.weather.dry(hours);
    const ready = this.garden.grow(hours), dawn = intoDay(from) + hours >= 24;
    if (!dawn && intoDay(from) < EVENING && intoDay(from) + hours >= EVENING) this.evening();
    this.weather.hour = this.lastHour = until;
    if (dawn) { this.state.s.day++; this.calendar(); this.state.s.day--; this.weather.dawn(); this.weather.settle(); }
    this.island.mist.settle(...this.air);
    if (dawn) this.newDay(ready, slept); else { this.ripe(ready); this.save(); }
    for (const v of this.villagers.values()) v.follow(until, this.player.position, false, true);
    this.makeWay();
  }
  private ripe(ready: CropId[]) { if (ready.length) this.hud.news(`Ready to harvest: ${ready.map((c) => GOODS[c].many).join(', ')}`); }
  /** Five o'clock: things have grown back, and there may be new notes up. */
  private evening() {
    this.state.s.picked = [];
    if (falls('stars', this.state)) { this.dusk = this.state.s.day; this.applyTruck(); }
    if (this.deliveries.topUp(this.state.s.day)) this.hud.news('A few new notes on the board');
    this.sendAlong();
    for (const id of eventIds) if (falls(id, this.state, 1)) this.notice(id);
    if (this.films.tonight) this.hud.news(`Film night at the hall, from seven: ${this.films.film.title}`, '映');
  }

  /** On the local news, the evening before. */
  private notice(id: EventId) {
    const what = eveOf(id);
    this.hud.news(what, EVENTS[id].stamp);
    if (this.driving && this.settings.now.songs) this.ticker.say('Local news', `${what}. ${EVENTS[id].hint}`);
  }
  /** Both of them, soonest first, for the board. */
  get coming() {
    return eventIds.map((id) => {
      const over = id === 'auction' ? this.weather.hour >= HAMMER : false, first = daysTo(id, this.state), days = first === 0 && over ? 1 + [1, 2, 3, 4, 5].findIndex((n) => falls(id, this.state, n)) : first;
      const e = EVENTS[id]; return { id, days, title: id === 'stars' && days <= SEASON_DAYS - season.day ? SHOWERS[season.id].name : e.name, place: PLACE[e.place].name, when: e.when, about: e.about };
    }).filter((e) => e.days <= SEASON_DAYS).sort((a, b) => a.days - b.days);
  }

  /** The things that happen overnight, whether or not you were in bed for them. */
  private newDay(ready: CropId[] = [], slept = false) {
    const s = this.state.s;
    if (this.weather.raining > 0.1 || this.friends.tier('tomoe') >= 3) this.garden.waterAll();
    s.day++; this.calendar();
    s.picked = [];
    this.deliveries.post(s.day); this.sendAlong();
    this.festival.visible = false;
    this.called.clear(); this.refused.clear(); this.applyTruck();
    for (const id of eventIds) { const says = falls(id, this.state) && morningOf(id); if (says) this.hud.news(says, EVENTS[id].stamp); }
    if (this.told !== season.id) this.turnOver(slept); else this.hud.announce(`${s.day}日目`, `Day ${s.day}`);
    const fresh = this.town.dawn();
    if (fresh) { this.hud.news(`${fresh.news}.`, '新'); if (!s.following) this.follow(NEWS); }
    if (s.owedVeg === s.day - 1) { const c = cropIds[s.day % cropIds.length]; if (this.state.add(c, 3)) this.hud.news(`Tomoe has left you 3 ${GOODS[c].many}. The label says "thanks for the boar"`); }
    if (this.mailbox) { this.yard.post(true); if (this.mail.waiting) this.hud.news('There\'s a letter for you in the box by the road', '〒'); }
    const blow = this.typhoon.dawn();
    if (blow) this.stormNews(blow, slept);
    const saved = this.save(), news = ready.length ? `Ready to harvest: ${ready.map((c) => GOODS[c].many).join(', ')}` : `${s.board.length} new notes on the board`;
    this.hud.news(saved || this.debug ? news : `${news}. (This browser isn't keeping saves)`);
  }

  // ---- used by the menus ----
  get canPack() { return !this.cargo.held && !this.cargo.busy && !this.rolling && !this.fishing.busy && !this.skiff.aboard; }
  pack(id: CargoKind | GoodId) { this.panel.close(); this.cargo.hand(id as CargoKind); this.sound.step(true); }
  give(id: VillagerId, good: GoodId) {
    const line = this.friends.gift(id, good), v = this.villagers.get(id)!;
    this.panel.close();
    if (line) { this.speaker = v; v.talking = true; this.sound.rustle(); this.speak(v, [line]); }
  }
  /** `whole` for the region, otherwise just the island. */
  private get marks(): Marks {
    const { driving } = this;
    return {
      player: driving ? this.truck.model.group.position : this.player.position, yaw: driving ? this.truck.yaw : this.player.yaw, driving, truck: this.truck.model.group.position, bike: this.bike.mine && !this.bike.aboard && !this.bike.riding ? this.bike.at : null,
      people: [...this.villagers.values()].filter((v) => !v.indoors && this.state.s.bonds[v.def.id]).map((v) => ({ id: v.def.id, x: v.position.x, z: v.position.z })),
      goals: this.tasks().map((t) => ({ x: t.x, z: t.z, on: this.following(t) })), way: this.route.way,
    };
  }
  tasks(): Task[] {
    const story = this.story.tasks();
    const orders: Task[] = this.market.due().map((o) => { const p = PLACE[BUYERS[o.buyer].place]; return { title: `Regular order: ${BUYERS[o.buyer].title}`, detail: `${o.left} ${o.left > 1 ? 'boxes' : 'box'} of ${LINES[o.line]}, whenever it suits`, ready: false, x: p.drop.x, z: p.drop.z }; });
    const box = by('home', LETTERS.x, LETTERS.z), post: Task[] = this.mailbox ? [{ title: 'Something in the letterbox', detail: this.post > 0 ? 'A card from Grandpa, at home' : 'A letter, at home', ready: true, lead: true, x: box.x, z: box.z }] : [];
    const as = (kind: TaskKind, all: Task[]) => all.map((t) => ({ ...t, kind })), { hour } = this.weather, { following } = this.state.s;
    return [
      ...as('story', story.filter((t) => !t.lead)), ...as('delivery', this.deliveries.tasks((who) => this.villagers.get(who)!.position)), ...as('repair', this.works.tasks()),
      ...as('other', [...this.book.tasks(following), ...this.only.tasks(), ...this.town.tasks(), ...this.plough.tasks(), ...this.typhoon.tasks()]),
      ...as('day', [...this.auction.tasks(), ...this.stars.tasks(), ...this.snow.tasks(), ...this.logs.tasks(), ...this.tea.tasks(), ...this.race.tasks()]),
      ...as('other', [...this.benches.tasks(hour), ...this.moves.tasks(), ...this.ice.tasks(), ...this.earth.tasks(), ...this.potato.tasks(hour)]),
      ...as('order', orders), ...as('errand', this.errand(following)), ...as('other', post), ...as('story', story.filter((t) => t.lead)),
    ];
  }
  /** Something you've only said you'd look into: the board, or a shop with an empty shelf. Only there while you follow it. */
  private errand(following: string): Task[] {
    if (following === BOARD) { const { x, z } = by('hall', BOARD_AT.x, BOARD_AT.z); return [{ title: BOARD, detail: 'Outside the community hall', ready: false, x, z }]; }
    const q = this.market.named(following); if (!q) return [];
    const { x, z } = PLACE[BUYERS[q.buyer].place].drop, have = yours(this.cargo.items, null, null, 0, (k) => lineOf(k) === q.line).length;
    return [{ title: following, detail: have ? 'Sell them a box' : `They'll buy a box. ${SOURCE[q.line]}`, ready: false, x, z }];
  }
  /** The one the marker points to, if you've asked to follow anything. */
  tracked(tasks = this.tasks()): Task | undefined { const { following } = this.state.s; return following ? tasks.find((t) => t.title === following) : undefined; }
  following(t: Task) { return this.tracked()?.title === t.title; }
  follow(title: string) { this.state.s.following = title; }
  /** Point the arrow at the next one along. */
  private followNext() {
    // Round everything in turn, and then nothing at all
    const all = this.tasks(), on = this.tracked(all), at = on ? all.indexOf(on) : -1;
    if (!all.length) return;
    this.follow(all[at + 1]?.title ?? '');
    this.sound.paper();
  }
  get onIsland() { return onIsland(this.driving ? this.truck.model.group.position : this.player.position); }
  /** Metres as the crow flies. */
  away(t: Task) { const at = this.driving ? this.truck.model.group.position : this.player.position; return Math.hypot(t.x - at.x, t.z - at.z); }
  toRoad() { this.panel.close(); this.resetTruck(true); }
  /** Nothing else has the player's attention. */
  private get free() { return this.playing && !this.fading && !this.panel.open && !this.dialogue.open && !this.card.open; }

  private plough!: Plough;
  private typhoon!: Typhoon;
  private ride!: Ride;
  private benches!: Benches;
  private moves!: Moves;
  /** The hour as far as anybody else is concerned: nobody is out in a typhoon. */
  private get clock() { return this.typhoon?.raging ? 2 : this.weather.hour; }
  get families() { return this.moves.done; }
  private stormNews(text: string, slept: boolean) {
    const log = this.state.s.typhoon;
    if (!log?.down) { this.hud.announce('台風', 'Typhoon tonight'); this.hud.toast(text, '台'); this.follow(BEFORE); return; }
    if (!log.trees.length) { this.hud.toast(text); return; }
    this.follow(AFTER);
    const lines = [text + ', and it\'s going to be a clear night.', ...this.typhoon.news()];
    if (slept) setTimeout(() => this.card.show({ jp: '台風一過', title: 'After the typhoon', over: 'The morning after', lines, button: 'Fetch the rope' }, () => this.input.lockPointer()), 900); else this.hud.toast(text, '台');
  }
  private ice!: IceRun;
  stand!: IceStand;
  counters!: Counters;
  private rests!: Rests; camp!: Camp;
  private fortunes!: Fortunes;
  private squid!: Squid;
  private penalties!: Penalties;
  private films!: FilmNight; private fox!: Fox; private boar!: Boar;
  private bathed = 0;
  /** Sat down, or otherwise staying put on purpose. */
  private get staying() { return this.stand.eating || this.rests.on || this.penalties.on || this.films.watching || this.auction.on || this.stars.watching || this.snow.busy || this.logs.busy || this.race.standing; }
  /** Stay put, looking about you, until it's time to get up. */
  private stay({ x, y, z, yaw }: { x: number; y: number; z: number; yaw: number }, side: number, pitch: number) {
    this.player.setActive(false);
    this.player.position.set(x, y + 0.1, z); this.player.yaw = yaw;
    const g = this.player.model.group; g.position.set(x, y, z); g.rotation.set(0, yaw, 0);
    this.rig.cut(yaw + side, false); this.rig.pitch = pitch;
  }
  private getUp(to: Vector3, yaw: number) { this.player.setActive(true); this.player.teleport(to, yaw); }
  private riseUp() { this.stars.rise(); this.snow.stop(); if (this.stand.eating) this.stand.rise(this.player.model); this.rests.rise(); this.penalties.stop(); if (this.films.watching) this.transition(() => this.films.leave()); }
  // ---- set days, in far places --------------------------------------------------------
  private auction!: Auction; private stars!: MeteorNight; private snow!: SnowNight; private logs!: LogDay; private tea!: TeaDays; race!: Race; private meteors!: Meteors; private tally = document.createElement('div');
  private gatherings() {
    const { state } = this, t = this.island.terrain, ground = (x: number, z: number) => this.floor(x, z), hour = () => this.weather.hour;
    const up = (to: { x: number; z: number; yaw: number }) => { this.getUp(new Vector3(to.x, ground(to.x, to.z), to.z), to.yaw); this.rig.cut(to.yaw, false); };
    const a = (this.auction = new Auction(state, this.cargo, this.market, this.physics, this.scene, this.spots, this.player.model, new Lots(), ground, hour, () => this.typhoon.raging));
    a.onTalk = (who, lines, choices) => this.dialogue.start(who, lines, undefined, choices);
    a.onEnter = (go) => this.transition(() => { this.hour0 = this.weather.hour; document.exitPointerLock?.(); go(); });
    a.onStand = (at) => this.stay(at, 0, 0.1);
    a.onLeave = (to) => this.transition(() => { up({ ...to, yaw: to.yaw + Math.PI }); this.input.lockPointer(); this.pass((this.weather.hour + 0.4) % 24); });
    a.onSay = (who, text) => this.bubbles.say(who, text);
    a.onNote = (text, stamp) => this.hud.toast(text, stamp);
    a.onSound = (what) => { if (what === 'tick') this.sound.key(392, 0.7); else if (what === 'hand') this.sound.rustle(); else if (what === 'hammer') { this.sound.knock(); } else if (what === 'coin') this.sound.coin(); else this.sound.done(); };
    a.onWon = (kind, n) => { for (let i = 0; i < n; i++) this.setOut(kind, 'fishhall'); this.hud.toast(kind === 'tuna' ? 'One whole tuna, set down outside. It takes up the whole length of the bed' : 'Set down outside for you', '魚'); };
    this.meteors = new Meteors(this.scene);
    const m = (this.stars = new MeteorNight(state, this.scene, this.physics, this.spots, this.meteors, this.weather, this.player.model, (x, z) => t.heightAt(x, z), () => this.typhoon.raging || this.festival.visible));
    this.tally.id = 'tally'; document.body.append(this.tally);
    m.company = () => this.benches.brought;
    m.onSit = (go) => { if (!this.fading && !this.cargo.held) this.transition(() => { go(); this.tally.textContent = ''; if (!state.s.learned.includes('stars')) { state.s.learned.push('stars'); this.hud.toast(this.input.touch ? 'When you see one, tap There. Drag to look about' : 'When you see one, press E. Move the mouse to look about', '星'); } }); };
    m.onSeat = (at) => this.stay(at, 0, 0);
    m.onUp = up;
    m.onLook = () => this.dialogue.start('An empty chair', ['There\'s a note on it, held down with a stone.', '"Reserved for whoever drives the little truck! From half past seven. H."']);
    m.onSay = (who, text) => this.bubbles.say(who, text);
    m.onSee = (n, great) => { this.tally.textContent = n === 1 ? 'One' : `${n} so far`; this.tally.classList.remove('up'); void this.tally.offsetWidth; this.tally.classList.add('up'); this.sound.key([523, 587, 659, 784, 880][n % 5], great ? 1.6 : 1); if (great) this.sound.done(); };
    m.onMiss = () => this.sound.key(196, 0.5);
    m.onWish = (seen, best, first) => this.wish(seen, best, first);
    const n = (this.snow = new SnowNight(state, this.scene, this.physics, this.spots, this.island.lamps, t, this.weather, this.truck, this.player.model, (x, z, near) => this.floor(x, z, near), () => this.typhoon.raging || this.festival.visible));
    n.onStay = (at) => this.stay(at, 1.25, 0.36);
    n.onUp = (to) => { this.getUp(new Vector3(to.x, ground(to.x, to.z), to.z), to.yaw); };
    n.onNote = (text) => this.hud.toast(text, '灯');
    n.onSay = (who, text) => this.bubbles.say(who, text);
    n.onTalk = (lines, choices) => this.dialogue.start('Mrs. Sugi', lines, undefined, choices);
    n.onSound = (what) => { if (what === 'pat') this.sound.thud(1.3); else if (what === 'soft') this.sound.step(true); else if (what === 'lift') this.sound.rustle(); else if (what === 'light') this.sound.key([523, 587, 659, 784, 880, 1047][Math.floor(Math.random() * 6)], 0.8); else if (what === 'wind') this.sound.slump(0.8); else if (what === 'dark') this.sound.knock(); else this.sound.done(); };
    n.onChange = () => this.save();
    n.onLast = () => this.lastLight();
    const l = (this.logs = new LogDay(state, this.scene, this.physics, this.cargo, this.truck, this.spots, this.weather, () => this.villagers.get('kanbe')!, this.player.model, (x, z, near) => this.floor(x, z, near), () => this.typhoon.raging || this.festival.visible));
    l.onNote = (text) => this.hud.toast(text, '杉'); l.onSay = (who, text) => this.bubbles.say(who, text);
    l.onTalk = (who, lines, choices, done) => this.dialogue.start(who, lines, done, choices, who === 'Kanbe' ? this.portraits.of('kanbe') : undefined);
    l.onStay = (at) => { this.exitForGood(at); this.stay(at, -0.5, 0.2); }; l.onUp = up; l.onCut = (go) => this.transition(go); l.onChange = () => this.save();
    l.onSound = (what, k) => { const { sound } = this; if (what === 'slide') sound.logSlide(); else if (what === 'land') { sound.thud(2.6 * k); this.rig.kick(0.16 * k); } else if (what === 'roll') sound.logRoll(); else if (what === 'creak') sound.creak(); else if (what === 'wedge') sound.knock(); else if (what === 'saw') sound.saw(k); else if (what === 'split') { sound.thud(2.8); sound.knock(); } else sound.done(); };
    l.onEnd = () => this.logsIn();
    this.mudRace();
    const h = (this.tea = new TeaDays(state, this.scene, this.physics, new TeaLane(t, this.physics, this.scene), this.cargo, this.truck, this.spots, t, this.weather, (i) => this.physics.snap(i.body), () => this.villagers.get('kiyo')!, (x, z, near) => this.floor(x, z, near), () => this.typhoon.raging || this.festival.visible));
    h.onNote = (text) => this.hud.toast(text, '茶'); h.onSay = (who, text) => this.bubbles.say(who, text); h.onChange = () => this.save(); h.onEnd = () => this.teaIn();
    h.onStart = () => this.follow(titleOf('tea'));
    h.onTalk = (who, lines, choices) => this.dialogue.start(who, lines, undefined, choices, this.portraits.of('kiyo'));
    h.onSound = (what) => { if (what === 'take') this.sound.rustle(); else if (what === 'down') this.sound.thud(0.7); else this.sound.done(); };
    h.onPluck = (note) => { this.sound.rustle(); this.sound.key(note, 1.3); };
    h.onAir = (what, at) => { if (what === 'leaf') this.dust.emit(at, new Vector3((Math.random() - 0.5) * 1.6, 0.9 + Math.random() * 0.5, (Math.random() - 0.5) * 1.6), '#a4cc4c', 0.07, 0.95, 1.3, 1.6); else this.dust.emit(at.clone(), new Vector3((Math.random() - 0.5) * 0.2, 0.6, (Math.random() - 0.5) * 0.2), '#eef0ea', 0.5, 0.22, 2.6); };
  }
  private mudRace() {
    const { state } = this, r = (this.race = new Race(state, this.scene, this.physics, this.truck, this.island.terrain, this.weather, (id) => this.villagers.get(id)!, (x, z, near) => this.floor(x, z, near), () => this.typhoon.raging || this.festival.visible));
    r.onNote = (text) => this.hud.toast(text, '泥'); r.onSay = (who, text) => this.bubbles.say(who, text); r.onChange = () => this.save();
    r.onTalk = (lines, choices, done) => this.dialogue.start('Mr. Shimizu', lines, done, choices, this.portraits.of('keeper'));
    r.onCut = (go) => this.transition(go); r.onRoads = (shut) => this.life.traffic.close(shut);
    r.onPlace = (at) => { this.toWheel(); this.cruise = null; this.sitTruck(at); this.rig.cut(at.yaw, true); this.applyTruck(); };
    r.onSound = (what) => { const { sound } = this; if (what === 'tick') sound.key(440, 1.6); else if (what === 'go') { sound.key(880, 2.2); sound.toot(0.5); } else if (what === 'home') sound.done(); else if (what === 'crowd') sound.crowd(); else sound.drum(1, what === 'rim'); };
    r.onStand = (at) => { this.exitForGood(at); this.stay({ ...at, y: at.y - 0.1 }, 0, 0.2); this.player.model.group.position.y = at.y; };
    const got: { r?: RaceResult } = {}, give = (id: string) => { const s = state.s; if (!s.owned.includes(id)) { s.owned.push(id); s.worn.push(id); } };
    r.onResult = (q) => {
      const { order, place, prize, best, first, won } = (got.r = q); state.s.following = ''; this.friends.add('keeper', first ? 10 : 4);
      if (first) give('race-plate'); if (won) give('race-cup');
      this.card.show({ jp: '泥', over: 'The mud race', title: `You came ${ORDER[place - 1]}`, lines: [], table: order.map((o, i) => ({ cells: [ORDER[i], o.name, o.time], you: o.you })), notes: [
        ...(prize ? [`Your prize is ${yen(prize)}.`] : []), ...(best && !first ? ['That\'s your best time so far.'] : []), ...(won ? ['The cup is yours too. It\'s small, but it\'s been going since 1961, and Grandpa\'s name is on it twice.'] : []), ...(first ? ['You get to keep your number.'] : []), ...(place > 3 && !state.fits('tyres') ? ['Most of the others have mud tyres. Daigo sells them.'] : []),
      ], button: 'Drive home' }, () => r.finish());
    };
    // The truck is back on Grandpa's drive, with you in it
    r.onHome = () => {
      const { x, z, yaw } = TRUCK_SPAWN; r.onPlace({ x, y: this.island.terrain.heightAt(x, z) + 0.05, z, yaw }); const q = got.r;
      if (q?.won) this.hud.toast('The mud cup, for the dashboard, and your number for the truck', '泥'); else if (q?.first) this.hud.toast('Your number, for both sides of the truck', '泥'); if (q?.prize) this.sound.coin();
      if (q?.won && !this.bike.mine) this.handOver();
    };
  }
  /** The truck and its load, set down somewhere exactly. */
  private sitTruck(at: { x: number; y: number; z: number; yaw: number }) {
    this.cargo.carryAcross(() => this.truck.place(at)); this.truck.model.group.position.copy(this.truck.body.translation()); this.island.prepare(this.truck.model.group.position);
  }
  get teaHalf() { return this.tea.cheap; }
  get teaName() { return this.tea.name; }
  /** Kiyo has tasted it. */
  private teaIn() {
    const s = this.state.s, t = this.tea, g = t.grade, named = !!t.name, face = this.portraits.of('kiyo'), first = !s.owned.includes('tea-tin');
    this.sound.coin(); this.friends.add('kiyo', first ? 14 : 8); if (s.flask) s.flask.cups = FLASK.cups;
    const taste = g === 3 ? 'Oh. That\'s it. That\'s how it\'s supposed to taste. I haven\'t made one like that for years.' : g === 2 ? 'That\'s a good, honest tea. People will be glad of it.' : 'It\'s a bit brown. We\'ll call it roasted. Some people like it better that way.';
    const paid = () => { this.sound.done(); this.hud.toast(`${yen(t.earned)} for the leaf${t.coaled ? ', and a bit extra for the charcoal' : ''}`, '済'); this.save(); };
    if (named) { this.dialogue.start('Kiyo', ['I\'ve steamed it, rolled it and dried it. Here, you try it first.', taste, `More ${t.name}. We never get enough on the first morning.`], paid, [], face); return; }
    const teas = t.names, pick = ({ name, means, says }: (typeof teas)[number]) => ({ label: `${name} (${means})`, act: () => { t.christen(name); if (first) { s.owned.push('tea-tin'); s.worn.push('tea-tin'); this.applyTruck(); }
      this.later2(() => this.dialogue.start('Kiyo', [says, `I'll write it on the box, and it'll be called that until next summer. It's half price for you.${first ? ' The first tin\'s yours. Keep it on the dashboard. Your grandfather did.' : ''}`], paid, [], face)); } });
    this.dialogue.start('Kiyo', ['I\'ve steamed it, rolled it and dried it. Here, you try it first.', taste, 'Each year\'s tea gets its own name. I\'ve got three I like, and I can\'t decide. You brought it up the hill, so you choose.'], undefined, teas.map(pick), face);
  }
  get timberHalf() { return this.logs.cheap; }
  /** Whatever he has to say, he says it all at once. */
  private logsIn() {
    const s = this.state.s, l = this.logs, first = !s.owned.includes('cedar-bed'); this.sound.coin(); this.friends.add('kanbe', first ? 14 : 8);
    this.dialogue.start('Kanbe', ['...Look at that.', first ? '...A hundred and forty rings. I counted.' : '...A hundred and twelve rings. This one.', first ? '...Your grandfather brought down the one next to it. Thirty years ago. Same truck.' : '...You drove slower than last year. Good.', first ? '...New boards. For your bed. I made the old ones, too. They\'d worn thin.' : '...Timber\'s half price for you. Until it snows.', ...(first ? ['...Timber\'s half price for you. Until it snows.'] : [])], () => {
      if (first) { s.owned.push('cedar-bed'); s.worn.push('cedar-bed'); this.applyTruck(); this.hud.toast('New cedar boards for the truck bed', '杉'); }
      this.sound.done(); this.hud.toast(`${yen(l.bonus)} from Kanbe${l.clean ? ', and you didn\'t drop one' : ''}`, '済'); this.transition(() => l.leave()); this.save();
    }, [], this.portraits.of('kanbe'));
  }
  /** Out of the truck and standing somewhere, without having to open the door. */
  private exitForGood(at: { x: number; y: number; z: number; yaw: number }) { if (!this.driving) return; this.driving = this.truck.occupied = false; this.player.teleport(new Vector3(at.x, at.y + 0.05, at.z), at.yaw); }
  /** The one that's left over. There is always one left over. */
  private lastLight() {
    const s = this.state.s, home = s.quests.homecoming === 'done', make = (label: string, who: For, says: string) => ({ label, act: () => {
      this.snow.finish(who); this.only.cheer(8);
      this.later2(() => this.dialogue.start('Mrs. Sugi', [says, 'Here, drink this. It\'s sweet rice, and it\'s hot. You won\'t feel the cold for the rest of the night.', ...(s.owned.includes('snow-light') ? [] : ['And this is for your truck. My husband blew glass. He was always sad when the lanterns melted, so he made some that wouldn\'t.'])], () => {
        if (s.owned.includes('snow-light')) return; s.owned.push('snow-light'); s.worn.push('snow-light'); this.applyTruck(); this.sound.done(); this.hud.toast('A glass snow lantern, for the dashboard', '灯'); this.save();
      }));
    } });
    this.dialogue.start('Mrs. Sugi', ['There. Isn\'t that lovely?', 'There\'s one left, by the shop. We always leave one, for somebody who couldn\'t be here. Who would you like it to be for?'], undefined, [
      make('For Grandpa', 'grandpa', home ? 'Oh, he\'ll want to hear all about it. Write to him tomorrow, while you remember it.' : 'Your grandfather lit that one himself, the winter before he left. He said it was for the truck.'),
      make('For the people back in the city', 'folks', 'They\'d like that. You should ring them up and tell them. It\'s not too late.'),
      make('For whoever comes next', 'next', 'That\'s a kind thought. Somebody lit it for me, the year I came here. I didn\'t find out for a long time.')]);
  }
  private wish(seen: number, best: boolean, first: boolean) {
    const s = this.state.s, say = seen === 0 ? 'You didn\'t see any? Never mind! They\'re very quick. Come back next season!' : seen < 8 ? `${seen}. The first ones are the hardest.` : seen < 17 ? `${seen}! That's a proper count! Well done!` : `${seen}! I must check that. I shall not check that. ${seen}!`;
    const make = (luck: Luck, says: string) => ({ label: luck === 'sea' ? 'Good fishing' : luck === 'road' ? 'A good road' : 'Good company', act: () => {
      s.wish = { day: s.day, luck }; this.friends.add('hoshino', first ? 12 : 5); this.sound.done(); this.hud.toast(says, '願');
      if (Object.keys(s.showers!.best).length === 4 && !s.owned.includes('star-stone')) { s.owned.push('star-stone'); s.worn.push('star-stone'); this.applyTruck(); this.later2(() => { this.dialogue.start('Dr. Hoshino', ['That\'s all four showers! The whole year! The only other person I know who\'s done that is me!', 'Hold out your hand. Heavy, isn\'t it? It\'s a piece of one! It fell in 1922. I\'d like you to have it.']); }); }
      this.save();
    } });
    this.dialogue.start('Dr. Hoshino', [`${say}${best ? ' That\'s your best yet!' : ''}`, `${SHOWERS[season.id].about}.`, 'Did you make a wish? I\'m a scientist, so I\'m not supposed to ask. Did you?'], undefined, [make('sea', 'Fish will bite sooner, until tomorrow night'), make('road', 'Deliveries will pay a tenth more, until tomorrow night'), make('people', 'People will warm to you more quickly, until tomorrow night')]);
  }
  // ---- Nagi's old bike ---------------------------------------------------------------

  private bike!: Bike;
  /** At the wheel, or on the bike. */
  private get rolling() { return this.driving || this.bike.riding; }
  /** Where you are, whatever you're in or on. */
  private get pace() { return this.driving ? this.truck.speed : this.bike.riding ? this.bike.speed : 0; }
  private offSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => 'Get off', use: () => { this.bike.dismount(); this.save(); } };
  private loadSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => 'Load the bike', use: () => this.bike.ramp(), alt: () => this.offSpot.use() };
  private roadSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => 'Back to the road', use: () => this.righted() };
  private strapSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => 'Tie it on the bike', use: () => { this.bike.strap(); this.save(); } };
  /** What was in the way the last time you rode up behind the truck. */
  private noRoom = '';
  private righted() { this.transition(() => { this.bike.recover(); this.rig.cut(this.bike.yaw, true, true); }); }
  private dirtbike() {
    const { state, sound } = this, b = (this.bike = new Bike(state, this.scene, this.spots, this.physics, this.island.terrain, this.player, this.truck, this.cargo));
    b.cars = () => [...this.life.traffic.out, ...this.race.cars];
    b.onSound = (what) => { if (what === 'tail') sound.thud(0.8); else if (what === 'tie') sound.rustle(); else sound.knock(); };
    b.onGetOn = () => {
      b.mount(); this.save(); if (state.s.learned.includes('bike')) return; state.s.learned.push('bike');
      this.hud.toast(this.input.touch ? 'Ride it like the truck, with the stick and the pedals' : 'W and S to go and stop, A and D to steer', '輪'); this.hud.toast('To load it, ride up behind the truck', '輪');
    };
    b.onTakeDown = () => this.transition(() => { b.unload(true); this.rig.cut(b.yaw, true, true); this.save(); });
    b.onStowed = () => this.transition(() => { b.finish(); this.rig.cut(this.player.yaw, false); this.save(); if (state.s.learned.includes('bikeup')) return; state.s.learned.push('bikeup'); this.hud.toast('The bike\'s strapped down. Get it off again from behind the truck', '輪'); });
    b.onBump = (v) => { sound.thud(0.5 + v * 0.22); this.rig.kick(Math.min(0.5, v * 0.05)); };
    b.onLand = (v) => { sound.thud(0.4 + v * 0.2); this.rig.kick(Math.min(0.4, v * 0.05)); };
    b.onNote = (text) => this.hud.toast(text, '輪');
  }
  private cycling(dt: number) {
    const { bike: b, input } = this, idle = !this.playing || this.dialogue.open || this.panel.open || this.card.open || this.fading;
    b.update(dt, { x: idle ? 0 : input.moveX, y: idle ? 0 : input.moveY, hold: !idle && input.held('Space'), dark: this.weather.dark }, this.rig.camera.position);
    if (!b.riding) return; const p = b.at, v = Math.abs(b.speed), wet = this.weather.wet, mud = this.weather.mud;
    if (!b.grounded || v < 2 || b.surface === 'paved' || Math.random() > dt * (6 + v * 1.4)) return;
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), at = new Vector3(p.x - s * 0.66, p.y + 0.05, p.z - c * 0.66), back = new Vector3(-s, 0, -c).multiplyScalar(v * 0.16);
    if (this.weather.snow > 0.3) this.dust.emit(at, back.setY(0.5), '#eef2f6', 0.2 + v * 0.012, 0.22, 0.9); else if (wet < 0.35 && mud < 0.3) this.dust.emit(at, back.setY(0.45), b.surface === 'grass' ? '#b7ad80' : '#dccba4', 0.2 + v * 0.014, 0.17 + v * 0.008, 1); else if (b.surface !== 'grass') this.dust.emit(at, back.multiplyScalar(1.8).setY(0.8 + Math.random() * v * 0.14), Math.random() < 0.5 ? '#4a3524' : '#5d452f', 0.03 + Math.random() * 0.04, 0.95, 0.7, 9.8);
  }
  /** The one thing E does while you're on it. */
  private astride(): Action | null {
    const b = this.bike; if (b.busy || this.fading || this.dialogue.open || this.panel.open || this.card.open) return null;
    if (b.stuck > 3.5) return { type: 'use', spot: this.roadSpot, prompt: 'Back to the road' };
    if (b.loadable) { const why = b.refused; if (!why) { this.noRoom = ''; return { type: 'use', spot: this.loadSpot, prompt: this.input.touch ? 'Load the bike' : 'Load the bike, or R to get off' }; } if (why !== this.noRoom) { this.noRoom = why; this.hud.toast(why, '輪'); } } else this.noRoom = '';
    return Math.abs(b.speed) < 1.6 && !this.input.moveY ? { type: 'use', spot: this.offSpot, prompt: 'Get off' } : null;
  }
  /** Nagi said whoever won could have it. */
  private handOver() {
    const t = this.truck, p = t.body.translation(); this.bike.leave(p.x, p.z, t.yaw); this.save();
    this.later2(() => { this.sound.done(); this.dialogue.start('Nagi', ['Um. Sorry. I followed you home. That was really good driving.', 'I told Mr. Shimizu that whoever beat me could have my bike. So, um, it\'s yours. I\'ve parked it next to your truck.', 'It\'s small, so it goes along paths where the truck won\'t fit. There\'s a rack on the back for a box, if it isn\'t too big.', 'And it goes in the back of the truck. Ride up behind, and there\'s a plank. I\'ve put some straps in for you.', 'Don\'t worry about me. I\'ve got another one at home that I\'ve been putting together.'], undefined, [], this.portraits.of('nagi')); });
  }
  private later2(go: () => void) { setTimeout(go, 900); }
  /** The hall on film nights, and the two animals who come and see what you've mended. */
  private wildAndFilms() {
    const { state, scene, spots } = this, t = this.island.terrain, hour = () => this.weather.hour, ground = (x: number, z: number) => t.heightAt(x, z);
    this.films = new FilmNight(state, scene, spots, this.villagers, this.player.model, t.siteHeight(SITES.find((x) => x.kind === 'hall')!), hour, () => this.works.isDone('hallroof'), () => this.typhoon.raging || this.festival.visible || falls('snow', state));
    const line = document.createElement('div'); line.id = 'caption'; document.body.append(line);
    this.films.onEnter = (go) => { if (!this.fading && !this.cargo.held) this.transition(() => { this.hour0 = this.weather.hour; go(); }); };
    this.films.onSeat = (at) => this.stay(at, 0, 0);
    this.films.onPoster = (lines) => this.dialogue.start('The film poster', lines);
    this.films.onCaption = (text) => { if (text) line.textContent = text; line.classList.toggle('on', !!text); };
    this.films.onAside = (v, says) => this.bubbles.say(v, says);
    this.films.onReel = () => this.sound.reel();
    this.films.onNote = (film, beat) => { const tune = TUNES[film], n = tune[beat % tune.length]; if (n) this.sound.key(220 * 2 ** (n / 12), 1); if (beat % 8 === 0) this.sound.key(110 * 2 ** ((tune[Math.floor(beat / 8) * 8 % tune.length] ?? 0) / 12), 0.8); };
    this.films.onOver = (done) => this.transition(() => { this.later(1); done(); });
    this.films.onLeave = (to, guests, film, finished) => {
      this.getUp(new Vector3(to.x, t.heightAt(to.x, to.z), to.z), to.yaw);
      this.rig.cut(to.yaw, false);
      if (!finished) return;
      for (const v of guests) this.friends.add(v.def.id, 2);
      this.hud.toast(film.after, '映'); this.save();
    };
    this.fox = new Fox(state, scene, spots, ground, () => this.works.isDone('foxgate'));
    this.fox.onLeave = (g) => { this.sound.rustle(); this.hud.toast(`You leave the ${GOODS[g].name} on the stone. Come back around dusk, and stand well away from it`, '狐'); this.save(); };
    this.fox.onLook = () => this.dialogue.start('A flat stone', ['It\'s been licked clean.', 'It would probably like some fish. Or mushrooms, or fruit. You haven\'t got any with you.']);
    this.fox.onEat = (says) => { this.hud.toast(says, '狐'); this.save(); };
    this.fox.onYip = () => this.sound.yip();
    this.fox.onTake = (gift, text) => {
      if ('money' in gift) { state.s.money += gift.money; this.sound.coin(); } else if ('charm' in gift) { if (!state.s.owned.includes('fox-bell')) { state.s.owned.push('fox-bell'); state.s.worn.push('fox-bell'); this.applyTruck(); } this.sound.done(); } else { state.add(gift.good, gift.n); this.sound.rustle(); }
      this.dialogue.start('On the stone', [text]); this.save();
    };
    this.boar = new Boar(state, scene, spots, this.dust, ground, () => this.works.isDone('farmfence'));
    this.boar.onThud = (at) => { const k = clamp(1 - at.distanceTo(this.player.position) / 60, 0, 1); this.sound.thud(3.2 * k); this.rig.kick(0.25 * k); };
    this.boar.onGrunt = () => this.sound.grunt();
    this.boar.onShoo = (times) => { this.friends.add('tomoe', 3); state.s.owedVeg = state.s.day; this.hud.toast(['He trots off into the trees.', 'He stopped and looked back at you this time.', 'He stopped at the trees and grunted, and something small grunted back.'][Math.min(times, 3) - 1], '猪'); this.save(); };
    this.boar.onGiveUp = () => this.hud.toast('The fence is still standing. He looks at it for a while, and goes home', '猪');
    this.boar.onYoung = () => { this.hud.toast('He\'s brought three little ones with him', '猪'); this.save(); };
    this.boar.onFeed = (c) => { this.sound.rustle(); this.friends.add('tomoe', 2); this.hud.toast(`The ${GOODS[c].name} is gone in about four seconds. Tomoe is watching from the window`, '猪'); this.save(); };
  }
  private hour0 = 0;

  // ---- out in the skiff -------------------------------------------------------------

  private skiff!: Skiff; private gulls!: Gulls; private islets!: Islets;
  private ashoreSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => 'Step ashore', use: () => this.transition(() => { this.skiff.leave(); this.rig.cut(this.player.yaw, false); this.save(); }) };
  private waterside() {
    const { state } = this, t = this.island.terrain, out = () => this.works.isDone('skiff');
    this.skiff = new Skiff(state, this.scene, this.spots, this.physics, t, this.player, this.dust, out);
    this.skiff.refuses = () => (this.typhoon.raging ? 'It\'s too rough to go out' : null);
    this.skiff.onRefuse = (why) => this.hud.toast(why);
    this.skiff.taken = (p) => this.boat.carries(p);
    this.skiff.onBoard = () => this.transition(() => {
      this.skiff.board(); this.rig.cut(this.skiff.yaw, false); this.rig.pitch = 0.26; this.sound.splash(false);
      if (state.s.learned.includes('skiff')) return;
      state.s.learned.push('skiff');
      this.hud.toast(this.input.touch ? 'Push the stick up to row, and to the side to turn' : 'W rows, and A and D turn. She\'s slow to get going, and slow to stop', '舟');
      this.hud.toast('The birds are circling over there. That means fish', '舟');
    });
    this.skiff.onStroke = (hard) => this.sound.oar(hard);
    this.skiff.onBump = (v) => { this.sound.thud(0.7 + v * 0.3); this.rig.kick(0.08 * v); };
    this.skiff.onFar = () => this.hud.toast('There\'s a strong current out here, and it\'s turning the skiff round', '舟');
    this.skiff.onFetch = () => this.transition(() => { this.later(0.5); this.skiff.moor(); this.hud.toast('One of Nagi\'s cousins has fetched her back. He won\'t take any money for it', '舟'); this.save(); });
    this.gulls = new Gulls(state, this.scene, this.dust);
    this.gulls.onCry = (near) => this.sound.gull(near);
    this.gulls.onMove = () => { if (this.skiff.aboard) this.hud.toast('The birds have moved on, and so have the fish', '鴎'); };
    this.islets = new Islets(state, this.scene, this.spots, this.physics, (x, z) => t.heightAt(x, z));
    this.islets.onFeed = (line, crew) => { this.sound.rustle(); this.hud.toast(line, '猫'); if (crew) this.sound.done(); this.save(); };
    this.islets.onNothing = () => this.dialogue.start('A dish', ['Clean. Extremely clean.', 'Several cats are looking at it. They\'d like a fish.']);
    this.islets.onMew = () => this.sound.mew();
    this.islets.onRing = (first) => {
      this.sound.gong(); this.gulls.call(this.player.position);
      if (first) this.hud.toast(this.gulls.over ? 'It goes out over the water. A minute later, a lot of birds come back' : 'You can hear it going out across the water for a long time', '鐘');
      this.save();
    };
  }
  private boating(dt: number) {
    const { skiff, input } = this, idle = !this.playing || this.dialogue.open || this.panel.open || this.card.open || this.fishing.busy || this.fading, eye = this.rig.camera.position;
    skiff.update(dt, { x: idle ? 0 : input.moveX, y: idle ? 0 : input.moveY, hard: input.sprint }, eye, Math.min(1.5, shared.uGust.value), this.fishing.busy ? this.player.yaw : null);
    if (skiff.aboard && this.typhoon.raging && !this.fading) this.transition(() => { this.fishing.stop(); skiff.recall(); this.rig.cut(this.player.yaw, false); this.hud.toast('Somebody sounds a horn on the quay until you come in. Nagi ties the skiff up twice', '嵐'); this.save(); });
    this.fishing.afloat = skiff.aboard ? { yaw: this.fishing.busy ? this.player.yaw : this.rig.yaw, birds: this.gulls.above(skiff.at) } : null;
    this.gulls.update(dt, this.weather.hour, this.weather.now.rain < 0.6 && !this.typhoon.raging, eye);
    const bow = skiff.afloat && Math.hypot(skiff.at.x - eye.x, skiff.at.z - eye.z) < 150 ? skiff.bow() : null;
    this.islets.update(dt, eye, this.driving || skiff.aboard ? null : this.player.position, bow, skiff.yaw);
  }
  private animals(dt: number) {
    document.body.classList.toggle('film', this.films.watching || this.auction.on || this.stars.watching || this.race.filming);
    document.body.classList.toggle('bidding', this.auction.on); document.body.classList.toggle('counting', this.stars.watching);
    if (this.films.watching || this.auction.on) { this.weather.hour = this.lastHour = this.hour0; return; }
    const v = { dt, hour: this.weather.hour, you: this.player.position, pace: this.player.speed, truck: this.truck.model.group.position, truckSpeed: this.truck.speed, horn: this.driving && this.input.held('KeyH'), driving: this.driving, calm: !this.typhoon.raging && this.weather.now.rain < 0.5 && !this.boat.voyage };
    this.fox.update(v); this.boar.update(v);
  }
  private kickSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => this.penalties.prompt, use: () => this.penalties.kick() };
  private teaSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => this.tea.asking, use: () => this.tea.answer() };
  private raceSkip: Spot = { x: 0, z: 0, r: 0, prompt: () => 'Skip', use: () => this.race.skip() };
  private raceSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => this.race.asking, use: () => this.race.ask() };
  private logSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => this.logs.asking, use: () => this.logs.answer() };
  private leverSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => this.logs.prompt, use: () => this.logs.pull() };
  private patSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => this.snow.prompt, use: () => this.snow.pat(), alt: () => this.riseUp() };
  private skySpot: Spot = { x: 0, z: 0, r: 0, prompt: () => 'There!', use: () => this.stars.point(this.rig.camera), alt: () => this.riseUp() };
  private upSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => (this.films.watching ? 'Slip out quietly' : this.rests.leave), use: () => this.riseUp(), alt: () => { if (this.rests.on) this.transition(() => this.later(1)); } };
  haveIce(f: Flavour) {
    this.panel.close();
    if (this.fading || this.cargo.held || (!this.stand.treat && !this.state.pay(PRICE))) return;
    this.sound.coin();
    this.transition(() => this.stand.have(f, this.player.model));
  }
  private potato!: SweetPotato;
  /** What there is to see through the ice house door. */
  private iceHouse() {
    if (!season.is('summer')) { this.dialogue.start('The ice house', season.is('winter') ? ['It\'s half full of snow already, packed down hard and covered in straw.', 'It\'ll still be frozen in August.'] : ['It\'s dark, and very cold. There\'s straw piled up to the rafters, and last winter\'s ice underneath it.', 'Nobody needs it yet. They will when it gets hot.']); return; }
    if (!this.ice.fitted) { this.dialogue.start('The ice house', ['It\'s dark, and so cold that your teeth hurt. There are blocks of ice under the straw, and a slate by the door with today\'s orders on it.', 'It would melt before you got to the first bend. Daigo can fit a tray and quilts to keep it cold.']); return; }
    this.panel.show(this.menus.ice);
  }
  takeIce(i: number) { this.panel.close(); this.ice.take(i); const w = this.ice.current; if (w) this.follow(w.title); this.sound.thud(1.6); this.save(); }
  returnIce() { this.ice.putBack(); this.sound.thud(1.2); }
  get iceRun() { return this.ice; }
  private earth!: EarthRun;
  book!: StampBook;
  only!: OnlyHere;
  private wash!: Wash;
  get earthRun() { return this.earth; }
  takeEarth(i: number) { this.panel.close(); this.earth.take(i); const w = this.earth.current; if (w) { this.follow(w.title); this.hud.toast(w.title, '受'); } this.sound.paper(); this.save(); }
  dropEarth() { this.earth.drop(); this.sound.paper(); }
  /** From the driver's seat, with the digger idling alongside. */
  private yardSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => 'See who wants earth', use: () => this.panel.show(this.menus.earth) };
  /** Is there any point in a lever for the bed just now? */
  private get tipReady() { const t = this.truck; return this.driving && t.tipper && !this.potato.aboard && Math.abs(t.speed) < 2.5 && (t.raised || t.lift > 0 || t.soil > 0 || this.cargo.loaded().length > 0); }
  /** Up, or down again. */
  private tip() {
    const t = this.truck;
    if (t.raised) { t.raised = false; this.sound.paper(); return; }
    if (t.stuckDown) { this.hud.toast(t.stuckDown); return; }
    t.raised = true; this.cruise = null; this.sound.gate(true);
  }
  private song() {
    const why = this.potato.toggle(this.weather.hour);
    if (why) { this.hud.toast(why); return; }
    this.sound.paper(); this.cruise = null;
    if (this.potato.singing) { this.follow(ROUND); this.hud.toast(this.input.touch ? 'Song on. Cruise now holds a walking pace' : 'Song on. C now holds a walking pace'); }
  }
  private seasonal!: Seasonal;
  /** An hour well spent. */
  private hanami() {
    const n = this.state.s.day % 3, [who, says] = ([['haru', 'Haru came and sat with you, and made you eat three rice balls.'], ['hayashi', 'Mrs. Hayashi sat down for a minute, and stayed for an hour.'], ['riku', 'Riku came by to count the visitors, and somebody gave him a plate.']] as const)[n];
    this.transition(() => { this.pass((this.weather.hour + 1) % 24); if (this.sat !== this.state.s.day) { this.sat = this.state.s.day; this.friends.add(who, 4); this.hud.toast(says, '花'); } });
  }
  private sat = 0;
  /** The last season anybody was told about. */
  private told: SeasonId | null = null;
  /** A new season: say so, and what it's good for. */
  private turnOver(card: boolean) {
    const { name, jp } = SEASON_NAMES[season.id], { lines, news } = TURNS[season.id];
    this.told = season.id;
    this.applyTruck();
    if (card) setTimeout(() => this.card.show({ jp, title: name, over: 'The year goes round', lines, button: 'Out we go' }, () => this.input.lockPointer()), 900);
    else { this.hud.announce(jp, name); this.hud.toast(news); }
  }
  private heldSeason: Choices['season'] | null = null;
  private applySettings() {
    const s: Choices = this.settings.now;
    this.rig.view = s.view;
    this.weather.pace = PACE[s.day];
    if (s.season !== this.heldSeason) { const first = !this.heldSeason; this.heldSeason = s.season; this.calendar(); this.weather.settle(); if (!first && this.told !== season.id) this.turnOver(false); }
    this.rig.sensitivity = s.look;
    this.sound.setLevel(s.sound); for (const k of PARTS) this.sound.setPart(k, s[k]);
    this.hud.showGuide(s.guide);
    this.corner.show(s.corner); this.develop();
    if (!s.songs) this.ticker.hush();
  }
  private nextView() {
    const all = (Object.keys(VIEWS) as DrivingView[]).filter((v) => !this.bike.riding || !('eye' in VIEWS[v])), view = all[(all.indexOf(this.settings.now.view) + 1) % all.length];
    this.settings.set('view', view);
    this.hud.toast(VIEWS[view].name);
  }

  run() {
    this.last = performance.now();
    this.renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      if (this.speed.on) { this.speed.step(now); return; }
      try {
        this.update(dt);
        this.draw();
        this.adaptQuality(dt);
        steady();
      } catch (e) {
        this.input.endFrame();
        if (tripped(e)) this.stop();
      }
    });
  }

  private stop() { this.renderer.setAnimationLoop(null); this.sound.hush(true); this.radio.update(0, false, 0); }
  /** The device took the picture away. It can sometimes be had back, but not everything that was painted on it. */
  private blackout() { this.save(); this.stop(); crash('picture'); }

  draw() {
    if (this.panel.open) this.rear.hide();
    this.island.lamps.paint(this.renderer);
    const r = this.renderer; r.toneMappingExposure = film.exposure;
    if (this.film) this.sky.haze = this.mood.haze; // the little picture behind goes straight to the screen
    this.rear.before(r, this.scene);
    if (this.film) { this.sky.haze = shared.uFog.value; this.film.render(this.scene, this.rig.camera); } else r.render(this.scene, this.rig.camera);
    this.rear.after(this.renderer);
  }

  private lie = NaN;
  /** Keep whoever this is about sharp, and the haze lying on the ground they're standing on. */
  private lens(dt: number, focus: Vector3) {
    const c = this.rig.camera, far = c.position.distanceTo(focus), low = this.island.terrain.groundAt(focus.x, focus.z, focus.y + 1) - 0.4, g = this.truck.model.group;
    film.near = this.driving && this.rig.inCab ? 0.1 : Math.min(8, far * 0.8); film.farFrom = Math.max(14, far * 1.6);
    film.thick *= this.sky.shade * 2 - 1;
    this.lie = Number.isNaN(this.lie) || Math.abs(low - this.lie) > 30 ? low : this.lie + (low - this.lie) * damp(0.6, dt); if (this.film) this.film.ground = this.lie;
    this.darkUnder.position.set(0, 0.06, 0).applyQuaternion(g.quaternion).add(g.position); this.darkUnder.quaternion.copy(g.quaternion);
    grown.uTruck.value.copy(g.matrixWorld).invert();
  }

  /** Step resolution and grass down if the machine can't hold a smooth frame rate. */
  private adaptQuality(dt: number) {
    // One long frame is a tab switch or a loading hitch; several in a row is a slow machine.
    this.slowRun = dt >= 0.1 ? this.slowRun + 1 : 0;
    if (document.hidden || this.settled || this.rear.on || (dt >= 0.1 && this.slowRun < 4)) return;
    this.frames++;
    this.frameTime += dt;
    if (this.frameTime < 1.8) return;
    const average = this.frameTime / this.frames;
    this.frames = this.frameTime = 0;
    if (average < 1 / 45) { this.before = 0; return; }
    if (this.quality < QUALITY.length - 1) {
      // Screens go in steps, 60 then 30, so one step down that buys nothing doesn't mean the next won't
      if (!this.before) { this.before = average; this.from = this.quality; }
      this.setQuality(this.quality + 1);
      return;
    }
    // Right at the bottom and no better for it: something else is holding it back (battery saver, say), so have the nicer look
    this.settled = true;
    if (this.before && average > this.before * 0.93) this.setQuality(this.from);
  }

  /** See `SpeedCheck`. */
  readonly speed = new SpeedCheck({
    draw: (shadows) => { this.sky.sun.shadow.needsUpdate = shadows && this.sky.sun.intensity > 0.12; this.draw(); },
    look: (picture, scale) => { this.trying = picture; this.renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[this.quality].pixelRatio) * scale); this.develop(); },
    hide: (what, off) => { if (what === 'grass') this.island.grassy = !off; else this.island.leafy = !off; },
    about: () => `${Math.round(innerWidth)} by ${Math.round(innerHeight)}${fromHome() ? ` on a screen of ${Math.max(screen.width, screen.height)}` : ''}, level ${this.quality + 1} of ${QUALITY.length}, ${this.settings.now.picture}`,
  });
  private trying: 'full' | 'simple' | null = null;

  private setQuality(level: number) {
    this.quality = level;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[level].pixelRatio));
    const { grass, light } = QUALITY[level];
    CharacterModel.light = light;
    this.island?.setDetail(grass, light);
    this.truck?.model.lightShadow(light);
    this.sky?.setShadows(QUALITY[level].shadow, QUALITY[level].every);
    this.develop();
  }
  /** Whether the picture goes through the film: if the player wants it, the machine can, and it's keeping up. */
  private develop() {
    if (!this.sky || !this.settings) return;
    const much = (this.trying ?? this.settings.now.picture) === 'simple' ? 0 : QUALITY[this.quality].film, can = this.renderer.extensions.has('EXT_color_buffer_float') || this.renderer.extensions.has('EXT_color_buffer_half_float');
    filmed.value = much && can ? 1 : 0;
    if (filmed.value) { this.film ??= new Film(this.renderer, this.sky.sun); this.film.lens = much > 1; this.film.quick = much < 2; } else { this.film?.dispose(); this.film = null; }
  }

  /** The coast road behind the title, until somebody starts. */
  private opening: Opening | null = null;
  private frontPage(dt: number, view: Opening) {
    this.radio.update(dt, false, 0);
    if (this.panel.pausing) { this.panel.keys(this.input); this.input.takeLook(); this.input.takeWheel(); this.input.endFrame(); return; }
    this.time += dt; shared.uTime.value = this.time;
    // Whatever the season, at its best, so it's what was photographed
    const day = this.state.s.day + (this.state.s.shift ?? 0), { season: held } = this.settings.now;
    season.set(day, 0, held === 'auto' ? seasonOf(day) : held);
    view.light(this.weather); this.weather.update(dt); this.mood.update(this.weather); this.island.mist.update(...this.air);
    view.frame(this.time);
    const at = view.at, { camera, look } = this.rig;
    this.lens(dt, at);
    this.sky.shade = 1; this.sky.update(at.clone().addScaledVector(look.setY(0).normalize(), 20), camera, this.weather);
    this.seasonal.update(); this.island.snowing = this.island.fireflies = 0; this.island.adrift = 0.7;
    this.island.update(this.time, camera.position, this.rig.look, at, this.weather.lit, this.renderer.domElement.height);
    this.input.takeLook(); this.input.takeWheel(); this.input.endFrame();
  }

  update(dt: number) {
    if (this.opening) { this.frontPage(dt, this.opening); return; }
    this.sound.hush(this.panel.pausing);
    this.radio.update(dt, this.driving || this.menus.tuning, this.playing ? this.sound.volume : 0);
    if (this.panel.pausing) {
      this.panel.keys(this.input);
      this.input.takeLook(); this.input.takeWheel(); this.input.endFrame();
      return;
    }
    this.time += dt;
    shared.uTime.value = this.time;
    this.calendar();
    this.weather.update(dt); this.mood.update(this.weather);
    this.island.mist.update(...this.air);
    this.truck.conditions = { wet: this.weather.wet, rain: this.weather.now.rain, dark: this.weather.dark, snow: this.weather.snow };
    this.handleKeys();

    this.boating(dt);
    const busy = !this.playing || this.skiff.aboard || this.bike.riding || this.dialogue.open || this.panel.open || this.card.open || this.fishing.busy;
    const move = { x: busy ? 0 : this.input.moveX, y: busy ? 0 : this.input.moveY, yaw: this.rig.heading, sprint: this.input.sprint, jump: false };
    this.truck.input = { throttle: this.holdSpeed(move.y, busy), steer: -move.x, handbrake: this.race.held || (!busy && this.input.held('Space')) };
    if (this.race.held) this.truck.input.throttle = 0;
    this.island.support([this.truck.body.translation(), this.player.position, ...this.cargo.items.map((i) => i.body.translation()), ...this.typhoon.bodies]);
    const { voyage } = this.boat;
    if (!voyage) this.physics.update(dt, (step) => {
      this.truck.step(step);
      this.life.traffic.bump(this.truck.body, this.truck.yaw, this.truck.outline);
      if (this.race.cars.length) knock(this.race.cars, this.truck.body, this.truck.yaw, this.truck.outline, (at) => this.life.traffic.onHorn(at), 0.5);
      this.typhoon.blow(step);
      this.ride.step(step);
      this.benches.feel(step);
      this.cargo.step(step);
      this.moves.feel(step);
      this.player.step(step, move);
    }, () => { this.cargo.surface(); this.cargo.keep(Physics.STEP); this.cargo.contain(); });
    this.boat.update(dt);
    if (voyage) this.sail(dt);
    document.body.classList.toggle('sailing', !!this.boat.voyage);

    this.wrapUp(dt);
    this.player.update(dt, this.physics.alpha);
    if (this.stand.natsue.talking && !this.panel.open) this.stand.natsue.talking = false;
    if (this.staying && !this.race.standing && !this.auction.on && !this.snow.busy && !this.logs.busy && !busy && !this.fading && Math.hypot(this.input.moveX, this.input.moveY) > 0.5) this.riseUp();
    this.rests.update(dt); this.camp.update(dt, this.weather.night, this.player.position, this.player.yaw, this.rig.heading, !this.driving && !busy && !this.fading); this.penalties.update(dt); this.films.update(dt);
    this.auction.update(dt, this.rig.camera.position); this.stars.update(dt, this.rig.camera.position, busy);
    this.snow.update(dt, { eye: this.rig.camera.position, me: this.playing && !this.skiff.aboard && !this.bike.riding ? this.player.position : null, driving: this.driving, busy });
    this.stand.update(dt, this.rig.camera.position, this.weather.now.rain, this.player.model);
    this.truck.update(dt);
    this.poseDriver(dt); this.cycling(dt);

    const onBike = this.bike.riding, truckAt = this.truck.model.group.position;
    const look = this.input.takeLook();
    if (onBike) this.rig.update(dt, { driving: true, aiming: false, open: true, walker: this.player.position, truck: this.player.position, truckYaw: this.bike.yaw, truckSpeed: this.bike.speed, body: this.bike.group!, from: undefined, trail: undefined }, look, this.input.takeWheel());
    else this.rig.update(dt, {
      driving: this.driving, aiming: !!this.cargo.held,
      walker: this.driving ? truckAt : this.player.position,
      truck: truckAt, truckYaw: this.truck.yaw, truckSpeed: this.truck.speed, body: this.truck.model.group, from: voyage ? 8.4 : this.skiff.aboard ? 6.6 : undefined, trail: this.skiff.aboard && !this.fishing.busy ? { yaw: this.skiff.yaw, pace: this.skiff.speed } : undefined,
    }, look, this.input.takeWheel()); const eye = this.rig.camera.position.x;
    this.films.frame(this.rig.camera, look, dt); this.auction.frame(this.rig.camera, dt); this.stars.frame(this.rig.camera, look, dt); this.race.frame(this.rig.camera);
    this.meteors.update(dt, this.rig.camera, !this.stars.watching);

    const inCab = this.driving && this.rig.inCab;
    // Leaves come between you and the camera, but not when it has somewhere else to be
    shared.uPeer.value = inCab || this.rig.camera.position.x !== eye ? 0 : this.rig.room;
    this.player.model.hideHead(inCab); this.player.model.shadows = !this.driving; // the cab has him covered
    this.truck.model.lookThrough(inCab);
    this.island.sheltered = inCab || this.films.watching;

    this.updateVillagers(dt);
    this.life.update(dt, this.driving ? truckAt : this.player.position);
    this.island.lamps.moving = this.boat.afloat ? [...this.life.traffic.lamps, ...this.boat.lamps] : this.life.traffic.lamps;
    if (onBike && this.weather.dark > 0.24) this.island.lamps.moving = [...this.island.lamps.moving, this.bike.lamp];
    if (this.skiff.lamps.length && this.skiff.afloat) this.island.lamps.moving = [...this.island.lamps.moving, ...this.skiff.lamps];
    this.tea.update(dt, { eye: this.rig.camera.position, driving: this.driving, busy });
    this.race.update(dt, { eye: this.rig.camera.position, at: this.driving ? truckAt : this.player.position, driving: this.driving, busy: !this.playing || this.fading || this.dialogue.open || this.panel.open || this.card.open });
    if (this.race.standing && !this.driving) this.player.model.update(dt, { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, steer: 0, doing: this.race.doing });
    this.logs.update(dt, { eye: this.rig.camera.position, driving: this.driving, busy });
    if (this.snow.carrying && !this.driving) this.island.lamps.moving = [...this.island.lamps.moving, this.snow.carried];
    if (this.potato.aboard) this.island.lamps.moving = [...this.island.lamps.moving, ...this.potato.lamps];
    this.watchGrandpa(dt);
    this.island.moor(this.town.has('boats')); this.life.walkers.town = this.town.count; this.town.hush = this.festival.visible;
    this.town.update(dt, this.rig.camera.position, this.driving ? truckAt : this.player.position, this.weather.hour, this.weather.raining);
    this.rear.update(dt, this.reversing && !voyage, this.weather.dark);
    this.findInteraction(dt);
    this.cargo.update(dt);
    this.rescue();
    this.effects(dt);
    this.liveDay(dt);

    const focus = this.driving ? truckAt : this.player.position, goal = this.goal;
    this.lens(dt, focus);
    this.sky.shade = 1 - 0.5 * Math.min(1, this.island.terrain.indoors(focus.x, focus.y, focus.z) / 16);
    this.sky.update(focus.clone().addScaledVector(this.rig.look.setY(0).normalize(), 20), this.rig.camera, this.weather);
    this.ticker.update(this.playing && !this.panel.open && !this.dialogue.open && !this.card.open);
    this.corner.update(dt, focus, this.rig.yaw, this.driving ? this.truck.yaw : this.player.yaw, this.driving ? null : truckAt, goal && !Number.isNaN(goal.x) ? goal : null, this.route.way, this.bike.mine && !this.bike.aboard && !onBike ? this.bike.at : null);
    this.hud.setClock(this.weather.clock, this.state.s.day, this.weather.sort, this.weather.night, this.weather.raining > 0.12 ? 'rain' : this.weather.snowing > 0.12 ? 'snow' : null, season.id, season.day);
    this.hud.setMoney(this.state.s.money, yen(this.state.s.money));
    this.hud.setHint(this.coach.hint());
    this.island.snowing = this.weather.snowing;
    { const f = this.driving ? this.truck.model.group.position : this.player.position; const lit = this.works.isDone('paddylights'); this.island.fireflies = season.t > (lit ? 0.6 : 0.8) && season.t < (lit ? 2.1 : 1.95) ? this.weather.night * this.riceAt(f.x, f.z) : 0; }
    this.island.update(this.time, this.rig.camera.position, this.rig.look, focus, this.weather.lit, this.renderer.domElement.height);
    this.festival.userData.glow.emissiveIntensity = 0.25 + this.weather.dark * 0.4;
    this.announcePlaces(focus);
    const mode = this.driving ? 'drive' : onBike ? 'ride' : this.skiff.aboard ? 'row' : this.cargo.held ? 'carry' : 'walk';
    this.hud.setMode(mode, this.potato.aboard && this.potato.left > 0 ? 'Song' : this.tipReady ? 'Tip bed' : null);
    this.touch.setMode(mode);
    if (this.rolling) this.hud.setSpeed(this.pace);
    this.hud.flow(Math.abs(this.pace) > 3 || this.dialogue.open, this.panel.open || this.card.open);
    this.calm.update(dt, this.settings.now.calm, {
      playing: this.playing && !this.panel.open && !this.dialogue.open && !this.card.open, driving: this.rolling, reversing: this.reversing, news: this.hud.said,
      speed: this.rolling ? Math.abs(this.pace) : this.skiff.aboard ? this.skiff.speed : Math.hypot(this.input.moveX, this.input.moveY),
    });
    this.input.endFrame();
  }

  /** The speed being held, in m/s, or null. */
  private cruise: number | null = null;
  /** Your foot, or the cruise control's. Touching the brake hands it back. */
  private holdSpeed(pedal: number, busy: boolean) {
    const t = this.truck;
    if (this.cruise !== null && (!this.driving || busy || pedal < 0 || this.input.held('Space') || t.speed < (this.potato.singing ? 0.4 : 2) || t.impact > 2)) this.cruise = null;
    document.body.classList.toggle('cruising', this.cruise !== null);
    if (this.cruise === null) return pedal;
    if (pedal > 0) { this.cruise = this.potato.singing ? this.cruise : Math.max(this.cruise, t.speed); return pedal; }
    return Math.max(0, Math.min(1, 0.3 + (this.cruise - t.speed) * 0.9));
  }

  private liveDay(dt: number) {
    const h = this.weather.hour;
    const was = intoDay(this.lastHour), now = intoDay(h), hours = Math.max(0, (h - this.lastHour + 24) % 24), ready = this.garden.grow(hours);
    this.market.pass(hours);
    const went = this.market.tend(hours), { stall, shelf } = this.state.s;
    if (went.station && !stall.boxes.length) this.hud.news(`Your stall at Nogawa has sold out. ${yen(stall.cash)} in the box`);
    if (went.upstore && shelf && !shelf.boxes.length) this.hud.news(`Your shelf in Okuyama is empty. ${yen(shelf.cash)} in the box`);
    this.works.update(this.rig.camera.position);
    this.shelves.update(this.rig.camera.position); this.fishTables.update(this.rig.camera.position);
    if (now < was - 0.01) this.newDay(ready); else { this.ripe(ready); if (was < EVENING && now >= EVENING) this.evening(); }
    this.lastHour = h;
    if (this.weather.raining > 0.25) this.garden.waterAll();
    this.countBeds();
    this.garden.update();
    this.story.update(dt, this.driving ? this.truck.model.group.position : this.player.position);
    this.whale.update(dt);
    this.gathering.update(this.rig.camera.position);
    this.seasonal.update();
    this.plough.update(this.driving, this.weather.snow > 0.2);
    this.ice.update(dt, this.rig.camera.position);
    this.earth.update(dt, this.rig.camera.position, this.weather.hour);
    { const t = this.truck, moving = t.raised ? t.lift < 1 : t.lift > 0; this.sound.setRam(moving ? (t.raised ? 1 : 0.6) : 0, t.lift); document.body.classList.toggle('tipready', this.tipReady); document.body.classList.toggle('tipped', t.raised); }
    this.benches.update(dt, { driving: this.driving, hour: this.weather.hour, eye: this.rig.camera.position, away: !!this.boat.voyage || this.typhoon.raging });
    this.counters.update(dt, this.rig.camera.position);
    this.moves.update(dt, this.rig.camera.position, this.clock, this.weather.raining);
    this.typhoon.update(dt, this.rig.camera.position, this.driving ? null : this.player.position);
    { const at = this.truck.model.group.position, far = at.distanceTo(this.rig.camera.position), p = this.potato;
      p.update(dt, { driving: this.driving, hour: this.weather.hour, cold: this.weather.snow > 0.2 || this.weather.night > 0.5 ? 1 : 0, villagers: this.villagers.values(), near: far < 90 });
      this.sound.setSong(p.singing, (this.driving ? 0.8 : 1) / (1 + (far / 14) ** 2));
      document.body.classList.toggle('oven', p.aboard && p.left > 0); document.body.classList.toggle('singing', p.singing); }
    this.deliveries.update(dt);
    this.fishing.luck = (this.friends.tier('genzo') >= 3 ? 0.6 : 1) * (this.fortunes.has('sea') ? 0.65 : 1);
    this.fishing.lamps = this.works.isDone('quaylight') && (this.weather.hour > 18.5 || this.weather.hour < 5);
    this.squid.update(this.time, this.fishing.lamps ? this.weather.night : 0, this.rig.camera.position);
    this.fishing.update(dt, this.time);
    this.animals(dt);
    if (this.fishing.busy && (Math.abs(this.input.moveX) + Math.abs(this.input.moveY) > 0.3)) this.fishing.stop();
    this.cargo.tidy(this.driving ? this.truck.model.group.position : this.player.position);
    if ((this.saveIn -= dt) < 0) { this.saveIn = 30; this.save(); }
    if ((this.birdsIn -= dt) < 0) { this.birdsIn = 5 + Math.random() * 14; this.voices(); }
  }

  /** Whoever is about: small birds by day, and at either end of it the evening cicadas, up in the trees. */
  private voices() {
    if (this.weather.now.rain > 0.1 || (season.is('winter') && Math.random() < 0.6)) return;
    const h = this.weather.hour, at = this.driving ? this.truck.model.group.position : this.player.position, wooded = !onIsland(at) ? openness(at.x, at.z) < 0.5 : at.y > 9;
    if (season.is('summer') && wooded && ((h > 17 && h < 19.6) || (h > 4 && h < 5.6))) { this.sound.higurashi(); this.birdsIn = 3 + Math.random() * 6; } else if (this.weather.night < 0.3) { if (season.is('spring') && Math.random() < 0.55) this.sound.warbler(); else this.sound.birds(); }
  }
  /** 1 among the rice, falling to nothing a short way off. */
  private riceAt(x: number, z: number) {
    if ((this.riceIn -= 1) > 0) return this.rice;
    this.riceIn = 30;
    let d = 1e9;
    for (const p of this.island.terrain.land.paddies) d = Math.min(d, Math.hypot(Math.max(p.x0 - x, x - p.x1, 0), Math.max(p.z0 - z, z - p.z1, 0)));
    return (this.rice = Math.max(0, 1 - d / 90));
  }
  private rice = 0;
  private riceIn = 0;

  /** Beds planted before anyone asked, or watered by the rain, count too. */
  private countBeds() {
    const d = this.state.s.deeds, beds = this.state.s.plots.filter((p) => p);
    if ((d.plant ?? 0) < beds.length) d.plant = beds.length;
    if ((d.water ?? 0) < 3 && beds.length >= 3) d.water = Math.max(d.water ?? 0, beds.filter((p) => p!.wet || p!.grown).length);
  }

  // ---- interaction ---------------------------------------------------------------

  /** Round the dial: off, the island's own, then whatever you've kept. */
  private nextStation() {
    const { radio } = this, { s } = this.state, mine = radio.kept.mine, now = radio.station, at = now ? STATIONS.length + Math.max(0, mine.findIndex((m) => m.id === now.id)) : radio.own ? -1 : s.radio, next = (at + 1) % (STATIONS.length + mine.length);
    if (next < STATIONS.length) { radio.tune(null); s.radio = next; this.hud.toast(STATIONS[next]); return; }
    radio.tune(mine[next - STATIONS.length]); this.hud.toast(`Tuning in to ${mine[next - STATIONS.length].name}`);
  }
  private handleKeys() {
    const i = this.input;
    if (this.card.open) { if (['KeyE', 'Enter', 'Space', 'Escape'].some((k) => i.hit(k))) this.card.next(); this.sound.setHorn(false); return; }
    if (this.panel.open) { this.panel.keys(i); this.sound.setHorn(false); return; }
    if (i.hit('Tab')) { if (this.settings.now.calm === 'show') this.settings.set('guide', !this.settings.now.guide); else this.calm.flip(); }
    if (i.hit('KeyM')) this.sound.toggleMute();
    this.sound.setHorn(this.rolling && i.held('KeyH'));
    if (this.debug && i.hit('KeyN')) this.weather.cycle();
    if (this.fading) return;
    if (this.dialogue.open) {
      this.dialogue.move((i.hit('KeyD') || i.hit('ArrowRight') || i.hit('ArrowDown') || i.hit('KeyS') ? 1 : 0) - (i.hit('KeyA') || i.hit('ArrowLeft') || i.hit('ArrowUp') || i.hit('KeyW') ? 1 : 0));
      if (i.hit('KeyE') || i.hit('Space') || i.hit('Enter')) this.dialogue.next();
      return;
    }
    if (i.hit('KeyB') || i.hit('KeyI')) { this.fishing.stop(); this.menus.open('bag'); return; }
    if (this.driving && i.hit('KeyT')) { if (this.potato.aboard) this.song(); else if (this.tipReady) this.tip(); }
    if (this.driving && i.hit('KeyC')) { const slow = this.potato.singing; this.cruise = this.cruise === null && this.truck.speed > (slow ? 0.5 : 4) ? (slow ? 2.8 : this.truck.speed) : null; this.sound.paper(); }
    if (i.hit('KeyO')) { this.fishing.stop(); this.menus.open('options'); return; }
    if (i.hit('KeyG')) this.settings.set('corner', !this.settings.now.corner);
    if (i.hit('KeyJ')) { this.fishing.stop(); this.menus.open('map'); return; }
    if (i.hit('KeyL')) { this.fishing.stop(); this.menus.open('quests'); return; }
    if (i.hit('Escape')) { this.fishing.stop(); this.menus.open(); return; }
    if (i.hit('KeyF')) this.followNext();
    if (i.hit('KeyV') && this.rolling) this.nextView();
    if (i.hit('KeyQ') && this.driving) {
      this.nextStation();
    }
    if (this.auction.on) { if (i.hit('KeyE') || i.hit('Space')) this.auction.raise(); if (i.hit('KeyR')) this.auction.speak(); if (i.hit('KeyQ')) this.auction.leave(); return; }
    if (this.fishing.busy) { if (i.hit('KeyE') || i.hit('Space')) this.castLine(); return; }
    if (i.hit('Space') && !this.rolling && !this.staying && !this.skiff.aboard) this.player.requestJump();
    if (i.hit('KeyR')) {
      if (this.cargo.held) this.cargo.rotateHeld();
      else if (this.driving) this.resetTruck(this.truck.upright > 0.6);
      else if (this.action?.type === 'use' && this.action.spot.alt) this.action.spot.alt();
      else if (this.bike.riding && !this.bike.busy) this.righted();
    }
    if (i.hit('KeyE') && this.action) this.perform(this.action);
  }

  private perform(a: Action) {
    switch (a.type) {
      case 'enter': this.enterTruck(); break;
      case 'exit': this.exitTruck(); break;
      case 'pickUp': this.cargo.pickUp(a.item); this.sound.step(true); break;
      case 'talk': this.talkTo(a.villager); break;
      case 'place': this.cargo.place(); break;
      case 'use': a.spot.use(); break;
      case 'fish': this.castLine(); break;
    }
    this.action = null;
  }

  /** The third stool. */
  private noodles() {
    if (this.supped === this.state.s.day) { this.dialogue.start('Ren', ['A second bowl? I\'m flattered, but I\'ve only got so many eggs. Leave some for the others.']); return; }
    if (!this.state.pay(400)) { this.dialogue.start('Ren', ['It\'s four hundred yen. You can pay me tomorrow, if you\'re short.']); return; }
    const beside = (['genzo', 'daigo', 'umeda', 'riku', 'sachiko', 'mika'] as const)[this.state.s.day % 6], { name } = this.villagers.get(beside)!.def;
    this.supped = this.state.s.day; this.sound.coin();
    this.transition(() => { this.later(0.75); this.friends.add(beside, 6); this.hud.toast(`${name} had the next stool. You talked for the best part of an hour`, '麺'); });
  }
  private supped = 0;

  // ---- the coast boat, and who comes home on it -----------------------------------

  /** An hour or so gone by, with whatever happens in it. */
  private later(hours: number) { this.pass((this.weather.hour + hours) % 24); }
  /** Off to somewhere else along the coast, truck and all. */
  castOff(to: LandingId) {
    this.panel.close();
    this.transition(() => {
      if (!this.boat.loaded) return;
      if (this.bike.mine && !this.bike.aboard && this.boat.carries(this.bike.at)) this.bike.ashore();
      this.driving = this.truck.occupied = false;
      this.player.setActive(false);
      this.boat.castOff(to);
      this.sound.foghorn();
      this.frame(2.5);
    });
  }
  /** A fresh look at wherever she's got to. `side` is how far round from straight out over the rail. */
  private frame(side: number) {
    this.boat.sit(this.player.model.group, this.together ? 0.62 : 0.2);
    this.player.position.copy(this.player.model.group.position);
    this.island.prepare(this.player.position);
    this.rig.cut(this.boat.course + side * this.boat.voyage!.nose, false); this.rig.pitch = 0.2;
  }
  private get together() { return this.grandpa.whereabouts === 'riding'; }
  private seenWhale = false;
  /** Still to happen on this stretch of water. */
  private due: string[] = [];
  private sail(dt: number) {
    const { boat } = this, m = this.player.model, v = boat.voyage!;
    boat.sit(m.group, this.together ? 0.62 : 0.2);
    m.update(dt, { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, steer: 0, doing: 'sit' });
    this.player.position.copy(m.group.position);
    if (Math.random() < dt * boat.speed * 1.6) { const side = Math.random() < 0.5 ? -1 : 1, c = boat.course; this.dust.emit(boat.bow(side), new Vector3(Math.sin(c) * 2 + Math.cos(c) * side * 2.2, 1.5 + Math.random(), Math.cos(c) * 2 - Math.sin(c) * side * 2.2), '#eef4f4', 0.22, 0.4, 0.8); }
    if (v.leg === 'open' && this.due.includes('talk') && v.t > 1.4) { this.due = this.due.filter((d) => d !== 'talk'); this.grandpa.talking = true; this.dialogue.start('Grandpa', ON_THE_WATER, () => { this.grandpa.talking = false; }); }
    if (v.leg === 'open' && this.due.includes('whale') && v.t > 2.2) { // off the side you're looking out of
      this.due = []; this.seenWhale = true;
      const c = boat.course, side = boat.abeam, at = new Vector3(boat.group.position.x + Math.sin(c) * 108 + Math.sin(side) * 46, 0, boat.group.position.z + Math.cos(c) * 108 + Math.cos(side) * 46);
      this.whale.surface(() => this.sound.splash(true), at, c + 0.5);
    }
    // Two old friends talking don't care where the boat has got to
    if (!boat.over || this.fading || this.dialogue.open) return;
    this.transition(() => {
      if (!boat.next()) { this.land(); return; }
      this.frame(v.leg === 'open' ? -0.75 : 0.45);
      if (v.leg !== 'open') { this.sound.foghorn(); return; }
      this.due = [this.together ? 'talk' : '', [v.from, v.to].sort().join() === 'cape,minato' && (!this.seenWhale || Math.random() < 0.35) ? 'whale' : ''];
    });
  }
  /** Tied up. You're behind the wheel, and pointing at the road. */
  private land() {
    const to = this.boat.voyage!.to;
    this.boat.tieUp();
    this.state.s.boat = to;
    this.truck.model.group.updateMatrixWorld();
    this.takeSeat(); this.seatBlend = 1;
    this.player.position.copy(this.truck.model.group.position);
    this.island.prepare(this.player.position);
    this.rig.cut(this.truck.yaw, true);
    this.later(0.7);
    this.hud.announce(LANDINGS[to].jp, `${LANDINGS[to].name} landing`);
    this.story.deed('cross');
    this.save();
  }
  /** Straight to the other end. */
  private skipSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => 'Skip ahead', use: () => { if (this.dialogue.open) return; this.transition(() => this.land()); } };
  private boatSpot: Spot = { x: 0, z: 0, r: 0, prompt: () => 'Ring the bell, or get out', use: () => { this.sound.bell(); this.panel.show(this.menus.boat); } };

  private get homeward() { const q = this.state.s.quests.homecoming; return q === undefined ? 'away' : q === 0 ? 'landing' : q === 1 ? 'riding' : 'home'; }
  private watchGrandpa(dt: number) {
    const { grandpa: g, boat } = this, truck = this.truck.model.group.position;
    g.whereabouts = this.homeward;
    g.update(dt, { eye: this.rig.camera.position, hour: this.weather.hour, landing: MEET, truck: this.truck, driving: this.driving, horn: this.driving && this.input.held('KeyH'), bench: boat.voyage ? (who) => boat.sit(who, -0.42) : null });
    const { drop } = PLACE.home;
    if (g.whereabouts === 'riding' && this.driving && !this.fading && !this.dialogue.open && Math.hypot(truck.x - drop.x, truck.z - drop.z) < 13 && Math.abs(this.truck.speed) < 0.5) {
      this.dialogue.start('Grandpa', ['...Well. Look at that. It\'s still my house, and it looks as if somebody lives in it.', 'Help me down. No, I can do it. ...No. Help me down.'], () => this.transition(() => { this.story.deed('home'); this.sound.door(); }));
    }
  }
  private meetGrandpa() {
    const near = this.truck.model.group.position.distanceTo(this.player.position) < 60;
    this.grandpa.talking = true;
    const done = () => { this.grandpa.talking = false; };
    if (!near) { this.dialogue.start('Grandpa', ['You came! ...Where is she? You didn\'t WALK here? That\'s what I do.', 'Go and get the truck. I\'ll wait. I\'ve got quite good at it.'], done); return; }
    this.dialogue.start('Grandpa', ['There she is! No, not you. Her. ...Hello, old girl.', 'And you. Let me look at you. You\'ve gone brown. And what have you done to those shoes?', 'I had a speech ready. I had eleven hundred kilometres to think of it, and it\'s gone.', '...Is that seat taken?'], () => { done(); this.transition(() => { this.story.deed('meet'); this.sound.door(); if (!this.driving) this.takeSeat(); this.seatBlend = 1; this.rig.cut(this.truck.yaw, true); }); });
  }

  private castLine() { this.fishing.use(this.weather.hour, this.weather.now.rain > 0.2); }

  /** In reverse, or about to be. */
  private get reversing() { const v = this.truck.speed; return this.driving && this.free && this.settings.now.rear && (v < -0.25 || (v < 0.3 && this.input.moveY < -0.2)); }
  private waiting = '';
  /** Where everybody is who's out and about. */
  private *people() { for (const v of this.villagers.values()) if (!v.indoors) yield v.position; for (const p of this.life.walkers.out) yield p.position; }
  private findInteraction(dt: number) {
    const eye = this.rig.camera.position, look = this.rig.look;
    this.cargo.updatePlacement(eye, look);
    if (!this.rolling) this.rests.seek(this.player.position);
    this.action = this.fading || this.dialogue.open || this.panel.open || this.card.open ? null : findAction(this.player, this.truck, this.cargo, this.villagers.values(), this.spots, this.fishing, this.driving, eye, look, this.driving ? undefined : this.wanted());
    if (this.action?.type === 'place' && this.action.valid && !this.cargo.placement?.onTruck && this.short(this.cargo.placement!.p)) this.action.prompt = 'Put down outside the ring';
    const { boat } = this;
    if (boat.voyage) this.action = this.fading || this.dialogue.open || this.panel.open || this.card.open ? null : { type: 'use', spot: this.skipSpot, prompt: 'Skip ahead' };
    else if (this.bike.riding) this.action = this.astride();
    else if (this.skiff.aboard) {
      const cast = this.skiff.speed < 1.2 || this.fishing.busy ? this.fishing.prompt() : null, closed = this.fading || this.dialogue.open || this.panel.open || this.card.open;
      this.action = closed ? null : this.skiff.landing && !this.fishing.busy ? { type: 'use', spot: this.ashoreSpot, prompt: 'Step ashore' } : cast ? { type: 'fish', prompt: cast } : null;
    }
    else if (this.staying) {
      const spot = this.stars.watching ? this.skySpot : this.logs.busy ? this.leverSpot : this.snow.busy ? this.patSpot : this.penalties.on ? this.kickSpot : this.upSpot, prompt = this.auction.on ? null : spot.prompt();
      this.action = !prompt || this.fading || this.dialogue.open || this.panel.open || this.card.open ? null : { type: 'use', spot, prompt: this.input.touch ? prompt : this.rests.on ? `${prompt}, or R to let an hour go by` : this.stars.watching ? `${prompt}  R to get up` : prompt };
    }
    else if (this.camp.placing) {
      const { pick } = this.camp, bad = this.camp.wrong, back = this.input.touch ? '' : bad ? '. R to put it back' : ', or R to put it back';
      this.action = this.fading || this.dialogue.open || this.panel.open || this.card.open ? null : { type: 'use', spot: pick, prompt: pick.prompt() + back, off: !!bad };
    }
    else if (this.action?.type === 'exit' && Math.abs(this.truck.speed) < 0.6 && boat.loaded) this.action = { type: 'use', spot: this.boatSpot, prompt: this.boatSpot.prompt()! };
    else if (this.action?.type === 'exit' && this.earth.asking) this.action = { type: 'use', spot: this.yardSpot, prompt: this.yardSpot.prompt()! };
    else if (this.action?.type === 'exit' && this.tea.asking) this.action = { type: 'use', spot: this.teaSpot, prompt: this.tea.asking };
    else if (this.action?.type === 'exit' && this.race.asking) this.action = { type: 'use', spot: this.raceSpot, prompt: this.race.asking };
    else if (this.action?.type === 'exit' && this.logs.asking) this.action = { type: 'use', spot: this.logSpot, prompt: this.logs.asking };
    else if (this.cargo.held && this.action) { const on = this.bike.offer(); if (on) this.action = { type: 'use', spot: this.strapSpot, ...on }; }
    if (this.race.held) this.action = null;
    if (this.race.filming && !this.fading && !this.dialogue.open && !this.panel.open && !this.card.open) this.action = { type: 'use', spot: this.raceSkip, prompt: 'Skip' };
    if (this.action?.type === 'use' && this.action.spot.seat && this.rests.price && !this.input.touch) this.action.prompt += ', or R just to sit';
    const tent = this.action?.type === 'use' && this.action.spot === this.camp.door;
    if (tent && !this.input.touch) (this.action as { prompt: string }).prompt += ', or R to pack up';
    const wait = !this.action ? '' : this.action.type === 'use' && this.action.spot === this.loadSpot ? 'Get off' : this.stars.watching ? 'Get up' : this.rests.on ? 'Wait an hour' : this.camp.placing ? 'Put it back' : tent ? 'Pack up' : this.action.type === 'use' && this.action.spot.seat && this.rests.price ? 'Just sit' : '';
    document.body.classList.toggle('alt', !!wait || (this.action?.type === 'use' && this.action.prompt.startsWith('Plant') && this.garden.canSwitch()));
    if (wait !== this.waiting) { this.waiting = wait; const b = document.querySelector('#touch .swap'); if (b) b.textContent = wait || 'Switch seed'; }
    this.cargo.highlight(this.action?.type === 'pickUp' ? this.action.item : null);
    const flipped = this.truck.stuck && (this.driving || this.player.position.distanceTo(this.truck.model.group.position) < 4);
    // "Get out" is in the guide; only nag about it when parked.
    const bogged = this.bogged(dt) && !flipped && this.driving;
    const quiet = this.driving && !flipped && (Math.abs(this.truck.speed) > 0.3 || this.input.moveY !== 0);
    const free = !this.rolling && !this.camp.placing && !this.staying && !boat.voyage && !this.skiff.aboard && !this.fishing.busy && !this.fading && !this.dialogue.open && !this.panel.open && !this.card.open;
    this.gates.update(dt, this.input, free ? this.player.position : null);
    this.hud.setHold(this.gates.prompt, this.gates.held);
    this.hud.setAction(quiet ? null : this.action, flipped && this.driving ? this.input.touch ? 'Turn the truck upright' : 'R  Turn the truck upright' : bogged ? this.input.touch ? 'Put the truck back on the road' : 'R  Put the truck back on the road' : undefined);
  }

  private talkTo(v: Villager) {
    this.speaker = v;
    v.talking = true;
    this.player.yaw = Math.atan2(v.position.x - this.player.position.x, v.position.z - this.player.position.z);
    this.say(v);
  }

  private speak(v: Villager, lines: string[], after?: () => void, choices: Choice[] = []) { this.dialogue.start(v.def.name, lines, after, choices, this.portraits.of(v.def.id)); }

  /** The most important thing this person has to say right now. */
  private say(v: Villager) {
    const id = v.def.id, job = this.deliveries.readyFor(id);
    this.friends.bond(id); // introduced, at least
    if (job) { this.speak(v, [job.thanks!], () => this.deliveries.finish(job)); return; }
    if (id === 'kanbe' && this.logs.waiting) { this.logs.ask(); return; }
    if (id === 'keeper' && this.race.open) { this.race.ask(); return; }
    const part = this.story.talk(id);
    if (part && !part.idle) { this.speak(v, part.lines, part.after); return; }
    const ask = this.refused.has(id) ? undefined : this.deliveries.askFrom(id);
    if (ask) {
      this.speak(v, [ask.note, `So I thought of you, and the truck. ${Deliveries.needs(ask).replace(/^a/, 'A')}, whenever you've got one. I'd pay you ${yen(ask.reward)}.`], undefined, [
        { label: 'Happy to', act: () => { this.deliveries.accept(ask.id); this.sound.paper(); this.follow(ask.title); this.hud.toast(ask.title, '受'); } },
        { label: 'Not today', act: () => { this.refused.add(id); } },
      ]);
      return;
    }
    const fix = this.refused.has(id) ? undefined : this.works.askFrom(id, this.friends.tier(id));
    if (fix) {
      this.works.notice(fix);
      this.speak(v, [...fix.ask!, this.works.stage(fix).cost || fix.stages.length > 1 ? this.works.terms(fix) : `It takes ${Works.list(this.works.stage(fix).need)}, and I'd pay you ${yen(this.works.pay(fix))} for the lot.`], undefined, [
        { label: 'Leave it with me', act: () => { this.takeOn(fix); this.hud.toast(fix.title, '受'); this.refused.add(id); } },
        { label: 'Another time', act: () => { this.refused.add(id); } },
      ]);
      return;
    }
    const chat = this.race.chat(id); if (chat) { this.speak(v, [chat]); return; }
    const order = this.refused.has(id) ? null : this.market.offer(id);
    if (order) {
      this.speak(v, ['You turn up when you say you will. I\'ve been meaning to thank you for that.', `Could you bring me ${order.n} boxes of ${LINES[order.line]}, every third day or so? I'd pay a bit over the usual. It doesn't matter if you miss one.`], undefined, [
        { label: 'You can count on it', act: () => { this.state.s.orders.push(order); this.friends.add(id, 6); this.sound.paper(); this.hud.toast(`Regular order: ${BUYERS[order.buyer].title}`, '受'); } },
        { label: 'Let me think', act: () => { this.refused.add(id); } },
      ]);
      return;
    }
    const story = this.friends.storyFor(id);
    if (story) { this.speak(v, story.lines, story.after); return; }
    const mood = this.weather.now.rain > 0.12 ? 'rain' : this.weather.night > 0.6 ? 'night' : null;
    const line = part ? part.lines : [this.gossip(id) ?? this.friends.smallTalk(id, mood)];
    const counters: Partial<Record<VillagerId, [string, () => void]>> = {
      hayashi: ['See the shop', () => this.panel.show(this.menus.shop)], tomoe: ['Buy seeds', () => this.panel.show(this.menus.seeds)], genzo: ['Sell fish', () => this.panel.show(this.menus.trade('market'))],
      sachiko: ['Sell something', () => this.panel.show(this.menus.trade('cafe'))], umeda: ['Sell something', () => this.panel.show(this.menus.trade('restaurant'))], setsu: ['Sell something', () => this.panel.show(this.menus.trade('onsen'))],
      nagi: ['Buy and sell', () => this.panel.show(this.menus.trade('boatyard'))], kiyo: ['Buy and sell', () => this.panel.show(this.menus.trade('teahouse'))], hoshino: ['Buy and sell', () => this.panel.show(this.menus.trade('observatory'))], kanbe: ['Buy and sell', () => this.panel.show(this.menus.trade('sawmill'))],
      daigo: ['Look round the garage', () => this.panel.show(this.menus.garage)], riku: ['Read the board', () => this.panel.show(this.menus.board)],
    };
    const dome = PLACE.observatory.drop, up = id === 'hoshino' && Math.hypot(v.position.x - dome.x, v.position.z - dome.z) < 20; // no counter, and mostly open at night
    const counter = v.atWork || up ? counters[id] : undefined, choices = [
      ...(counter ? [{ label: counter[0], act: counter[1] }] : []),
      ...(this.only.canPour(id) ? [{ label: 'Pour them some tea', act: () => this.pourFor(id) }] : []),
      ...(this.friends.canGive(id) && State.total(this.state.s.bag) ? [{ label: 'Give something', act: () => this.panel.show(this.menus.gift(id)) }] : []),
    ];
    this.speak(v, line, undefined, choices.length ? [...choices, { label: 'Goodbye' }] : []);
  }

  /** Word gets round when somewhere runs out of something. */
  private gossip(id: VillagerId): string | null {
    const b = this.friends.bond(id), short = this.market.short();
    if (b.talked === this.state.s.day && (this.state.s.day + id.length) % 2 && this.story.isDone('line')) return this.only.word(id);
    if (b.talked !== this.state.s.day || !short.length || (this.state.s.day + id.length) % 2) return null; // the first chat of the day is their own
    const own = short.find((q) => BUYERS[q.buyer].who === id);
    if (own) return `We've run out of ${LINES[own.line]}. I'd pay a lot for a box, if you can get one.`;
    const q = short[(this.state.s.day + id.length * 3) % Math.min(3, short.length)];
    return `They've run out of ${LINES[q.line]} at ${PLACE[BUYERS[q.buyer].place].name}, I heard, if you're going that way.`;
  }

  /** Near the ring this box is meant for, but not in it. */
  private short(p: { x: number; z: number }) {
    const id = this.cargo.held?.job, job = this.state.s.jobs.find((j) => j.id === id), q = job ? undefined : this.story.active().find((a) => a.id === id), step = q && this.story.step(q), to = job ? job.to : step?.kind === 'carry' ? step.to : null;
    if (!to) return false;
    const { drop } = PLACE[to], far = Math.hypot(p.x - drop.x, p.z - drop.z);
    return far > drop.r && far < drop.r + 5;
  }
  /** The boxes and the board that whatever you're following is waiting on. */
  private wanted(): Wanted | undefined {
    const on = this.goal?.title, job = on ? this.state.s.jobs.find((j) => j.title === on) : undefined, q = on && !job ? this.story.active().find((a) => a.title === on) : undefined, step = q && this.story.step(q);
    const at = step?.kind === 'do' && step.deed === 'accept' ? this.goal : undefined, to = job ? job.to : step?.kind === 'carry' ? step.to : null, id = job?.id ?? q?.id;
    if (at) return { item: () => false, at };
    if (!to) return undefined;
    const { drop } = PLACE[to], me = this.player.position, here = Math.hypot(me.x - drop.x, me.z - drop.z) < 22, loaded = here ? [] : this.cargo.loaded();
    return { item: (i) => { const t = i.body.translation(); return i.job === id && !i.spent && Math.hypot(t.x - drop.x, t.z - drop.z) > drop.r && !loaded.includes(i); } };
  }

  private updateVillagers(dt: number) {
    if (this.speaker && !this.dialogue.open) { this.speaker.talking = false; this.speaker = null; }
    const at = this.driving ? this.truck.model.group.position : this.player.position, b = this.bike;
    const partying = this.festival.visible, truck = b.riding ? b.at : this.truck.model.group.position, spoken = b.riding ? { x: Math.sin(b.yaw) * b.speed, y: 0, z: Math.cos(b.yaw) * b.speed } : this.truck.body.linvel();
    const around = { player: at, truck, clear: (p: Vector3) => this.truck.clear(p) ?? this.race.clear(p), truckVelocity: new Vector3(spoken.x, spoken.y, spoken.z), truckSpeed: b.riding ? b.speed : this.truck.speed, horn: this.rolling && this.input.held('KeyH'), hour: this.weather.hour, raining: this.weather.now.rain > 0.12, others: this.villagers.values() };
    for (const [id, v] of this.villagers) {
      if (!partying) v.follow(this.clock, at, this.story.needs(id) || !!this.deliveries.readyFor(id), false, this.story.offering(id) && !this.typhoon.raging);
      around.others = this.villagers.values();
      v.update(dt, around);
      // There's only one truck, and everyone can hear it coming
      if (!this.rolling && !v.indoors && !this.staying && v.position.distanceTo(at) < 4.5) { const seen = this.stand.remark(id); if (seen) this.bubbles.say(v, seen); }
      if (this.driving && !v.indoors && !this.called.has(id) && this.wants(id) && v.position.distanceTo(at) < 17) {
        this.called.add(id);
        this.bubbles.say(v, CALLS[(this.state.s.day + this.called.size) % CALLS.length]);
      }
    }
    // Bodies are fetched as they come into range: simple ones first, then finer ones for those nearby
    this.island.tread([...(this.rolling ? [] : [at]), ...[...this.villagers.values()].filter((v) => !v.indoors).map((v) => v.position).sort((a, b) => a.distanceToSquared(at) - b.distanceToSquared(at))]);
    for (const v of this.villagers.values()) { const d = v.position.distanceTo(at); if (d < 220) void v.model.sketch(); if (d < 24 && !v.model.finished) void v.model.refine(); }
    this.bubbles.update(dt, this.time, this.rig.camera, at, (id) => (this.story.needs(id) || this.deliveries.readyFor(id) ? 'ready' : this.story.offering(id) ? 'story' : this.wants(id) ? 'offer' : null));
    const tasks = this.tasks(), slips: Slip[] = tasks.map((t) => {
      const dx = t.x - at.x, dz = t.z - at.z;
      return { ...t, distance: Math.hypot(dx, dz), bearing: this.rig.yaw - Math.atan2(dx, dz) };
    }), first = this.tracked(tasks); this.goal = first; const i = first ? tasks.indexOf(first) : -1;
    if (i > 0) slips.unshift(...slips.splice(i, 1));
    // Which way, by road, and how far that is
    // Two chalk rings side by side, and the wrong one gets the box: only the one being followed shows
    const job = this.state.s.jobs.find((j) => j.title === first?.title), mark = job ? this.deliveries.rings.get(job.id) : this.story.rings.get(this.story.active().find((q) => q.title === first?.title)?.id ?? '');
    for (const ring of [...this.deliveries.rings.values(), ...this.story.rings.values()]) ring.visible = !mark || ring === mark || Math.hypot(ring.userData.x - mark.userData.x, ring.userData.z - mark.userData.z) > 40;
    const byRoad = this.settings.now.lead === 'road';
    if (this.race.on) { this.route.lay(this.race.way, this.race.aim(clamp(this.truck.speed * 2.2, 16, 40)), this.race.left); if (first) { slips[0].distance = this.race.left; slips[0].bearing = this.rig.yaw - Math.atan2(this.route.next.x - at.x, this.route.next.z - at.z); } }
    else if (byRoad && first && !Number.isNaN(first.x)) {
      this.route.update(dt, at, first, this.rolling, this.rolling ? clamp(this.pace * 2.2, 16, 40) : 12);
      const { next, far, way } = this.route;
      if (way.length) { slips[0].distance = far; slips[0].bearing = this.rig.yaw - Math.atan2(next.x - at.x, next.z - at.z); }
    } else this.route.clear();
    const { notes } = this.settings.now, shown = slips.slice(0, notes === 'none' ? 0 : notes === 'one' ? (first ? 1 : 0) : this.input.touch ? 3 : 5);
    if (shown[0]) shown[0].short = this.nearby(shown[0]);
    this.hud.setTasks(shown, notes === 'none' || !shown.length ? 0 : slips.length - shown.length);
    // Seen from far off, it would only float over the trees between two roads
    this.pinTo(first && !this.race.on && shown.length && slips[0].distance > 5 && (!byRoad || !this.driving || Math.hypot(first.x - at.x, first.z - at.z) < 140) ? first : null);
  }
  /** Where a task is, in as few words as will do. */
  private nearby(t: Task) {
    const who = /^(?:Talk to|Tell|Say good morning to) (.+)$/.exec(t.detail)?.[1];
    if (who) return who;
    let best = 30, name = t.title;
    for (const p of Object.values(PLACE)) for (const at of [[p.drop.x, p.drop.z], p.pickup]) { const d = at ? Math.hypot(at[0] - t.x, at[1] - t.z) : best; if (d < best) { best = d; name = p.name; } }
    return name.replace(/^the (.)/, (_, c: string) => c.toUpperCase()).replace(/^./, (c) => c.toUpperCase());
  }

  /** Has a delivery to ask about. */
  private wants(id: VillagerId) { return !this.refused.has(id) && (!!this.deliveries.askFrom(id) || !!this.works.askFrom(id, this.friends.tier(id)) || !!this.market.offer(id)); }

  /** The marker floats over wherever you're going, once it's in view. */
  private pinTo(t: Task | null) {
    if (!t || Number.isNaN(t.x)) { this.hud.setPin(null); return; }
    const p = new Vector3(t.x, Math.max(this.island.terrain.heightAt(t.x, t.z), quayAt(t.x, t.z)?.y ?? 0) + 2.7, t.z).project(this.rig.camera);
    this.hud.setPin(p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1 ? { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight } : null);
  }

  /** Lanterns up, everyone down to the quay. */
  private holdFestival() {
    this.festival.visible = true;
    this.state.s.festival = this.state.s.day;
    // As promised, the weather has been seen to
    this.weather.hour = this.lastHour = 18.4;
    this.weather.set('fair', true, 420);
    for (const v of this.villagers.values()) v.gather(...v.def.festival);
    this.hud.announce('夏祭り', 'The Harbour Festival');
  }

  private enterTruck() {
    this.truck.model.openDoor();
    this.sound.door();
    this.takeSeat();
    this.save();
  }
  private takeSeat() {
    this.driving = true;
    this.truck.occupied = true;
    this.seatBlend = 0;
    this.seatFrom.p.copy(this.player.model.group.position);
    this.seatFrom.q.copy(this.player.model.group.quaternion);
    this.player.setActive(false);
  }

  exitTruck() {
    // Driver's side first, then passenger side, tail, nose, and finally the roof.
    const spots: [number, number][] = [[-1.15, 0.85], [1.15, 0.85], [-1.15, -0.6], [1.15, -0.6], [0, -2.2], [0, 2.3]];
    const base = this.truck.model.group.position.y;
    let spot: Vector3 | null = null;
    for (const [x, z] of spots) {
      const p = this.truck.toWorld(new Vector3(x, 1.2, z));
      const y = this.floorBelow(p);
      if (y === null || Math.abs(y - base) > 1.1 || y < -0.6) continue;
      p.y = y + 0.03;
      if (this.player.fits(p)) { spot = p; break; }
    }
    spot ??= this.truck.toWorld(new Vector3(0, 1.95, 0.7));
    this.driving = false;
    this.truck.occupied = false;
    this.truck.model.openDoor();
    this.sound.door();
    this.player.setActive(true);
    this.player.teleport(spot, this.truck.yaw);
    this.save();
  }

  private floorBelow(p: Vector3) {
    const hit = this.physics.rayDown(p, 4);
    return hit === null ? null : p.y - hit;
  }

  /** While driving the character is parented to the seat; getting in is a short eased hop. */
  private poseDriver(dt: number) {
    if (!this.driving) return;
    this.seatBlend = Math.min(1, this.seatBlend + dt / 0.55);
    const k = this.seatBlend * this.seatBlend * (3 - 2 * this.seatBlend), g = this.truck.model.group, m = this.player.model;
    // Hips sit on the cushion: the model's origin is at its feet.
    const seat = TRUCK.seat.clone(); seat.y -= HIP - 0.09; seat.z -= 0.06;
    seat.applyQuaternion(g.quaternion).add(g.position);
    m.group.position.lerpVectors(this.seatFrom.p, seat, k);
    m.group.position.y += Math.sin(k * Math.PI) * 0.18;
    m.group.quaternion.slerpQuaternions(this.seatFrom.q, g.quaternion, k);
    const { model } = this.truck, { hands } = this.wheelGrip;
    this.wheelGrip.update(dt, model.steering);
    this.gripAt.forEach((at, i) => model.steeringRim(hands[i].angle, hands[i].lift * 0.05, at));
    m.update(dt, { speed: 0, grounded: true, rising: 0, carrying: false, seated: true, steer: this.truck.steer, hold: { at: this.gripAt, sure: k } });
    this.player.position.copy(m.group.position);
  }

  // ---- safety nets ---------------------------------------------------------------

  private resetTruck(toRoad: boolean) {
    if (this.race.on) { if (!this.race.held && !this.race.filming) this.transition(() => { this.sitTruck(this.race.back); this.rig.cut(this.truck.yaw, true); }); return; }
    this.transition(() => this.cargo.carryAcross(() => this.truck.recover(toRoad, this.route.way.length ? this.route.next : undefined)));
  }
  private transition(fn: () => void) {
    if (this.fading) return;
    this.fading = true;
    this.hud.fade(() => { try { fn(); } catch (e) { tripped(e); } this.fading = false; });
  }
  /** Seconds of pedal without getting anywhere, and where that began. */
  private spinning = 0;
  private spunAt = new Vector3();
  /** Pushing and going nowhere, or going round and round in the mud. */
  private bogged(dt: number) {
    const p = this.truck.model.group.position, mud = this.truck.wheels[2].surface === 'mud' || this.truck.mire > 0.5;
    if (!this.driving || (!mud && p.distanceTo(this.spunAt) > 2.5)) { this.spinning = 0; this.spunAt.copy(p); }
    else if (Math.abs(this.input.moveY) > 0.3) this.spinning += p.distanceTo(this.spunAt) > 2.5 ? dt * 0.35 : dt;
    return this.spinning > 4.5;
  }
  private rescue() {
    if (this.fading || this.boat.voyage) return;
    if (this.truck.submerged) this.resetTruck(true);
    else if (this.player.sunk) this.transition(() => this.player.washAshore());
  }

  // ---- presentation ----------------------------------------------------------------

  private announcePlaces(p: Vector3) {
    let here = '';
    for (const place of PLACES) if (Math.hypot(p.x - place.x, p.z - place.z) < place.r) { here = place.name; break; }
    if (here && here !== this.where && document.body.classList.contains('playing')) {
      const { jp, name } = PLACES.find((q) => q.name === here)!;
      this.hud.announce(jp, name);
      this.where = here;
    }
  }

  private sinceJoint = 0;
  /** Marks in the snow, or the mud: wheels, everybody else's wheels, and feet. */
  private rolled = new Map<object, Vector3>();
  private stride = 0.1;
  private mark(dt: number) {
    const eye = this.driving ? this.truck.model.group.position : this.player.position;
    if (!tracks.live) { this.rolled.clear(); return; }
    tracks.update(dt, eye, this.weather.snowing + this.weather.raining * 0.12);
    const roll = (key: object, x: number, z: number, deep: number) => {
      const was = this.rolled.get(key);
      if (!was) { this.rolled.set(key, new Vector3(x, 0, z)); return; }
      if (Math.hypot(was.x - x, was.z - z) < 0.12) return;
      tracks.drag(was.x, was.z, x, z, 0.15, deep); was.set(x, 0, z);
    };
    for (const w of this.truck.wheels) if (w.grounded) roll(w, w.contact.x, w.contact.z, 0.9);
    for (const c of [...this.life.traffic.out, ...this.race.cars]) for (const k of c.tracks) roll(k, c.position.x + Math.cos(c.yaw) * k.x + Math.sin(c.yaw) * k.z, c.position.z - Math.sin(c.yaw) * k.x + Math.cos(c.yaw) * k.z, 0.85);
    if (this.bike.riding && this.bike.grounded) { const b = this.bike, s = Math.sin(b.yaw), c = Math.cos(b.yaw); roll(b, b.at.x - s * 0.61, b.at.z - c * 0.61, 0.6); } else this.rolled.delete(this.bike);
    const m = this.player.model;
    if (!this.rolling && m.footfalls !== this.footfalls) { const s = m.footfalls % 2 ? 0.1 : -0.1, f = this.player.yaw; tracks.press(eye.x + Math.cos(f) * s, eye.z - Math.sin(f) * s, 0.13, 0.85); }
    let near = 0;
    for (const v of this.villagers.values()) {
      if (v.indoors || v.position.distanceTo(eye) > 25 || ++near > 8) continue;
      const was = this.rolled.get(v);
      if (!was) { this.rolled.set(v, v.position.clone()); continue; }
      const dx = v.position.x - was.x, dz = v.position.z - was.z, l = Math.hypot(dx, dz);
      if (l < 0.62) continue;
      this.stride = -this.stride;
      tracks.press(v.position.x - (dz / l) * this.stride, v.position.z + (dx / l) * this.stride, 0.12, 0.75); was.copy(v.position);
    }
  }
  private inHole = 0;
  /** Driving through the soft stuff: what it throws, what it sounds like, and what it does to the paint. */
  private squelch(dt: number) {
    const t = this.truck, v = Math.abs(t.speed), s = this.state.s;
    this.book.update(this.rig.camera.position);
    this.wash.update(dt, this.driving ? this.weather.raining : 0);
    if (!this.driving || t.mire < 0.05) { this.inHole = 0; return; }
    if (t.mire > 0.45 && this.inHole < 0.3) { if (v > 1.5) this.sound.squelch(clamp(v / 9, 0.3, 1)); if (!s.learned.includes('mud')) { s.learned.push('mud'); this.hud.toast(t.lugged ? 'This is deep mud, but the new tyres can manage it' : 'This is deep mud. Keep straight and go gently, or steer for the firm side'); if (!t.lugged) this.hud.toast('Daigo sells tyres for this, at the garage'); } }
    this.inHole = t.mire;
    if (v < 1.8) return;
    const back = new Vector3(0, 0, -Math.sign(t.speed)).applyQuaternion(t.model.group.quaternion), out = new Vector3(1, 0, 0).applyQuaternion(t.model.group.quaternion);
    for (const w of t.wheels) {
      if (!w.grounded || Math.random() > dt * t.mire * (12 + v * 4)) continue;
      const k = Math.sign(w.hard.x);
      this.dust.emit(w.contact, back.clone().multiplyScalar(v * (w.front ? 0.12 : 0.3)).addScaledVector(out, k * (0.4 + Math.random() * v * 0.14)).setY(0.7 + Math.random() * v * 0.2), Math.random() < 0.5 ? '#4a3524' : '#5d452f', 0.035 + Math.random() * 0.06, 0.95, 0.8, 9.8);
    }
  }
  private effects(dt: number) {
    this.mark(dt); this.squelch(dt);
    const t = this.truck, speed = Math.abs(t.speed), wheel = t.wheels[2];
    if (this.driving) {
      this.puff -= dt;
      const snowy = this.weather.snow > 0.3, loose = (wheel.surface !== 'paved' && this.weather.wet < 0.35 && this.weather.mud < 0.3) || snowy;
      if (this.puff <= 0) {
        this.puff = loose && speed > 2 ? 0.045 : 0.13;
        const back = new Vector3(0, 0, -1).applyQuaternion(t.model.group.quaternion);
        for (const w of t.wheels) {
          if (w.front || !w.grounded || speed < 2) continue;
          if (loose) this.dust.emit(w.contact, back.clone().multiplyScalar(speed * 0.08).setY(0.5), snowy ? '#eef2f6' : wheel.surface === 'gravel' || wheel.surface === 'sand' ? '#dccba4' : '#b7ad80', 0.34 + speed * 0.022, 0.2 + speed * 0.012, 1.1);
          else if (w.slip > 0.25) this.dust.emit(w.contact, back.clone().setY(0.4), '#e8e6e0', 0.4, 0.2, 0.7);
        }
        if (speed < 6) this.dust.emit(t.toWorld(new Vector3(0.4, 0.34, -1.72)), back.clone().multiplyScalar(0.5).setY(0.25), '#dfe1e0', 0.1, 0.16, 0.7);
      }
      if (t.impact > 1.3) { this.rig.kick(Math.min(0.6, t.impact * 0.12)); this.sound.thud(t.impact); t.impact = 0; }
    }
    // What the others throw up behind them
    if (this.race.on && this.weather.mud > 0.3) for (const c of this.race.cars) if (c.speed > 4 && Math.random() < dt * c.speed * 1.6 && c.position.distanceToSquared(this.rig.camera.position) < 2500 && this.island.terrain.surfaceAt(c.position.x, c.position.z, c.position.y) !== 'paved') { const k = c.tracks[Math.random() < 0.5 ? 0 : 1], C = Math.cos(c.yaw), S = Math.sin(c.yaw); this.dust.emit(new Vector3(c.position.x + C * k.x + S * k.z, c.position.y + 0.12, c.position.z - S * k.x + C * k.z), new Vector3(-S * c.speed * 0.25 + (Math.random() - 0.5), 1.4 + Math.random() * 1.6, -C * c.speed * 0.25 + (Math.random() - 0.5)), Math.random() < 0.5 ? '#5e4936' : '#74593f', 0.09 + Math.random() * 0.1, 0.85, 0.55, 7); }
    // Joints between the slabs of a long bridge
    const p = t.model.group.position, deck = this.driving && speed > 3 && this.island.terrain.deckAt(p.x, p.z);
    if (deck && deck.kind === 'bridge') { this.sinceJoint += speed * dt; if (this.sinceJoint > 14) { this.sinceJoint -= 14; this.sound.joint(speed); } }
    this.dust.update(dt, this.renderer.domElement.height * 0.9);

    const m = this.player.model;
    if (m.footfalls !== this.footfalls) {
      this.footfalls = m.footfalls;
      this.sound.step(this.island.terrain.surfaceAt(this.player.position.x, this.player.position.z, this.player.position.y) !== 'paved');
    }
    if (this.player.landed) { this.sound.thud(this.player.landed * 0.2); this.player.landed = 0; }
    if (this.cargo.knock > 0.9) this.sound.thud(this.cargo.knock);
    this.cargo.knock *= 1 - damp(60, dt);
    if (this.cargo.knock < 0.2) this.cargo.knock = 0;

    const at = this.driving ? t.model.group.position : this.player.position;
    const b = this.bike, on = b.riding;
    this.sound.update(dt, {
      driving: this.rolling || !!this.boat.voyage, bike: on, speed: this.pace, revs: this.boat.voyage ? 0.1 + this.boat.speed * 0.022 : on ? b.revs : t.engine.revs, load: this.boat.voyage ? 0.15 : on ? b.load : t.engine.load,
      rough: HANDLING.surfaces[on ? b.surface : wheel.surface].rough * (on && !b.grounded ? 0 : 1), coast: this.boat.voyage ? 0 : this.island.terrain.coastAt(at.x, at.z), altitude: at.y, rain: this.weather.raining, wind: this.weather.now.wind + Math.min(1, Math.max(0, at.y - 45) / 130), night: this.weather.night, rice: this.riceAt(at.x, at.z), station: this.radio.outside ? 0 : this.state.s.radio, elsewhere: this.radio.own || (!!this.radio.station && this.radio.kept.keep),
      slip: this.driving ? Math.max(...t.wheels.map((w) => w.slip)) : 0, wet: this.weather.wet, gear: on ? b.gear : t.engine.gear, inside: this.island.terrain.indoors(at.x, at.y, at.z), passing: louder(this.life.traffic.passing(at), this.race.passing(at)), season: season.t,
    });
  }
}
