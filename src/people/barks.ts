import type { VillagerId } from './cast';
import type { Bark } from './Villager';

/** Things people say in passing. `{hello}` ones depend on how well they know you. */
const HELLO = [
  ['Morning!', 'Hello there.', 'Oh, it is Isamu\'s grandson.', 'Good day.', 'From the CITY, they say.', 'Are those shoes for outdoors?', 'Settling in?'],
  ['Hello again!', 'There you are.', 'Nice to see you.', 'Busy day?'],
  ['I was just talking about you!', 'You look well.', 'Stop and sit sometime.', 'There is my favourite driver.'],
];
const HORN = ['Yes, yes, I heard you!', 'Beep yourself!', 'Lovely. Do it again.', 'We know. It is the only one.'];
const JUMP = ['Whoa!', 'Mind my toes!', 'The ROAD is over THERE!', 'Isamu never does that. Often.', 'This is not the city!'];
const CHAT = ['...and then the cat got in.', 'You are joking.', 'He said that? Out loud?', 'It will rain by Friday.', 'I told her, use less salt.', 'No, the other Tanaka.', 'Have you tried turning it off?', 'Well, that is the bridge for you.', 'Mm. Mm-hm. Mm.', 'So who has the ladder now?', 'They were SO cheap.', 'I heard the truck go by at six.', 'He asked me where the escalator was.', 'Isamu sent a card. He has blisters.', 'White shoes. On THAT road.'];
const OWN: Partial<Record<VillagerId, Partial<Record<Bark, string[]>>>> = {
  kanbe: { hello: ['...Hm.', '...Morning.', '...Truck.'], horn: ['...Loud.'], jump: ['...Close.'], chat: ['...Mm.', '...Tree.', '...Yes.'] },
  kenta: { hello: ['TRUCK!', 'Hi hi hi!', 'Are you going fast today?'], horn: ['AGAIN! DO IT AGAIN!', 'BAAARP!'], jump: ['That was AMAZING.'], chat: ['Guess what. GUESS.', 'It was as big as the SCHOOL.'] },
  genzo: { hello: ['Hm. You.', 'Still floating, then.'], horn: ['You will scare the fish!'], jump: ['Oi! OI!'] },
  hoshino: { hello: ['Ah! Daylight. And you.', 'Good evening! Is it?'], horn: ['Fascinating. B flat.'] },
  haru: { hello: ['Have you eaten?', 'Hello, dear.', 'Stand up straight, dear.'], jump: ['I am eighty-one!'] },
  setsu: { hello: ['Welcome.', 'The bath is hot.'] },
};
export function bark(id: VillagerId, what: Bark, tier: number, n: number) {
  const own = OWN[id]?.[what], list = own ?? (what === 'hello' ? HELLO[Math.min(2, tier)] : { horn: HORN, jump: JUMP, chat: CHAT }[what]);
  return list[n % list.length];
}
