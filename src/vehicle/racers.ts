import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { Physics, RAPIER, yielding } from '../core/Physics';
import { CAST, type VillagerId } from '../people/cast';
import { CharacterModel } from '../player/CharacterModel';
import { HIP } from '../player/rig';
import { PLANS, type VehicleKind } from '../world/vehicles';
import { Bits } from './campModels';
import { numberPlate } from './numberPlate';
import { helmet } from './Rider';
import { Shunt } from './shunt';
import { axleOf, coatOf, HEAD, shapeOf, SKIN } from './Traffic';

/** Something with a farm smell to it, and a market one. */
export type RacerKind = VehicleKind | 'tractor' | 'turret' | 'dirtbike';
interface Build { L: number; W: number; H: number; axles: [number, number]; r: [number, number] }
/** Where somebody sits or stands in the open, and what they hold on to. */
interface Perch { y: number; z: number; grip: Vector3; stands?: boolean; astride?: number }
const OWN: Record<'tractor' | 'turret' | 'dirtbike', Build & { perch: Perch }> = {
  tractor: { L: 2.75, W: 1.5, H: 1.5, axles: [0.95, -0.55], r: [0.33, 0.56], perch: { y: 1.02, z: -0.6, grip: new Vector3(0.15, 1.27, -0.14) } },
  turret: { L: 2.75, W: 1.2, H: 1.3, axles: [0.95, -0.85], r: [0.2, 0.2], perch: { y: 0.47, z: 0.28, grip: new Vector3(0.24, 1.2, 0.62), stands: true } },
  dirtbike: { L: 2.05, W: 0.72, H: 1.5, axles: [0.72, -0.7], r: [0.345, 0.33], perch: { y: 0.93, z: -0.26, grip: new Vector3(0.36, 1.13, 0.34), astride: 1 } },
};
const M = (color: string, o = {}) => new MeshStandardMaterial({ color, roughness: 0.5, ...o });
const red = M('#b23c2a', { roughness: 0.42 }), black = M('#232526', { roughness: 0.85 }), dark = M('#3b3e40'), rim = M('#e0a93a'), steel = M('#9aa09f', { roughness: 0.4, metalness: 0.5 }), blue = M('#3f6f8f'), plank = M('#9a7a52', { roughness: 0.9 }), foam = M('#eef1ee', { roughness: 0.8 }), lens = M('#fff1cf', { emissive: '#ffedc4', emissiveIntensity: 0.25 });

/** A wheel with its axle along x, centred on nothing. Fat ones have bars across the tread. */
function tyre(b: Bits, r: number, w: number, x: number, bars: number) {
  const turn = (g: BufferGeometry) => g.rotateZ(Math.PI / 2);
  b.put(turn(new CylinderGeometry(r * 0.94, r * 0.94, w, 22)), black, x); b.put(turn(new CylinderGeometry(r * 0.58, r * 0.58, w + 0.02, 18)), rim, x); b.put(turn(new CylinderGeometry(r * 0.2, r * 0.2, w + 0.06, 12)), dark, x);
  for (let i = 0; i < bars; i++) { const a = (i / bars) * Math.PI * 2; for (const k of [1, -1]) b.put(new BoxGeometry(w * 0.56, 0.06, 0.045).rotateY(k * 0.5), black, x + k * w * 0.23, Math.cos(a + k * 0.09) * r * 0.965, Math.sin(a + k * 0.09) * r * 0.965, a + k * 0.09); }
}
function tractor() {
  const b = new Bits(), f = new Bits(), r = new Bits();
  b.block(0.56, 0.42, 1.2, red, 0, 0.98, 0.72, 0.07); b.block(0.5, 0.36, 0.05, dark, 0, 0.95, 1.33, 0.02); for (const x of [-0.17, 0.17]) b.put(new SphereGeometry(0.075, 12, 8).scale(1, 1, 0.5), lens, x, 1.04, 1.35);
  b.block(0.34, 0.34, 1.9, dark, 0, 0.64, 0.25, 0.04); b.block(0.44, 0.1, 0.5, dark, 0, 0.6, 1.25, 0.02); b.bar([0, 0.33, 0.95], [0, 0.62, 0.95], 0.05, dark);
  for (const k of [1, -1]) {
    b.bar([0, 0.36, 0.95], [k * 0.45, 0.33, 0.95], 0.035, dark); b.bar([0, 0.56, -0.55], [k * 0.5, 0.56, -0.55], 0.07, dark);
    // Mudguards, wide enough to sit on
    b.put(new CylinderGeometry(0.64, 0.64, 0.3, 14, 1, true, -1.15, 1.95).rotateZ(Math.PI / 2), red, k * 0.6, 0.56, -0.55); b.block(0.03, 0.42, 0.62, red, k * 0.46, 0.86, -0.55, 0.01);
    b.block(0.3, 0.03, 0.42, dark, k * 0.35, 0.56, 0.08); b.bar([k * 0.42, 0.9, -0.95], [k * 0.42, 1.95, -0.98], 0.028, dark);
  }
  b.bar([-0.42, 1.95, -0.98], [0.42, 1.95, -0.98], 0.028, dark);
  b.block(0.44, 0.1, 0.42, black, 0, 0.95, -0.6, 0.04); b.block(0.44, 0.34, 0.08, black, 0, 1.13, -0.83, 0.04);
  b.bar([0, 1.05, 0.2], [0, 1.24, -0.06], 0.022, dark); b.put(new TorusGeometry(0.17, 0.016, 7, 22), black, 0, 1.26, -0.09, Math.PI / 2 - 0.95);
  b.bar([0.2, 1.15, 0.95], [0.2, 1.72, 0.95], 0.03, steel); b.bar([0.2, 1.72, 0.95], [0.2, 1.76, 0.9], 0.03, steel);
  for (const k of [1, -1]) { tyre(f, 0.33, 0.17, k * 0.52, 0); tyre(r, 0.56, 0.28, k * 0.61, 16); }
  return { body: b.group(), front: f.group(), rear: r.group() };
}
/** The three-wheeler from every fish market: an engine in a drum, a ring to steer it by, and a flat bed behind. */
function turret() {
  const b = new Bits(), f = new Bits(), r = new Bits();
  b.block(1.16, 0.09, 1.95, plank, 0, 0.42, -0.42, 0.02); b.block(1.2, 0.12, 0.05, dark, 0, 0.41, -1.4); for (const k of [1, -1]) b.block(0.05, 0.12, 1.95, blue, k * 0.6, 0.41, -0.42);
  b.block(0.9, 0.12, 0.5, dark, 0, 0.36, 0.72, 0.03);
  b.put(new CylinderGeometry(0.29, 0.31, 0.72, 24), blue, 0, 0.76, 0.93); b.put(new CylinderGeometry(0.3, 0.3, 0.05, 24), dark, 0, 1.13, 0.93); b.put(new SphereGeometry(0.075, 12, 8).scale(1, 1, 0.5), lens, 0, 0.92, 1.23); for (let i = 0; i < 5; i++) b.block(0.26, 0.018, 0.02, dark, 0, 0.6 + i * 0.045, 1.235);
  b.put(new TorusGeometry(0.33, 0.018, 8, 30), steel, 0, 1.2, 0.93, Math.PI / 2); for (const a of [0.6, 2.7, 4.7]) b.bar([0, 1.15, 0.93], [Math.sin(a) * 0.33, 1.2, 0.93 + Math.cos(a) * 0.33], 0.012, steel);
  b.bar([0.2, 0.55, 1.18], [0.2, 0.42, 1.28], 0.03, steel);
  // Whatever he hadn't got round to unloading
  for (const [x, y, z, t] of [[-0.27, 0.58, -1.05, 0.03], [0.29, 0.58, -1.0, -0.05], [-0.25, 0.58, -0.5, 0], [0.02, 0.81, -1.02, 0.12]] as const) { b.put(new BoxGeometry(0.5, 0.22, 0.42), foam, x, y, z, 0, t); b.put(new BoxGeometry(0.52, 0.03, 0.44), foam, x, y + 0.115, z, 0, t); }
  b.bar([-0.56, 0.47, -0.2], [-0.56, 0.95, -0.2], 0.02, steel); b.bar([0.56, 0.47, -0.2], [0.56, 0.95, -0.2], 0.02, steel); b.bar([-0.56, 0.95, -0.2], [0.56, 0.95, -0.2], 0.02, steel);
  for (const k of [1, -1]) { tyre(f, 0.2, 0.12, k * 0.09, 0); tyre(r, 0.2, 0.16, k * 0.46, 0); }
  return { body: b.group(), front: f.group(), rear: r.group() };
}

/** All suspension and no lights: a high seat, a high mudguard, and a lot of mud to come. */
const teal = M('#1f7f8c', { roughness: 0.35 }), cream = M('#f0ead8', { roughness: 0.45 }), gold = M('#c99a3f', { roughness: 0.35, metalness: 0.5 });
function dirtbike() {
  const b = new Bits(), f = new Bits(), r = new Bits();
  b.put(new SphereGeometry(0.5, 16, 12).scale(0.25, 0.24, 0.5), teal, 0, 0.93, 0.13, 0.2); b.block(0.2, 0.07, 0.72, black, 0, 0.965, -0.36, 0.03); b.block(0.16, 0.05, 0.4, cream, 0, 0.95, -0.82, 0.02);
  for (const k of [1, -1]) {
    b.put(new BoxGeometry(0.025, 0.24, 0.4), teal, k * 0.13, 0.8, 0.22, 0.25); b.put(new BoxGeometry(0.02, 0.2, 0.32), cream, k * 0.115, 0.82, -0.52, 0.1);
    b.bar([k * 0.095, 1.06, 0.4], [k * 0.095, 0.62, 0.58], 0.03, gold); b.bar([k * 0.095, 0.66, 0.56], [k * 0.095, 0.345, 0.72], 0.02, steel);
    b.bar([k * 0.09, 0.42, -0.1], [k * 0.09, 0.33, -0.7], 0.022, steel); b.bar([k * 0.08, 1.07, 0.4], [k * 0.36, 1.13, 0.34], 0.013, steel); b.bar([k * 0.26, 1.115, 0.36], [k * 0.38, 1.133, 0.335], 0.02, black);
    b.bar([k * 0.09, 0.37, -0.02], [k * 0.23, 0.36, -0.04], 0.014, steel); b.bar([k * 0.07, 0.86, 0.36], [k * 0.08, 0.4, 0.26], 0.02, dark); b.bar([k * 0.08, 0.4, 0.26], [k * 0.08, 0.38, -0.12], 0.02, dark);
  }
  b.bar([0, 1.12, 0.38], [0, 0.88, 0.42], 0.03, dark); b.bar([0, 0.86, -0.28], [0, 0.45, -0.2], 0.035, gold);
  b.block(0.22, 0.24, 0.32, dark, 0, 0.46, 0.06, 0.05); for (let i = 0; i < 4; i++) b.block(0.17, 0.02, 0.17, steel, 0, 0.61 + i * 0.045, 0.12);
  b.bar([0.06, 0.68, 0.2], [0.13, 0.55, 0.22], 0.022, steel); b.bar([0.13, 0.55, 0.22], [0.14, 0.72, -0.35], 0.022, steel); b.bar([0.14, 0.72, -0.35], [0.14, 0.83, -0.8], 0.042, steel);
  // Mudguards, well clear of the wheels
  b.put(new BoxGeometry(0.15, 0.02, 0.62), cream, 0, 0.83, 0.86, -0.1); b.put(new BoxGeometry(0.17, 0.02, 0.36), cream, 0, 0.93, -1.0, 0.25);
  for (const [w, R] of [[f, 0.345], [r, 0.33]] as const) {
    w.put(new TorusGeometry(R - 0.05, 0.05, 10, 30).rotateY(Math.PI / 2), black); w.put(new TorusGeometry(R - 0.1, 0.014, 6, 30).rotateY(Math.PI / 2), gold); w.put(new CylinderGeometry(0.045, 0.045, 0.15, 12).rotateZ(Math.PI / 2), steel);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; w.bar([0, 0, 0], [0, Math.cos(a) * (R - 0.1), Math.sin(a) * (R - 0.1)], 0.004, steel); }
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; w.put(new BoxGeometry(i % 2 ? 0.09 : 0.05, 0.022, 0.032), black, 0, Math.cos(a) * R, Math.sin(a) * R, a); }
  }
  return { body: b.group(), front: f.group(), rear: r.group() };
}

/** One of the others in a race: the vehicle, whoever is in it, and the space it takes up. Moved from outside. */
export class Racer {
  readonly group = new Group();
  readonly size: { W: number; L: number; H: number; axles: [number, number] };
  yaw = 0; speed = 0;
  /** Seconds before they pull themselves together after a bump. */
  dazed = 0;
  readonly shunt = new Shunt();
  private solid: RAPIER.RigidBody; private front: Group | Mesh; private rear: Group | Mesh; private r: [number, number];
  private rider: CharacterModel | null = null; private perch: Perch | null = null; private hands = [new Vector3(), new Vector3()]; private owed = 9; private turn = 0; private near = false;
  private marks: { x: number; z: number }[];

  constructor(readonly who: VillagerId, readonly name: string, readonly kind: RacerKind, color: number, number: number, physics: Physics) {
    let plate: [y: number, z: number, size: number, x: number];
    if (kind === 'tractor' || kind === 'turret' || kind === 'dirtbike') {
      const own = OWN[kind], parts = kind === 'tractor' ? tractor() : kind === 'turret' ? turret() : dirtbike(); this.size = own; this.r = own.r; this.front = parts.front; this.rear = parts.rear; this.group.add(parts.body); this.perch = own.perch;
      const def = CAST.find((c) => c.id === who)!; this.rider = new CharacterModel(who, def.look); this.rider.lead = true; this.group.add(this.rider.group); if (own.perch.astride) this.rider.wear(helmet(4));
      const { stands, y, z } = own.perch, tall = def.look.height ?? 1; this.rider.group.position.set(0, stands ? y : y - (HIP - 0.085) * tall, z);
      plate = kind === 'tractor' ? [1.0, 0.72, 0.32, 0.29] : kind === 'turret' ? [0.66, -0.75, 0.34, 0.545] : [0.82, -0.52, 0.22, 0.128];
      if (own.perch.astride) { const m = new Mesh(new PlaneGeometry(0.24, 0.24), numberPlate(number)); m.position.set(0, 1.0, 0.5); m.rotation.x = -0.35; this.group.add(m); }
    } else {
      const s = shapeOf(kind, color), p = PLANS[kind]; this.size = p; this.r = [p.r, p.r]; const add = (g: BufferGeometry, m: MeshStandardMaterial) => { const o = new Mesh(g, m); o.castShadow = o.receiveShadow = true; this.group.add(o); };
      add(s.body, coatOf(kind)); add(s.head, HEAD); add(s.tail, SKIN); this.front = new Mesh(axleOf(kind), coatOf(kind)); this.rear = new Mesh(axleOf(kind), coatOf(kind)); plate = kind === 'ktruck' ? [0.66, 0.78, 0.36, p.W / 2] : [0.7, 0.62, 0.38, p.W / 2];
    }
    const [f, r] = this.size.axles; this.front.position.set(0, this.r[0], f); this.rear.position.set(0, this.r[1], r); this.front.rotation.order = 'YXZ'; this.group.add(this.front, this.rear);
    const [y, z, big, x] = plate; for (const k of [1, -1]) { const m = new Mesh(new PlaneGeometry(big, big).rotateY((k * Math.PI) / 2), numberPlate(number)); m.position.set(k * (x + 0.012), y, z); this.group.add(m); }
    this.solid = physics.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased()); this.solid.setEnabled(false);
    physics.world.createCollider(yielding(RAPIER.ColliderDesc.cuboid(this.size.W / 2, this.size.H * 0.42, this.size.L / 2).setTranslation(0, this.size.H * 0.5, 0)), this.solid);
    const w = kind === 'dirtbike' ? 0.02 : kind === 'turret' ? 0.46 : this.size.W / 2 - 0.16; this.marks = [{ x: -w, z: r }, { x: w, z: r }];
  }
  get position() { return this.group.position; }
  /** For whoever is keeping track of the ruts. */
  get tracks() { return this.marks; }
  /** Somebody to put words over. */
  get indoors() { return !this.group.parent; }
  readonly talking = false;
  get tall() { return this.perch ? (this.perch.stands ? 2.15 : 1.75) : this.size.H; }

  /** `rock` is how far it's being thrown about, in radians. `there` is whether anybody is in it. */
  pose(dt: number, x: number, y: number, z: number, yaw: number, pitch: number, rock: number, eye: Vector3, there: boolean) {
    const g = this.group, turned = Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)); this.yaw = yaw;
    const { shunt } = this; g.position.set(x + Math.cos(yaw) * shunt.side, y, z - Math.sin(yaw) * shunt.side); g.rotation.set(pitch + shunt.pitch, yaw + shunt.turn, rock + shunt.roll * (this.kind === 'dirtbike' ? 2.5 : 1), 'YXZ');
    const roll = this.speed * dt; this.front.rotation.x += roll / this.r[0]; this.rear.rotation.x += roll / this.r[1];
    const steer = dt && this.speed > 0.5 ? Math.max(-0.5, Math.min(0.5, (turned / roll) * 2)) : 0; this.turn += (steer - this.turn) * Math.min(1, dt * 7); this.front.rotation.y = this.turn;
    const away = g.position.distanceTo(eye), near = away < 55; g.visible = away < 420;
    if (near !== this.near || !dt) { this.near = near; this.solid.setEnabled(near); if (near) { this.solid.setTranslation(g.position, false); this.solid.setRotation(g.quaternion, false); } }
    if (near && dt) { this.solid.setNextKinematicTranslation(g.position); this.solid.setNextKinematicRotation(g.quaternion); }
    this.drive(dt, away, there);
  }
  private drive(dt: number, away: number, there: boolean) {
    const m = this.rider, p = this.perch; if (!m || !p) return;
    m.group.visible = there && away < 190; if (!m.group.visible) return;
    m.shadows = away < 45; this.owed += dt; if (this.owed < (away < 28 ? 0 : away < 70 ? 0.05 : 0.25)) return;
    void m.sketch(); if (away < 36 && !m.finished) void m.refine(); this.group.updateWorldMatrix(true, false);
    const c = Math.cos(this.turn), s = Math.sin(this.turn); this.hands.forEach((h, i) => { const x = i ? p.grip.x : -p.grip.x; h.set(x * c, p.grip.y + (p.stands ? 0 : x * s * 0.5), p.grip.z - x * s * (p.stands ? 1 : 0.6)); this.group.localToWorld(h); });
    m.detail(away < 28 ? 0 : 20);
    m.update(Math.min(this.owed, 1), { speed: 0, grounded: true, rising: 0, carrying: false, seated: !p.stands, astride: p.astride ?? 0, steer: this.turn, hold: { at: this.hands, sure: 1, standing: p.stands } }); this.owed = 0;
  }
  leave() { this.group.removeFromParent(); this.solid.setEnabled(false); this.near = false; }
}
