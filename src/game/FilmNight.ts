import { AdditiveBlending, BackSide, BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3, type PerspectiveCamera, type Scene } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Spots } from '../interaction/Spots';
import type { VillagerId } from '../people/cast';
import type { Villager } from '../people/Villager';
import type { CharacterModel } from '../player/CharacterModel';
import { SITTING } from '../player/rig';
import { clamp, damp, lerp } from '../core/math';
import { by } from '../world/layout';
import { caption, FILMS, H, lasts, project, W, type Film } from './films';
import type { State } from './State';

/** Every few days, from seven until half past eight. */
const EVERY = 3, DOORS = 19, SHUT = 20.5;
/** The hall's one room, in the hall's own space: a long floor, with the screen at the far left end. */
const ROOM = { x: 0, z: -1.6, w: 10.6, d: 6.2, h: 2.9, /** Built well below the hall, which is solid. Nobody can tell. */ y: -40 }, SCREEN = { x: -5.1, y: 1.62, w: 3.7, h: 2.08 };
/** Cushions: where, and whose. */
const SEATS: [number, number, VillagerId | null][] = [[-0.9, -1.3, 'mika'], [-0.9, -0.1, 'aoi'], [-0.8, 1.2, 'kenta'], [0.5, -1.7, 'haru'], [0.5, -0.6, 'sachiko'], [0.45, 1.65, 'genzo'], [1.8, -1.8, 'umeda'], [1.85, 1.75, 'ono'], [1.9, -0.7, 'tomoe']];
const YOURS = { x: 1.75, z: 0.5 }, RIKU = { x: 4.1, z: -2 };
const CUSHION = 0.07, FACING = -Math.PI / 2;

/** Film night at the community hall, now that it has a roof. */
export class FilmNight {
  private on: { film: Film; t: number; said: boolean; drawn: number } | null = null;
  private room: Group | null = null;
  private screen!: CanvasTexture; private pen!: CanvasRenderingContext2D;
  private glow!: MeshBasicMaterial; private beam!: MeshBasicMaterial;
  private bright = 0; private pan = 0; private tilt = 0;
  private guests: Villager[] = [];
  onEnter: (go: () => void) => void = () => {};
  onSeat: (at: { x: number; y: number; z: number; yaw: number }) => void = () => {};
  onLeave: (to: { x: number; z: number; yaw: number }, guests: Villager[], film: Film, finished: boolean) => void = () => {};
  onOver: (done: () => void) => void = () => {};
  onPoster: (lines: string[]) => void = () => {};
  onCaption: (text: string | null) => void = () => {};
  onAside: (v: Villager, line: string) => void = () => {};
  onReel: () => void = () => {};
  onNote: (film: number, beat: number) => void = () => {};

  constructor(private state: State, private scene: Scene, spots: Spots, private villagers: Map<VillagerId, Villager>, private you: CharacterModel, private floor: number, private hour: () => number, private mended: () => boolean, private shut: () => boolean) {
    const door = by('hall', 0.6, 4.6);
    spots.add({ x: door.x, z: door.z, r: 2.3, seat: true, prompt: () => (!this.mended() || this.on ? null : this.showing ? 'Go in to film night' : 'Look at the film poster'), use: () => (this.showing ? this.onEnter(() => this.begin()) : this.poster()) });
  }

  get watching() { return !!this.on; }
  get tonight() { return this.mended() && !this.shut() && this.state.s.day % EVERY === 0; }
  private get showing() { const h = this.hour(); return this.tonight && h >= DOORS && h < SHUT; }
  private get number() { return (this.state.s.films ?? 0) % FILMS.length; }
  get film() { return FILMS[this.number]; }

  private poster() {
    const wait = this.tonight && this.hour() < SHUT && this.hour() >= 4 ? 0 : EVERY - (this.state.s.day % EVERY), when = wait === 0 ? 'Tonight' : wait === 1 ? 'Tomorrow night' : `In ${wait} days`;
    this.onPoster([`"FILM NIGHT. ${when}, from seven until half past eight. ${this.film.title}."`, '"No charge. Bring a cushion if you do not trust ours. The roof does not leak any more, so there is no excuse. Riku."']);
  }

  private build() {
    const g = (this.room = new Group()), at = by('hall', ROOM.x, ROOM.z);
    g.position.set(at.x, this.floor + ROOM.y, at.z); g.rotation.y = at.yaw;
    const c = document.createElement('canvas'); c.width = W; c.height = H; this.pen = c.getContext('2d')!; this.screen = new CanvasTexture(c); this.screen.colorSpace = SRGBColorSpace;
    // Walls lit by nothing but the film: bright at the screen end, dark at yours
    const wall = (w: number, h: number, end: number | null, plank: string, line: string, step: number, across: boolean) => {
      const k = document.createElement('canvas'), p = k.getContext('2d')!; k.width = 512; k.height = 256;
      p.fillStyle = plank; p.fillRect(0, 0, 512, 256); p.fillStyle = line; const n = Math.round((across ? h : w) / step); for (let i = 0; i <= n; i++) if (across) p.fillRect(0, (i / n) * 254, 512, 2.5); else p.fillRect((i / n) * 509, 0, 3, 256);
      if (end !== null) { const s = p.createLinearGradient(end ? 512 : 0, 0, end ? 0 : 512, 0); s.addColorStop(0, 'rgba(8,6,6,0)'); s.addColorStop(0.35, 'rgba(8,6,6,.5)'); s.addColorStop(1, 'rgba(8,6,6,.86)'); p.fillStyle = s; p.fillRect(0, 0, 512, 256); }
      const t = new CanvasTexture(k); t.colorSpace = SRGBColorSpace; const m = new MeshBasicMaterial({ map: t, side: DoubleSide }); this.lit.push([m, 1]); const mesh = new Mesh(new PlaneGeometry(w, h), m); g.add(mesh); return mesh;
    };
    const { w, d, h } = ROOM;
    const floor = wall(w, d, 0, '#8f8658', '#2f2a1c', 0.95, false); floor.rotation.x = -Math.PI / 2;
    const roof = wall(w, d, 0, '#4a3728', '#20160f', 0.45, true); roof.rotation.x = -Math.PI / 2; roof.position.y = h;
    const back = wall(w, h, 0, '#a89a7e', '#3a2a1e', 1.8, false); back.position.set(0, h / 2, -d / 2);
    const front = wall(w, h, 0, '#a89a7e', '#3a2a1e', 1.8, false); front.position.set(0, h / 2, d / 2);
    const far = wall(d, h, null, '#3d3026', '#1c1410', 1.55, false); far.position.set(-w / 2, h / 2, 0); far.rotation.y = Math.PI / 2;
    const near = wall(d, h, null, '#120e0c', '#0a0807', 1.55, false); near.position.set(w / 2, h / 2, 0); near.rotation.y = Math.PI / 2;
    const edge = new Mesh(new PlaneGeometry(SCREEN.w + 0.16, SCREEN.h + 0.16), new MeshBasicMaterial({ color: '#0d0a09' })); edge.position.set(SCREEN.x - 0.03, SCREEN.y, 0); edge.rotation.y = Math.PI / 2;
    const cloth = new Mesh(new PlaneGeometry(SCREEN.w, SCREEN.h), new MeshBasicMaterial({ map: this.screen, toneMapped: false })); cloth.position.set(SCREEN.x, SCREEN.y, 0); cloth.rotation.y = Math.PI / 2;
    g.add(edge, cloth);
    // Cushions, the projector on its table, and what comes out of it
    const pads: BufferGeometry[] = [...SEATS, [YOURS.x, YOURS.z]].map(([x, z]) => new BoxGeometry(0.52, CUSHION, 0.52).translate(x as number, CUSHION / 2, z as number)), pad = new MeshBasicMaterial({ color: '#5a2f2c' });
    g.add(new Mesh(mergeGeometries(pads)!, pad)); this.lit.push([pad, 0.8]);
    const kit = new MeshBasicMaterial({ color: '#1d1a19' }), px = 4.4, pz = -0.95;
    const reel = (x: number, y: number, r: number) => new CylinderGeometry(r, r, 0.03, 18).rotateX(Math.PI / 2).translate(px + x, y, pz + 0.06);
    g.add(new Mesh(mergeGeometries([new BoxGeometry(0.6, 0.05, 0.5).translate(px, 1.1, pz), ...[-0.24, 0.24].flatMap((a) => [-0.2, 0.2].map((b) => new BoxGeometry(0.04, 1.1, 0.04).translate(px + a, 0.55, pz + b))), new BoxGeometry(0.34, 0.26, 0.16).translate(px, 1.26, pz), new CylinderGeometry(0.035, 0.045, 0.14, 12).rotateZ(Math.PI / 2).translate(px - 0.23, 1.29, pz), reel(-0.14, 1.52, 0.13), reel(0.17, 1.48, 0.12)].map((q) => q.toNonIndexed()))!, kit)); this.lit.push([kit, 0.9]);
    this.glow = new MeshBasicMaterial({ color: '#fff3d6' }); const lens = new Mesh(new CylinderGeometry(0.03, 0.03, 0.01, 12).rotateZ(Math.PI / 2), this.glow); lens.position.set(px - 0.305, 1.29, pz); g.add(lens);
    const x0 = px - 0.3, x1 = SCREEN.x + 0.01, y0 = 1.29, hw = SCREEN.w / 2, hh = SCREEN.h / 2, cone = new CylinderGeometry(Math.SQRT2 * 1, Math.SQRT2 * 0.015, 1, 4, 1, true).rotateY(Math.PI / 4), pos = cone.attributes.position;
    for (let i = 0; i < pos.count; i++) { const k = pos.getY(i) + 0.5, sx = Math.sign(pos.getX(i)), sz = Math.sign(pos.getZ(i)); pos.setXYZ(i, lerp(x0, x1, k), lerp(y0, SCREEN.y, k) + sx * hh * Math.max(0.01, k), lerp(pz, 0, k) + sz * hw * Math.max(0.01, k)); }
    this.beam = new MeshBasicMaterial({ color: '#fff0cf', transparent: true, opacity: 0.03, blending: AdditiveBlending, depthWrite: false, side: BackSide });
    const light = new Mesh(cone, this.beam); light.frustumCulled = false; g.add(light);
    this.scene.add(g);
  }
  private lit: [MeshBasicMaterial, number][] = [];

  private spot(x: number, z: number) { const p = by('hall', ROOM.x + x, ROOM.z + z); return { x: p.x, z: p.z, yaw: p.yaw + FACING }; }

  private begin() {
    if (!this.room) this.build();
    this.room!.visible = true; this.on = { film: this.film, t: 0, said: false, drawn: -1 }; this.bright = 0; this.pan = this.tilt = 0;
    const low = this.floor + ROOM.y + CUSHION + 0.1 - SITTING, me = this.spot(YOURS.x, YOURS.z);
    this.onSeat({ x: me.x, y: low, z: me.z, yaw: me.yaw });
    this.guests = [];
    const seat = (id: VillagerId, x: number, z: number, sits: boolean) => {
      const v = this.villagers.get(id); if (!v || v.talking || v.act) return;
      const s = this.spot(x, z), { height = 1, child } = v.def.look, tall = height * (child ? 0.72 : 1);
      v.attend({ ...s, y: this.floor + ROOM.y + (sits ? CUSHION + 0.1 - SITTING * tall : 0), roll: 0, doing: sits ? 'sit' : 'idle', set: true }); this.guests.push(v);
    };
    for (const [x, z, id] of SEATS) if (id) seat(id, x, z, true);
    seat('riku', RIKU.x, RIKU.z, false);
  }

  /** Out through the door, whether or not it's finished. */
  leave(finished = false) {
    if (!this.on) return;
    const { film } = this.on, { guests } = this;
    if (finished) this.state.s.films = (this.state.s.films ?? 0) + 1;
    this.forget();
    this.onLeave(by('hall', 0.4, 5.4, 0), guests, film, finished);
  }
  /** Everybody out, and the room put away. */
  forget() {
    if (!this.on) return;
    this.on = null; this.room!.visible = false; this.onCaption(null);
    this.guests.forEach((v, i) => { const p = by('hall', -2.6 + (i % 5) * 1.3, 6.4 + Math.floor(i / 5) * 1.3, 0.4 - i * 0.2); v.attend(null, p); });
    this.guests = [];
  }

  update(dt: number) {
    const o = this.on; if (!o) return;
    const was = o.t; o.t += dt;
    this.you.update(dt, { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, perched: false, steer: 0, doing: 'sit' });
    // Sixteen pictures a second, as it should be
    const frame = Math.floor(o.t * 16);
    if (frame !== o.drawn) { o.drawn = frame; project(this.pen, o.film, Math.min(o.t, lasts(o.film))); this.screen.needsUpdate = true; const d = this.pen.getImageData(W / 2, H / 3, 1, 1).data; this.want = 0.25 + (d[0] / 255) * 0.75; }
    this.bright = lerp(this.bright, this.want * (0.93 + Math.random() * 0.1), damp(9, dt));
    for (const [m, k] of this.lit) m.color.set(m === this.lit.at(-2)?.[0] ? '#5a2f2c' : m === this.lit.at(-1)?.[0] ? '#26211e' : '#d8c8ac').multiplyScalar(this.bright * k * 0.8);
    this.beam.opacity = 0.035 * this.bright; this.glow.color.copy(WARM).multiplyScalar(0.6 + this.bright);
    if (Math.floor(was * 9) !== Math.floor(o.t * 9)) this.onReel();
    if (o.t > 4 && o.t < lasts(o.film) - 1.5 && Math.floor(was / 0.42) !== Math.floor(o.t / 0.42)) this.onNote(FILMS.indexOf(o.film), Math.floor(o.t / 0.42));
    this.onCaption(caption(o.film, o.t));
    if (!o.said && o.t > lasts(o.film) * 0.52) { o.said = true; const v = this.guests.find((g) => g.def.id === ASIDES[FILMS.indexOf(o.film)]) ?? this.guests[0]; if (v) this.onAside(v, o.film.aside); }
    if (o.t > lasts(o.film) + 0.6) { const film = o; this.onOver(() => { if (this.on === film) this.leave(true); }); }
  }
  private want = 0.3;

  /** From just behind your cushion. You can look about a little, as people do. */
  frame(camera: PerspectiveCamera, look: { x: number; y: number }, dt: number) {
    if (!this.on) return;
    this.pan = clamp(this.pan + look.x, -0.75, 0.75); this.tilt = clamp(this.tilt + look.y, -0.25, 0.4);
    if (!look.x && !look.y) { this.pan *= 1 - damp(0.25, dt); this.tilt *= 1 - damp(0.25, dt); }
    const wide = clamp((camera.aspect - 0.6) / 0.8, 0, 1), at = by('hall', ROOM.x + lerp(4.95, 4.3, wide), ROOM.z + lerp(0.25, 0.95, wide)), yaw = by('hall', 0, 0).yaw;
    camera.position.set(at.x, this.floor + ROOM.y + lerp(1.5, 1.38, wide), at.z);
    const a = yaw + FACING + lerp(0.02, 0.055, wide) - this.pan;
    camera.lookAt(AT.set(at.x + Math.sin(a) * 9, camera.position.y + 0.02 - Math.sin(this.tilt) * 9, at.z + Math.cos(a) * 9));
    const fov = lerp(60, 34, wide); if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld(); // so that whatever people say comes out over the right heads
  }
}
const AT = new Vector3(), WARM = new Color('#fff3d6'), ASIDES: VillagerId[] = ['sachiko', 'kenta', 'ono', 'haru'];
