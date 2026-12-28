import type { Doing } from '../player/CharacterModel';
import { by } from '../world/layout';

/** Somebody who has come to live or work here since things picked up. Bodies come from the crowd. */
export interface Neighbour {
  body: string;
  name: string;
  at: { x: number; z: number; yaw: number };
  /** Up on something: metres above the ground. */
  up?: number;
  hours: [from: number, to: number][];
  doing: Doing[];
  /** A few things to say, one a day. */
  says: string[][];
}
export type ChangeId = 'flowers' | 'boats' | 'kubo' | 'mural' | 'morning' | 'bus' | 'noodles' | 'lights';
/** Something new in Minato. Nobody asks you for it: it happens because of everything else you do. */
export interface Change {
  id: ChangeId;
  jp: string;
  title: string;
  /** How much has to have been done for the village by then. */
  at: number;
  /** What you hear on the morning it happens. */
  news: string;
  /** For the notebook, afterwards. */
  note: string;
  /** People it brings. */
  people: number;
  /** Where to go and look. */
  see: { x: number; z: number };
  folk: Neighbour[];
}

/** How many lived in Minato on the day you came. */
export const BEFORE = 41;
/** What each thing you do is worth to the place. */
export const WORTH = { delivery: 1, quest: 3, fix: 4, round: 2, friend: 2 };

export const GROWTH: Change[] = [
  {
    id: 'flowers', jp: '花いっぱい', title: 'Flowers on the front', at: 9, people: 0, see: { x: 60, z: 129 },
    news: 'Somebody has been out in the night with flowers. All along the harbour',
    note: 'Flowers along the harbour front. Nobody has admitted to it. Haru has soil on her shoes.', folk: [],
  },
  {
    id: 'boats', jp: '帰り船', title: 'Two more boats', at: 24, people: 3, see: { x: 86, z: 145 },
    news: 'Two boats came in on the morning tide, and they have not left',
    note: 'Two more boats in the harbour. They heard somebody was buying fish again.',
    folk: [
      { body: 'p-fisher', name: 'Captain Mori', at: { x: 87.6, z: 146.4, yaw: 2.6 }, hours: [[5, 11], [15.5, 18.5]], doing: ['drink', 'lookOut', 'idle'], says: [
        ['Eleven years I tied up in Hamasaki. It is a good harbour. Nobody there ever said good morning.', 'Genzo said "hm" to me today. I am told that is a lot.'],
        ['You are the one with the truck. My wife said: find out if there is still a truck, and then we will see.', 'So I rang up. There was a truck.'],
        ['Good water, this. Quiet. I had forgotten you could hear a rope.'],
      ] },
      { body: 'p-builder', name: 'Tetsu', at: { x: 90.4, z: 143.6, yaw: -2.2 }, hours: [[6, 12], [13, 17]], doing: ['stretch', 'drink', 'idle'], says: [
        ['I mend the nets. He catches the fish. We do not discuss who works harder.'],
        ['I had a desk once. In Osaka. It had a drawer with another, smaller drawer in it. This is better.'],
      ] },
    ],
  },
  {
    id: 'kubo', jp: '新しい家族', title: 'Lights in the empty house', at: 42, people: 4, see: by('kubo', 0.5, 6),
    news: 'The shutters are down on the empty house behind the café. There is a light on',
    note: 'The Kubo family have moved into the empty house. It had been shut for nine years.',
    folk: [
      { body: 'p-office', name: 'Mr. Kubo', at: by('kubo', 0.7, 4.4, 0.3), hours: [[6.5, 8.5], [12, 13], [17, 20]], doing: ['stretch', 'drink', 'lookOut'], says: [
        ['We came for a weekend. My daughter asked who lived in the shut-up house, and I heard myself say: we could.', 'I still do not know who said that.'],
        ['I work on a computer. It turns out the computer does not mind where it is. It took me fourteen years to ask it.'],
        ['Is there always this much sky?'],
      ] },
      { body: 'p-mother', name: 'Mrs. Kubo', at: by('kubo', -4.1, 3.3, -0.5), hours: [[8, 11.5], [14, 17]], doing: ['lookOut', 'idle', 'stretch'], says: [
        ['Mrs. Hayashi has brought us a cake. So has Haru. So has Sachiko. We have been here four days.', 'Do you like cake?'],
        ['The neighbours told me your grandfather used to drive past and wave at this house. When it was empty. In case.'],
        ['We were told there was a truck. I did not realise it was a system.'],
      ] },
      { body: 'p-child', name: 'Yui', at: by('kubo', 3.7, 5.6, 0.9), hours: [[7, 8], [15, 18.4]], doing: ['cheer', 'lookOut', 'wave'], says: [
        ['I am the TENTH child at the school. There were nine and now there are TEN.', 'Kenta says I have to be the goalkeeper. I do not mind. I am good at it.'],
        ['Does your truck have a name? It should have a name. I have a list.'],
      ] },
    ],
  },
  {
    id: 'mural', jp: '海の絵', title: 'The painted wall', at: 62, people: 1, see: { x: 20, z: 141 },
    news: 'Mika borrowed ten children and forty tins of paint. Go and look at the fish shed',
    note: 'A whale on the back of the fish shed, with ten small fish and one small truck.',
    folk: [
      { body: 'p-student', name: 'Sho', at: { x: 21.6, z: 144.4, yaw: 1.7 }, hours: [[15, 18.5]], doing: ['lookOut', 'write', 'idle'], says: [
        ['I did the tail. Mika says a tail is the most important part. She said that to everyone, about their part.'],
        ['Look for the truck. It is under the whale. The whale is not going to eat it. Kenta wanted it to.'],
      ] },
    ],
  },
  {
    id: 'morning', jp: '朝市', title: 'The morning market', at: 84, people: 3, see: { x: 82.8, z: 135.6 },
    news: 'There are awnings going up on the quay. Minato has a morning market again',
    note: 'A market on the quay every morning, six till one. They buy as well as sell.',
    folk: [
      { body: 'p-grocer', name: 'Mr. Okada', at: { x: 79, z: 139.5, yaw: Math.PI }, hours: [[6, 13]], doing: ['write', 'idle', 'lookOut'], says: [
        ['Forty years ago there were thirty tables along here. Then there were ten. Then there was me, and I went home.', 'Three is not thirty. But it is not none.'],
        ['If you have grown it, caught it or found it, I will look at it.'],
      ] },
      { body: 'p-cook', name: 'Mrs. Doi', at: { x: 82.9, z: 139.5, yaw: Math.PI }, hours: [[6, 13]], doing: ['idle', 'sweep', 'stretch'], says: [
        ['Dried squid, pickles, and my opinion. The opinion is free.'],
        ['I get the first bus over and the last tomato home. It is a good life.'],
      ] },
      { body: 'p-gran', name: 'Old Mrs. Tani', at: { x: 86.4, z: 136.3, yaw: 0.2 }, hours: [[6.5, 10.5]], doing: ['idle', 'lookOut'], says: [
        ['I am not buying anything. I am standing in a queue. I had missed queues.'],
        ['I used to be carried round this market in a fish basket. They tell me I was no trouble.'],
      ] },
    ],
  },
  {
    id: 'bus', jp: 'バス停', title: 'The bus stops here', at: 108, people: 2, see: { x: 62.5, z: 126.6 },
    news: 'Riku is standing in the road, crying. The county has given Minato a bus stop',
    note: 'A bus stop on the harbour road, with a timetable. There are two whole buses on it.',
    folk: [
      { body: 'p-tourist', name: 'A visitor', at: { x: 65.7, z: 125.5, yaw: 2.4 }, hours: [[9.5, 17]], doing: ['lookOut', 'idle', 'stretch'], says: [
        ['Excuse me, is this the place with the truck? It said on the internet that there is a truck.', 'Oh! Oh, it is you.'],
        ['I was going to stay for an hour. That was the ten o\'clock bus. There has been a two o\'clock bus since then.'],
        ['There is a whale on that shed!'],
      ] },
      { body: 'p-gramps', name: 'Mr. Tani', at: { x: 59.4, z: 125.6, yaw: 2.9 }, hours: [[7, 11], [14, 16.5]], doing: ['lookOut', 'idle'], says: [
        ['I am not going anywhere. I am waiting for the bus. Those are two different things.'],
        ['Isamu asked for a stop here in 1974. And 1981. And 1990, 1996 and 2003. He has a folder.'],
      ] },
    ],
  },
  {
    id: 'noodles', jp: '屋台', title: 'The noodle cart', at: 134, people: 1, see: { x: 66, z: 135.8 },
    news: 'If you are on the quay after dark, follow the smell',
    note: 'A noodle cart on the quay, from five until late. Two stools are always taken. The third is yours.',
    folk: [
      { body: 'p-cook', name: 'Ren', at: { x: 66.1, z: 139.6, yaw: Math.PI }, hours: [[17, 23.4]], doing: ['idle', 'drink', 'idle'], says: [
        ['Soy or salt? There is only soy. I like to ask.'],
        ['I had a place in the city with forty seats. I knew nobody\'s name. Here I have three stools, and I know what everyone had yesterday.'],
      ] },
      { body: 'p-builder', name: 'Tetsu', at: { x: 65, z: 137.05, yaw: 0 }, hours: [[18, 22]], doing: ['sit'], says: [['Shh. Eating.']] },
      { body: 'p-office', name: 'Mr. Kubo', at: { x: 67.2, z: 137.05, yaw: 0 }, hours: [[20, 22.5]], doing: ['sit'], says: [['My wife thinks I am looking at the stars. I AM looking at the stars.']] },
    ],
  },
  {
    id: 'lights', jp: '港の灯', title: 'The harbour lights', at: 162, people: 4, see: { x: 64, z: 135.4 },
    news: 'They have strung lights the whole length of the quay. They say they are staying up',
    note: 'Lights along the whole quay, every night. The boats can see them from past the cape.', folk: [],
  },
];
export const changeOf = (id: ChangeId) => GROWTH.find((c) => c.id === id)!;
