import { Group, type Scene, type Vector3 } from 'three';
import type { Physics } from '../core/Physics';
import type { VillagerId } from '../people/cast';
import { BEHIND, COUNTERS } from '../world/counters';
import { by, type SiteId } from '../world/layout';
import type { Neighbour } from './growth';
import type { PlaceId } from './places';
import type { Spots } from '../interaction/Spots';
import { Resident } from './Town';

type Shop = SiteId & PlaceId;
interface Staff extends Omit<Neighbour, 'at'> { shop: Shop }

/** Shopkeepers who are only ever that: everyone else with a counter has a whole life besides. */
const STAFF: Staff[] = [
  { shop: 'depot', name: 'Mr. Hamada', body: 's-depot', hours: [[6.5, 19]], doing: ['sit'], up: 0.2, says: [
    ['Timber and paint. If it holds a house up, or cheers it up, I have it.', 'Tell me what you want and I will set it down outside.'],
    ['That is a small truck. No offence. I have seen what you fit on it.'],
    ['Lay the timber along the bed. I say it to everybody. One in three listens.'],
    ['Somebody is mending things all over the coast. My shelves have noticed.'],
  ] },
  { shop: 'pit', name: 'Mrs. Iwata', body: 's-kiln', hours: [[6.5, 18.5]], doing: ['idle', 'write', 'drink'], says: [
    ['He digs it and I bake it. Thirty-one years. He has never once asked what I do with it.', 'Roof tiles, mostly. Tell me how many.'],
    ['Mind the kiln. It is hotter than it looks, and it looks hot.'],
    ['Half the roofs on the island came out of that kiln. The straight ones.'],
    ['Lay them flat and drive like there is an egg on the seat. I put one there once, for a boy who did not listen.'],
  ] },
  { shop: 'station', name: 'Mrs. Ogawa', body: 's-station', hours: [[7, 19]], doing: ['idle', 'write', 'lookOut'], says: [
    ['Welcome to Nogawa. Buying, selling, or only stretching your legs?'],
    ['The rice is new this week. Smell the sack. Go on, everybody does.'],
    ['Coaches at eleven, and nothing left by noon. Bring me fish and I will kiss that truck.'],
    ['You have the stall at the end, have you not? People ask when you will be back.'],
  ] },
  { shop: 'fishhall', name: 'Shinji', body: 's-fishhall', hours: [[4, 19]], doing: ['idle', 'lookOut', 'write', 'stretch'], says: [
    ['What have you got, what have you got? Quick, before somebody better comes along!', 'That is how we say good morning here.'],
    ['Fish, rice, greens. Hamasaki eats four times a day.'],
    ['I have been up since three. It shows on some people. On me it is charm.'],
    ['If it is fresh I will know. If it is not, I will know that first.'],
  ] },
  { shop: 'upstore', name: 'Mr. Okuyama', body: 's-upstore', hours: [[7, 19]], doing: ['idle', 'lookOut', 'drink', 'write'], says: [
    ['You drove up here? On purpose? ...Sit down. No, buy something, and then sit down.'],
    ['Nothing swims this high up. A box of fish goes for silly money, and I am the one who is silly.'],
    ['My grandfather opened this shop. He was also called Mr. Okuyama. It saved on the sign.'],
    ['The stove goes on in October and off in May. In between I open the door.'],
  ] },
  { shop: 'konbini', name: 'Sota', body: 's-konbini', hours: [[0, 24]], doing: ['idle', 'write', 'lookOut', 'stretch'], says: [
    ['Welcome to Maruhama! Sorry. It comes out by itself now.'],
    ['Open all night, every night. A deer came in at four this morning and looked at the magazines.'],
    ['People stop here, and they get back in, and they go somewhere else. I like to guess where.'],
    ['I am only doing this until I decide what to do. It has been six years. The lights are very nice, though.'],
  ] },
  { shop: 'petrol', name: 'Mr. Endo', body: 's-petrol', hours: [[6, 21]], doing: ['idle', 'lookOut', 'drink'], says: [
    ['Fill her up? She takes about a teacup, that one. I can see it from here.'],
    ['There is a hose round the side, if you have been up the mountain. You have been up the mountain.'],
    ['I used to do your grandfather\'s oil. He brought me a squid every time. I am not saying anything.'],
    ['Everybody asks me the way to somewhere. Nobody asks if it is worth going. It is, mostly.'],
  ] },
  { shop: 'grocer', name: 'Maru', body: 's-grocer', hours: [[7, 19]], doing: ['idle', 'lookOut', 'write'], says: [
    ['Open again! I still turn round when somebody says it.', 'Anything green, I will take it off your hands.'],
    ['My father shouted the prices. I tried it. A dog barked and I apologised.'],
    ['People came in only to look at the lights. Then they bought a cabbage. That is how it starts.'],
    ['Whatever you grow, bring it here before anybody else. I will be fair. I will also be quick.'],
  ] },
];
/** Neighbours with a counter of their own. They're served by talking to them, so this is only for when they're out. */
const KEPT: Partial<Record<Shop, VillagerId>> = { shop: 'hayashi', market: 'genzo', farm: 'tomoe', teahouse: 'kiyo', sawmill: 'kanbe', boatyard: 'nagi' };

/** Somebody to talk to at the front of every shop, and a bell for when there isn't. */
export class Counters {
  private group = new Group();
  readonly folk: { r: Resident; shop: Shop }[];
  onTalk: (r: Resident, lines: string[], shop: PlaceId) => void = () => {};
  /** Nobody there, but the bell works. */
  onBell: (shop: PlaceId) => void = () => {};

  constructor(physics: Physics, scene: Scene, spots: Spots, private ground: (x: number, z: number) => number, private hour: () => number, day: () => number, private open: (shop: PlaceId) => boolean, serving: (who: VillagerId) => boolean) {
    scene.add(this.group);
    this.folk = STAFF.map((s) => {
      const c = COUNTERS[s.shop]!, r = new Resident({ ...s, at: by(s.shop, c.x - Math.sin(c.yaw) * BEHIND, c.z - Math.cos(c.yaw) * BEHIND, c.yaw) }, physics, this.group);
      const at = by(s.shop, c.x, c.z);
      spots.add({ x: at.x, z: at.z, r: 2.3, prompt: () => (!this.open(s.shop) ? null : r.indoors ? 'Ring the bell on the counter' : `Talk to ${s.name}`), use: () => (r.indoors ? this.onBell(s.shop) : this.onTalk(r, s.says[day() % s.says.length], s.shop)) });
      return { r, shop: s.shop };
    });
    for (const [shop, who] of Object.entries(KEPT) as [Shop, VillagerId][]) {
      const c = COUNTERS[shop]!, at = by(shop, c.x, c.z);
      spots.add({ x: at.x, z: at.z, r: 1.9, prompt: () => (serving(who) ? null : 'Ring the bell on the counter'), use: () => this.onBell(shop) });
    }
  }
  /** Who keeps this shop, if that's all they do. */
  at(shop: PlaceId) { return this.folk.find((f) => f.shop === shop)?.r.who; }
  /** There's a roof, an awning or a wall round every one of them, so the rain is no business of theirs. */
  update(dt: number, eye: Vector3) { for (const { r, shop } of this.folk) r.update(dt, eye, this.hour(), this.open(shop), 0, this.ground); }
}
