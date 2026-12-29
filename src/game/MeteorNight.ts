import { CylinderGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, lerp } from '../core/math';
import { RAPIER, yielding, type Physics } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import type { Speaker } from '../people/Bubbles';
import type { CharacterModel } from '../player/CharacterModel';
import { SITTING } from '../player/rig';
import type { Task } from '../story/Story';
import { shared } from '../world/materials';
import { aloft, type Meteor, type Meteors } from '../world/Meteors';
import { season, type SeasonId } from '../world/Season';
import type { Weather } from '../world/Weather';
import { CHAIRS } from './chairs';
import { DARK, falls, LATE, SHOWERS, titleOf } from './events';
import { PLACE } from './places';
import type { State } from './State';
import { Resident } from './Town';

const SEAT = 0.46;
/** How many before the last one, and seconds between them. */
const MANY = 26, GAP = [1.1, 3.4];
/** Where each season's come from: how far round from straight ahead, and how high. */
const SOURCE: Record<SeasonId, [number, number]> = { spring: [0.5, 1.1], summer: [-0.55, 0.95], autumn: [0.9, 0.8], winter: [-0.1, 1.25] };
const LEFT = ['Left! Look left!', 'Over the trees, on the left!', 'There! Left a bit!'], RIGHT = ['Right! Quick, right!', 'Over on the right!', 'No, THAT way! Right!'], HERE = ['Ooh.', 'There!', 'Did you see that?', 'That was a long one.', 'Shh. ...Oh!'], GREAT = ['LOOK!', 'Oh my goodness.', 'It is still there. Look, it is still there!'];

/** One night a season, a row of chairs on top of the mountain, and everybody looking up. */
export class MeteorNight {
  private chairs = new Group(); private solid: RAPIER.Collider[]; private folk: Resident[];
  private on: { t: number; next: number; sent: number; seen: number; left: number; over: boolean; asked: boolean; hint: { at: number; side: number } | null } | null = null;
  private pan = 0; private tilt = 0; private flash = 0;
  /** Whoever else is sitting there. */
  company: () => Speaker[] = () => [];
  onSit: (settle: () => void) => void = () => {};
  onSeat: (at: { x: number; y: number; z: number; yaw: number }) => void = () => {};
  onUp: (to: { x: number; z: number; yaw: number }) => void = () => {};
  onSay: (who: Speaker, text: string) => void = () => {};
  onSee: (n: number, great: boolean) => void = () => {};
  onMiss: () => void = () => {};
  /** The big one has gone by, and it's time to wish for something. */
  onWish: (seen: number, best: boolean, first: boolean) => void = () => {};
  onLook: () => void = () => {};

  constructor(private state: State, scene: Scene, physics: Physics, spots: Spots, private sky: Meteors, private weather: Weather, private you: CharacterModel, private ground: (x: number, z: number) => number, private shut: () => boolean) {
    const colors = ['#b5463a', '#3f6f86', '#c9973c', '#4f7a5c'], frame = new MeshStandardMaterial({ color: '#b08a5c', roughness: 0.8 }), cloth = colors.map((color) => new MeshStandardMaterial({ color, roughness: 0.95, side: DoubleSide }));
    // Folding wooden ones, with a sling of canvas
    const rod = (x: number, y: number, z: number, long: number, lean: number) => new CylinderGeometry(0.017, 0.017, long, 8).rotateX(lean).translate(x, y, z), bar = (y: number, z: number) => new CylinderGeometry(0.017, 0.017, 0.56, 8).rotateZ(Math.PI / 2).translate(0, y, z);
    const wood = mergeGeometries([...[-0.27, 0.27].flatMap((x) => [rod(x, 0.235, 0, 0.66, 0.78), rod(x, 0.235, 0, 0.66, -0.78), rod(x, 0.7, -0.29, 0.62, -0.22)]), bar(0.45, 0.22), bar(0.44, -0.22), bar(0.98, -0.35)])!;
    const seat = mergeGeometries([new PlaneGeometry(0.5, 0.46).rotateX(-Math.PI / 2 + 0.03).translate(0, 0.435, 0), new PlaneGeometry(0.5, 0.52).rotateX(-0.22).translate(0, 0.72, -0.295)])!;
    this.solid = CHAIRS.map((c, i) => {
      const g = new Group(), y = ground(c.x, c.z), w = new Mesh(wood, frame), s = new Mesh(seat, cloth[i % 4]); w.castShadow = s.castShadow = true;
      g.add(w, s); g.position.set(c.x, y, c.z); g.rotation.y = c.yaw; this.chairs.add(g);
      const b = physics.world.createCollider(yielding(RAPIER.ColliderDesc.cuboid(0.28, 0.4, 0.28)).setTranslation(c.x, y + 0.4, c.z)); b.setEnabled(false); return b;
    });
    // Red ones, so that nobody's eyes have to start again
    const glow = new MeshStandardMaterial({ color: '#7a1410', emissive: '#ff2a14', emissiveIntensity: 1.5 }), cap = new MeshStandardMaterial({ color: '#2a2624', roughness: 0.5 }), jar = new CylinderGeometry(0.045, 0.05, 0.11, 14), lid = new CylinderGeometry(0.052, 0.052, 0.025, 14);
    for (const [i, k] of [[2, 1], [7, 1], [8, -1], [0, 1]]) { const c = CHAIRS[i], x = c.x + Math.cos(c.yaw) * 0.55 * k, z = c.z - Math.sin(c.yaw) * 0.55 * k, y = ground(x, z), j = new Mesh(jar, glow), l = new Mesh(lid, cap), b = new Mesh(lid, cap); j.position.set(x, y + 0.075, z); l.position.set(x, y + 0.14, z); b.position.set(x, y + 0.013, z); this.chairs.add(j, l, b); }
    this.chairs.visible = false; scene.add(this.chairs);
    const some = (i: number, body: string) => new Resident({ body, name: '', at: CHAIRS[i], hours: [[DARK - 1.5, 24], [0, LATE]], doing: ['sit'], says: [] }, physics, this.chairs);
    this.folk = [some(7, 'p-beanie'), some(8, 'p-tourist')];
    const c = CHAIRS[0];
    spots.add({ x: c.x, z: c.z, r: 2.1, seat: true, prompt: () => (!this.chairs.visible || this.on ? null : this.showing ? 'Sit down and look up' : 'Look at the empty chair'), use: () => (this.showing ? this.sit() : this.onLook()) });
  }

  get watching() { return !!this.on; }
  /** The night of, from the afternoon until the small hours. */
  get tonight() { return falls('stars', this.state) && !this.shut(); }
  private get showing() { const h = this.weather.hour; return this.tonight && (h >= DARK || h < LATE); }
  private get done() { return this.state.s.showers?.day === this.state.s.day; }
  get shower() { return SHOWERS[season.id]; }

  private sit() {
    this.onSit(() => {
      const c = CHAIRS[0];
      this.on = { t: 0, next: 4, sent: 0, seen: 0, left: MANY, over: false, asked: false, hint: null }; this.pan = this.tilt = 0;
      this.sky.tint(this.shower.tint);
      this.onSeat({ x: c.x, y: this.ground(c.x, c.z) + SEAT + 0.035 - SITTING, z: c.z, yaw: c.yaw });
    });
  }
  rise() { if (!this.on) return; const c = CHAIRS[0]; this.forget(); this.onUp({ x: c.x + Math.sin(c.yaw) * -1, z: c.z + Math.cos(c.yaw) * -1, yaw: c.yaw }); }
  forget() { this.on = null; }

  /** "There!" Counts whatever is going over, if it's anywhere you're looking. */
  point(camera: PerspectiveCamera) {
    const o = this.on; if (!o || o.over) return;
    const got = this.sky.live.filter((m) => !m.seen && m.t < m.lasts + (m.great ? 2 : 0.45) && this.inView(m, camera));
    if (!got.length) { this.onMiss(); return; }
    for (const m of got) { m.seen = true; o.seen++; this.onSee(o.seen, m.great); }
  }
  private inView(m: Meteor, camera: PerspectiveCamera) {
    return [m.from, m.to].some((d) => { P.copy(camera.position).addScaledVector(d, 100).project(camera); return P.z < 1 && Math.abs(P.x) < 1.05 && Math.abs(P.y) < 1.05; });
  }
  private chat(lines: string[]) { const all = [...this.folk, ...this.company()].filter((p) => !p.indoors); if (all.length) this.onSay(all[Math.floor(Math.random() * all.length)], lines[Math.floor(Math.random() * lines.length)]); }

  private send(side: number) {
    const o = this.on!, yaw = CHAIRS[0].yaw, [round, high] = SOURCE[season.id], out = aloft(yaw - round, high, OUT);
    o.sent++; this.sky.add(yaw - side + (Math.random() - 0.5) * 0.3, 0.42 + Math.random() * 0.42, out, 0.24 + Math.random() * 0.22);
  }

  tasks(): Task[] {
    const h = this.weather.hour; if (!this.tonight || this.done || (h >= LATE && h < 5)) return [];
    const { drop } = PLACE.observatory;
    return [{ title: titleOf('stars'), detail: this.showing ? 'At the observatory. There is a chair with nobody in it' : 'The observatory, from half past seven. People will want a lift up, if you have the benches', ready: this.showing, x: drop.x, z: drop.z }];
  }

  update(dt: number, eye: Vector3, busy: boolean) {
    const h = this.weather.hour, night = this.tonight && (h >= 17 || h < LATE + 0.5);
    // It's always clear for it. Hoshino says that is not luck, it is planning
    if (this.tonight && (h >= 16.5 || h < LATE) && this.weather.kind !== 'fair') this.weather.set('fair', false, 400);
    shared.uStars.value = lerp(shared.uStars.value, night ? 1 : 0, damp(0.7, dt));
    const near = night && Math.hypot(CHAIRS[0].x - eye.x, CHAIRS[0].z - eye.z) < 140;
    if (near !== this.chairs.visible) { this.chairs.visible = near; for (const b of this.solid) b.setEnabled(near); }
    for (const r of this.folk) r.update(dt, eye, h, night, 0, this.ground);
    this.flash = Math.max(0, this.flash - dt * 0.5);
    const o = this.on; if (!o) return;
    this.you.update(dt, { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, perched: true, steer: 0, doing: 'sit' });
    if (busy) return;
    o.t += dt;
    if (o.hint && o.t > o.hint.at) { this.send(o.hint.side); o.hint = null; }
    if (o.t < o.next) return;
    if (o.left > 0) {
      o.left--;
      // Most are more or less ahead. For the others, somebody sharper than you sees it first
      const k = Math.random();
      if (k < 0.3 && o.sent > 2) { const s = k < 0.15 ? -1 : 1; this.chat(s < 0 ? LEFT : RIGHT); o.hint = { at: o.t + 1.15, side: s * (0.75 + Math.random() * 0.35) }; o.next = o.t + 3.2; }
      else { this.send((Math.random() - 0.5) * 0.9); if (Math.random() < 0.28) this.chat(HERE); if (Math.random() < 0.2) setTimeout(() => { if (this.on === o) this.send((Math.random() - 0.5) * 0.9); }, 350); o.next = o.t + GAP[0] + Math.random() * (GAP[1] - GAP[0]) * (o.left < 9 ? 0.45 : 1); }
      if (!o.left) o.next = o.t + 5.5;
    } else if (!o.over && !o.asked) {
      // And then the one they'll talk about
      const yaw = CHAIRS[0].yaw; o.asked = true; o.next = o.t + 5.2;
      const side = season.id === 'autumn' || season.id === 'spring' ? -1 : 1;
      this.sky.add(yaw + 0.42 * side, 0.68, aloft(yaw + 1.6 * side, 0.85), 0.8, true); this.chat(GREAT); setTimeout(() => { if (this.on === o) this.chat(GREAT); }, 1700);
    } else if (!o.over) {
      o.over = true;
      if (this.done) { o.left = MANY; o.over = o.asked = false; o.next = o.t + 6; return; }
      const s = this.state.s, log = (s.showers ??= { best: {}, day: 0 }), was = log.best[season.id];
      log.day = s.day; log.best[season.id] = Math.max(was ?? 0, o.seen);
      this.onWish(o.seen, was !== undefined && o.seen > was, was === undefined);
      // Stay as long as you like. They keep coming
      o.left = MANY; o.over = o.asked = false; o.next = o.t + 5;
    }
  }

  /** Leaning back, with the dome and the next row at the bottom of it and nothing else in the way. */
  frame(camera: PerspectiveCamera, look: { x: number; y: number }, dt: number) {
    if (!this.on) return;
    this.pan = clamp(this.pan + look.x, -1.5, 1.5); this.tilt = clamp(this.tilt + look.y, -0.65, 0.55);
    const c = CHAIRS[0], wide = clamp((camera.aspect - 0.5) / 1.1, 0, 1), y = this.ground(c.x, c.z) + 1.55, a = c.yaw - this.pan, up = lerp(0.4, 0.42, wide) - this.tilt;
    camera.position.set(c.x - Math.sin(c.yaw) * 1.5 + Math.cos(c.yaw) * -0.35, y, c.z - Math.cos(c.yaw) * 1.5 - Math.sin(c.yaw) * -0.35);
    aloft(a, up, P); camera.lookAt(P.multiplyScalar(20).add(camera.position)); void dt;
    const fov = lerp(74, 62, wide); if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(); // so that whatever people say comes out over the right heads
  }
}
const P = new Vector3(), OUT = new Vector3();
