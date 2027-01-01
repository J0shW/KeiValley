import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, Vector3, type Scene } from 'three';
import type { Physics } from '../core/Physics';
import type { Spots } from '../interaction/Spots';
import type { CharacterModel } from '../player/CharacterModel';
import { by } from '../world/layout';
import { season } from '../world/Season';
import type { State } from './State';
import { Resident } from './Town';

export type FlavourId = 'strawberry' | 'melon' | 'lemon' | 'blue' | 'isamu';
export interface Flavour { id: FlavourId; name: string; note: string; color: string; tongue: string; after: string }
export const FLAVOURS: Flavour[] = [
  { id: 'strawberry', name: 'Strawberry', note: 'Strawberry. The one most people have first.', color: '#e2475a', tongue: 'red', after: 'Very sweet, and very pink. The syrup collects at the bottom.' },
  { id: 'melon', name: 'Melon', note: 'Melon. It\'s bright green.', color: '#5fc060', tongue: 'green', after: 'It doesn\'t taste much like melon. You\'d have it again.' },
  { id: 'lemon', name: 'Lemon', note: 'Lemon, and she doesn\'t put much sugar in it.', color: '#f3cf45', tongue: 'yellow', after: 'It\'s so sour that your eyes water. It\'s good on a hot day.' },
  { id: 'blue', name: 'Blue Hawaii', note: 'Blue. It\'s just called blue. Natsue doesn\'t know what\'s in it.', color: '#4aa3e0', tongue: 'blue', after: 'It tastes blue.' },
];
/** For anybody who has been through all the others. */
export const ISAMU: Flavour = { id: 'isamu', name: 'The Isamu', note: 'All four at once. Your grandfather has had this every summer since 1968.', color: '#b05a9a', tongue: 'purple', after: 'It\'s far too much, and it\'s mostly syrup. You finish it.' };
export const PRICE = 300;
/** What people say when they see your tongue. */
const REMARKS = ['Your tongue is {c}!', 'Have you been having shaved ice? It\'s all round your mouth. {C}!', 'Stick your tongue out. {C}! I knew it!', 'You\'ve been to Hino Beach, haven\'t you? I can tell. {C}.'];

const OPEN = 9.5, SHUT = 17.5, SEAT = 0.42;
/** Mouthfuls, and seconds for each: how often a spoon goes up. */
const BITES = 6, EACH = (Math.PI * 2) / 0.9;
const at = (x: number, z: number, yaw = 0) => by('beachstop', x, z, yaw);
/** Where you sit, looking out to sea, and where you find yourself on getting up. */
const PLACE = at(-1.05, -5.2, Math.PI), UP = at(-1.05, -6.1, Math.PI), COUNTER = at(-5.32, 3.08);

/** The hut on Hino Beach, once somebody has mended it. Every summer day, until the sun gets low. */
export class IceStand {
  private group = new Group();
  private folk: Resident[];
  private bowl: { group: Group; ice: Mesh } | null = null;
  private t = 0;
  private having: Flavour | null = null;
  private noticed = new Set<string>();
  onTalk: (r: Resident, lines: string[]) => void = () => {};
  /** Up to the counter. */
  onLook: () => void = () => {};
  /** The sign, when there's nobody there. */
  onSign: () => void = () => {};
  /** Sat down with it, and got up again. `done` if there's none left. */
  onSit: (seat: { x: number; y: number; z: number; yaw: number }) => void = () => {};
  onUp: (to: Vector3, yaw: number, f: Flavour, done: boolean) => void = () => {};

  constructor(private state: State, physics: Physics, scene: Scene, spots: Spots, private ground: (x: number, z: number) => number, private hour: () => number, private mended: () => boolean, private shut: () => boolean) {
    scene.add(this.group);
    const hours: [number, number][] = [[OPEN, SHUT]];
    this.folk = [
      new Resident({ body: 'p-gran', name: 'Natsue', at: at(-5.6, 1.35, 0.15), hours, doing: ['idle', 'lookOut', 'stretch'], says: [[]] }, physics, this.group),
      new Resident({ body: 'p-student', name: 'A student', at: at(-0.2, -5.2, Math.PI), hours: [[13, 16.5]], doing: ['sit'], says: [[]] }, physics, this.group),
      new Resident({ body: 'p-child', name: 'A small customer', at: at(-3.4, 3.7, -2.2), hours: [[10.5, 12.5], [15, 17]], doing: ['cheer', 'idle', 'lookOut'], says: [
        ['I had blue. LOOK.', 'You have to look at my tongue! It\'s gone blue! Look!'],
        ['It was shut for ages. Mum said it was never going to open.', 'Then a truck came.'],
        ['If you eat it fast, your head hurts, and if you eat it slowly, it melts.', 'I\'m still choosing.'],
      ] }, physics, this.group),
    ];
    const [, , child] = this.folk;
    spots.add({ ...COUNTER, r: 1.7, prompt: () => (!this.mended() ? null : this.open ? 'Look at the shaved ice' : 'Read the sign'), use: () => (this.open ? this.onLook() : this.onSign()) });
    spots.add({ x: child.who.at.x, z: child.who.at.z, r: 1.5, prompt: () => (child.indoors ? null : 'Talk to the small customer'), use: () => this.onTalk(child, child.who.says[state.s.day % child.who.says.length]) });
  }

  get natsue() { return this.folk[0]; }
  get trading() { return this.mended() && season.is('summer') && !this.shut(); }
  get open() { const h = this.hour(); return this.trading && h >= OPEN && h < SHUT; }
  get log() { return (this.state.s.shaved ??= { tried: [], day: 0, tongue: '', treat: 0 }); }
  get flavours() { return FLAVOURS.every((f) => this.log.tried.includes(f.id)) ? [...FLAVOURS, ISAMU] : FLAVOURS; }
  /** You brought the ice, so today it's on her. */
  get treat() { return this.log.treat === this.state.s.day; }
  thank() { this.log.treat = this.state.s.day; }
  get eating() { return !!this.having; }

  /** Take it round the back, and sit down with it. */
  have(f: Flavour, you: CharacterModel) {
    this.having = f; this.t = 0;
    this.bowl = bowl(f); you.hold(this.bowl.group);
    this.onSit({ x: PLACE.x, y: this.ground(PLACE.x, PLACE.z) + SEAT + 0.05 - 0.515, z: PLACE.z, yaw: PLACE.yaw });
  }
  /** Up you get, finished or not. */
  rise(you: CharacterModel) {
    const f = this.having; if (!f) return;
    const done = this.t >= BITES * EACH;
    this.having = null; you.hold(null);
    this.bowl?.group.traverse((o) => { const m = o as Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as MeshStandardMaterial).dispose(); } }); this.bowl = null;
    if (this.t > EACH) { const { log } = this; if (log.day !== this.state.s.day || log.tongue !== f.tongue) this.noticed.clear(); log.day = this.state.s.day; log.tongue = f.tongue; }
    if (done && !this.log.tried.includes(f.id)) this.log.tried.push(f.id);
    this.onUp(new Vector3(UP.x, this.ground(UP.x, UP.z), UP.z), UP.yaw, f, done);
  }
  /** The game has been started again, or taken back to a save. */
  forget(you: CharacterModel) { if (this.having) { this.having = null; this.bowl = null; you.hold(null); } this.noticed.clear(); }

  /** Something for this person to say about your tongue, the first time they see it. */
  remark(who: string) {
    const { day, tongue } = this.log;
    if (!tongue || day !== this.state.s.day || this.noticed.has(who) || this.noticed.size >= REMARKS.length) return null;
    this.noticed.add(who);
    return REMARKS[this.noticed.size - 1].replace('{c}', tongue).replace('{C}', tongue[0].toUpperCase() + tongue.slice(1));
  }

  update(dt: number, eye: Vector3, rain: number, you: CharacterModel) {
    for (const r of this.folk) r.update(dt, eye, this.hour(), this.trading && (r === this.natsue || rain < 0.15), 0, this.ground);
    if (!this.having) return;
    this.t += dt;
    you.update(dt, { speed: 0, grounded: true, rising: 0, carrying: false, seated: false, perched: true, steer: 0, doing: 'drink' });
    const left = 1 - Math.min(1, this.t / (BITES * EACH)), k = 0.25 + 0.75 * Math.sqrt(left);
    this.bowl!.ice.scale.set(0.55 + 0.45 * k, k, 0.55 + 0.45 * k); this.bowl!.ice.visible = left > 0;
    if (!left) this.rise(you);
  }
}

/** A glass dish on a stem, with a hill of ice in it and the colour running down. */
function bowl(f: Flavour) {
  const group = new Group(), glass = new MeshStandardMaterial({ color: '#dcebea', roughness: 0.12, transparent: true, opacity: 0.6 }), add = (parent: Group | Mesh, g: Mesh) => { g.castShadow = true; parent.add(g); return g; };
  add(group, new Mesh(new CylinderGeometry(0.055, 0.03, 0.045, 20), glass)); add(group, new Mesh(new CylinderGeometry(0.008, 0.032, 0.03, 16).translate(0, -0.037, 0), glass.clone()));
  const hill = (r: number, h: number, y: number, color: string) => new Mesh(new SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h / r, 1).translate(0, y, 0), new MeshStandardMaterial({ color, roughness: 0.55 }));
  const ice = add(group, hill(0.052, 0.078, 0, '#f3f8f9')); ice.position.y = 0.02;
  if (f.id === 'isamu') FLAVOURS.forEach((q, i) => { const a = (i / 4) * Math.PI * 2, m = add(ice, new Mesh(new SphereGeometry(0.03, 12, 8).scale(1, 1.25, 1).translate(Math.cos(a) * 0.022, 0.044, Math.sin(a) * 0.022), new MeshStandardMaterial({ color: q.color, roughness: 0.4 }))); m.castShadow = false; });
  else add(ice, hill(0.046, 0.062, 0.02, f.color));
  add(group, new Mesh(new CylinderGeometry(0.0035, 0.0035, 0.12, 6).rotateZ(-0.6).translate(0.045, 0.06, 0.01), new MeshStandardMaterial({ color: '#e8654f', roughness: 0.6 })));
  // Held level, and only tipped a little: it's eaten, not drunk
  group.position.set(0.034, -0.1, 0.04); group.userData.level = true; group.userData.tip = 0.3; group.userData.lip = new Vector3(0, 0.035, -0.052);
  return { group, ice };
}
