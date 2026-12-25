import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, LatheGeometry, Mesh,
  MeshLambertMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Quaternion, Shape, TorusGeometry, Vector2, Vector3, type Material,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeByMaterial } from '../core/merge';
import { canvasTexture, JP_FONT, signTexture } from '../world/textures';

/**
 * Key dimensions in metres, shared by the model and the physics. Based on a mid-90s 660cc
 * cab-over: 3.3 m long, 1.48 m wide. Origin is on the ground between the axles; +z is
 * forward, so the driver (on the right, as in Japan) sits at -x.
 */
export const TRUCK = {
  wheelRadius: 0.27,
  track: 0.635,
  frontAxle: 1.0,
  rearAxle: -0.92,
  bed: { floor: 0.66, halfWidth: 0.68, front: 0.36, rear: -1.62, gate: 0.3 },
  seat: new Vector3(-0.33, 0.66, 0.78),
  door: new Vector3(-0.74, 0.8, 0.9),
};

type V3 = [number, number, number];

/** The truck's visual. Replace with a glTF later by providing the same few animated handles. */
export class TruckModel {
  readonly group = new Group();
  private wheels: { steer: Group; spin: Group; y: number }[] = [];
  private steeringWheel = new Group();
  private brakeMat = new MeshStandardMaterial({ color: '#b3231c', emissive: '#ff2a18', emissiveIntensity: 0.12, roughness: 0.3 });
  private reverseMat = new MeshStandardMaterial({ color: '#f3f1ea', emissive: '#fff6dc', emissiveIntensity: 0, roughness: 0.3 });
  private driverDoor = new Group();
  private doorOpen = 0;

  private paint = new MeshPhysicalMaterial({ color: '#f6f3ea', roughness: 0.38, clearcoat: 0.55, clearcoatRoughness: 0.25, vertexColors: true, side: DoubleSide });
  private black = new MeshLambertMaterial({ color: '#2b2c2e' });
  private rubber = new MeshLambertMaterial({ color: '#242425' });
  private chrome = new MeshStandardMaterial({ color: '#d5d8d8', roughness: 0.25, metalness: 0.85 });
  private steel = new MeshStandardMaterial({ color: '#c3c7c6', roughness: 0.42, metalness: 0.55 });
  private rim = new MeshStandardMaterial({ color: '#e4e4dc', roughness: 0.4, metalness: 0.25, side: DoubleSide });
  private seat = new MeshLambertMaterial({ color: '#8b8a80' });
  private amber = new MeshStandardMaterial({ color: '#f08a24', roughness: 0.25, emissive: '#7a3200', emissiveIntensity: 0.3 });
  private lamp = new MeshStandardMaterial({ color: '#fbfaf2', roughness: 0.12, metalness: 0.1, emissive: '#fff3d4', emissiveIntensity: 0.22 });
  private glass = new MeshPhysicalMaterial({ color: '#a9c8cd', roughness: 0.04, metalness: 0, transparent: true, opacity: 0.26, side: DoubleSide, envMapIntensity: 2.2, depthWrite: false });

  constructor() {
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
  }

  // ---- animation handles ----------------------------------------------------

  setWheel(i: number, y: number, steer: number, spin: number) {
    const w = this.wheels[i];
    w.steer.position.y = y;
    w.steer.rotation.y = steer;
    w.spin.rotation.x = spin;
  }
  setSteering(angle: number) { this.steeringWheel.rotation.z = angle; }
  setLights(brake: boolean, reverse: boolean) {
    this.brakeMat.emissiveIntensity = brake ? 2.2 : 0.12;
    this.reverseMat.emissiveIntensity = reverse ? 1.3 : 0;
  }
  openDoor() { this.doorOpen = 1; }
  update(dt: number) {
    this.doorOpen = Math.max(0, this.doorOpen - dt * 1.6);
    this.driverDoor.rotation.y = -Math.sin(Math.min(1, this.doorOpen) * Math.PI) * 0.95;
  }

  // ---- parts ----------------------------------------------------------------

  private add(geo: BufferGeometry, mat: Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, parent: Group = this.group) {
    if (mat === this.paint && !geo.attributes.color) this.weather(geo, y + (parent === this.group ? 0 : parent.position.y));
    const m = new Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz, 'YXZ');
    parent.add(m);
    return m;
  }

  /** Faint road dust low on the panels: enough to look used, not neglected. */
  private weather(geo: BufferGeometry, offsetY: number) {
    const p = geo.attributes.position, c = new Float32Array(p.count * 3), dust = new Color('#c9b48d'), white = new Color('#ffffff'), t = new Color();
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + offsetY;
      t.copy(white).lerp(dust, Math.min(0.55, Math.max(0, (0.62 - y) * 1.5))).toArray(c, i * 3);
    }
    geo.setAttribute('color', new BufferAttribute(c, 3));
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
    const belt = 1.06, R = 0.355;
    // Lower body: side profile with the front wheel arch cut out, extruded across the width.
    const s = new Shape();
    s.moveTo(-0.42, 0.36);
    s.lineTo(-(TRUCK.frontAxle - R), 0.36);
    s.absarc(-TRUCK.frontAxle, 0.29, R, Math.atan2(0.07, R), Math.PI - Math.atan2(0.07, R), false);
    s.lineTo(-1.52, 0.36);
    s.quadraticCurveTo(-1.64, 0.36, -1.655, 0.46);
    s.lineTo(-1.645, 0.8);
    s.quadraticCurveTo(-1.63, 0.98, -1.565, belt);
    s.lineTo(-0.42, belt);
    const depth = 1.38;
    const g = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.045, bevelSegments: 4, curveSegments: 18 });
    g.translate(0, 0, -depth / 2).rotateY(Math.PI / 2); // shape -x -> forward (+z)
    this.add(g, this.paint);
    this.add(new BoxGeometry(1.24, 0.5, 0.72), this.black, 0, 0.62, TRUCK.frontAxle); // wheel well liner

    // Greenhouse: slim pillars around lots of glass, tapering in towards the roof
    const bx = 0.695, rx = 0.615, roof = 1.72;
    for (const k of [1, -1]) {
      this.beam([k * bx, belt - 0.02, 1.545], [k * rx, roof, 1.32], 0.055, 0.06);
      this.beam([k * bx, belt - 0.02, 0.475], [k * rx, roof, 0.475], 0.05, 0.09);
      this.beam([k * bx, belt + 0.005, 1.545], [k * bx, belt + 0.005, 0.475], 0.05, 0.05);
      this.beam([k * rx, roof, 1.33], [k * rx, roof, 0.475], 0.055, 0.05);
      // Quarter-light bar and window rubber
      this.beam([k * (bx - 0.005), belt, 1.33], [k * (rx + 0.012), roof - 0.05, 1.27], 0.022, 0.03, this.black);
      this.beam([k * (bx + 0.012), belt + 0.034, 1.5], [k * (bx + 0.012), belt + 0.034, 0.5], 0.02, 0.018, this.black);
      this.quad(this.glass, [[k * bx, belt, 1.53], [k * bx, belt, 0.49], [k * rx, roof, 0.49], [k * rx, roof, 1.32]]);
    }
    this.beam([-rx, roof - 0.005, 1.32], [rx, roof - 0.005, 1.32], 0.06, 0.06);
    this.beam([-bx, belt - 0.005, 1.55], [bx, belt - 0.005, 1.55], 0.05, 0.05);
    this.beam([-bx + 0.03, belt + 0.03, 1.555], [bx - 0.03, belt + 0.03, 1.555], 0.028, 0.02, this.black);
    this.quad(this.glass, [[-bx + 0.03, belt + 0.01, 1.555], [bx - 0.03, belt + 0.01, 1.555], [rx - 0.02, roof - 0.01, 1.335], [-rx + 0.02, roof - 0.01, 1.335]]);
    // Back wall with its small window
    this.add(this.rounded(1.36, 0.28, 0.05), this.paint, 0, 1.15, 0.455);
    this.add(this.rounded(1.27, 0.12, 0.05), this.paint, 0, 1.67, 0.455);
    for (const k of [1, -1]) this.add(this.rounded(0.24, 0.5, 0.05), this.paint, k * 0.53, 1.42, 0.455);
    this.quad(this.glass, [[-0.42, 1.28, 0.45], [0.42, 1.28, 0.45], [0.42, 1.62, 0.45], [-0.42, 1.62, 0.45]]);
    // Roof: softly crowned slab with pressed ribs and a drip rail
    this.add(this.rounded(1.3, 0.085, 0.96, 0.04), this.paint, 0, roof + 0.032, 0.89);
    for (const x of [-0.36, -0.12, 0.12, 0.36]) this.add(this.rounded(0.05, 0.02, 0.74, 0.01), this.paint, x, roof + 0.077, 0.88);

    // Face
    const f = 1.665;
    for (const k of [1, -1]) {
      // Round lamp in a square bezel, amber indicator tucked outboard
      this.add(this.rounded(0.29, 0.23, 0.05, 0.03), this.black, k * 0.51, 0.755, f - 0.005);
      this.add(new CylinderGeometry(0.103, 0.103, 0.05, 28), this.chrome, k * 0.485, 0.755, f + 0.008, Math.PI / 2);
      this.add(new LatheGeometry([new Vector2(0.092, 0), new Vector2(0.08, 0.02), new Vector2(0.045, 0.034), new Vector2(0, 0.038)], 24), this.lamp, k * 0.485, 0.755, f + 0.032, Math.PI / 2);
      this.add(this.rounded(0.045, 0.19, 0.05, 0.012), this.amber, k * 0.627, 0.755, f + 0.006);
      this.add(this.rounded(0.05, 0.07, 0.1, 0.015), this.amber, k * 0.735, 0.86, 1.42);
    }
    this.add(this.rounded(0.66, 0.17, 0.03, 0.02), this.black, 0, 0.77, f - 0.003); // grille recess
    for (let i = 0; i < 3; i++) this.add(this.rounded(0.62, 0.026, 0.03, 0.01), this.paint, 0, 0.72 + i * 0.05, f + 0.008);
    this.add(this.rounded(0.13, 0.045, 0.02, 0.01), this.chrome, 0, 0.9, f - 0.012, -0.12);
    this.add(this.rounded(1.44, 0.2, 0.14, 0.045), this.paint, 0, 0.47, 1.63); // bumper
    this.add(this.rounded(1.46, 0.035, 0.15, 0.015), this.black, 0, 0.475, 1.634);
    this.add(this.rounded(1.3, 0.08, 0.1, 0.02), this.black, 0, 0.35, 1.58);
    for (const k of [1, -1]) this.add(new CylinderGeometry(0.036, 0.036, 0.02, 16), this.amber, k * 0.56, 0.52, 1.705, Math.PI / 2);
    this.plate(0, 0.44, 1.712, 0);

    // Wipers
    for (const x of [-0.42, 0.14]) this.beam([x, belt + 0.03, 1.575], [x + 0.36, belt + 0.12, 1.548], 0.012, 0.012, this.black);

    // Doors: shut lines, handles, the farm's name. The driver's door is a separate hinged skin.
    this.group.add(this.driverDoor);
    this.driverDoor.position.set(-0.742, 0, 1.4);
    for (const k of [1, -1]) {
      const parent = k < 0 ? this.driverDoor : this.group, ox = k < 0 ? 0.742 : 0, oz = k < 0 ? -1.4 : 0;
      this.add(this.rounded(0.012, 0.36, 0.86, 0.005), this.paint, k * 0.742 + ox, 0.86, 0.95 + oz, 0, 0, 0, parent);
      this.add(this.rounded(0.012, 0.28, 0.13, 0.005), this.paint, k * 0.742 + ox, 0.54, 0.585 + oz, 0, 0, 0, parent);
      this.add(this.rounded(0.03, 0.028, 0.13, 0.01), this.black, k * 0.755 + ox, 0.965, 0.61 + oz, 0, 0, 0, parent);
      const decal = new MeshLambertMaterial({ map: doorDecal(), transparent: true });
      const zc = 0.93 + oz, x = k * 0.7495 + ox;
      this.quad(decal, k > 0
        ? [[x, 0.75, zc + 0.27], [x, 0.75, zc - 0.27], [x, 0.93, zc - 0.27], [x, 0.93, zc + 0.27]]
        : [[x, 0.75, zc - 0.27], [x, 0.75, zc + 0.27], [x, 0.93, zc + 0.27], [x, 0.93, zc - 0.27]], parent);
      this.add(new BoxGeometry(0.006, 0.66, 0.009), this.black, k * 0.7415, 0.72, 0.505);
      this.add(new BoxGeometry(0.006, 0.32, 0.009), this.black, k * 0.7415, 0.88, 1.395);
      this.add(new BoxGeometry(0.02, 0.03, 0.2), this.black, k * 0.736, 0.375, 0.54); // sill
      // Mirrors on stalks
      this.beam([k * 0.71, 1.12, 1.43], [k * 0.87, 1.23, 1.5], 0.018, 0.018, this.black);
      this.add(this.rounded(0.125, 0.19, 0.045, 0.02), this.black, k * 0.9, 1.27, 1.5, 0, k * -0.15);
      this.add(this.rounded(0.1, 0.16, 0.01, 0.005), this.chrome, k * 0.9, 1.27, 1.474, 0, k * -0.15);
    }
    // Aerial
    this.beam([0.63, 1.1, 1.5], [0.6, 1.98, 1.12], 0.008, 0.008, this.chrome);
  }

  private interior() {
    this.add(new BoxGeometry(1.32, 0.05, 1.05), this.black, 0, 0.62, 0.98);
    for (const x of [-0.33, 0.33]) {
      this.add(this.rounded(0.5, 0.13, 0.46, 0.05), this.seat, x, 0.7, 0.72);
      this.add(this.rounded(0.48, 0.56, 0.1, 0.05), this.seat, x, 1.0, 0.53, -0.1);
      this.add(this.rounded(0.25, 0.13, 0.08, 0.035), this.seat, x, 1.36, 0.51);
    }
    this.add(this.rounded(1.32, 0.16, 0.24, 0.05), this.black, 0, 1.01, 1.4);
    this.add(this.rounded(0.32, 0.07, 0.14, 0.03), this.black, -0.33, 1.11, 1.36);
    this.add(this.rounded(0.24, 0.06, 0.05, 0.02), this.black, 0, 1.6, 1.27); // rear-view mirror
    // A tiny good-luck charm swinging from it
    this.add(new BoxGeometry(0.035, 0.055, 0.012), new MeshLambertMaterial({ color: '#c8412e' }), 0, 1.53, 1.27);
    const column = new Group();
    column.position.set(-0.33, 1.09, 1.21);
    column.rotation.x = 0.95; // near-flat, bus style
    column.add(this.steeringWheel);
    this.group.add(column);
    this.steeringWheel.add(new Mesh(new TorusGeometry(0.165, 0.014, 8, 28), this.black));
    for (let i = 0; i < 3; i++) this.add(new BoxGeometry(0.155, 0.025, 0.012), this.black, Math.cos((i * 2 * Math.PI) / 3 - Math.PI / 2) * 0.078, Math.sin((i * 2 * Math.PI) / 3 - Math.PI / 2) * 0.078, 0, 0, 0, (i * 2 * Math.PI) / 3 - Math.PI / 2, this.steeringWheel);
    this.add(new CylinderGeometry(0.035, 0.035, 0.03, 12), this.black, 0, 0, 0, Math.PI / 2, 0, 0, this.steeringWheel);
  }

  private bed() {
    const { floor, halfWidth: hw, front, rear, gate } = TRUCK.bed;
    const len = front - rear, mid = (front + rear) / 2, y = floor + gate / 2;
    // Corrugated steel floor
    this.add(new BoxGeometry(hw * 2 + 0.06, 0.05, len + 0.06), this.steel, 0, floor - 0.027, mid);
    for (let i = 0; i < 11; i++) this.add(new BoxGeometry(0.05, 0.012, len), this.steel, -0.6 + i * 0.12, floor + 0.002, mid);
    this.add(this.rounded(hw * 2 + 0.1, 0.1, len + 0.1, 0.015), this.paint, 0, floor - 0.1, mid);

    const panel = (w: number, x: number, z: number, ry: number) => {
      const g = new Group();
      g.position.set(x, y, z);
      g.rotation.y = ry;
      this.group.add(g);
      this.add(this.rounded(w, gate, 0.032, 0.012), this.paint, 0, 0, 0, 0, 0, 0, g);
      for (const k of [1, -1]) this.add(this.rounded(w, 0.038, 0.05, 0.014), this.paint, 0, k * (gate / 2 - 0.018), 0.006, 0, 0, 0, g);
      const n = Math.round(w / 0.26);
      for (let i = 0; i <= n; i++) this.add(this.rounded(0.032, gate - 0.03, 0.02, 0.008), this.paint, -w / 2 + 0.03 + ((w - 0.06) * i) / n, 0, 0.02, 0, 0, 0, g);
      for (const k of [1, -1]) {
        this.add(this.rounded(0.04, 0.1, 0.03, 0.008), this.chrome, k * (w / 2 - 0.06), 0.03, 0.034, 0, 0, 0, g); // latch
        this.add(this.rounded(0.08, 0.05, 0.035, 0.01), this.black, k * w * 0.28, -gate / 2 - 0.01, 0.018, 0, 0, 0, g); // hinge
      }
    };
    panel(len, hw + 0.03, mid, Math.PI / 2);
    panel(len, -hw - 0.03, mid, -Math.PI / 2);
    panel(hw * 2 + 0.09, 0, rear - 0.02, Math.PI);
    // Rope hooks
    for (const k of [1, -1]) for (let i = 0; i < 5; i++) this.add(new TorusGeometry(0.022, 0.006, 5, 10, Math.PI), this.black, k * (hw + 0.045), floor - 0.13, rear + 0.2 + i * 0.4, 0, Math.PI / 2, Math.PI);

    // Guard frame behind the cab ("torii")
    this.add(this.rounded(hw * 2 + 0.09, gate + 0.06, 0.035, 0.012), this.paint, 0, y + 0.03, front + 0.02);
    for (const x of [-0.62, 0.62]) this.beam([x, floor, front + 0.02], [x, 1.7, front + 0.02], 0.045, 0.04);
    for (const h of [1.2, 1.7]) this.beam([-0.64, h, front + 0.02], [0.64, h, front + 0.02], 0.04, 0.04);
    for (const x of [-0.21, 0.21]) this.beam([x, 1.2, front + 0.02], [x, 1.7, front + 0.02], 0.022, 0.022);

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
    this.add(this.rounded(0.24, 0.2, 0.3, 0.02), this.steel, -0.55, 0.43, 0.08); // battery box
    this.add(new CylinderGeometry(0.075, 0.075, 0.5, 14), this.steel, 0.1, 0.36, -1.25, 0, 0, Math.PI / 2);
    this.add(new CylinderGeometry(0.02, 0.02, 0.34, 8), this.steel, 0.4, 0.34, rear + 0.1, Math.PI / 2);
    this.add(new CylinderGeometry(0.035, 0.035, 1.2, 10), this.black, 0, 0.27, TRUCK.rearAxle, 0, 0, Math.PI / 2);
    this.add(new CylinderGeometry(0.24, 0.24, 0.14, 20), this.rubber, -0.05, 0.4, -0.45); // spare
    for (const k of [1, -1]) {
      // Rear arches and mud flaps
      const arc = new CylinderGeometry(0.335, 0.335, 0.19, 18, 1, true, Math.PI * 0.62, Math.PI * 0.76);
      this.add(arc.rotateZ(Math.PI / 2).rotateX(Math.PI), new MeshLambertMaterial({ color: '#2b2c2e', side: DoubleSide }), k * TRUCK.track, 0.3, TRUCK.rearAxle);
      this.add(this.rounded(0.2, 0.24, 0.012, 0.005), this.rubber, k * TRUCK.track, 0.31, TRUCK.rearAxle - 0.38, 0.08);
      this.add(this.rounded(0.18, 0.2, 0.012, 0.005), this.rubber, k * TRUCK.track, 0.3, TRUCK.frontAxle - 0.41, 0.08);
    }
  }

  private plate(x: number, y: number, z: number, ry: number) {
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
    p.rotation.y = ry;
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
      this.add(new CylinderGeometry(0.014, 0.014, 0.01, 8).rotateZ(Math.PI / 2), this.black, k * 0.026, Math.cos(a) * 0.092, Math.sin(a) * 0.092, 0, 0, 0, spin);
    }
    this.wheels.push({ steer, spin, y: R });
  }
}

const doorDecal = () => {
  const t = signTexture('', { bg: '#ffffff', fg: '#000000' });
  t.dispose();
  return canvasTexture(384, 128, (g) => {
    g.clearRect(0, 0, 384, 128);
    g.fillStyle = '#2f5d49';
    g.textAlign = 'center';
    g.font = `bold 62px ${JP_FONT}`;
    g.fillText('潮見青果', 192, 68);
    g.font = `26px ${JP_FONT}`;
    g.fillText('しおみ島 ・ 港村', 192, 108);
  });
};
