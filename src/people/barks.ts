import type { VillagerId } from './cast';
import type { Bark } from './Villager';

/** Things people say in passing. `{hello}` ones depend on how well they know you. */
const HELLO = [
  ['Morning!', 'Hello there.', 'Oh, you\'re Isamu\'s grandson.', 'Good day.', 'How are you finding it here?', 'Did you come from the city?', 'Settling in?'],
  ['Hello again!', 'There you are.', 'Nice to see you.', 'Busy day?'],
  ['I was just talking about you!', 'You look well.', 'Stop and sit sometime.', 'Good to see you.'],
];
const HORN = ['Yes, I heard you!', 'Hello!', 'Go on, there\'s room.', 'That made me jump!'];
const JUMP = ['Whoa!', 'Mind my toes!', 'Careful!', 'Slow down!', 'You nearly had me!'];
const CHAT = ['...and then the cat got in.', 'You\'re joking.', 'He said that?', 'It\'ll rain by Friday.', 'I told her to use less salt.', 'No, the other Tanaka.', 'How\'s your knee?', 'She\'s back on Thursday.', 'Mm. Mm-hm.', 'Who\'s got the ladder?', 'They were so cheap.', 'I heard the truck go by at six.', 'Isamu sent a card. He\'s got blisters.', 'Are you going to the film?'];
const OWN: Partial<Record<VillagerId, Partial<Record<Bark, string[]>>>> = {
  kanbe: { hello: ['...Hm.', '...Morning.', '...Truck.'], horn: ['...Loud.'], jump: ['...Close.'], chat: ['...Mm.', '...Tree.', '...Yes.'] },
  tomoe: { hello: ['You\'re up late.', 'Mind the ditch.', 'Can\'t stop, I\'m weeding.'], jump: ['Not on my rice!'] },
  sachiko: { hello: ['Hello, you!', 'Coffee?', 'Where are you off to?'] },
  umeda: { hello: ['Have you got fish?', 'Come here, taste this!'], horn: ['My omelette!'] },
  daigo: { hello: ['How\'s she running?', 'She sounds good today.'], horn: ['Horn works, then!'] },
  ono: { hello: ['No rush.', 'You\'re right on time.'], horn: ['Two short ones. Good manners.'] },
  nagi: { hello: ['Oh. Hello.', 'Sorry, I was measuring.'] },
  kenta: { hello: ['TRUCK!', 'Hi hi hi!', 'Are you going fast today?'], horn: ['AGAIN! DO IT AGAIN!', 'BAAARP!'], jump: ['That was AMAZING.'], chat: ['Guess what. GUESS.', 'It was as big as the SCHOOL.'] },
  genzo: { hello: ['Hm. You.', 'Wind\'s up.'], horn: ['You\'ll scare the fish!'], jump: ['Oi! OI!'] },
  hoshino: { hello: ['Ah! Daylight. And you.', 'Is it evening already?'], horn: ['Oh! That\'s a B flat!'] },
  haru: { hello: ['Have you eaten?', 'Hello, dear.', 'Stand up straight, dear.'], jump: ['Oh! My heart!'] },
  setsu: { hello: ['Welcome.', 'The bath\'s hot.', 'You\'re always welcome.'] },
};
export function bark(id: VillagerId, what: Bark, tier: number, n: number) {
  const own = OWN[id]?.[what], list = own ?? (what === 'hello' ? HELLO[Math.min(2, tier)] : { horn: HORN, jump: JUMP, chat: CHAT }[what]);
  return list[n % list.length];
}
