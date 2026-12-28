import { Mesh, MeshStandardMaterial, SphereGeometry, Vector3, type Scene } from 'three';
import type { Spots } from '../interaction/Spots';
import { Beast } from '../world/Beast';
import { by } from '../world/layout';
import { GOODS, type GoodId } from './goods';
import type { State } from './State';

/** What foxes like, best first. */
const TREATS: GoodId[] = ['sardine', 'mackerel', 'trout', 'squid', 'seabream', 'persimmon', 'loquat', 'mushroom', 'chestnut', 'carrot'];
/** How near you can stand, once it has eaten here this many times. */
const ROOM = [9, 7.2, 5.6, 4.2, 3, 2];
export const FRIEND = ROOM.length - 1;
/** Left on the stone afterwards, in this order, and then whatever it can find. */
type Gift = { good: GoodId; n: number } | { money: number } | { charm: true };
const GIFTS: Gift[] = [{ good: 'chestnut', n: 3 }, { good: 'mushroom', n: 3 }, { money: 500 }, { good: 'herb', n: 4 }, { charm: true }];
const LATER: Gift[] = [{ good: 'mushroom', n: 2 }, { good: 'chestnut', n: 3 }, { good: 'persimmon', n: 2 }, { good: 'flower', n: 3 }];
const NOTES = ['It ate with one ear on you the whole time.', 'It took a step nearer before it ate. Then it pretended that it had not.', 'It sat down afterwards, and washed one paw. It seems you are allowed to watch.', 'It yawned. You have seen all of its teeth now, and it does not mind.', 'It looked at the gates, and at your hands, for quite a long time.'];

export const STONE = { x: 3.7, z: -1.4 };
const at = (x: number, z: number) => by('foxshrine', x, z);
const WOODS = at(10, -14), EDGE = at(7.6, -7), DISH = at(STONE.x + 0.1, STONE.z - 0.62), SEAT = at(STONE.x + 1.1, STONE.z - 1.5), TABLE = at(STONE.x, STONE.z);

type Doing = 'away' | 'coming' | 'watching' | 'toFood' | 'eating' | 'after' | 'leaving' | 'fleeing';
export interface Visitor { dt: number; hour: number; you: Vector3; pace: number; truck: Vector3; truckSpeed: number; horn: boolean; driving: boolean; calm: boolean }

/** The fox on the pass. It comes at dusk if there's a reason to, and gets used to you slowly. */
export class Fox {
  private beast: Beast | null = null;
  private doing: Doing = 'away';
  private t = 0; private shy = 0;
  private morsel: Mesh;
  onTake: (gift: Gift, text: string) => void = () => {};
  onEat: (line: string, times: number) => void = () => {};
  onLeave: (good: GoodId) => void = () => {};
  onLook: () => void = () => {};
  onYip: () => void = () => {};

  constructor(private state: State, private scene: Scene, spots: Spots, private ground: (x: number, z: number) => number, private mended: () => boolean) {
    this.morsel = new Mesh(new SphereGeometry(0.075, 12, 8).scale(1, 0.45, 1.5), new MeshStandardMaterial({ roughness: 0.6 })); this.morsel.visible = false; this.morsel.castShadow = true; scene.add(this.morsel);
    spots.add({ ...TABLE, r: 2.1, prompt: () => (this.mended() ? this.ask() : null), use: () => this.use() });
  }

  get log() { return (this.state.s.fox ??= { times: 0, day: 0 }); }
  /** Food it would like, that you happen to have. */
  private get treat() { return TREATS.find((g) => this.state.has(g)); }
  private get gift(): Gift | null { const l = this.log; if (!l.owes || this.state.s.day <= l.day) return null; return l.times <= GIFTS.length ? GIFTS[l.times - 1] : LATER[l.times % LATER.length]; }
  private ask() {
    if (this.gift) return 'Look at what has been left here';
    if (this.log.out) return null;
    if (this.log.day === this.state.s.day) return null;
    const { treat } = this;
    return treat ? `Leave a ${GOODS[treat].name} on the stone` : 'Look at the flat stone';
  }
  private use() {
    const { gift, treat, log } = this;
    if (gift) {
      log.owes = false;
      this.onTake(gift, 'charm' in gift ? 'A small red bell on a string, very old, with toothmarks. It would look right hanging in the truck.' : 'money' in gift ? 'A coin, licked clean. You would rather not know where it was.' : `${gift.n} ${GOODS[gift.good].many}, in a neat row. Nobody is about.`);
    } else if (treat) { this.state.take(treat, 1); log.out = treat; this.shy = Math.min(this.shy, 3); this.onLeave(treat); }
    else this.onLook();
  }

  /** Put away: for a new game, or when the hours jump. */
  forget() { this.doing = 'away'; this.t = 0; this.shy = 0; if (this.beast) this.beast.group.visible = false; }
  get about() { return this.doing !== 'away'; }
  get pos() { return this.beast?.at; }

  update(v: Visitor) {
    const { dt, you } = v, near = Math.hypot(you.x - TABLE.x, you.z - TABLE.z), { log } = this;
    this.morsel.visible = !!log.out && near < 80;
    if (this.morsel.visible) { this.morsel.position.set(TABLE.x, this.ground(TABLE.x, TABLE.z) + 0.29, TABLE.z); (this.morsel.material as MeshStandardMaterial).color.set(GOODS[log.out!].color); }
    const hours = v.hour >= 16.5 || v.hour < 7, welcome = this.mended() && hours && v.calm && near < 75;
    this.shy -= dt;
    if (this.doing === 'away') {
      if (!welcome || this.shy > 0 || (!log.out && log.times < 1)) return;
      const b = (this.beast ??= new Beast('fox', this.scene));
      b.place(WOODS.x, this.ground(WOODS.x, WOODS.z), WOODS.z, 0); b.mood = 'idle'; this.doing = 'coming'; this.t = 0;
    }
    const b = this.beast!, gap = v.driving ? Math.min(99, Math.hypot(v.truck.x - b.at.x, v.truck.z - b.at.z)) : Math.hypot(you.x - b.at.x, you.z - b.at.z), room = ROOM[Math.min(log.times, FRIEND)];
    const facing = Math.atan2(you.x - b.at.x, you.z - b.at.z), glance = Math.atan2(Math.sin(facing - b.yaw), Math.cos(facing - b.yaw));
    this.t += dt; b.gaze = 0;
    // Running, honking and driving up to it are all bad manners
    const rude = (!v.driving && v.pace > 3.4 && gap < room + 4) || (v.horn && gap < 45) || (v.driving && Math.abs(v.truckSpeed) > 1.5 && gap < 11) || gap < room * 0.62;
    if (rude && this.doing !== 'fleeing' && this.doing !== 'leaving') { this.doing = 'fleeing'; this.onYip(); }
    const off = (to: { x: number; z: number }, pace: number) => b.go(to.x, to.z, pace, dt, this.ground);
    switch (this.doing) {
      case 'coming': b.mood = 'idle'; if (off(EDGE, 1.15)) this.next('watching'); break;
      case 'watching':
        b.rest(dt); b.turn(facing, dt); b.mood = this.t < 1.2 ? 'alert' : 'sit'; b.gaze = glance;
        if (!welcome && this.t > 3) this.next('leaving');
        else if (this.t > 2.5 && log.out && near > room) this.next('toFood');
        else if (this.t > 5 && !log.out && log.times >= FRIEND && gap > 2.6 && gap < 14 && v.pace < 0.5 && !v.driving) this.next('after');
        else if (!log.out && this.t > 70) this.next('leaving');
        break;
      case 'toFood': b.mood = 'idle'; if (!log.out || near < room * 0.8) this.next('watching'); else if (off(DISH, 0.75)) this.next('eating'); break;
      case 'eating':
        b.rest(dt); b.turn(Math.atan2(TABLE.x - b.at.x, TABLE.z - b.at.z), dt); b.mood = this.t % 3.4 > 2.5 ? 'alert' : 'root'; if (b.mood === 'alert') b.gaze = glance;
        if (this.t > 7.5) { log.out = undefined; log.owes = true; log.day = this.state.s.day; log.times++; this.onEat(NOTES[Math.min(log.times, NOTES.length) - 1], log.times); this.next('after'); }
        break;
      case 'after': { // Good friends get company
        const dear = log.times >= FRIEND, to = dear && !v.driving && gap < 14 ? { x: you.x + Math.sin(facing + Math.PI) * 1.5, z: you.z + Math.cos(facing + Math.PI) * 1.5 } : SEAT;
        const there = this.t > 1 && (dear ? gap < 2.1 || off(to, 0.8) : off(to, 0.8));
        b.mood = 'idle'; if (there) { b.rest(dt); b.turn(facing, dt, 2); b.mood = 'sit'; b.gaze = glance; }
        if (this.t > (dear ? 60 : 16) || !v.calm) this.next('leaving');
        break;
      }
      case 'leaving': b.mood = 'idle'; if (off(WOODS, 1.4)) { this.shy = 50; this.gone(); } break;
      case 'fleeing': b.mood = 'idle'; if (off(WOODS, 4.6)) { this.shy = 22; this.gone(); } break;
    }
    if (near > 95) this.gone();
    b.update(dt);
  }
  private next(d: Doing) { this.doing = d; this.t = 0; }
  private gone() { this.doing = 'away'; this.beast!.group.visible = false; }
}
