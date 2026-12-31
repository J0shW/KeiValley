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
    ['Timber, paint, engines, anything heavy. What are you building?', 'Tell me what you want, and I\'ll have it put outside for you.'],
    ['Your grandfather used to get more on that truck than I\'d get on mine. I never worked out how.'],
    ['Lay the timber along the bed, right up against the cab. Otherwise it slides back on the hills.'],
    ['Is it you who\'s mending everything? I\'ve had to order more paint.'],
  ] },
  { shop: 'pit', name: 'Mrs. Iwata', body: 's-kiln', hours: [[6.5, 18.5]], doing: ['idle', 'write', 'drink'], says: [
    ['He digs the clay, and I bake it. Thirty-one years we\'ve worked like that. We have lunch together.', 'It\'s roof tiles, mostly. How many do you need?'],
    ['Don\'t lean on that, the kiln\'s still hot.'],
    ['Half the roofs on the island are mine. I like to go over on the bus and look at them.'],
    ['Lay them flat, and take it slowly over the bumps. They\'ll crack if they knock together.'],
  ] },
  { shop: 'station', name: 'Mrs. Ogawa', body: 's-station', hours: [[7, 19]], doing: ['idle', 'write', 'lookOut'], says: [
    ['Welcome to Nogawa! Are you buying, selling, or stretching your legs?'],
    ['We\'ve got this week\'s rice in. Smell that. It came from just over there.'],
    ['The coaches come at eleven, and by noon I\'ve got nothing left. If you\'ve got fish, I\'ll take all of it.'],
    ['Is the stall at the end yours? People have been asking when you\'ll be back.'],
  ] },
  { shop: 'fishhall', name: 'Shinji', body: 's-fishhall', hours: [[4, 19]], doing: ['idle', 'lookOut', 'write', 'stretch'], says: [
    ['What\'ve you got? Quick, let me see, before the others do!', 'Sorry, I shout. I\'ve been here since three, and it\'s the only way anybody hears you.'],
    ['Fish, rice, greens. Whatever you\'ve got, somebody here wants it.'],
    ['I\'ve been up since three. I go to bed at seven. My wife\'s a nurse, so we meet at breakfast.'],
    ['Lift the gill up. See how red that is? That\'s fresh. That\'s what I\'m looking for.'],
  ] },
  { shop: 'upstore', name: 'Mr. Okuyama', body: 's-upstore', hours: [[7, 19]], doing: ['idle', 'lookOut', 'drink', 'write'], says: [
    ['You\'ve come all the way up here in that? Come in and get warm.'],
    ['We can\'t get fresh fish up here. If you bring me a box, I\'ll pay you well for it.'],
    ['My grandfather opened this shop. I\'ve got his apron, his stove and his name.'],
    ['The stove goes on in October, and it stays on until May. Pull up a chair, everybody does.'],
  ] },
  { shop: 'konbini', name: 'Sota', body: 's-konbini', hours: [[0, 24]], doing: ['idle', 'write', 'lookOut', 'stretch'], says: [
    ['Welcome to Maruhama! Sorry, I say it to everybody. I said it to my mum on the phone.'],
    ['I do the night shift. A deer came in at four this morning. I didn\'t know what to do, so I said welcome.'],
    ['Most people only stay two minutes. You can stay longer. It gets a bit quiet.'],
    ['I was only going to work here for the summer. That was six years ago. I\'m saving up for something, but I haven\'t decided what.'],
  ] },
  { shop: 'petrol', name: 'Mr. Endo', body: 's-petrol', hours: [[6, 21]], doing: ['idle', 'lookOut', 'drink'], says: [
    ['Shall I fill her up? It won\'t take much. She does well on petrol, that model.'],
    ['There\'s a hose round the side. You\'d better use it. That mud\'s from the mountain, and it sets hard.'],
    ['I used to change your grandfather\'s oil. He always paid me in squid. Is he keeping well?'],
    ['People ask me the way, and I tell them the quick road and the nice road. Which do you want?'],
  ] },
  { shop: 'grocer', name: 'Maru', body: 's-grocer', hours: [[7, 19]], doing: ['idle', 'lookOut', 'write'], says: [
    ['We\'re open! I\'m still not used to saying it.', 'I\'ll take any vegetables you\'ve got. People are asking for them all day.'],
    ['My father used to shout the prices in the street. I tried it once, and I went bright red. I\'ve put up a sign instead.'],
    ['People came in on the first day just to look at the lights. Most of them come every day now.'],
    ['Whatever you grow, would you bring it to me first? I\'ll always give you a fair price.'],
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
