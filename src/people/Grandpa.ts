import { ConeGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, Vector3, type Scene } from 'three';
import { CharacterModel } from '../player/CharacterModel';
import { SITTING } from '../player/rig';
import type { Truck } from '../vehicle/Truck';
import { TRUCK } from '../vehicle/TruckModel';
import { by } from '../world/layout';
import { GRANDPA } from './cast';
import type { Speaker } from './Bubbles';

/** Where he's got to: still walking, waiting for a boat, in your passenger seat, or home. */
export type Whereabouts = 'away' | 'landing' | 'riding' | 'home';

/** Things he says about your driving, and what sets him off. */
const REMARKS = {
  knock: ['That was the wall. The wall was there first.', 'She felt that. So did I.', 'Eleven hundred kilometres on foot, and I was not hit once.'],
  fast: ['Is there a fire? Then why are we going like this?', 'The sea will still be there. It is very reliable.', 'I can hear the tyres. You should not be able to HEAR the tyres.'],
  slow: ['I walked faster than this. With a stick.', 'There was a snail at Temple 40. You would have liked each other.'],
  brake: ['My hat! Mind my hat.', 'Gently. There might be eggs. There are not, but there might be.'],
  rough: ['That is grass. The road is the grey part.', 'I took this short cut once. In 1987. Once.'],
  reverse: ['Use the mirrors. I did not polish them for the scenery.', 'Left hand down. The OTHER left.'],
  horn: ['Let me do it. Go on. Ha!', 'That is the first thing I have missed out loud.'],
  hill: ['Second. SECOND. ...There she is.', 'She will do it. She always complains, and she always does it.'],
  quiet: ['You clean the windscreen. I never cleaned the windscreen.', 'Who put it on THAT station? ...Leave it. It is all right.', 'She pulls to the left a little. ...You have noticed. Good.', 'You wave at people. Nobody taught you that.', 'I used to sit on that side. It looks different from here.', 'You know, I could not have told you which day it is. It has been marvellous.'],
};
type Cause = keyof typeof REMARKS;

/** What he has to say of an evening, once he's home. */
const AT_HOME = [
  ['Have you got a load on? No? Then sit down a minute.', 'I have been looking at this harbour for eighty-three years. They keep moving it when I am not watching.'],
  ['I had a look under the bonnet while you were asleep. I did not touch anything. I touched one thing.'],
  ['Eighty-eight temples, and do you know what I thought about? That third stair. I must see to that third stair.'],
  ['Genzo came by. We sat here for an hour. He said "hm" twice. It was the best conversation I have had in years.'],
  ['The doctor says no driving. He did not say anything about telling somebody else how to drive.'],
  ['People keep thanking me for things you did. I have decided to let them.'],
  ['Go on, go on. The board will be full. It is always full. That is the good part.'],
];
/** Sitting side by side on the way across. */
export const ON_THE_WATER = [
  'There she goes. Listen to that. I used to sit just here, with the truck behind me and forty watermelons on it.',
  'The county had come to count us. So I drove on at Minato and off at Kitaura, and on again at Kitaura and off at Minato, for three days. Same watermelons.',
  'They wrote down two hundred and sixteen crossings. "A vital link," they called it. Haru laughed so much that she had to lie down.',
  'I thought the bridge had finished all that. ...And here you are. Did you know what you were doing?',
  'No. No, I never did either.',
];

export class Grandpa implements Speaker {
  readonly model = new CharacterModel('grandpa', GRANDPA);
  readonly position = new Vector3();
  readonly tall = 1.72 * GRANDPA.height!;
  indoors = false;
  talking = false;
  whereabouts: Whereabouts = 'away';
  onSay: (text: string) => void = () => {};
  private hat = hat();
  private stick = stick();
  private wait = 7;
  private said = new Map<Cause, number>();
  private quiet = 0;
  private fast = 0;
  private was = 0;
  /** Home: on the step of the veranda, looking at the harbour. */
  readonly step = { ...by('home', SEAT.x, SEAT.z), y: 0 };

  constructor(scene: Scene, private ground: (x: number, z: number) => number) {
    this.model.lead = true;
    this.model.wear(this.hat);
    scene.add(this.model.group);
    this.model.group.visible = false;
  }

  /** `at` is where he stands at the landing, and `bench` puts him down beside you on the boat. */
  update(dt: number, s: { eye: Vector3; hour: number; landing: { x: number; z: number; yaw: number }; truck: Truck; driving: boolean; horn: boolean; bench: ((who: Group) => void) | null }) {
    const g = this.model.group, { truck } = s;
    this.indoors = this.whereabouts === 'away' || (this.whereabouts === 'home' && (s.hour < 6 || s.hour > 21));
    g.visible = !this.indoors;
    if (this.indoors) return;
    const seated = this.whereabouts !== 'landing';
    this.hat.visible = this.whereabouts !== 'riding' || !!s.bench;
    this.model.hold(this.whereabouts === 'landing' ? this.stick : null);
    if (this.whereabouts === 'landing') { const { x, z, yaw } = s.landing; g.position.set(x, this.ground(x, z), z); g.rotation.set(0, yaw, 0); }
    else if (this.whereabouts === 'home') { this.step.y = this.ground(this.step.x, this.step.z); g.position.set(this.step.x, this.step.y + SEAT.y + 0.09 - SITTING, this.step.z); g.rotation.set(0, this.step.yaw, 0); }
    else if (s.bench) s.bench(g);
    else {
      const t = truck.model.group, seat = new Vector3(-TRUCK.seat.x, TRUCK.seat.y + 0.1 - SITTING, TRUCK.seat.z - 0.06);
      g.position.copy(seat.applyQuaternion(t.quaternion)).add(t.position); g.quaternion.copy(t.quaternion);
    }
    this.position.copy(g.position); if (seated) this.position.y -= 0.32;
    const away = this.position.distanceTo(s.eye);
    if (away > 240) { g.visible = false; return; }
    void this.model.sketch(); if (away < 24 && !this.model.finished) void this.model.refine();
    this.model.detail(away);
    this.model.update(dt, { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, steer: 0, talking: this.talking ? 1 : 0, doing: this.whereabouts === 'landing' ? 'idle' : 'sit' });
    if (this.whereabouts === 'riding' && s.driving && !s.bench) this.ride(dt, truck, s.horn);
  }

  /** He was going to keep quiet. */
  private ride(dt: number, truck: Truck, horn: boolean) {
    const v = truck.speed, fall = (this.was - v) / Math.max(dt, 1e-3), up = new Vector3(0, 0, 1).applyQuaternion(truck.model.group.quaternion).y;
    this.was = v; this.wait -= dt; this.quiet += dt; this.fast = v > 14.6 ? this.fast + dt : 0;
    const cause: Cause | null = truck.impact > 2.2 ? 'knock' : horn ? 'horn' : v < -1.2 ? 'reverse' : fall > 9 && v > 1 ? 'brake' : this.fast > 5 ? 'fast' : v > 3 && truck.wheels.every((w) => w.grounded && w.surface === 'grass') ? 'rough' : up > 0.09 && v > 3 && v < 9 ? 'hill' : v > 1 && v < 4 && this.quiet > 14 ? 'slow' : this.quiet > 22 && v > 4 ? 'quiet' : null;
    if (!cause || this.wait > (cause === 'knock' ? 4 : 0)) return;
    const n = this.said.get(cause) ?? 0, list = REMARKS[cause];
    if (n >= list.length && cause !== 'knock') { if (cause === 'quiet') this.quiet = 0; return; } // he has made that point
    this.said.set(cause, n + 1); this.wait = 9; this.quiet = 0; this.fast = 0;
    this.onSay(list[n % list.length]);
  }
  /** One of the things he says at home. */
  chat(day: number) { return AT_HOME[day % AT_HOME.length]; }
}
/** On the edge of the veranda at home, in the yard's own directions. */
const SEAT = { x: -4.1, y: 0.45, z: 0.92 };

/** A pilgrim's hat, woven out of sedge. */
function hat() {
  const g = new Group(), straw = new MeshStandardMaterial({ color: '#dcc793', roughness: 0.95 }), cord = new MeshStandardMaterial({ color: '#7d5a94', roughness: 0.9 });
  const add = (o: Mesh, y: number) => { o.position.y = y; o.castShadow = true; g.add(o); };
  add(new Mesh(new ConeGeometry(0.265, 0.15, 26, 3, true), Object.assign(straw, { side: 2 })), 0.075);
  for (const [r, y] of [[0.262, 0.003], [0.175, 0.052], [0.09, 0.1]] as const) add(new Mesh(new CylinderGeometry(r, r + 0.008, 0.007, 26, 1, true), Object.assign(straw)), y);
  add(new Mesh(new CylinderGeometry(0.115, 0.125, 0.012, 20, 1, true), cord), 0.09);
  g.position.set(0, 0.172, 0.005); g.rotation.x = -0.06;
  return g;
}
/** His stick, held upright with the end on the ground. */
function stick() {
  const g = new Group(), wood = new MeshStandardMaterial({ color: '#b08a58', roughness: 0.7 }), wrap = new MeshStandardMaterial({ color: '#b8402f', roughness: 0.8 });
  for (const [r, l, y, m] of [[0.014, 1.22, -0.17, wood], [0.019, 0.2, 0.33, wrap]] as const) { const o = new Mesh(new CylinderGeometry(r, r, l, 9), m); o.position.y = y; o.castShadow = true; g.add(o); }
  g.position.set(0, -0.07, 0.03); g.userData.level = true;
  return g;
}
