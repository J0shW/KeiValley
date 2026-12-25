import { ACESFilmicToneMapping, PCFShadowMap, Quaternion, Scene, Vector3, WebGLRenderer } from 'three';
import { Sound } from './audio/Sound';
import { CameraRig } from './camera/CameraRig';
import { Cargo } from './cargo/Cargo';
import type { CargoKind } from './cargo/CrateModels';
import { Input } from './core/Input';
import { STATIONS } from './audio/Music';
import { Deliveries } from './game/Deliveries';
import { PLACE } from './game/places';
import { Fishing } from './game/Fishing';
import { Friendship } from './game/Friendship';
import { COSMETICS, tune } from './game/garage';
import { Garden } from './game/Garden';
import { Gathering } from './game/Gathering';
import { GOODS, yen, type GoodId } from './game/goods';
import { HomeYard } from './game/HomeYard';
import { Menus } from './game/Menus';
import { State } from './game/State';
import { Spots } from './interaction/Spots';
import { TIER_NAMES } from './people/bonds';
import { damp } from './core/math';
import { Physics } from './core/Physics';
import { findAction, type Action } from './interaction/Interaction';
import { CAST, type VillagerId } from './people/cast';
import { Favours } from './people/Favours';
import { createFestival } from './people/Festival';
import { Villager } from './people/Villager';
import { Player } from './player/Player';
import { Dialogue } from './ui/Dialogue';
import { Hud } from './ui/Hud';
import { IslandMap } from './ui/IslandMap';
import { Panel } from './ui/Panel';
import { TouchControls } from './ui/TouchControls';
import { HANDLING, Truck } from './vehicle/Truck';
import { TRUCK } from './vehicle/TruckModel';
import { Dust } from './world/Dust';
import { Island } from './world/Island';
import { PLACES, QUAY, SITES } from './world/layout';
import { BOARD_AT } from './world/VillageBuildings';
import { shared } from './world/materials';
import { Sky } from './world/Sky';
import { Weather } from './world/Weather';

/** Best first; the game steps down this list when frames run long. */
const QUALITY = [
  { pixelRatio: 1.75, grass: 1 },
  { pixelRatio: 1.25, grass: 0.8 },
  { pixelRatio: 1, grass: 0.55 },
  { pixelRatio: 0.75, grass: 0.35 },
];

const TRUCK_SPAWN = { x: 72.4, z: 109.5, yaw: 0 };
const PLAYER_SPAWN = { x: 69.2, z: 113.6, yaw: 0.9 };

/** Where the packages start: [kind, x, z, turn, extra height for stacking]. */
const CARGO_SPAWNS: [CargoKind, number, number, number?, number?][] = [
  // Outside the player's house
  ['mikan', 70, 109.4, 0.15], ['tomato', 70.05, 108.6, -0.05], ['parcel', 69.9, 110.4, 0.4], ['mikan', 70.02, 109.05, 0.1, 0.36],
  // Harbour co-op
  ['fish', 41.5, 139, 1.5], ['fish', 41.5, 139.02, 1.55, 0.3], ['fish', 41.6, 141, 1.4], ['crate', 42, 143, 0.2],
  // Shop front, farm, and further afield
  ['parcelSmall', 100.4, 118.2, 0.3], ['parcel', 99.7, 118, 0],
  ['rice', -49, 37, 0.2], ['rice', -49.05, 37.05, 0.3, 0.24], ['tomato', -51, 37.6, 0.9], ['longCrate', -36.5, 38.2, 0.1],
  ['parcel', -103, 210.5, 0.6], ['crate', 47, -72, 0.4], ['parcelSmall', 135, 66.5, 0.5], ['mikan', -205.2, 25, 0.2],
];

/** What people call out when the island's only truck goes past. */
const CALLS = ['Ah, the truck! Have you got a minute?', 'Over here! I was hoping you would come by.', 'Is that thing empty? I have an idea.', 'Just the person. Well, just the truck.'];
const WELCOME = [
  'You are here! Good. Your grandfather said you would come, and he was never wrong about anything except the weather.',
  'The house is yours, and so is that. It is the only truck on the whole island. There has not been another since 1992.',
  'I should warn you, everybody knows. Rice, parcels, fish, a piano once. If it is too heavy to carry, they will come and find you.',
  'There is a board outside the community hall for the proper requests. The rest of us will just wave.',
];
const MORNING = 6.5;
/** Hours since the island's day began, at five in the morning. */
const intoDay = (hour: number) => (hour + 19) % 24;

export class Game {
  /** Automated tests start from a clean slate, unless they're testing saves. */
  private debug = (new URLSearchParams(location.search).get('debug') ?? 'keep') !== 'keep';
  readonly renderer: WebGLRenderer;
  readonly scene = new Scene();
  readonly physics = new Physics();
  readonly input: Input;
  readonly sky: Sky;
  readonly weather = new Weather();
  readonly island: Island;
  readonly player: Player;
  readonly truck: Truck;
  readonly cargo: Cargo;
  readonly rig: CameraRig;
  readonly hud: Hud;
  readonly touch: TouchControls;
  readonly villagers = new Map<VillagerId, Villager>();
  readonly favours: Favours;
  readonly dialogue: Dialogue;
  readonly state = new State();
  readonly spots = new Spots();
  readonly friends = new Friendship(this.state);
  readonly deliveries: Deliveries;
  readonly garden: Garden;
  readonly gathering: Gathering;
  readonly fishing: Fishing;
  readonly panel = new Panel();
  readonly menus: Menus;
  private yard: HomeYard;
  private map: IslandMap;
  private called = new Set<VillagerId>();
  private refused = new Set<VillagerId>();
  private saveIn = 30;
  private playing = false;
  private lastHour = 0;
  private birdsIn = 6;
  private festival = createFestival();
  private speaker: Villager | null = null;
  readonly sound = new Sound();
  private dust = new Dust();
  driving = false;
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
  private settled = false;

  constructor(canvas: HTMLCanvasElement) {
    const r = (this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(devicePixelRatio, QUALITY[0].pixelRatio));
    r.setSize(innerWidth, innerHeight);
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 0.82;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;

    this.input = new Input(canvas);
    this.touch = new TouchControls(this.input, canvas, document.getElementById('prompt')!);
    if (this.input.touch) this.setQuality(1); // phones start a step down
    this.sky = new Sky(this.scene, r);
    this.weather.onThunder = (delay, near) => this.sound.thunder(delay, near);
    this.island = new Island(this.physics, this.input.touch ? 1 : 3);
    this.island.setDetail(QUALITY[this.quality].grass);
    this.scene.add(this.island.group);

    const t = this.island.terrain, ground = (x: number, z: number) => new Vector3(x, t.heightAt(x, z) + 0.05, z);
    this.truck = new Truck(this.physics, t, ground(TRUCK_SPAWN.x, TRUCK_SPAWN.z), TRUCK_SPAWN.yaw);
    this.player = new Player(this.physics, t, ground(PLAYER_SPAWN.x, PLAYER_SPAWN.z), PLAYER_SPAWN.yaw);
    this.cargo = new Cargo(this.physics, t, this.scene, this.truck, this.player);
    this.scene.add(this.truck.model.group, this.player.model.group, this.dust.points);

    // The quay slab sits above the terrain beneath it.
    const floor = (x: number, z: number) => (x > QUAY.x0 && x < QUAY.x1 && z > QUAY.z0 && z < QUAY.z1 ? QUAY.y : t.heightAt(x, z));
    for (const def of CAST) this.villagers.set(def.id, new Villager(def, this.physics, floor));
    this.favours = new Favours(this.scene, this.cargo, this.truck, this.villagers, floor);
    this.favours.onDone = (f) => {
      this.hud.toast(`${f.title}: done`);
      this.sound.done();
      this.friends.add(f.to, 15);
      if (f.from !== f.to) this.friends.add(f.from, 8);
      if (f.id === 'festival') this.transition(() => this.holdFestival());
    };
    this.dialogue = new Dialogue(() => this.dialogue.next());
    this.scene.add(this.festival);

    this.deliveries = new Deliveries(this.state, this.scene, this.cargo, this.truck, floor, (kind, [x, z], n) => {
      for (let k = 0; k < n; k++) this.cargo.spawn(kind, x + (k % 2) * 0.8, z, 0.15, floor(x, z) - t.heightAt(x, z) + Math.floor(k / 2) * 0.4 + 0.05).lent = true;
    });
    this.deliveries.onDone = (job, earned) => {
      this.hud.toast(`${job.title}: delivered. ${yen(earned)}`);
      this.sound.done();
      const who = job.who ?? PLACE[job.to].who;
      if (who) this.friends.add(who, job.who ? 12 : 4);
      this.save();
    };
    this.favours.alsoReady = (id) => !!this.deliveries.readyFor(id);
    this.favours.alsoAsks = (id) => !this.refused.has(id) && !!this.deliveries.askFrom(id);
    this.friends.onTier = (id, tier) => this.hud.toast(`${this.villagers.get(id)!.def.name}: ${TIER_NAMES[tier].toLowerCase()}`);
    this.friends.onPresent = (p) => { this.hud.toast(p.says); this.sound.done(); this.applyTruck(); };

    this.garden = new Garden(this.state, this.scene, t, this.spots);
    this.gathering = new Gathering(this.state, this.island.group, t, this.spots);
    this.fishing = new Fishing(this.state, this.scene, this.player, t);
    this.yard = new HomeYard(this.scene, t);
    this.map = new IslandMap(t);
    this.menus = new Menus(this);
    for (const s of [this.garden, this.gathering, this.fishing]) s.say = (text) => this.hud.toast(text);
    this.garden.onWork = (what) => { if (what === 'water') this.sound.pour(); else if (what === 'plant') this.sound.dig(); else this.sound.rustle(); };
    this.gathering.onPick = () => this.sound.rustle();
    this.fishing.onSplash = (big) => this.sound.splash(big);
    this.panel.onClose = () => { this.input.lockPointer(); };
    this.dialogue.onAnswered = () => { if (!this.panel.open && !this.dialogue.open) this.input.lockPointer(); };
    this.placeSpots();

    this.rig = new CameraRig(this.physics, t);
    this.rig.yaw = Math.PI * 0.68;
    const saved = this.state.load();
    if (saved && this.debug) this.state.clear();
    this.applyState();
    this.hud = new Hud(saved && !this.debug ? `day ${this.state.s.day}` : null, (fresh) => {
      if (fresh) this.startAgain();
      this.input.lockPointer();
      this.sound.start();
      this.playing = true;
      if (!this.state.s.met && !this.debug) setTimeout(() => this.welcome(), 900);
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
    addEventListener('resize', () => { r.setSize(innerWidth, innerHeight); this.rig.resize(); });
    this.physics.world.step(); // prime the query structures before the first frame
  }

  // ---- days, saves and starting over -------------------------------------------------

  /** Doors, boards and shelves around the village. */
  private placeSpots() {
    const T = this.island.terrain, home = SITES.find((s) => s.kind === 'home')!, hall = SITES.find((s) => s.kind === 'hall')!, y = T.siteHeight(home);
    this.spots.add({ x: 65.5, z: 108.2, y, r: 1.9, prompt: () => 'Sleep until morning', use: () => this.sleep() });
    this.spots.add({ x: 69.4, z: 105, y, r: 1.7, prompt: () => 'Open the storage', use: () => this.panel.show(this.menus.store) });
    const c = Math.cos(hall.rot), s = Math.sin(hall.rot);
    this.spots.add({ x: hall.x + BOARD_AT.x * c + BOARD_AT.z * s, z: hall.z - BOARD_AT.x * s + BOARD_AT.z * c, y: T.siteHeight(hall), r: 2.2, prompt: () => 'Read the delivery board', use: () => this.panel.show(this.menus.board) });
  }

  /** Make the world match the saved state. Used for loading, and for starting again. */
  private applyState() {
    const s = this.state.s, t = this.island.terrain;
    if (!this.debug || s.day > 1) { this.weather.hour = s.hour; this.weather.set(s.weather, true); }
    this.lastHour = this.weather.hour;
    if (this.driving) { this.driving = this.truck.occupied = false; this.player.setActive(true); }
    this.truck.model.group.updateMatrixWorld();
    const [x, h, z, ax, ay, az, aw] = s.truck ?? [TRUCK_SPAWN.x, t.heightAt(TRUCK_SPAWN.x, TRUCK_SPAWN.z) + 0.05, TRUCK_SPAWN.z, 0, 0, 0, 1], b = this.truck.body;
    b.setTranslation({ x, y: h, z }, true); b.setRotation({ x: ax, y: ay, z: az, w: aw }, true);
    b.setLinvel({ x: 0, y: 0, z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.physics.snap(b);
    this.player.teleport(new Vector3(PLAYER_SPAWN.x, t.heightAt(PLAYER_SPAWN.x, PLAYER_SPAWN.z) + 0.05, PLAYER_SPAWN.z), PLAYER_SPAWN.yaw);
    for (const i of [...this.cargo.items]) this.cargo.remove(i);
    if (s.cargo) for (const c of s.cargo) this.cargo.create(c.kind, new Vector3(...c.p), new Quaternion(...c.q)).lent = c.lent;
    else for (const [kind, x, z, ry, lift] of CARGO_SPAWNS) this.cargo.spawn(kind, x, z, ry, (lift ?? 0) + (z > QUAY.z0 && x > QUAY.x0 && x < QUAY.x1 ? QUAY.y - t.heightAt(x, z) : 0));
    this.favours.restore(s.favours);
    if (!s.board.length && !s.jobs.length && !s.delivered) this.deliveries.post(s.day);
    this.deliveries.restore();
    this.applyTruck();
    this.applyHome();
    this.festival.visible = s.festival === s.day;
    if (this.festival.visible) for (const v of this.villagers.values()) v.gather(...v.def.festival);
    else for (const v of this.villagers.values()) v.follow(this.weather.hour, this.player.position, false, true);
  }
  applyTruck() {
    const s = this.state.s;
    tune(s.upgrades);
    this.cargo.netted = s.upgrades.includes('net');
    this.truck.fit(s.upgrades, s.worn, COSMETICS.find((c) => c.slot === 'paint' && s.worn.includes(c.id))?.color ?? '#eceae2');
  }
  applyHome() { this.yard.show(this.state.s.home); }

  private save() {
    if (!this.playing) return false;
    const s = this.state.s, p = this.truck.body.translation(), q = this.truck.body.rotation();
    s.hour = this.weather.hour; s.weather = this.weather.kind;
    s.favours = this.favours.progress;
    s.truck = [p.x, p.y, p.z, q.x, q.y, q.z, q.w];
    s.cargo = this.cargo.items.filter((i) => !i.spent).map((i) => {
      // Something in your arms is put down by your feet
      const held = i === this.cargo.held, a = held ? this.player.position : i.body.translation(), r = held ? { x: 0, y: 0, z: 0, w: 1 } : i.body.rotation();
      return { kind: i.kind, p: [a.x, a.y + (held ? 0.6 : 0), a.z], q: [r.x, r.y, r.z, r.w], ...(i.lent ? { lent: true } : {}) };
    });
    return this.state.save();
  }
  startAgain() {
    this.panel.close();
    this.state.clear();
    this.applyState();
    this.called.clear(); this.refused.clear();
    if (this.playing) setTimeout(() => this.welcome(), 600);
  }

  /** Haru explains how things are around here. */
  private welcome() {
    const v = this.villagers.get('haru')!;
    this.speaker = v;
    this.dialogue.start('Haru, from next door', WELCOME, () => { this.state.s.met = true; this.friends.add('haru', 4); });
  }

  private sleep() {
    this.transition(() => {
      this.weather.hour = this.lastHour = MORNING;
      this.weather.dawn();
      this.newDay();
      for (const v of this.villagers.values()) v.follow(MORNING, this.player.position, false, true);
    });
  }

  /** The things that happen overnight, whether or not you were in bed for them. */
  private newDay() {
    const s = this.state.s;
    if (this.weather.now.rain > 0.1 || this.friends.tier('tomoe') >= 3) this.garden.waterAll();
    s.day++;
    const ready = this.garden.grow();
    if (this.friends.tier('tomoe') >= 3) this.garden.waterAll();
    s.picked = [];
    this.deliveries.post(s.day);
    this.festival.visible = false;
    this.called.clear(); this.refused.clear();
    this.hud.announce(`${s.day}日目`, `Day ${s.day}`);
    const saved = this.save(), news = ready.length ? `Ready to harvest: ${ready.map((c) => GOODS[c].many).join(', ')}` : `${s.board.length} new notes on the board`;
    this.hud.toast(saved || this.debug ? news : `${news}. (This browser isn't keeping saves)`);
  }

  // ---- used by the menus ----
  get canPack() { return !this.cargo.held && !this.cargo.busy && !this.driving && !this.fishing.busy; }
  pack(id: GoodId) { this.panel.close(); this.cargo.hand(id as CargoKind); this.sound.step(true); }
  give(id: VillagerId, good: GoodId) {
    const line = this.friends.gift(id, good), v = this.villagers.get(id)!;
    this.panel.close();
    if (line) { this.speaker = v; v.talking = true; this.sound.rustle(); this.dialogue.start(v.def.name, [line]); }
  }
  drawMap() {
    const at = this.driving ? this.truck.model.group.position : this.player.position;
    return this.map.draw({
      player: at, yaw: this.driving ? this.truck.yaw : this.player.yaw, truck: this.truck.model.group.position,
      people: [...this.villagers.values()].filter((v) => !v.indoors && this.state.s.bonds[v.def.id]).map((v) => ({ id: v.def.id, x: v.position.x, z: v.position.z })),
      goals: this.tasks(),
    });
  }
  private tasks() {
    return [...this.deliveries.tasks((who) => this.villagers.get(who)!.position), ...this.favours.tasks()];
  }

  run() {
    this.last = performance.now();
    this.renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
      this.last = now;
      this.update(dt);
      this.renderer.render(this.scene, this.rig.camera);
      this.adaptQuality(dt);
    });
  }

  /** Step resolution and grass down if the machine can't hold a smooth frame rate. */
  private adaptQuality(dt: number) {
    // One long frame is a tab switch or a loading hitch; several in a row is a slow machine.
    this.slowRun = dt >= 0.1 ? this.slowRun + 1 : 0;
    if (document.hidden || this.settled || (dt >= 0.1 && this.slowRun < 4)) return;
    this.frames++;
    this.frameTime += dt;
    if (this.frameTime < 2.5) return;
    const average = this.frameTime / this.frames;
    this.frames = this.frameTime = 0;
    if (this.before && average > this.before * 0.93) {
      // That bought nothing: the frame rate is capped (battery saver, say). Keep the nicer look.
      this.settled = true;
      this.setQuality(this.quality - 1);
      return;
    }
    if (average < 1 / 45 || this.quality >= QUALITY.length - 1) { this.before = 0; return; }
    this.before = average;
    this.setQuality(this.quality + 1);
  }

  private setQuality(level: number) {
    this.quality = level;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[level].pixelRatio));
    this.island?.setDetail(QUALITY[level].grass);
  }

  update(dt: number) {
    this.time += dt;
    shared.uTime.value = this.time;
    this.weather.update(dt);
    this.truck.conditions = { wet: this.weather.wet, rain: this.weather.now.rain, dark: this.weather.dark };
    this.handleKeys();

    const busy = this.dialogue.open || this.panel.open || this.fishing.busy;
    const move = { x: busy ? 0 : this.input.moveX, y: busy ? 0 : this.input.moveY, yaw: this.rig.heading, sprint: this.input.sprint, jump: false };
    this.truck.input = { throttle: move.y, steer: -move.x, handbrake: !busy && this.input.held('Space') };
    this.physics.update(dt, (step) => {
      this.truck.step(step);
      this.cargo.step(step);
      this.player.step(step, move);
    }, () => this.cargo.contain());

    this.player.update(dt, this.physics.alpha);
    this.truck.update(dt);
    this.poseDriver(dt);

    const truckAt = this.truck.model.group.position;
    this.rig.update(dt, {
      driving: this.driving, aiming: !!this.cargo.held,
      walker: this.driving ? truckAt : this.player.position,
      truck: truckAt, truckYaw: this.truck.yaw, truckSpeed: this.truck.speed,
    }, this.input.takeLook(), this.input.takeWheel());

    this.updateVillagers(dt);
    this.findInteraction();
    this.cargo.update(dt);
    this.rescue();
    this.effects(dt);
    this.liveDay(dt);

    const focus = this.driving ? truckAt : this.player.position;
    this.sky.update(focus.clone().addScaledVector(this.rig.look.setY(0).normalize(), 20), this.rig.camera, this.weather);
    this.hud.setClock(`Day ${this.state.s.day} · ${this.weather.label}`);
    this.hud.setMoney(yen(this.state.s.money));
    this.island.update(this.time, this.rig.camera.position, this.rig.look, focus, this.weather.dark, this.renderer.domElement.height);
    this.festival.userData.glow.emissiveIntensity = 0.25 + this.weather.dark * 0.4;
    this.announcePlaces(focus);
    const mode = this.driving ? 'drive' : this.cargo.held ? 'carry' : 'walk';
    this.hud.setMode(mode);
    this.touch.setMode(mode);
    if (this.driving) this.hud.setSpeed(this.truck.speed);
    this.input.endFrame();
  }

  private liveDay(dt: number) {
    const h = this.weather.hour;
    if (intoDay(h) < intoDay(this.lastHour) - 0.01) this.newDay();
    this.lastHour = h;
    if (this.weather.now.rain > 0.25) this.garden.waterAll();
    this.garden.update();
    this.gathering.update();
    this.deliveries.update(dt);
    this.fishing.luck = this.friends.tier('genzo') >= 3 ? 0.6 : 1;
    this.fishing.update(dt, this.time);
    if (this.fishing.busy && (Math.abs(this.input.moveX) + Math.abs(this.input.moveY) > 0.3)) this.fishing.stop();
    this.cargo.tidy(this.driving ? this.truck.model.group.position : this.player.position);
    if ((this.saveIn -= dt) < 0) { this.saveIn = 30; this.save(); }
    if ((this.birdsIn -= dt) < 0) { this.birdsIn = 5 + Math.random() * 14; if (this.weather.night < 0.3 && this.weather.now.rain < 0.1) this.sound.birds(); }
  }

  // ---- interaction ---------------------------------------------------------------

  private handleKeys() {
    const i = this.input;
    if (this.panel.open) { this.panel.keys(i); this.sound.setHorn(false); return; }
    if (i.hit('Tab')) this.hud.toggleGuide();
    if (i.hit('KeyM')) this.sound.toggleMute();
    this.sound.setHorn(this.driving && i.held('KeyH'));
    if (this.debug && i.hit('KeyN')) this.weather.cycle();
    if (this.fading) return;
    if (i.hit('KeyT')) this.transition(() => this.weather.skip());
    if (this.dialogue.open) {
      this.dialogue.move((i.hit('KeyD') || i.hit('ArrowRight') || i.hit('ArrowDown') || i.hit('KeyS') ? 1 : 0) - (i.hit('KeyA') || i.hit('ArrowLeft') || i.hit('ArrowUp') || i.hit('KeyW') ? 1 : 0));
      if (i.hit('KeyE') || i.hit('Space') || i.hit('Enter')) this.dialogue.next();
      return;
    }
    if (i.hit('KeyB') || i.hit('KeyI')) { this.fishing.stop(); this.menus.open('bag'); return; }
    if (i.hit('KeyJ')) { this.fishing.stop(); this.menus.open('map'); return; }
    if (i.hit('KeyQ') && this.driving) {
      this.state.s.radio = (this.state.s.radio + 1) % STATIONS.length;
      this.hud.toast(STATIONS[this.state.s.radio]);
    }
    if (this.fishing.busy) { if (i.hit('KeyE') || i.hit('Space')) this.castLine(); return; }
    if (i.hit('Space') && !this.driving) this.player.requestJump();
    if (i.hit('KeyR')) {
      if (this.cargo.held) this.cargo.rotateHeld();
      else if (this.driving) this.resetTruck(this.truck.upright > 0.6);
      else if (this.action?.type === 'use') this.action.spot.alt?.();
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

  private castLine() { this.fishing.use(this.weather.hour, this.weather.now.rain > 0.2); }

  private findInteraction() {
    const eye = this.rig.camera.position, look = this.rig.look;
    this.cargo.updatePlacement(eye, look);
    this.action = this.fading || this.dialogue.open || this.panel.open ? null : findAction(this.player, this.truck, this.cargo, this.villagers.values(), this.spots, this.fishing, this.driving, eye, look);
    document.body.classList.toggle('alt', this.action?.type === 'use' && this.action.prompt.startsWith('Plant') && this.garden.canSwitch());
    this.cargo.highlight(this.action?.type === 'pickUp' ? this.action.item : null);
    const flipped = this.truck.stuck && (this.driving || this.player.position.distanceTo(this.truck.model.group.position) < 4);
    // "Get out" is in the guide; only nag about it when parked.
    const quiet = this.driving && !flipped && (Math.abs(this.truck.speed) > 0.3 || this.input.moveY !== 0);
    this.hud.setAction(quiet ? null : this.action, flipped && this.driving ? this.input.touch ? 'Turn the truck upright' : 'R  Turn the truck upright' : undefined);
  }

  private talkTo(v: Villager) {
    this.speaker = v;
    v.talking = true;
    this.player.yaw = Math.atan2(v.position.x - this.player.position.x, v.position.z - this.player.position.z);
    this.say(v);
  }

  /** The most important thing this person has to say right now. */
  private say(v: Villager) {
    const id = v.def.id, name = v.def.name, job = this.deliveries.readyFor(id);
    this.friends.bond(id); // introduced, at least
    if (job) { this.dialogue.start(name, [job.thanks!], () => this.deliveries.finish(job)); return; }
    const favour = this.favours.talk(id);
    if (favour && !favour.idle) { this.dialogue.start(name, favour.lines, favour.after); return; }
    const ask = this.refused.has(id) ? undefined : this.deliveries.askFrom(id);
    if (ask) {
      this.dialogue.start(name, [ask.note, `So I thought of you, and the truck. ${Deliveries.needs(ask).replace(/^1 × /, 'A ')}, whenever you have one. I would pay you ${yen(ask.reward)}.`], undefined, [
        { label: 'Happy to', act: () => { this.deliveries.accept(ask.id); this.sound.paper(); this.hud.toast(`${ask.title}: noted`); } },
        { label: 'Not today', act: () => { this.refused.add(id); } },
      ]);
      return;
    }
    const story = this.friends.storyFor(id);
    if (story) { this.dialogue.start(name, story.lines, story.after); return; }
    const mood = this.weather.now.rain > 0.12 ? 'rain' : this.weather.night > 0.6 ? 'night' : null;
    const line = favour ? favour.lines : [this.friends.smallTalk(id, mood)];
    const counters: Partial<Record<VillagerId, [string, () => void]>> = {
      hayashi: ['See the shop', () => this.panel.show(this.menus.shop)], tomoe: ['Buy seeds', () => this.panel.show(this.menus.seeds)], genzo: ['Sell fish', () => this.panel.show(this.menus.fish)],
      daigo: ['Look round the garage', () => this.panel.show(this.menus.garage)], riku: ['Read the board', () => this.panel.show(this.menus.board)],
    };
    const counter = v.atWork ? counters[id] : undefined, choices = [
      ...(counter ? [{ label: counter[0], act: counter[1] }] : []),
      ...(this.friends.canGive(id) && State.total(this.state.s.bag) ? [{ label: 'Give something', act: () => this.panel.show(this.menus.gift(id)) }] : []),
    ];
    this.dialogue.start(name, line, undefined, choices.length ? [...choices, { label: 'Goodbye' }] : []);
  }

  private updateVillagers(dt: number) {
    if (this.speaker && !this.dialogue.open) { this.speaker.talking = false; this.speaker = null; }
    const at = this.driving ? this.truck.model.group.position : this.player.position;
    const wet = this.weather.now.rain > 0.12;
    const partying = this.festival.visible, truck = this.truck.model.group.position;
    for (const [id, v] of this.villagers) {
      v.raining = wet;
      if (!partying) v.follow(this.weather.hour, at, this.favours.waitingOn(id) || !!this.deliveries.readyFor(id));
      v.update(dt, at, truck, this.truck.speed);
      // There's only one truck, and everyone can hear it coming
      if (this.driving && !v.indoors && !this.called.has(id) && this.favours.alsoAsks(id) && v.position.distanceTo(at) < 17) {
        this.called.add(id);
        this.hud.toast(`${v.def.name}: ${CALLS[(this.state.s.day + this.called.size) % CALLS.length]}`);
      }
    }
    this.favours.update(this.time, at);
    this.hud.setTasks(this.tasks().map((t) => {
      const dx = t.x - at.x, dz = t.z - at.z;
      return { ...t, distance: Math.hypot(dx, dz), bearing: this.rig.yaw - Math.atan2(dx, dz) };
    }), String(this.favours.finished));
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
    this.driving = true;
    this.truck.occupied = true;
    this.truck.model.openDoor();
    this.sound.door();
    this.seatBlend = 0;
    this.seatFrom.p.copy(this.player.model.group.position);
    this.seatFrom.q.copy(this.player.model.group.quaternion);
    this.player.setActive(false);
  }

  private exitTruck() {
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
    const seat = TRUCK.seat.clone(); seat.y -= 0.73; seat.z -= 0.06;
    seat.applyQuaternion(g.quaternion).add(g.position);
    m.group.position.lerpVectors(this.seatFrom.p, seat, k);
    m.group.position.y += Math.sin(k * Math.PI) * 0.18;
    m.group.quaternion.slerpQuaternions(this.seatFrom.q, g.quaternion, k);
    m.update(dt, { speed: 0, grounded: true, rising: 0, carrying: false, seated: true, steer: this.truck.steer });
    this.player.position.copy(m.group.position);
  }

  // ---- safety nets ---------------------------------------------------------------

  private resetTruck(toRoad: boolean) {
    this.transition(() => this.cargo.carryAcross(() => this.truck.recover(toRoad)));
  }
  private transition(fn: () => void) {
    if (this.fading) return;
    this.fading = true;
    this.hud.fade(() => { fn(); this.fading = false; });
  }
  private rescue() {
    if (this.fading) return;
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

  private effects(dt: number) {
    const t = this.truck, speed = Math.abs(t.speed), wheel = t.wheels[2];
    if (this.driving) {
      this.puff -= dt;
      const loose = wheel.surface !== 'paved' && this.weather.wet < 0.35;
      if (this.puff <= 0) {
        this.puff = loose && speed > 2 ? 0.045 : 0.13;
        const back = new Vector3(0, 0, -1).applyQuaternion(t.model.group.quaternion);
        for (const w of t.wheels) {
          if (w.front || !w.grounded || speed < 2) continue;
          if (loose) this.dust.emit(w.contact, back.clone().multiplyScalar(speed * 0.08).setY(0.5), wheel.surface === 'gravel' || wheel.surface === 'sand' ? '#dccba4' : '#b7ad80', 0.34 + speed * 0.022, 0.2 + speed * 0.012, 1.1);
          else if (w.slip > 0.25) this.dust.emit(w.contact, back.clone().setY(0.4), '#e8e6e0', 0.4, 0.2, 0.7);
        }
        if (speed < 6) this.dust.emit(t.toWorld(new Vector3(0.4, 0.34, -1.72)), back.clone().multiplyScalar(0.5).setY(0.25), '#dfe1e0', 0.1, 0.16, 0.7);
      }
      if (t.impact > 1.3) { this.rig.kick(Math.min(0.6, t.impact * 0.12)); this.sound.thud(t.impact); t.impact = 0; }
    }
    this.dust.update(dt, this.renderer.domElement.height * 0.9);

    const m = this.player.model;
    if (m.footfalls !== this.footfalls) {
      this.footfalls = m.footfalls;
      this.sound.step(this.island.terrain.surfaceAt(this.player.position.x, this.player.position.z) !== 'paved');
    }
    if (this.player.landed) { this.sound.thud(this.player.landed * 0.2); this.player.landed = 0; }
    if (this.cargo.knock > 0.9) this.sound.thud(this.cargo.knock);
    this.cargo.knock *= 1 - damp(60, dt);
    if (this.cargo.knock < 0.2) this.cargo.knock = 0;

    const at = this.driving ? t.model.group.position : this.player.position;
    this.sound.update(dt, {
      driving: this.driving, speed: this.driving ? t.speed : 0, throttle: this.driving ? t.input.throttle : 0,
      rough: HANDLING.surfaces[wheel.surface].rough, coast: this.island.terrain.coastAt(at.x, at.z), altitude: at.y, rain: this.weather.now.rain, wind: this.weather.now.wind, night: this.weather.night, station: this.state.s.radio,
    });
  }
}
