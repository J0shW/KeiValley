import { ACESFilmicToneMapping, PCFShadowMap, Quaternion, Scene, Vector3, WebGLRenderer } from 'three';
import { Sound } from './audio/Sound';
import { CameraRig } from './camera/CameraRig';
import { Cargo } from './cargo/Cargo';
import type { CargoKind } from './cargo/CrateModels';
import { Input } from './core/Input';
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
import { TouchControls } from './ui/TouchControls';
import { HANDLING, Truck } from './vehicle/Truck';
import { TRUCK } from './vehicle/TruckModel';
import { Dust } from './world/Dust';
import { Island } from './world/Island';
import { PLACES, QUAY } from './world/layout';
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

export class Game {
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
    for (const [kind, x, z, ry, lift] of CARGO_SPAWNS) this.cargo.spawn(kind, x, z, ry, (lift ?? 0) + (z > QUAY.z0 && x > QUAY.x0 && x < QUAY.x1 ? QUAY.y - t.heightAt(x, z) : 0));
    this.scene.add(this.truck.model.group, this.player.model.group, this.dust.points);

    // The quay slab sits above the terrain beneath it.
    const floor = (x: number, z: number) => (x > QUAY.x0 && x < QUAY.x1 && z > QUAY.z0 && z < QUAY.z1 ? QUAY.y : t.heightAt(x, z));
    for (const def of CAST) this.villagers.set(def.id, new Villager(def, this.physics, floor));
    this.favours = new Favours(this.scene, this.cargo, this.truck, this.villagers, floor);
    this.favours.onDone = (f) => {
      this.hud.toast(`${f.title}: done  (${this.favours.finished} of ${this.favours.total})`);
      if (f.id === 'festival') this.transition(() => this.holdFestival());
    };
    this.dialogue = new Dialogue(() => this.dialogue.next());
    this.scene.add(this.festival);

    this.rig = new CameraRig(this.physics, t);
    this.rig.yaw = Math.PI * 0.68;
    this.hud = new Hud(() => { this.input.lockPointer(); this.sound.start(); });
    addEventListener('resize', () => { r.setSize(innerWidth, innerHeight); this.rig.resize(); });
    this.physics.world.step(); // prime the query structures before the first frame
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

    const busy = this.dialogue.open;
    const move = { x: busy ? 0 : this.input.moveX, y: busy ? 0 : this.input.moveY, yaw: this.rig.heading, sprint: this.input.sprint, jump: false };
    this.truck.input = { throttle: move.y, steer: -move.x, handbrake: this.input.held('Space') };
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

    const focus = this.driving ? truckAt : this.player.position;
    this.sky.update(focus.clone().addScaledVector(this.rig.look.setY(0).normalize(), 20), this.rig.camera, this.weather);
    this.hud.setClock(this.weather.label);
    this.island.update(this.time, this.rig.camera.position, this.rig.look, focus, this.weather.dark, this.renderer.domElement.height);
    this.festival.userData.glow.emissiveIntensity = 0.25 + this.weather.dark * 0.4;
    this.announcePlaces(focus);
    const mode = this.driving ? 'drive' : this.cargo.held ? 'carry' : 'walk';
    this.hud.setMode(mode);
    this.touch.setMode(mode);
    if (this.driving) this.hud.setSpeed(this.truck.speed);
    this.input.endFrame();
  }

  // ---- interaction ---------------------------------------------------------------

  private handleKeys() {
    const i = this.input;
    if (i.hit('Tab')) this.hud.toggleGuide();
    if (i.hit('KeyM')) this.sound.toggleMute();
    this.sound.setHorn(this.driving && i.held('KeyH'));
    if (i.hit('KeyN')) this.weather.cycle();
    if (this.fading) return;
    if (i.hit('KeyT')) this.transition(() => this.weather.skip());
    if (this.dialogue.open) {
      if (i.hit('KeyE') || i.hit('Space') || i.hit('Enter')) this.dialogue.next();
      return;
    }
    if (i.hit('Space') && !this.driving) this.player.requestJump();
    if (i.hit('KeyR')) {
      if (this.cargo.held) this.cargo.rotateHeld();
      else if (this.driving) this.resetTruck(this.truck.upright > 0.6);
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
    }
    this.action = null;
  }

  private findInteraction() {
    const eye = this.rig.camera.position, look = this.rig.look;
    this.cargo.updatePlacement(eye, look);
    this.action = this.fading || this.dialogue.open ? null : findAction(this.player, this.truck, this.cargo, this.villagers.values(), this.driving, eye, look);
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
    const { lines, after } = this.favours.talk(v.def.id, v);
    this.dialogue.start(v.def.name, lines, after);
  }

  private updateVillagers(dt: number) {
    if (this.speaker && !this.dialogue.open) { this.speaker.talking = false; this.speaker = null; }
    const at = this.driving ? this.truck.model.group.position : this.player.position;
    const wet = this.weather.now.rain > 0.12;
    this.favours.mood = wet ? 'rain' : this.weather.night > 0.6 ? 'night' : null;
    for (const v of this.villagers.values()) { v.raining = wet; v.update(dt, at, this.truck.model.group.position, this.truck.speed); }
    this.favours.update(this.time, at);
    this.hud.setTasks(this.favours.tasks().map((t) => {
      const dx = t.x - at.x, dz = t.z - at.z;
      return { ...t, distance: Math.hypot(dx, dz), bearing: this.rig.yaw - Math.atan2(dx, dz) };
    }), String(this.favours.finished));
  }

  /** Lanterns up, everyone down to the quay. */
  private holdFestival() {
    this.festival.visible = true;
    // As promised, the weather has been seen to
    this.weather.hour = 18.4;
    this.weather.set('fair', true, 420);
    for (const v of this.villagers.values()) v.standAt(...v.def.festival);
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
      rough: HANDLING.surfaces[wheel.surface].rough, coast: this.island.terrain.coastAt(at.x, at.z), altitude: at.y, rain: this.weather.now.rain, wind: this.weather.now.wind, night: this.weather.night,
    });
  }
}
