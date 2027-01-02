import { type BufferGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, Vector3 } from 'three';
import { damp } from '../core/math';
import { CROWD } from '../people/crowd';
import { CharacterModel } from '../player/CharacterModel';
import { HIP } from '../player/rig';

/** Who can be seen on two wheels: anybody whose clothes and hair will go on a bike and under a helmet. */
const WHO = ['p-student', 'p-builder', 'p-beanie', 'p-office', 'p-builder~1', 'p-student~1', 'p-office~1', 'p-beanie~1'];
/** Where they sit and what they hold on to, in metres from the middle of the bike. */
export const SEATS = {
  motorbike: { y: 0.865, z: -0.3, grip: new Vector3(0.295, 1.035, 0.38), astride: 1 },
  scooter: { y: 0.795, z: -0.3, grip: new Vector3(0.27, 1.03, 0.285), astride: 0 },
};
export type Saddle = keyof typeof SEATS;

const LIDS = ['#eeece4', '#b8402f', '#2d3a44', '#e0b23c', '#5f8f9a'];
const shell = new SphereGeometry(0.152, 22, 14, 0, Math.PI * 2, 0, 1.95).scale(0.98, 1.06, 1.12), rim = new TorusGeometry(0.141, 0.011, 6, 24).rotateX(Math.PI / 2).scale(0.98, 1, 1.12).translate(0, -0.055, 0);
const visor = new CylinderGeometry(0.157, 0.16, 0.012, 18, 1, false, -0.85, 1.7).scale(1, 1, 1.32).translate(0, -0.022, 0.0), strap = new TorusGeometry(0.102, 0.006, 5, 20, Math.PI).rotateZ(Math.PI).rotateX(0.35).translate(0, -0.05, 0.02);
const paint = LIDS.map((color) => new MeshStandardMaterial({ color, roughness: 0.28, envMapIntensity: 0.9 })), dark = new MeshStandardMaterial({ color: '#26282a', roughness: 0.6 });
export function helmet(n: number) {
  const g = new Group(), add = (geo: BufferGeometry, m: MeshStandardMaterial) => { const o = new Mesh(geo, m); o.castShadow = true; g.add(o); };
  add(shell, paint[n % paint.length]); add(rim, dark); add(visor, dark); add(strap, dark);
  g.position.set(0, 0.186, 0.004); g.rotation.x = -0.14; g.scale.set(0.97, 0.93, 0.97);
  return g;
}

/** One of the townsfolk on a motorbike or scooter: the same people as in the street, sitting down. */
export class Rider {
  private static next = 0;
  private readonly model: CharacterModel;
  private readonly tall: number;
  private at = [new Vector3(), new Vector3()];
  private owed = 9;
  private turn = 0;

  constructor(private saddle: Saddle) {
    const n = Rider.next++, id = WHO[n % WHO.length], look = CROWD[id.split('~')[0]].look;
    this.model = new CharacterModel(id, look); this.model.lead = true;
    this.tall = look.height ?? 1;
    this.model.wear(helmet(n * 3 + (n >> 3))); this.model.tuck(true);
    void this.model.sketch();
  }
  get group() { return this.model.group; }

  update(dt: number, away: number, steer: number) {
    this.group.visible = away < 190;
    this.model.shadows = away < 45;
    this.owed += dt; this.turn += (steer - this.turn) * damp(7, dt);
    if (this.owed < (away < 28 ? 0 : away < 70 ? 0.05 : 0.25)) return;
    const { y, z, grip, astride } = SEATS[this.saddle], g = this.group;
    g.position.set(0, y - (HIP - 0.085) * this.tall, z);
    g.parent!.updateWorldMatrix(true, false);
    // Hands turn with the bars
    const c = Math.cos(this.turn), s = Math.sin(this.turn);
    this.at.forEach((p, i) => { const x = i ? grip.x : -grip.x; p.set(x * c, grip.y, grip.z - x * s); g.parent!.localToWorld(p); });
    if (away < 36 && !this.model.finished) void this.model.refine();
    this.model.detail(away < 28 ? 0 : 20);
    this.model.update(Math.min(this.owed, 1), { speed: 0, grounded: true, rising: 0, carrying: false, seated: true, astride, steer: this.turn, hold: { at: this.at, sure: 1 } });
    this.owed = 0;
  }
}
