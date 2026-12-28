import { Group, Vector3 } from 'three';
import type { Physics } from './core/Physics';
import { Passersby } from './people/Passersby';
import { Traffic, type Other } from './vehicle/Traffic';
import type { Terrain } from './world/Terrain';

/** How things stand, from the point of view of anyone who has to share the road with you. */
export interface Now {
  look: Vector3; hour: number; dark: number; rain: number; wet: number; light: boolean;
  truck: { x: number; y: number; z: number; yaw: number; speed: number; velocity: { x: number; z: number } };
  /** The way out from inside the truck's outline, or null. */
  under: (p: Vector3) => Vector3 | null;
  /** You, if you're on foot. */
  you: Vector3 | null;
  people: Iterable<{ position: Vector3; indoors: boolean }>;
  blocked: Other[];
}

/** Everyone who isn't in the story: people in the street, and whatever is on the road. */
export class Life {
  readonly group = new Group();
  readonly walkers: Passersby;
  readonly traffic: Traffic;
  private was = new Vector3(1e6, 0, 0);
  private hour = -1;
  private truck = new Vector3();
  private under: Now['under'] = () => null;

  constructor(terrain: Terrain, physics: Physics, ground: (x: number, z: number, near?: number) => number, private now: () => Now) {
    this.walkers = new Passersby(terrain, physics, ground, this.group);
    this.traffic = new Traffic(terrain, physics);
    this.group.add(this.traffic.group);
  }

  private read(eye: Vector3) {
    const n = this.now(); this.truck.set(n.truck.x, n.truck.y, n.truck.z); this.walkers.light = n.light; this.under = n.under;
    const people: Other[] = this.walkers.out.map((p) => ({ x: p.position.x, z: p.position.z, r: 0.3 }));
    for (const v of n.people) if (!v.indoors && v.position.distanceToSquared(eye) < 9e4) people.push({ x: v.position.x, z: v.position.z, r: 0.35 });
    return { walk: { eye, look: n.look, hour: n.hour, rain: n.rain, truck: this.truck, truckVelocity: n.truck.velocity, you: n.you, under: this.under }, drive: { ...n, eye, people } };
  }

  /** Everyone where they'd be if you'd been here all along. */
  jump(eye: Vector3) { this.was.copy(eye); const s = this.read(eye); this.hour = s.walk.hour; this.walkers.jump(s.walk); this.traffic.jump(s.drive); }

  update(dt: number, eye: Vector3) {
    const s = this.read(eye), late = Math.abs(s.walk.hour - this.hour);
    if (this.was.distanceTo(eye) > 60 || (late > 0.3 && late < 23.7)) { this.jump(eye); return; }
    this.was.copy(eye); this.hour = s.walk.hour;
    this.walkers.update(dt, s.walk);
    this.traffic.update(dt, s.drive);
  }
}
