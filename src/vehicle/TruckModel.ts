import { campRack } from './campModels';
import { buildStars, buildToys } from './toys';
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, type CanvasTexture, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Mesh,
  MeshLambertMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, Path, Quaternion, Shape, SphereGeometry, SpotLight, TorusGeometry, Vector2, Vector3, type Material, type Texture,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { mergeVertices, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, lerp, smoothstep } from '../core/math';
import { mergeByMaterial } from '../core/merge';
import { STAMPS } from '../game/stamps';
import { drawStamp, lettered } from '../ui/stampArt';
import { canvasTexture, JP_FONT, signTexture } from '../world/textures';
import { earthMaterial } from './earth';
import { numberPlate } from './numberPlate';
import { buildOven, OVEN } from './oven';
import { wear } from './wear';

/**
 * Key dimensions in metres, shared by the model and the physics. Based on a fifth-generation
 * Subaru Sambar truck of about 1992: 3.3 m long, 1.4 m wide, 1.885 m wheelbase. Origin is on
 * the ground between the axles; +z is forward, so the driver (on the right, as in Japan)
 * sits at -x.
 */
export const TRUCK = {
  wheelRadius: 0.27,
  track: 0.605,
  frontAxle: 0.985,
  rearAxle: -0.9,
  /** Solid part of the cab above the bed, for physics. */
  cab: { halfWidth: 0.68, bottom: 0.34, roof: 1.72, front: 1.6 },
  bed: { floor: 0.66, halfWidth: 0.66, front: 0.36, rear: -1.6, gate: 0.3 },
  seat: new Vector3(-0.32, 0.66, 0.78),
  door: new Vector3(-0.72, 0.8, 0.9),
};
/** The folding benches: how far out from the middle, how high above the bed, and how deep. */
export const BENCH = { x: 0.47, up: 0.42, deep: 0.32 };
/** What the bed turns on when it's tipped, right at the back of it. */
export const HINGE = { y: TRUCK.bed.floor - 0.06, z: TRUCK.bed.rear + 0.04 };
/** Pins at either end of the ram, as [height, along the truck]. */
const RAM = { foot: [0.4, -0.95], head: [0.52, -0.42] };
const CAKED = new Color('#4d3826');
const EARTH = { nx: 12, nz: 18 };
/** Length of the tailgate chains, pulled tight. */
const CHAIN = 0.37;
/** Radius of the steering wheel. */
const RIM = 0.165;

// ---- the cab's form: half width and leading edge by height ------------------
const COWL = 1.12, ROOF = 1.7, CROWN = 0.045, CORNER = 0.085, REAR = 0.405;
const halfWidth = (y: number) => 0.688 - 0.016 * smoothstep(0.75, 0.36, y) - 0.066 * Math.max(0, (y - 0.98) / 0.72) ** 1.25;
const nose = (y: number) => (y < COWL ? 1.625 - 0.1 * clamp((y - 0.62) / (COWL - 0.62), 0, 1) ** 1.35 : lerp(1.525, 1.13, (y - COWL) / (ROOF - COWL)));
/** Where the side panels start, behind the rounded front corners. */
const shoulder = (y: number) => nose(y) - CROWN - CORNER;
/** Plan of the front, by u: 0..1 across the crowned face, 1..2 round the corner, then straight back. */
function plan(u: number, hw: number) {
  const a = Math.abs(u), k = Math.sign(u) || 1, flat = hw - CORNER;
  if (a <= 1) return { x: u * flat, z: -CROWN * a * a, nx: k * 0.12 * a, nz: 1 };
  const t = Math.min(1, a - 1) * (Math.PI / 2), back = Math.max(0, a - 2) * 0.1;
  return { x: k * (flat + CORNER * Math.sin(t)), z: -CROWN - CORNER * (1 - Math.cos(t)) - back, nx: k * Math.sin(t), nz: Math.cos(t) };
}

/** Outline with a corner radius at each point: [x, y, r]. */
function outline<T extends Path>(path: T, pts: number[][]) {
  pts.forEach(([x, y, r = 0], i) => {
    const a = pts[(i + pts.length - 1) % pts.length], b = pts[(i + 1) % pts.length];
    const toward = (q: number[]) => { const d = Math.hypot(q[0] - x, q[1] - y) || 1, k = Math.min(r, d * 0.49) / d; return [x + (q[0] - x) * k, y + (q[1] - y) * k]; };
    const [ax, ay] = toward(a), [bx, by] = toward(b);
    if (i) path.lineTo(ax, ay); else path.moveTo(ax, ay);
    if (r) path.quadraticCurveTo(x, y, bx, by);
  });
  path.closePath();
  return path;
}
const grow = (pts: number[][], d: number) => {
  const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
  return pts.map(([x, y, r]) => { const l = Math.hypot(x - cx, y - cy); return [x + ((x - cx) / l) * d * 1.3, y + ((y - cy) / l) * d * 1.3, r]; });
};

type V3 = [number, number, number];

/** The truck's visual. Replace with a glTF later by providing the same few animated handles. */
let flagArt: Texture | null = null;
const iceFlag = () => (flagArt ??= signTexture('氷', { bg: '#f7fbfb', fg: '#d5402f', border: '#3a86b8', w: 128, h: 160, size: 92 }));

export class TruckModel {
  readonly group = new Group();
  private wheels: { steer: Group; spin: Group; y: number }[] = [];
  private column = new Group();
  private steeringWheel = new Group();
  private brakeMat = new MeshStandardMaterial({ color: '#b3231c', emissive: '#ff2a18', emissiveIntensity: 0.12, roughness: 0.3 });
  private reverseMat = new MeshStandardMaterial({ color: '#f3f1ea', emissive: '#fff6dc', emissiveIntensity: 0, roughness: 0.3 });
  private driverDoor = new Group();
  /** The three gates of the bed: each a hinge, with whatever stands on top of it and whatever is painted on it. `k` is 0 shut to 1 down. */
  private gates = Object.fromEntries((['left', 'right', 'tail'] as const).map((id) => {
    const { floor, halfWidth, rear } = TRUCK.bed, hinge = new Vector3(id === 'tail' ? 0 : (halfWidth + 0.012) * (id === 'left' ? 1 : -1), floor, id === 'tail' ? rear - 0.012 : 0);
    return [id, { hinge, pivot: new Group(), up: new Group(), on: new Group(), k: 0 }];
  })) as Record<'left' | 'right' | 'tail', { hinge: Vector3; pivot: Group; up: Group; on: Group; k: number }>;
  /** Everything that lifts when the bed is tipped, hinged under the tail. What's inside is placed as if on the truck itself. */
  private tray = new Group();
  private onTray = new Group();
  /** Fitted things that lift with it, and the ram underneath that does the lifting. */
  private trayExtras = new Group();
  private ram: { barrel: Group; rod: Group } | null = null;
  private lift = 0;
  private lugs: Group[] = [];
  /** Mud on the tyres. The bodywork looks after itself. */
  setMuck(k: number) { this.rubber.color.set('#242425').lerp(CAKED, Math.min(1, k * 2.4) * 0.8); }
  private boarded = false;
  private earth = new Mesh(new PlaneGeometry(1, 1, EARTH.nx, EARTH.nz), earthMaterial());
  /** Chains from the backs of the side gates that hold the tailgate level. */
  private chains: Group[] = [];
  private doorOpen = 0;
  private headlight = new SpotLight('#ffe2b0', 0, 60, 0.7, 1, 1.25);
  private beams = 0;
  private wipers: Group[] = [];
  private wipe = 0;

  private paint = wear(new MeshPhysicalMaterial({ color: '#eceae2', roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3, vertexColors: true, side: DoubleSide }), { rust: 0.13, scratches: 1, dust: 0.8, bodywork: true });
  private plastic = wear(new MeshStandardMaterial({ color: '#5d6268', roughness: 0.82, vertexColors: true, side: DoubleSide }), { rust: -1, scratches: 0.5, dust: 0.22 });
  private worn = new Set<Material>();
  private extras = new Group();
  private cat: Group | null = null;
  private dressed = '';
  /** Extra beam strength once the roof lamps are on. */
  private spots = false;
  private black = new MeshLambertMaterial({ color: '#2b2c2e' });
  /** Dashboard and floor mat: grey vinyl, a bit faded. */
  private trim = new MeshLambertMaterial({ color: '#77787a' });
  private shade = new MeshLambertMaterial({ color: '#8d8b84' });
  private rubber = new MeshLambertMaterial({ color: '#242425' });
  private chrome = new MeshStandardMaterial({ color: '#d5d8d8', roughness: 0.25, metalness: 0.85 });
  private steel = wear(new MeshStandardMaterial({ color: '#a9adac', roughness: 0.5, metalness: 0.45, vertexColors: true }), { rust: 0.2, scratches: 1, dust: 0.5 });
  private rim = wear(new MeshStandardMaterial({ color: '#c9cac6', roughness: 0.42, metalness: 0.45, vertexColors: true, side: DoubleSide }), { rust: 0.17, scratches: 0.4, dust: 0.75 });
  private seat = new MeshLambertMaterial({ color: '#4c4e52' });
  private amber = new MeshStandardMaterial({ color: '#f08a24', roughness: 0.25, emissive: '#7a3200', emissiveIntensity: 0.3 });
  private lamp = new MeshStandardMaterial({ color: '#d3d6d0', roughness: 0.1, metalness: 0.55, emissive: '#fff3d4', emissiveIntensity: 0.06 });
  private glass = new MeshPhysicalMaterial({ color: '#a9c8cd', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.26, side: DoubleSide, envMapIntensity: 2.2, depthWrite: false });

  constructor() {
    for (const m of [this.paint, this.plastic, this.steel, this.rim]) this.worn.add(m);
    this.tray.position.set(0, HINGE.y, HINGE.z); this.onTray.position.copy(this.tray.position).negate();
    this.tray.add(this.onTray); this.group.add(this.tray);
    this.cab();
    this.interior();
    this.bed();
    this.chassis();
    for (const [x, z] of [[1, TRUCK.frontAxle], [-1, TRUCK.frontAxle], [1, TRUCK.rearAxle], [-1, TRUCK.rearAxle]]) this.wheel(x * TRUCK.track, z);
    this.group.traverse((o) => {
      const m = o as Mesh;
      if (m.isMesh && m.material !== this.glass) { m.castShadow = true; m.receiveShadow = true; }
    });
    mergeByMaterial(this.group);
    this.headlight.position.set(0, 0.78, 1.72);
    this.headlight.target.position.set(0, -0.35, 11);
    this.group.add(this.headlight, this.headlight.target, this.extras);
    { const uv = this.earth.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 1.32 * 1.1, uv.getY(i) * 1.96 * 1.1); }
    this.earth.castShadow = this.earth.receiveShadow = true; this.earth.visible = false;
    this.onTray.add(this.trayExtras, this.earth);
    for (const [id, q] of Object.entries(this.gates)) { q.pivot.add(q.up, q.on); this.setGate(id as 'left', 0); }
  }

  // ---- animation handles ----------------------------------------------------

  setWheel(i: number, y: number, steer: number, spin: number) {
    const w = this.wheels[i];
    w.steer.position.y = y;
    w.steer.rotation.y = steer;
    w.spin.rotation.x = spin;
  }
  /** The wheel's turn in radians, clockwise as the driver sees it. */
  setSteering(angle: number) { this.steeringWheel.rotation.z = angle; }
  get steering() { return this.steeringWheel.rotation.z; }
  /** A place on the rim in world space: `angle` from the top towards the driver's right, `lift` metres off it. */
  steeringRim(angle: number, lift: number, out: Vector3) {
    out.set(-Math.sin(angle) * RIM, Math.cos(angle) * RIM, -lift).applyQuaternion(this.column.quaternion).add(this.column.position);
    return out.applyQuaternion(this.group.quaternion).add(this.group.position);
  }
  setLights(brake: boolean, reverse: boolean, beams: boolean) {
    this.beams = lerp(this.beams, beams ? 1 : 0, 0.2);
    this.headlight.intensity = this.beams * (this.spots ? 190 : 75);
    this.headlight.angle = this.spots ? 0.95 : 0.7;
    this.lamp.emissiveIntensity = 0.06 + this.beams * 2.4;
    this.brakeMat.emissiveIntensity = brake ? 2.2 : 0.12 + this.beams * 0.5;
    this.reverseMat.emissiveIntensity = reverse ? 1.3 : 0;
  }
  /** Sweep the wipers; they always finish the stroke they're on. `pace` 0 parks them. */
  setWipers(dt: number, pace: number) {
    const next = this.wipe + dt * (pace || 1) * 3.4, turn = Math.PI * 2;
    this.wipe = pace ? next % turn : this.wipe === 0 || next >= turn ? 0 : next;
    for (const w of this.wipers) w.rotation.z = (0.5 - 0.5 * Math.cos(this.wipe)) * 1.65;
  }
  /** Let a gate down, `k` from 0 to 1. The sides hang; the tail stops level until `setHang` lets it go. */
  setGate(id: 'left' | 'right' | 'tail', k: number) {
    const g = this.gates[id], s = Math.max(0.001, 1 - k * 5), fall = Math.max(0, (k - 0.15) / 0.85), side = id === 'left' ? 1 : -1, top = TRUCK.bed.floor + TRUCK.bed.gate;
    g.k = k;
    g.pivot.position.copy(g.hinge);
    if (id !== 'tail') { g.pivot.rotation.z = -side * fall * 3.02; g.pivot.position.x += side * 0.04 * Math.min(1, fall * 2); }
    // Boards and rails lift out of their sockets first
    g.up.visible = s > 0.01; g.up.scale.y = s; g.up.position.copy(g.hinge).negate().setY(-g.hinge.y + top * (1 - s));
    g.on.position.copy(g.hinge).negate();
  }
  /** The tailgate: `k` down as far as its chains let it, and `hang` the rest of the way, with the chains off. */
  setHang(k: number, hang: number) {
    if (k < 0.01 && this.lift > 0) { // shut, but free at the bottom: it swings from its top edge as the bed goes up
      const { pivot, hinge } = this.gates.tail, h = TRUCK.bed.gate + (this.boarded ? 0.29 : 0), a = this.lift;
      pivot.position.set(hinge.x, hinge.y + h * (1 - Math.cos(a)), hinge.z - h * Math.sin(a)); pivot.rotation.x = a;
      for (const c of this.chains) c.visible = false;
      return;
    }
    const { pivot, hinge } = this.gates.tail, { gate, halfWidth } = TRUCK.bed, turn = Math.max(0, (k - 0.15) / 0.85) * (Math.PI / 2 + hang * 1.5);
    pivot.position.copy(hinge); pivot.position.z -= Math.max(0, turn - Math.PI / 2) * 0.05;
    pivot.rotation.x = -turn;
    this.chains.forEach((c, i) => {
      const s = i ? -1 : 1;
      c.visible = turn > 0.1 && hang < 0.02;
      c.position.set(s * (halfWidth + 0.004), hinge.y + gate - 0.035, hinge.z);
      const end = this.chainEnd.set(s * (halfWidth - 0.03), hinge.y + Math.cos(turn) * (gate - 0.04) + 0.02, hinge.z - Math.sin(turn) * (gate - 0.04)).sub(c.position), l = end.length();
      c.rotation.set(-Math.atan2(end.y, Math.hypot(end.x, end.z)), Math.atan2(end.x, end.z), 0, 'YXZ'); c.scale.z = l / CHAIN;
    });
  }
  private chainEnd = new Vector3();
  /** Tip the bed up by `angle` radians. The tailgate follows with `setHang`. */
  setLift(angle: number) {
    this.lift = angle;
    this.tray.rotation.x = -angle;
    if (!this.ram) return;
    // From a pin on the frame to one under the bed, whatever the angle
    const foot = RAM.foot, dz = RAM.head[1] - HINGE.z, dy = RAM.head[0] - HINGE.y, y = HINGE.y + dy * Math.cos(angle) + dz * Math.sin(angle) - foot[0], z = HINGE.z + dz * Math.cos(angle) - dy * Math.sin(angle) - foot[1], long = Math.hypot(y, z);
    for (const g of [this.ram.barrel, this.ram.rod]) g.rotation.x = Math.atan2(z, y);
    this.ram.rod.position.set(0, foot[0], foot[1]); this.ram.rod.scale.y = Math.max(0.1, long);
  }
  /** Earth in the bed: `much` from nothing to 1, and how far it has slid to the tail, 0 to 1. */
  setEarth(much: number, slid: number) {
    this.earth.visible = much > 0.01;
    if (!this.earth.visible) return;
    const { bed } = TRUCK, p = this.earth.geometry.attributes.position, { nx, nz } = EARTH, hw = bed.halfWidth - 0.012, z0 = bed.front - 0.012, len = bed.front - bed.rear - 0.03, full = Math.cbrt(much), cover = 1 - slid * (1 - (0.3 + 0.65 * much)); // as it goes, it leaves bare steel behind it
    for (let j = 0, i = 0; j <= nz; j++) for (let k = 0; k <= nx; k++, i++) {
      const u = 1 - (k / nx) * 2, v = j / nz, edge = j === 0 || j === nz || k === 0 || k === nx;
      const back = slid > 0 ? smoothstep(0, 0.4 * slid, v - (1 - cover) + 0.02 * Math.sin(k * 1.9)) : 1;
      // Scoops leave three soft humps along it, and the sides hold it in
      const hump = 0.82 + 0.18 * Math.cos(v * Math.PI * 6 + 0.6) * (1 - u * u), dome = (1 - 0.42 * u * u) * (1 - 0.45 * Math.abs(v * 2 - 1) ** 3 * (1 - slid)), grain = Math.sin(k * 7.3 + j * 3.1) * Math.sin(k * 2.7 - j * 5.9) * 0.018;
      const h = (much / cover) * 0.45 * hump * dome * back * (1 + slid * (v * 0.7 - 0.35)) + grain * full * back;
      p.setXYZ(i, u * hw, bed.floor + (back < 0.03 ? -0.03 : edge ? Math.min(Math.max(0, h), 0.29) : Math.max(0.004, h)), z0 - v * len);
    }
    p.needsUpdate = true; this.earth.geometry.computeVertexNormals(); this.earth.geometry.computeBoundingSphere();
  }
  openDoor() { this.doorOpen = 1; }
  update(dt: number) {
    this.doorOpen = Math.max(0, this.doorOpen - dt * 1.6);
    this.driverDoor.rotation.y = Math.sin(Math.min(1, this.doorOpen) * Math.PI) * 0.95;
    if (this.cat) this.cat.rotation.x = -0.35 + Math.sin(performance.now() * 0.005) * 0.4;
  }

  /** Fit upgrades and decorations. Everything added here lives in its own group and can come off again. */
  dress(fitted: string[], worn: string[], paint: string) {
    const key = [...fitted, '|', ...worn, paint].join();
    if (key === this.dressed) return;
    this.dressed = key;
    for (const part of [this.extras, this.trayExtras, ...Object.values(this.gates).flatMap((g) => [g.up, g.on])]) { part.traverse((o) => (o as Mesh).geometry?.dispose()); part.clear(); }
    this.cat = null; this.ram = null; this.boarded = fitted.includes('boards');
    for (const l of this.lugs) l.visible = fitted.includes('tyres');
    this.paint.color.set(paint);
    this.paint.userData.care.value = worn.includes('bodywork') ? 1 : 0;
    this.seat.color.set(worn.includes('covers') ? '#8a4b3a' : '#4c4e52');
    this.spots = fitted.includes('spots');
    const { bed } = TRUCK, g = this.extras, mid = (bed.front + bed.rear) / 2, len = bed.front - bed.rear, hw = bed.halfWidth;
    const add = (geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => this.add(geo, mat, x, y, z, rx, ry, rz, g);
    // Whatever stands on a gate goes with it. `k` is 1 for the left side, −1 for the right, 0 for the tail
    const gate = (k: number) => this.gates[k > 0 ? 'left' : k < 0 ? 'right' : 'tail'], atop = (k: number) => (geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => this.add(geo, mat, x, y, z, rx, ry, rz, gate(k).up);
    if (fitted.includes('boards')) { // timber side boards in steel stakes
      const wood = new MeshStandardMaterial({ color: '#a77f55', roughness: 0.85 }), top = bed.floor + bed.gate;
      for (const h of [0.075, 0.215]) {
        for (const k of [1, -1]) atop(k)(this.rounded(0.022, 0.125, len, 0.005), wood, k * (hw + 0.012), top + h, mid);
        atop(0)(this.rounded(hw * 2, 0.125, 0.022, 0.005), wood, 0, top + h, bed.rear - 0.012);
      }
      for (const z of [bed.front - 0.12, mid, bed.rear + 0.1]) for (const k of [1, -1]) atop(k)(this.rounded(0.018, 0.42, 0.05, 0.004), this.steel, k * (hw + 0.033), top + 0.08, z);
      for (const x of [-0.45, 0.45]) atop(0)(this.rounded(0.05, 0.42, 0.018, 0.004), this.steel, x, top + 0.08, bed.rear - 0.033);
    }
    if (fitted.includes('net')) { // rolled and hooked over the headboard
      const cord = new MeshLambertMaterial({ color: '#3f6a58' });
      add(new CylinderGeometry(0.055, 0.055, 1.16, 12).rotateZ(Math.PI / 2), cord, 0, 1.18, bed.front - 0.035);
      for (const x of [-0.4, 0, 0.4]) add(new TorusGeometry(0.06, 0.009, 6, 14).rotateY(Math.PI / 2), this.black, x, 1.18, bed.front - 0.035);
    }
    if (fitted.includes('plough')) { // a curved blade on two arms, set a little to one side
      const orange = new MeshStandardMaterial({ color: '#d9691f', roughness: 0.5, metalness: 0.2, side: DoubleSide }), flat = new PlaneGeometry(1.56, 1, 1, 12), p = flat.attributes.position;
      // Hollow towards the road ahead: the edge and the lip both reach forward
      for (let i = 0; i < p.count; i++) { const k = p.getY(i) + 0.5; p.setXYZ(i, p.getX(i), 0.07 + k * 0.48, 1.86 + (k - 0.5) ** 2 * 0.62); }
      flat.computeVertexNormals();
      add(flat, orange, 0, 0, 0);
      add(this.rounded(1.56, 0.06, 0.022, 0.006), this.steel, 0, 0.085, 2.0);
      for (const k of [1, -1]) { add(this.rounded(0.05, 0.05, 0.42, 0.01), this.black, k * 0.38, 0.33, 1.7); add(this.rounded(0.012, 0.36, 0.012, 0.004), orange, k * 0.76, 0.7, 2.0); }
    }
    if (fitted.includes('oven')) { const o = buildOven(); o.position.set(0, bed.floor, bed.front - OVEN.half[2] - 0.02); g.add(o); }
    if (fitted.includes('icebed')) { // a zinc tray over the whole bed, straw quilts rolled at the front, and the flag that says why
      const zinc = new MeshStandardMaterial({ color: '#b9c2c4', roughness: 0.38, metalness: 0.65 }), straw = new MeshStandardMaterial({ color: '#cbb273', roughness: 1 }), cord = new MeshLambertMaterial({ color: '#6b5232' });
      this.add(new BoxGeometry(hw * 2 - 0.02, 0.006, len - 0.02), zinc, 0, bed.floor + 0.004, mid, 0, 0, 0, this.trayExtras);
      for (let i = 0; i < 9; i++) this.add(new BoxGeometry(hw * 2 - 0.06, 0.006, 0.02), zinc, 0, bed.floor + 0.007, bed.rear + 0.14 + i * 0.21, 0, 0, 0, this.trayExtras);
      for (const k of [1, -1]) atop(k)(new BoxGeometry(0.008, 0.15, len - 0.02), zinc, k * (hw - 0.006), bed.floor + 0.08, mid);
      add(new CylinderGeometry(0.09, 0.09, 1.1, 14).rotateZ(Math.PI / 2), straw, 0, 1.22, bed.front - 0.05); add(new CylinderGeometry(0.075, 0.075, 1.02, 14).rotateZ(Math.PI / 2), straw, 0, 1.375, bed.front - 0.045);
      for (const x of [-0.4, 0, 0.4]) add(new TorusGeometry(0.092, 0.007, 6, 16).rotateY(Math.PI / 2), cord, x, 1.22, bed.front - 0.05);
      const flag = new MeshStandardMaterial({ map: iceFlag(), roughness: 0.9, side: DoubleSide });
      add(new CylinderGeometry(0.01, 0.01, 0.62, 8), this.steel, -hw + 0.03, 1.36, bed.front - 0.05); add(new PlaneGeometry(0.26, 0.33), flag, -hw + 0.17, 1.52, bed.front - 0.16, 0, 0.18);
    }
    if (fitted.includes('tipper')) { // two rails and a ram, out of sight until the bed goes up
      const barrel = new Group(), rod = new Group();
      for (const k of [1, -1]) add(this.rounded(0.05, 0.07, len - 0.06, 0.008), this.black, k * 0.3, bed.floor - 0.2, mid);
      for (const z of [bed.front - 0.1, RAM.foot[1], bed.rear + 0.1]) add(this.rounded(0.62, 0.05, 0.06, 0.008), this.black, 0, bed.floor - 0.2, z);
      this.add(new CylinderGeometry(0.05, 0.05, 0.42, 16).translate(0, 0.21, 0), new MeshStandardMaterial({ color: '#c8862b', roughness: 0.5, metalness: 0.3 }), 0, 0, 0, 0, 0, 0, barrel);
      this.add(new CylinderGeometry(0.028, 0.028, 1, 14).translate(0, 0.5, 0), this.chrome, 0, 0, 0, 0, 0, 0, rod);
      barrel.position.set(0, RAM.foot[0], RAM.foot[1]); g.add(barrel, rod); this.ram = { barrel, rod };
    }
    if (fitted.includes('benches')) { // two planks on hinges: flat against the sides, or down on their legs with red cushions on
      const wood = new MeshStandardMaterial({ color: '#b98a5b', roughness: 0.8 }), red = new MeshStandardMaterial({ color: '#b5402f', roughness: 0.95 }), open = fitted.includes('riders'), long = len - 0.1;
      for (const k of [1, -1]) {
        if (open) {
          add(this.rounded(BENCH.deep, 0.035, long, 0.008), wood, k * BENCH.x, bed.floor + BENCH.up - 0.03, mid);
          add(this.rounded(BENCH.deep - 0.03, 0.035, long - 0.04, 0.015), red, k * BENCH.x, bed.floor + BENCH.up, mid);
          for (const z of [-0.8, 0, 0.8]) add(this.rounded(0.03, BENCH.up - 0.04, 0.05, 0.004), wood, k * (BENCH.x - 0.1), bed.floor + (BENCH.up - 0.04) / 2, mid + z);
        } else { atop(k)(this.rounded(0.03, BENCH.deep, long, 0.006), wood, k * (hw - 0.02), bed.floor + 0.2, mid); atop(k)(this.rounded(0.02, BENCH.deep - 0.05, long - 0.04, 0.008), red, k * (hw - 0.042), bed.floor + 0.2, mid); }
        // A rail to lean on
        for (const z of [bed.front - 0.06, mid, bed.rear + 0.06]) atop(k)(new CylinderGeometry(0.014, 0.014, 0.62, 8), this.steel, k * (hw + 0.02), bed.floor + 0.55, z);
        for (const h of [0.6, 0.85]) atop(k)(new CylinderGeometry(0.014, 0.014, len - 0.1, 8).rotateX(Math.PI / 2), this.steel, k * (hw + 0.02), bed.floor + h, mid);
      }
      const paper = new MeshStandardMaterial({ color: '#f2c3cf', roughness: 0.9 }); // and two paper lanterns, because it's that week
      for (const k of [1, -1]) { atop(k)(new SphereGeometry(0.075, 14, 10).scale(1, 1.25, 1), paper, k * (hw + 0.02), bed.floor + 0.98, bed.rear + 0.06); atop(k)(new CylinderGeometry(0.035, 0.035, 0.02, 10), this.black, k * (hw + 0.02), bed.floor + 1.08, bed.rear + 0.06); }
    }
    if (fitted.includes('removal')) { // quilts folded over the headboard, a coil of rope, and ladder sides to lash things to
      const pad = new MeshStandardMaterial({ color: '#4a6d92', roughness: 1 }), cord = new MeshLambertMaterial({ color: '#d8c28e' }), wood = new MeshStandardMaterial({ color: '#8d6a48', roughness: 0.85 });
      add(new CylinderGeometry(0.1, 0.1, 1.12, 14).rotateZ(Math.PI / 2), pad, 0, 1.25, bed.front - 0.05);
      for (const x of [-0.36, 0.36]) add(new TorusGeometry(0.104, 0.008, 6, 16).rotateY(Math.PI / 2), cord, x, 1.25, bed.front - 0.05);
      for (const r of [0.1, 0.12, 0.14]) atop(1)(new TorusGeometry(r, 0.013, 6, 20).rotateY(Math.PI / 2), cord, hw + 0.055, bed.floor + 0.62, bed.rear + 0.35);
      for (const k of [1, -1]) {
        for (const z of [bed.front - 0.08, mid, bed.rear + 0.08]) atop(k)(this.rounded(0.035, 0.98, 0.05, 0.006), wood, k * (hw + 0.022), bed.floor + 0.5, z);
        for (const h of [0.5, 0.72, 0.94]) atop(k)(this.rounded(0.022, 0.07, len, 0.006), wood, k * (hw + 0.018), bed.floor + h, mid);
      }
    }
    if (this.spots) {
      add(this.rounded(0.96, 0.03, 0.03, 0.01), this.black, 0, ROOF + 0.12, 0.98);
      for (const x of [-0.36, -0.12, 0.12, 0.36]) {
        add(new CylinderGeometry(0.068, 0.05, 0.07, 20), this.black, x, ROOF + 0.17, 1, Math.PI / 2);
        add(new CylinderGeometry(0.057, 0.057, 0.012, 20), this.lamp, x, ROOF + 0.17, 1.037, Math.PI / 2);
      }
    }
    if (fitted.includes('camp')) g.add(campRack(!fitted.includes('camp-out')));
    else if (worn.includes('rack')) {
      for (const k of [1, -1]) { add(this.rounded(0.025, 0.025, 0.56, 0.008), this.steel, k * 0.5, ROOF + 0.15, 0.68); for (const z of [0.44, 0.92]) add(this.rounded(0.022, 0.12, 0.022, 0.006), this.steel, k * 0.5, ROOF + 0.09, z); }
      for (let i = 0; i < 5; i++) add(this.rounded(1, 0.014, 0.02, 0.005), this.steel, 0, ROOF + 0.15, 0.43 + i * 0.125);
      add(new TorusGeometry(0.17, 0.055, 9, 22).rotateX(Math.PI / 2), this.rubber, -0.22, ROOF + 0.2, 0.68);
      add(new CylinderGeometry(0.062, 0.062, 0.5, 12), new MeshLambertMaterial({ color: '#5a7a8c' }), 0.3, ROOF + 0.22, 0.68, Math.PI / 2);
      for (const z of [0.55, 0.8]) add(new TorusGeometry(0.065, 0.008, 5, 14), this.black, 0.3, ROOF + 0.22, z);
    }
    if (worn.includes('covers')) {
      const weave = new MeshLambertMaterial({ color: '#d9c08a' });
      for (const x of [-0.32, 0.32]) for (let i = 0; i < 4; i++) add(this.rounded(0.44, 0.02, 0.012, 0.004), weave, x, 0.85 + i * 0.09, 0.565 - i * 0.009, -0.1);
    }
    if (worn.includes('mirrors')) for (const k of [1, -1]) add(this.rounded(0.142, 0.212, 0.058, 0.03), this.chrome, k * (halfWidth(1.1) + 0.1), 1.17, 1.309, 0, k * -0.2);
    if (worn.includes('lucky-cat')) {
      const white = new MeshStandardMaterial({ color: '#f6f1e4', roughness: 0.35 }), red = new MeshStandardMaterial({ color: '#c33b2b', roughness: 0.4 }), x = 0.2, y = 1.1, z = 1.36;
      add(new CylinderGeometry(0.026, 0.036, 0.07, 14), white, x, y + 0.035, z); add(new SphereGeometry(0.032, 14, 10), white, x, y + 0.088, z);
      for (const k of [1, -1]) add(new CylinderGeometry(0.001, 0.011, 0.02, 4), white, x + k * 0.018, y + 0.12, z);
      add(new TorusGeometry(0.025, 0.005, 6, 14).rotateX(Math.PI / 2), red, x, y + 0.066, z);
      const arm = (this.cat = new Group());
      arm.position.set(x + 0.034, y + 0.06, z - 0.01);
      g.add(arm);
      arm.add(new Mesh(new CylinderGeometry(0.008, 0.01, 0.05, 8).translate(0, 0.025, 0), white));
    }
    g.add(buildToys(worn)); if (worn.includes('cab-stars')) g.add(buildStars(ROOF - 0.045));
    if (worn.includes('fox-bell')) { // hangs from the mirror
      const red = new MeshStandardMaterial({ color: '#c0392b', roughness: 0.4 }), cord = new MeshStandardMaterial({ color: '#e9ddc4', roughness: 0.9 }), gold = new MeshStandardMaterial({ color: '#d9a93c', roughness: 0.35, metalness: 0.5 }), x = 0, y = 1.5, z = 1.12;
      add(new CylinderGeometry(0.0022, 0.0022, 0.11, 5), cord, x, y - 0.055, z); add(new SphereGeometry(0.021, 14, 10), red, x, y - 0.128, z); add(new TorusGeometry(0.0212, 0.0024, 6, 18).rotateX(Math.PI / 2), gold, x, y - 0.128, z); add(new CylinderGeometry(0.0012, 0.009, 0.045, 7), red, x, y - 0.17, z);
    }
    if (worn.includes('cedar-bed')) {
      const board = [0, 1, 2].map((i) => new MeshStandardMaterial({ color: ['#c98a5e', '#d29a6c', '#bd7d54'][i], roughness: 0.62 })), wide = (bed.halfWidth * 2 - 0.02) / 9, long = bed.front - bed.rear - 0.03;
      for (let i = 0; i < 9; i++) this.add(new BoxGeometry(wide - 0.007, 0.012, long), board[(i * 2 + (i >> 1)) % 3], -bed.halfWidth + 0.01 + wide * (i + 0.5), bed.floor + 0.006, (bed.front + bed.rear) / 2, 0, 0, 0, this.trayExtras);
    }
    if (worn.includes('bed-lanterns')) {
      const paper = new MeshStandardMaterial({ color: '#e8734f', emissive: '#ff8a4a', emissiveIntensity: 0.55, roughness: 0.8 });
      for (let i = 0; i < 5; i++) {
        const x = -0.5 + i * 0.25, y = 1.62 - Math.sin((i / 4) * Math.PI) * 0.06;
        add(new SphereGeometry(0.052, 12, 9).scale(1, 1.2, 1), paper, x, y, bed.front - 0.045);
        for (const k of [1, -1]) add(new CylinderGeometry(0.026, 0.026, 0.012, 10), this.black, x, y + k * 0.062, bed.front - 0.045);
      }
    }
    const art = worn.includes('sticker-wave') ? 'wave' : worn.includes('sticker-sakura') ? 'sakura' : worn.includes('sticker-stamps') ? 'stamps' : null;
    if (art) for (const k of [1, -1]) {
      const m = new MeshLambertMaterial({ map: art === 'stamps' ? stampArt() : sideArt(art), transparent: true, polygonOffset: true, polygonOffsetFactor: -3 }), x = k * (hw + (art === 'stamps' ? 0.036 : 0.0235)), y0 = bed.floor + 0.045, y1 = y0 + 0.2;
      this.quad(m, ([[0.92, y0], [-0.92, y0], [-0.92, y1], [0.92, y1]] as const).map(([z, y]): V3 => [x, y, mid + z * k]), gate(k).on);
    }
    if (worn.includes('race-plate')) for (const k of [1, -1]) this.quad(numberPlate(6), ([[0.14, 0], [-0.14, 0], [-0.14, 0.28], [0.14, 0.28]] as const).map(([z, y]): V3 => [k * (hw + 0.042), bed.floor + 0.008 + y, bed.front - 0.3 + z * k]), gate(k).on);
    for (const part of [g, ...Object.values(this.gates).flatMap((q) => [q.up, q.on])]) part.traverse((o) => { o.castShadow = true; });
  }

  /** From the driver's seat the glass should all but vanish. */
  lookThrough(on: boolean) { this.glass.opacity = on ? 0.06 : 0.26; }
  private unshaded: Mesh[] = [];
  /** Let only the big panels cast a shadow. The shape on the ground is the same. */
  lightShadow(on: boolean) {
    for (const m of this.unshaded) m.castShadow = true;
    this.unshaded = [];
    if (on) this.group.traverse((o) => {
      if (!(o instanceof Mesh) || !o.castShadow) return;
      o.geometry.computeBoundingSphere();
      if (o.geometry.boundingSphere!.radius < 0.45) { o.castShadow = false; this.unshaded.push(o); }
    });
  }

  // ---- parts ----------------------------------------------------------------

  private add(geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, parent: Group = this.group) {
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz, 'YXZ');
    parent.add(m);
    if (this.worn.has(mat)) this.locate(m);
    return m;
  }

  /** Record where each vertex sits on the truck, for the wear shader. */
  private locate(m: Mesh) {
    this.group.updateMatrixWorld(true);
    const p = m.geometry.attributes.position, c = new Float32Array(p.count * 3), v = new Vector3();
    for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).toArray(c, i * 3);
    m.geometry.setAttribute('color', new BufferAttribute(c, 3));
  }

  /** A strip of the front, following the cab's plan. Rows are [height, distance proud of the skin]. */
  private wrap(mat: Material, rows: number[][], u0: number, u1: number, columns = 24) {
    const pos: number[] = [], idx: number[] = [], w = columns + 1;
    rows.forEach(([y, off = 0], j) => {
      for (let i = 0; i <= columns; i++) {
        const q = plan(lerp(u0, u1, i / columns), halfWidth(y)), l = Math.hypot(q.nx, q.nz);
        pos.push(q.x + (q.nx / l) * off, y, nose(y) + q.z + (q.nz / l) * off);
        if (i < columns && j < rows.length - 1) { const k = j * w + i; idx.push(k, k + 1, k + w, k + 1, k + w + 1, k + w); }
      }
    });
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
    g.setIndex(idx);
    if (rows[0][0] > rows[rows.length - 1][0]) g.setIndex(idx.reverse());
    g.computeVertexNormals();
    return this.add(g, mat);
  }

  /** A pressed side panel drawn in profile (z, y), then bent to the cab's tumblehome. */
  private side(mat: Material, k: number, shape: Shape, thick: number, off = 0, parent: Group = this.group) {
    let g: BufferGeometry = new ExtrudeGeometry(shape, { depth: thick, bevelEnabled: thick > 0.01, bevelSize: 0.003, bevelThickness: 0.003, bevelOffset: -0.003, bevelSegments: 2, curveSegments: 14 });
    g.deleteAttribute('uv'); g.deleteAttribute('normal');
    g = new TessellateModifier(0.1, 7).modify(g);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const z = p.getX(i), y = p.getY(i), d = p.getZ(i);
      p.setXYZ(i, k * (halfWidth(y) + off - thick + d), y, z);
    }
    g = mergeVertices(g, 1e-4);
    if (k > 0) g.setIndex([...g.index!.array].reverse());
    g = toCreasedNormals(g, 0.7);
    return this.add(g, mat, -parent.position.x, 0, -parent.position.z, 0, 0, 0, parent);
  }

  private rounded(w: number, h: number, d: number, r = 0.02) { return new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)); }

  private beam(a: V3, b: V3, w: number, d: number, mat: Material = this.paint) {
    const va = new Vector3(...a), vb = new Vector3(...b), dir = vb.clone().sub(va), len = dir.length();
    const g = this.rounded(w, len + 0.03, d, 0.018);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize()));
    g.translate((va.x + vb.x) / 2, (va.y + vb.y) / 2, (va.z + vb.z) / 2);
    this.add(g, mat);
  }

  private quad(mat: Material, pts: V3[], parent: Group = this.group) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pts.flat()), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.computeVertexNormals();
    return this.add(g, mat, 0, 0, 0, 0, 0, 0, parent);
  }

  private cab() {
    const { frontAxle: ax } = TRUCK, R = 0.355, archY = 0.29;
    // ---- sides: body with a door opening, and a door that really opens
    const door = [[0.535, 0.67, 0.06], [1.37, 0.67, 0.02], [shoulder(1.02) - 0.02, 1.02, 0.02], [shoulder(COWL) - 0.012, COWL + 0.01, 0.04], [shoulder(1.655) - 0.012, 1.655, 0.07], [0.535, 1.655, 0.035]];
    const pane = [[0.575, 1.1, 0.03], [1.02, 1.1, 0.05], [1.12, 1.055, 0.05], [1.345, 1.055, 0.02], [shoulder(1.615) - 0.06, 1.615, 0.09], [0.575, 1.615, 0.035]];
    const body = () => {
      const s = new Shape();
      s.moveTo(REAR, 0.37);
      s.lineTo(ax - R, 0.37);
      s.absarc(ax, archY, R, Math.PI - Math.atan2(0.08, R), Math.atan2(0.08, R), true);
      s.lineTo(shoulder(0.37), 0.37);
      for (let y = 0.45; y < ROOF; y += 0.08) s.lineTo(shoulder(y), y);
      s.lineTo(shoulder(ROOF), ROOF);
      s.lineTo(REAR, ROOF);
      s.closePath();
      s.holes.push(outline(new Path(), grow(door, 0.004)));
      return s;
    };
    this.group.add(this.driverDoor);
    this.driverDoor.position.set(-halfWidth(0.9), 0, 1.36);
    for (const k of [1, -1]) {
      this.side(this.paint, k, body(), 0.03);
      const parent = k < 0 ? this.driverDoor : this.group, px = parent.position.x, pz = parent.position.z;
      const skin = outline(new Shape(), door), seal = outline(new Shape(), grow(door, 0.014)), rubber = outline(new Shape(), pane), glass = outline(new Shape(), pane);
      skin.holes.push(outline(new Path(), pane));
      seal.holes.push(outline(new Path(), grow(door, -0.03)));
      rubber.holes.push(outline(new Path(), grow(pane, -0.014)));
      this.side(this.paint, k, skin, 0.03, 0, parent);
      this.side(this.black, k, seal, 0.008, -0.034);
      this.side(this.black, k, rubber, 0.02, 0.0015, parent);
      this.side(this.glass, k, glass, 0.003, -0.014, parent);
      // Black corner plate the mirror bolts to
      this.side(this.black, k, outline(new Shape(), [[1.2, 1.06, 0.01], [1.345, 1.06, 0.02], [1.235, 1.24, 0.01], [1.2, 1.24, 0.01]]), 0.014, 0.004, parent);
      const at = (g: BufferGeometry, m: Material, x: number, y: number, z: number, ry = 0) => this.add(g, m, k * x - px, y, z - pz, 0, ry, 0, parent);
      at(this.rounded(0.012, 0.075, 0.19, 0.005), this.paint, halfWidth(0.96), 0.955, 0.65);          // handle pressing
      at(this.rounded(0.02, 0.036, 0.115, 0.008), this.black, halfWidth(0.97) + 0.003, 0.972, 0.625);  // handle
      at(new CylinderGeometry(0.009, 0.009, 0.012, 12).rotateZ(Math.PI / 2), this.chrome, halfWidth(0.9) + 0.002, 0.9, 0.62);
      at(this.rounded(0.05, 0.03, 0.05, 0.012), this.black, halfWidth(1.1) + 0.025, 1.1, 1.285);
      at(this.rounded(0.135, 0.205, 0.07, 0.03), this.black, halfWidth(1.1) + 0.1, 1.17, 1.3, k * -0.2);
      at(this.rounded(0.115, 0.18, 0.008, 0.004), this.chrome, halfWidth(1.1) + 0.093, 1.17, 1.264, k * -0.2);
      // The farm's name, hand painted and mostly still there
      const dx = halfWidth(0.86) + 0.0025, decal = new MeshLambertMaterial({ map: doorDecal(), transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
      this.quad(decal, ([[0.28, 0.785], [-0.28, 0.785], [-0.28, 0.945], [0.28, 0.945]] as const).map(([z, y]): V3 => [k * dx - px, y, 0.98 + z * k - pz]), parent);
      // Pressed swage lines along the flank
      for (const [y, z0, z1] of [[0.765, 0.545, 1.36], [0.765, REAR + 0.01, 0.525], [0.765, 1.385, 1.45]]) at(this.rounded(0.004, 0.006, z1 - z0, 0.002), this.shade, halfWidth(y) + 0.0005, y, (z0 + z1) / 2);
      // Vent high on the rear pillar, gutter, sill, step
      this.side(this.black, k, outline(new Shape(), [[REAR + 0.022, 1.535, 0.008], [REAR + 0.1, 1.535, 0.008], [REAR + 0.1, 1.672, 0.008], [REAR + 0.022, 1.672, 0.008]]), 0.012, 0.004);
      for (let i = 0; i < 4; i++) this.add(this.rounded(0.01, 0.007, 0.066, 0.003), this.plastic, k * (halfWidth(1.6) + 0.006), 1.562 + i * 0.028, REAR + 0.061);
      this.beam([k * (halfWidth(1.69) + 0.006), 1.69, shoulder(1.69) + 0.01], [k * (halfWidth(1.69) + 0.006), 1.69, REAR + 0.02], 0.014, 0.016);
      this.beam([k * 0.655, 0.375, REAR + 0.02], [k * 0.655, 0.375, ax - R - 0.02], 0.05, 0.03);
    }

    // ---- face: one skin from bumper to windscreen, wrapping round both corners
    const rows = (a: number, b: number, n: number, off = 0) => Array.from({ length: n + 1 }, (_, i) => [lerp(a, b, i / n), off]);
    this.wrap(this.paint, rows(0.4, 1.135, 12), -2, 2, 48);
    this.wrap(this.glass, rows(1.13, 1.655, 6, -0.004), -0.955, 0.955, 24);
    this.wrap(this.paint, rows(1.65, ROOF, 2), -2, 2, 48);
    for (const k of [1, -1]) {
      this.wrap(this.paint, rows(1.13, 1.655, 6), k * (k > 0 ? 0.94 : 2), k * (k > 0 ? 2 : 0.94), 12);
      this.wrap(this.black, rows(1.12, 1.662, 6, 0.003), k > 0 ? 0.925 : -0.965, k > 0 ? 0.965 : -0.925, 2);
    }
    this.wrap(this.black, rows(1.118, 1.142, 1, 0.004), -0.965, 0.965, 24);
    this.wrap(this.black, rows(1.645, 1.664, 1, 0.004), -0.965, 0.965, 24);
    this.wrap(this.shade, rows(0.704, 0.71, 1, 0.0012), -0.62, 0.62, 12);  // lower edge of the front hatch
    for (const k of [1, -1]) this.wrap(this.shade, rows(0.86, 1.115, 4, 0.0012), k * 0.985, k * 0.985 + 0.008, 1);

    // Lamps: a round lens beside a square indicator, sharing a black surround
    for (const k of [1, -1]) {
      const span = (a: number, b: number): [number, number] => (k > 0 ? [a, b] : [-b, -a]);
      this.wrap(this.black, [[0.65, -0.004], [0.655, 0.014], [0.85, 0.014], [0.855, -0.004]], ...span(0.6, 1.96), 22);
      this.wrap(this.amber, [[0.712, 0.012], [0.717, 0.021], [0.825, 0.021], [0.83, 0.012]], ...span(1.1, 1.82), 12);
      const lx = k * 0.487, lz = nose(0.755) - 0.021;
      this.add(new CylinderGeometry(0.088, 0.092, 0.03, 32), this.black, lx, 0.755, lz + 0.006, Math.PI / 2 - 0.1);
      this.add(new LatheGeometry([[0.084, 0], [0.081, 0.006], [0.03, -0.004], [0, -0.004]].map(([r, h]) => new Vector2(r, h)), 32), this.chrome, lx, 0.755, lz + 0.022, Math.PI / 2 - 0.1);
      this.add(new LatheGeometry([[0.079, 0], [0.066, 0.013], [0.036, 0.022], [0, 0.026]].map(([r, h]) => new Vector2(r, h)), 32), this.lamp, lx, 0.755, lz + 0.022, Math.PI / 2 - 0.1);
    }
    // Small six-star oval, unbranded
    this.add(new CylinderGeometry(0.037, 0.037, 0.009, 24).scale(1, 1, 0.72), this.chrome, 0, 0.8, nose(0.8) + 0.002, Math.PI / 2 - 0.14);
    this.add(new CylinderGeometry(0.025, 0.025, 0.01, 24).scale(1, 1, 0.68), this.black, 0, 0.8, nose(0.8) + 0.0025, Math.PI / 2 - 0.14);

    // Big moulded bumper with its slotted intake, gone chalky in the sun
    this.wrap(this.plastic, [[0.648, -0.01], [0.645, 0.03], [0.63, 0.045], [0.545, 0.052], [0.53, 0.06], [0.4, 0.064], [0.37, 0.05], [0.35, 0.03], [0.345, -0.12]], -2.35, 2.35, 48);
    this.wrap(this.black, [[0.352, 0.0], [0.345, 0.02], [0.315, 0.01], [0.31, -0.1]], -1.5, 1.5, 24);
    this.wrap(this.black, rows(0.415, 0.505, 1, 0.0665), -0.33, 0.33, 10);
    for (const y of [0.415, 0.46, 0.505]) this.wrap(this.plastic, [[y - 0.006, 0.062], [y - 0.006, 0.076], [y + 0.006, 0.076], [y + 0.006, 0.062]], -0.35, 0.35, 10);
    for (let i = -4; i <= 4; i++) this.wrap(this.plastic, rows(0.415, 0.505, 1, 0.071), i * 0.075 - 0.006, i * 0.075 + 0.006, 1);
    for (const k of [1, -1]) {
      this.add(this.rounded(0.125, 0.058, 0.03, 0.01), this.black, k * 0.43, 0.575, nose(0.57) + 0.031, 0, k * 0.09);
      this.add(this.rounded(0.112, 0.046, 0.03, 0.01), this.amber, k * 0.43, 0.575, nose(0.57) + 0.036, 0, k * 0.09);
    }
    this.add(this.rounded(0.34, 0.03, 0.03, 0.008), this.black, 0, 0.63, nose(0.6) + 0.048);
    this.plate(0, 0.575, nose(0.57) + 0.068, 0, 0.015);

    // Wipers and washer jets
    for (const x of [-0.44, 0.1]) {
      const w = new Group();
      w.position.set(x, 1.135, nose(1.135) - CROWN * (x / 0.6) ** 2 + 0.016);
      w.rotation.set(-Math.atan((nose(COWL) - nose(ROOF)) / (ROOF - COWL)), 0, 0); // lie in the plane of the glass
      this.group.add(w);
      this.add(new CylinderGeometry(0.014, 0.016, 0.02, 12), this.black, 0, 0, 0, Math.PI / 2, 0, 0, w);
      this.add(this.rounded(0.24, 0.012, 0.01, 0.004), this.black, 0.11, 0.02, 0.012, 0, 0, 0.16, w);
      this.add(this.rounded(0.36, 0.01, 0.014, 0.004), this.black, 0.26, 0.045, 0.004, 0, 0, 0.05, w);
      this.wipers.push(w);
    }

    // ---- roof: shallow dome, rolled over at the edges
    {
      const N = 28, M = 20, pos: number[] = [], idx: number[] = [], hw = halfWidth(ROOF);
      for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
        const u = Math.sin((i / N - 0.5) * Math.PI), v = Math.sin((j / M) * Math.PI * 0.5), x = hw * u;
        const c = Math.max(0, Math.abs(x) - (hw - CORNER)) / CORNER;
        const zf = nose(ROOF) - CROWN * Math.min(1, Math.abs(x) / (hw - CORNER)) ** 2 - CORNER * (1 - Math.sqrt(Math.max(0, 1 - c * c)));
        pos.push(x, ROOF + 0.062 * Math.sqrt((1 - Math.abs(u) ** 5) * (1 - v ** 7)), lerp(REAR, zf, v));
        if (i < N && j < M) { const k = j * (N + 1) + i; idx.push(k, k + N + 1, k + 1, k + 1, k + N + 1, k + N + 2); }
      }
      const g = new BufferGeometry();
      g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      this.add(g, this.paint);
      for (const x of [-0.3, 0, 0.3]) this.add(this.rounded(0.05, 0.012, 0.46, 0.006), this.paint, x, ROOF + 0.062, 0.7);
    }

    // ---- back wall and its window
    const back = new Shape();
    back.moveTo(-0.67, 0.37); back.lineTo(0.67, 0.37);
    for (let y = 0.5; y <= ROOF + 0.001; y += 0.1) back.lineTo(halfWidth(y) - 0.004, y);
    back.quadraticCurveTo(0.6, ROOF + 0.058, 0.45, ROOF + 0.06); back.lineTo(-0.45, ROOF + 0.06); back.quadraticCurveTo(-0.6, ROOF + 0.058, -halfWidth(ROOF) + 0.004, ROOF);
    for (let y = ROOF; y >= 0.5; y -= 0.1) back.lineTo(-halfWidth(y) + 0.004, y);
    back.closePath();
    const rear = [[-0.5, 1.16, 0.05], [0.5, 1.16, 0.05], [0.47, 1.62, 0.06], [-0.47, 1.62, 0.06]];
    back.holes.push(outline(new Path(), rear));
    this.add(new ExtrudeGeometry(back, { depth: 0.02, bevelEnabled: false }), this.paint, 0, 0, REAR - 0.002);
    const frame = outline(new Shape(), grow(rear, 0.006)); frame.holes.push(outline(new Path(), grow(rear, -0.018)));
    this.add(new ExtrudeGeometry(frame, { depth: 0.03, bevelEnabled: false }), this.black, 0, 0, REAR - 0.007);
    this.quad(this.glass, [[-0.49, 1.165, REAR + 0.008], [0.49, 1.165, REAR + 0.008], [0.46, 1.615, REAR + 0.008], [-0.46, 1.615, REAR + 0.008]]);
    this.add(new BoxGeometry(1.2, 0.5, 0.7), this.black, 0, 0.6, ax - 0.03); // wheel well liner
    // Aerial, slightly bent
    this.beam([0.6, 1.5, 1.24], [0.62, 1.85, 1.02], 0.006, 0.006, this.chrome);
    this.beam([0.62, 1.85, 1.02], [0.66, 2.02, 0.88], 0.005, 0.005, this.chrome);
  }

  private interior() {
    this.add(new BoxGeometry(1.28, 0.05, 0.95), this.trim, 0, 0.62, 0.92);
    for (const x of [-0.32, 0.32]) {
      this.add(this.rounded(0.5, 0.13, 0.46, 0.05), this.seat, x, 0.7, 0.72);
      this.add(this.rounded(0.47, 0.5, 0.1, 0.05), this.seat, x, 0.99, 0.51, -0.1);
      this.add(this.rounded(0.23, 0.17, 0.07, 0.035), this.seat, x, 1.39, 0.49);
      for (const k of [1, -1]) this.add(new CylinderGeometry(0.007, 0.007, 0.12, 6), this.black, x + k * 0.05, 1.27, 0.49);
    }
    this.add(this.rounded(1.26, 0.2, 0.22, 0.06), this.trim, 0, 1.0, 1.36);
    this.add(this.rounded(0.32, 0.07, 0.14, 0.03), this.trim, -0.32, 1.11, 1.32);
    this.quad(new MeshLambertMaterial({ color: '#efe9d6' }), [[0.05, 1.102, 1.4], [0.22, 1.102, 1.37], [0.24, 1.102, 1.29], [0.07, 1.102, 1.31]]); // delivery note
    this.add(this.rounded(0.24, 0.06, 0.05, 0.02), this.black, 0, 1.58, 1.17); // rear-view mirror
    // A tiny good-luck charm swinging from it
    this.add(new BoxGeometry(0.035, 0.055, 0.012), new MeshLambertMaterial({ color: '#c8412e' }), 0, 1.51, 1.17);
    const { column } = this;
    column.position.set(-0.32, 1.1, 1.09);
    column.rotation.x = 0.95; // near-flat, bus style
    column.add(this.steeringWheel);
    this.group.add(column);
    this.steeringWheel.add(new Mesh(new TorusGeometry(RIM, 0.014, 8, 28), this.black));
    for (let i = 0; i < 3; i++) this.add(new BoxGeometry(0.155, 0.025, 0.012), this.black, Math.cos((i * 2 * Math.PI) / 3 - Math.PI / 2) * 0.078, Math.sin((i * 2 * Math.PI) / 3 - Math.PI / 2) * 0.078, 0, 0, 0, (i * 2 * Math.PI) / 3 - Math.PI / 2, this.steeringWheel);
    this.add(new CylinderGeometry(0.035, 0.035, 0.03, 12), this.black, 0, 0, 0, Math.PI / 2, 0, 0, this.steeringWheel);
  }

  private bed() {
    const { floor, halfWidth: hw, front, rear, gate } = TRUCK.bed;
    const len = front - rear, mid = (front + rear) / 2, y = floor + gate / 2;
    // Corrugated steel floor
    const on = this.onTray;
    this.add(new BoxGeometry(hw * 2 + 0.06, 0.05, len + 0.06), this.steel, 0, floor - 0.027, mid, 0, 0, 0, on);
    for (let i = 0; i < 11; i++) this.add(new BoxGeometry(0.05, 0.012, len), this.steel, -0.6 + i * 0.12, floor + 0.002, mid, 0, 0, 0, on);
    this.add(this.rounded(hw * 2 + 0.1, 0.1, len + 0.1, 0.015), this.paint, 0, floor - 0.1, mid, 0, 0, 0, on);

    for (const q of Object.values(this.gates)) { q.pivot.position.copy(q.hinge); on.add(q.pivot); }
    const panel = (w: number, x: number, z: number, ry: number) => {
      const g = new Group(), q = this.gates[x > 0 ? 'left' : x < 0 ? 'right' : 'tail'];
      g.position.set(x, y, z).sub(q.hinge);
      g.rotation.y = ry;
      q.pivot.add(g);
      // Folded sheet: rolled top rail, flat field, two pressed swages, lower lip
      const section = [[-0.15, 0], [-0.15, 0.014], [-0.118, 0.018], [-0.11, 0.008], [-0.05, 0.008], [-0.042, 0.016], [-0.018, 0.016], [-0.01, 0.007], [0.095, 0.007], [0.104, 0.02], [0.142, 0.022], [0.15, 0.014], [0.15, -0.016], [0.128, -0.016], [0.128, -0.008], [-0.15, -0.008]];
      const s = outline(new Shape(), section.map(([v, d]) => [d, v, 0.003]));
      this.add(new ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 2 }).translate(0, 0, -w / 2).rotateY(-Math.PI / 2), this.paint, 0, 0, 0, 0, 0, 0, g);
      for (const k of [1, -1]) {
        this.add(this.rounded(0.02, gate - 0.01, 0.03, 0.006), this.paint, k * (w / 2 - 0.008), 0, 0.004, 0, 0, 0, g);
        this.add(this.rounded(0.085, 0.03, 0.02, 0.008), this.steel, k * (w / 2 - 0.075), 0.075, 0.02, 0, 0, 0, g); // over-centre latch
        this.add(this.rounded(0.03, 0.042, 0.026, 0.006), this.steel, k * (w / 2 - 0.02), 0.075, 0.02, 0, 0, 0, g);
      }
      const n = w > 1.6 ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const hx = -w / 2 + w * ((i + 0.5) / n);
        this.add(this.rounded(0.1, 0.022, 0.03, 0.006), this.steel, hx, -gate / 2 - 0.008, 0.012, 0, 0, 0, g);              // hinge
        this.add(this.rounded(0.012, 0.045, 0.014, 0.004), this.paint, hx + 0.12, 0.09, 0.02, 0, 0, 0, g);                  // rope hook
        this.add(this.rounded(0.03, 0.01, 0.014, 0.004), this.paint, hx + 0.129, 0.069, 0.026, 0, 0, 0, g);
      }
    };
    panel(len, hw + 0.012, mid, Math.PI / 2);
    panel(len, -hw - 0.012, mid, -Math.PI / 2);
    panel(hw * 2 + 0.06, 0, rear - 0.012, Math.PI);
    for (let s = 0; s < 2; s++) {
      const c = new Group(), n = 14, step = CHAIN / n;
      for (let i = 0; i < n; i++) this.add(this.rounded(i % 2 ? 0.005 : 0.015, i % 2 ? 0.015 : 0.005, step * 1.35, 0.002), this.steel, 0, 0, (i + 0.5) * step, 0, 0, 0, c);
      c.visible = false; this.chains.push(c); on.add(c);
    }
    // Side rails under the bed, with the fuel flap ahead and splash guards round the wheel
    const { rearAxle: ra } = TRUCK;
    for (const k of [1, -1]) {
      this.add(this.rounded(0.03, 0.075, len, 0.008), this.paint, k * (hw + 0.005), floor - 0.075, mid, 0, 0, 0, on);
      const flap = outline(new Shape(), [[front + 0.02, floor - 0.04, 0.005], [front + 0.02, 0.36, 0.01], [front - 0.03, 0.37, 0.05], [front - 0.26, floor - 0.1, 0.05], [front - 0.3, floor - 0.04, 0.005]]);
      this.add(new ExtrudeGeometry(flap, { depth: 0.02, bevelEnabled: false }).rotateY(-Math.PI / 2), this.paint, k * (hw + 0.01) + 0.01, 0, 0);
      this.add(this.rounded(0.012, 0.075, 0.12, 0.005), this.black, k * (hw + 0.018), floor - 0.13, front - 0.1);
      for (const [z0, z1] of [[0.24, 0.42], [-0.24, -0.4]]) this.beam([k * (hw - 0.045), floor - 0.08, ra + z0], [k * (hw - 0.045), floor - 0.27, ra + z1], 0.11, 0.022);
      this.beam([k * (hw - 0.045), floor - 0.085, ra + 0.24], [k * (hw - 0.045), floor - 0.085, ra - 0.24], 0.11, 0.02);
    }

    // Guard frame behind the cab ("torii"), its uprights standing proud of the roof
    this.add(this.rounded(hw * 2 + 0.05, gate + 0.04, 0.03, 0.012), this.paint, 0, y + 0.02, front + 0.018, 0, 0, 0, on);
    for (const k of [1, -1]) {
      this.beam([k * (hw - 0.02), floor, front + 0.018], [k * (hw - 0.05), 1.72, front + 0.018], 0.05, 0.036);
      this.beam([k * (hw - 0.05), 1.7, front + 0.018], [k * (hw - 0.05), 1.815, front + 0.022], 0.03, 0.03);
    }
    for (const h of [1.12, 1.68]) this.beam([-hw + 0.03, h, front + 0.018], [hw - 0.03, h, front + 0.018], 0.034, 0.034);
    for (const x of [-0.33, -0.11, 0.11, 0.33]) this.beam([x, 1.12, front + 0.018], [x, 1.68, front + 0.018], 0.018, 0.018);

    // Tail
    for (const k of [1, -1]) {
      this.add(this.rounded(0.29, 0.105, 0.05, 0.015), this.black, k * 0.52, 0.52, rear - 0.03);
      this.add(this.rounded(0.115, 0.08, 0.03, 0.01), this.brakeMat, k * 0.595, 0.52, rear - 0.052);
      this.add(this.rounded(0.07, 0.08, 0.03, 0.01), this.amber, k * 0.496, 0.52, rear - 0.052);
      this.add(this.rounded(0.05, 0.08, 0.03, 0.01), this.reverseMat, k * 0.43, 0.52, rear - 0.052);
    }
    this.plate(0.0, 0.5, rear - 0.055, Math.PI);
    this.add(this.rounded(1.36, 0.06, 0.06, 0.015), this.black, 0, 0.42, rear + 0.02);
  }

  private chassis() {
    const { rear } = TRUCK.bed;
    for (const x of [-0.32, 0.32]) this.add(new BoxGeometry(0.07, 0.1, 2.3), this.black, x, 0.49, -0.55);
    for (const z of [-1.4, -0.3, 0.3]) this.add(new BoxGeometry(1.2, 0.05, 0.06), this.black, 0, 0.53, z);
    this.add(this.rounded(0.3, 0.2, 0.55, 0.03), this.black, 0.52, 0.42, -0.12); // fuel tank
    this.add(this.rounded(0.22, 0.2, 0.3, 0.02), this.steel, -0.5, 0.43, -0.1); // battery box
    // Four-cylinder engine slung behind the rear axle
    this.add(this.rounded(0.62, 0.24, 0.42, 0.04), this.black, 0, 0.42, -1.27);
    for (let i = 0; i < 4; i++) this.add(this.rounded(0.05, 0.05, 0.3, 0.02), this.steel, -0.18 + i * 0.12, 0.3, -1.27);
    this.add(new CylinderGeometry(0.075, 0.075, 0.5, 14), this.steel, 0.1, 0.36, -1.25, 0, 0, Math.PI / 2);
    this.add(new CylinderGeometry(0.02, 0.02, 0.34, 8), this.steel, 0.4, 0.34, rear + 0.1, Math.PI / 2);
    this.add(new CylinderGeometry(0.035, 0.035, 1.2, 10), this.black, 0, 0.27, TRUCK.rearAxle, 0, 0, Math.PI / 2);
    this.add(new CylinderGeometry(0.24, 0.24, 0.14, 20), this.rubber, -0.05, 0.4, -0.45); // spare
    for (const k of [1, -1]) {
      // Rear arches and mud flaps
      const arc = new CylinderGeometry(0.335, 0.335, 0.17, 18, 1, true, Math.PI * 0.08, Math.PI * 0.84);
      this.add(arc.rotateZ(Math.PI / 2), new MeshLambertMaterial({ color: '#2b2c2e', side: DoubleSide }), k * TRUCK.track, 0.3, TRUCK.rearAxle);
      this.add(this.rounded(0.2, 0.24, 0.012, 0.005), this.rubber, k * TRUCK.track, 0.31, TRUCK.rearAxle - 0.38, 0.08);
      this.add(this.rounded(0.18, 0.2, 0.012, 0.005), this.rubber, k * TRUCK.track, 0.3, TRUCK.frontAxle - 0.41, 0.08);
    }
  }

  private plate(x: number, y: number, z: number, ry: number, tilt = 0) {
    const tex = canvasTexture(256, 128, (g) => {
      g.fillStyle = '#f2c531'; g.fillRect(0, 0, 256, 128);
      g.strokeStyle = '#2a2620'; g.lineWidth = 3; g.strokeRect(5, 5, 246, 118);
      g.fillStyle = '#231f1a'; g.textAlign = 'center';
      g.font = `bold 30px ${JP_FONT}`; g.fillText('潮見 480', 128, 38);
      g.font = `bold 26px ${JP_FONT}`; g.fillText('み', 34, 92);
      g.font = 'bold 64px "Arial Narrow", Arial, sans-serif'; g.fillText('6-60', 146, 104);
    });
    const p = this.quad(new MeshLambertMaterial({ map: tex }), [[-0.15, -0.075, 0], [0.15, -0.075, 0], [0.15, 0.075, 0], [-0.15, 0.075, 0]]);
    p.position.set(x, y, z);
    p.rotation.set(0, ry, tilt); // front one hangs from a bolt and a half
  }

  private wheel(x: number, z: number) {
    const steer = new Group(), spin = new Group(), R = TRUCK.wheelRadius, k = Math.sign(x);
    steer.position.set(x, R, z);
    steer.add(spin);
    this.group.add(steer);
    // Narrow 145R12 tyre, revolved from a rounded profile
    const w = 0.075;
    const prof = [[0.16, -w], [0.225, -w * 1.06], [0.255, -w * 0.95], [R, -w * 0.6], [R, w * 0.6], [0.255, w * 0.95], [0.225, w * 1.06], [0.16, w]].map(([r, h]) => new Vector2(r, h));
    this.add(new LatheGeometry(prof, 30).rotateZ(-Math.PI / 2), this.rubber, 0, 0, 0, 0, 0, 0, spin);
    for (let i = 0; i < 22; i++) { // tread blocks so rotation reads at speed
      const a = (i / 22) * Math.PI * 2;
      this.add(new BoxGeometry(0.11, 0.01, 0.026), this.rubber, 0, Math.cos(a) * R, Math.sin(a) * R, a, 0, 0, spin);
    }
    const rim = [[0, 0.03], [0.05, 0.034], [0.062, 0.018], [0.11, 0.012], [0.135, 0.045], [0.165, 0.052], [0.17, 0.066]].map(([r, h]) => new Vector2(r, h));
    this.add(new LatheGeometry(rim, 28).rotateZ((-k * Math.PI) / 2), this.rim, 0, 0, 0, 0, 0, 0, spin);
    this.add(new CylinderGeometry(0.036, 0.042, 0.03, 14).rotateZ(Math.PI / 2), this.chrome, k * 0.045, 0, 0, 0, 0, 0, spin);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      this.add(new CylinderGeometry(0.017, 0.017, 0.01, 10).rotateZ(Math.PI / 2), this.black, k * 0.026, Math.cos(a) * 0.092, Math.sin(a) * 0.092, 0, 0, 0, spin);
    }
    // Mud tyres: big staggered blocks, standing out past the sides
    const lugs = new Group(); lugs.visible = false; spin.add(lugs); this.lugs.push(lugs);
    this.add(new CylinderGeometry(R - 0.004, R - 0.004, 0.142, 30).rotateZ(Math.PI / 2), this.rubber, 0, 0, 0, 0, 0, 0, lugs);
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2, s = i % 2 ? 1 : -1;
      this.add(new BoxGeometry(0.08, 0.024, 0.026), this.rubber, s * 0.045, Math.cos(a) * (R - 0.003), Math.sin(a) * (R - 0.003), a, s * 0.22, 0, lugs);
    }
    this.wheels.push({ steer, spin, y: R });
  }
}

/** Painted down the side of the bed. */
/** All twelve, stuck along the side like labels on a suitcase. */
let printed: CanvasTexture | undefined;
export const stampArt = () => printed ??= (() => {
  const t = canvasTexture(2048, 224, () => {}), g = (t.image as HTMLCanvasElement).getContext('2d')!;
  lettered(STAMPS.map((s) => s.jp).join(''), () => {
    g.clearRect(0, 0, 2048, 224);
    STAMPS.forEach((s, i) => drawStamp(g, s.id, s.jp, 112 + i * 165.8, 112 + (i % 2 ? 9 : -9), 196, { turn: Math.sin(i * 2.4) * 0.22, paper: '#f7f0df' }));
    t.needsUpdate = true;
  });
  return t;
})();
export const sideArt = (kind: 'wave' | 'sakura') => canvasTexture(1024, 112, (g) => {
  g.clearRect(0, 0, 1024, 112);
  if (kind === 'wave') {
    for (const [y, w, c] of [[70, 20, '#2f6f93'], [92, 9, '#7fb0c4']] as const) {
      g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath();
      for (let x = 20; x <= 1004; x += 6) { const v = y - Math.abs(Math.sin(x * 0.0123)) * 38; if (x === 20) g.moveTo(x, v); else g.lineTo(x, v); }
      g.stroke();
    }
  } else {
    g.strokeStyle = '#7a5a48'; g.lineWidth = 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(20, 92); g.bezierCurveTo(320, 60, 520, 104, 1000, 30); g.stroke();
    for (let i = 0; i < 34; i++) {
      const x = 40 + ((i * 197) % 950), y = 22 + ((i * 53) % 74), r = 8 + (i % 4) * 3, open = i % 3;
      g.fillStyle = ['#f0a9bb', '#f7cdd6', '#e88fa6'][i % 3];
      for (let k = 0; k < (open ? 5 : 1); k++) { const a = k * 1.2566 + i; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7, r * 0.62, r * 0.42, a, 0, 7); g.fill(); }
      if (open) { g.fillStyle = '#e4b24a'; g.beginPath(); g.arc(x, y, r * 0.2, 0, 7); g.fill(); }
    }
  }
});

const doorDecal = () => {
  return canvasTexture(384, 128, (g) => {
    g.clearRect(0, 0, 384, 128);
    g.fillStyle = '#2f5d49';
    g.textAlign = 'center';
    g.font = `bold 62px ${JP_FONT}`;
    g.fillText('潮見青果', 192, 68);
    g.font = `26px ${JP_FONT}`;
    g.fillText('しおみ島 ・ 港村', 192, 108);
    // Flaking away
    g.globalCompositeOperation = 'destination-out';
    let q = 7;
    const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 520; i++) { const a = r(); g.globalAlpha = 0.35 + r() * 0.65; g.beginPath(); g.ellipse(r() * 384, r() * 128, 0.6 + a * a * 5, 0.5 + a * 2, r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 14; i++) { g.globalAlpha = 0.8; g.lineWidth = 0.8 + r(); g.beginPath(); const yy = r() * 128, xx = r() * 384; g.moveTo(xx, yy); g.lineTo(xx + 50 + r() * 130, yy + (r() - 0.5) * 26); g.stroke(); }
  });
};
