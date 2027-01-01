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
    news: 'Somebody has planted flowers all along the harbour',
    note: 'Flowers along the harbour front. Haru won\'t say who planted them, but there\'s soil on her shoes.', folk: [],
  },
  {
    id: 'boats', jp: '帰り船', title: 'Two more boats', at: 24, people: 3, see: { x: 86, z: 145 },
    news: 'Two more fishing boats have come to stay in the harbour',
    note: 'Two more boats in the harbour. They heard there was a truck here to take their fish.',
    folk: [
      { body: 'p-fisher', name: 'Captain Mori', at: { x: 87, z: 145.5, yaw: 2.6 }, hours: [[5, 11], [15.5, 18.5]], doing: ['drink', 'lookOut', 'idle'], says: [
        ['I kept my boat in Hamasaki for eleven years. It\'s a bigger harbour, but I had nobody to talk to.', 'Genzo said good morning to me today. My mate says he doesn\'t do that for everybody.'],
        ['You\'ve got the truck! That\'s why we moved. My wife wouldn\'t let me until I\'d rung up to check.', 'There\'s no use catching fish if you can\'t get them to anybody.'],
        ['It\'s quiet here. I can hear if a rope\'s working loose. I sleep better for it.'],
      ] },
      { body: 'p-builder', name: 'Tetsu', at: { x: 90.4, z: 143.6, yaw: -2.2 }, hours: [[6, 12], [13, 17]], doing: ['stretch', 'drink', 'idle'], says: [
        ['I look after the nets, and he does the steering. I get cold hands, and he gets the credit.'],
        ['I used to work in an office in Osaka. I\'m worse paid now, and I\'ve stopped getting headaches.'],
      ] },
    ],
  },
  {
    id: 'kubo', jp: '新しい家族', title: 'Lights in the empty house', at: 42, people: 4, see: by('kubo', 0.5, 6),
    news: 'Somebody has moved into the empty house behind the café',
    note: 'The Kubo family have moved into the empty house. Nobody had lived there for nine years.',
    folk: [
      { body: 'p-office', name: 'Mr. Kubo', at: by('kubo', 0.7, 4.4, 0.3), hours: [[6.5, 8.5], [12, 13], [17, 20]], doing: ['stretch', 'drink', 'lookOut'], says: [
        ['We only came for a weekend. My daughter asked who lived in the empty house, and I couldn\'t stop thinking about it.', 'We\'d signed the papers by the end of the month. I\'ve never done anything like it.'],
        ['I do my job on the computer, so I can do it from here. I keep looking out of the window, though. I\'ll have to turn the desk round.'],
        ['I went outside last night to put the bins out, and I stood there for half an hour looking up. Is it always like that?'],
      ] },
      { body: 'p-mother', name: 'Mrs. Kubo', at: by('kubo', -4.1, 3.3, -0.5), hours: [[8, 11.5], [14, 17]], doing: ['lookOut', 'idle', 'stretch'], says: [
        ['We\'ve been here four days, and people have brought us three cakes.', 'We\'d lived in our old flat for six years, and I never met next door. Would you like some cake?'],
        ['Haru told me your grandfather used to wave at this house every time he drove past, even when it was empty. I wave back at you now.'],
        ['I was worried about moving somewhere with no shops nearby. Then you brought our desk, and I stopped worrying.'],
      ] },
      { body: 'p-child', name: 'Yui', at: by('kubo', 3.7, 5.6, 0.9), hours: [[7, 8], [15, 18.4]], doing: ['cheer', 'lookOut', 'wave'], says: [
        ['There were nine children at the school, and now there are TEN, because of me!', 'I\'m the goalkeeper. Kenta says it\'s because I\'m new, but I\'m also the best.'],
        ['What\'s your truck called? If it hasn\'t got a name, I\'ve made a list. My favourite is Dumpling.'],
      ] },
    ],
  },
  {
    id: 'mural', jp: '海の絵', title: 'The painted wall', at: 62, people: 1, see: { x: 20, z: 141 },
    news: 'Mika and the children have painted the back of the fish shed. Go and look',
    note: 'A whale on the back of the fish shed, with ten small fish and a white truck.',
    folk: [
      { body: 'p-student', name: 'Sho', at: { x: 21.6, z: 144.4, yaw: 1.7 }, hours: [[15, 18.5]], doing: ['lookOut', 'write', 'idle'], says: [
        ['I painted the tail! Mika let me mix the colour myself. I\'d never used that much paint before.'],
        ['Can you find your truck? It\'s under the whale. Kenta wanted the whale to be eating it, but we had a vote.'],
      ] },
    ],
  },
  {
    id: 'morning', jp: '朝市', title: 'The morning market', at: 84, people: 3, see: { x: 82.8, z: 135.6 },
    news: 'There\'s a morning market on the quay again',
    note: 'A market on the quay every morning, from six until one. They buy as well as sell.',
    folk: [
      { body: 'p-grocer', name: 'Mr. Okada', at: { x: 79, z: 139.5, yaw: Math.PI }, hours: [[6, 13]], doing: ['write', 'idle', 'lookOut'], says: [
        ['When I started there were thirty stalls along here. At the end it was only me, so I stopped.', 'There are three of us now. I didn\'t think I\'d ever set this table up again.'],
        ['I\'ll buy anything you\'ve grown, caught or found. Come early, before it gets hot.'],
      ] },
      { body: 'p-cook', name: 'Mrs. Doi', at: { x: 82.9, z: 139.5, yaw: Math.PI }, hours: [[6, 13]], doing: ['idle', 'sweep', 'stretch'], says: [
        ['Try the squid. I dry it on my own roof. If you don\'t like it, tell me why, and I\'ll tell you you\'re wrong.'],
        ['I come over on the first bus and I go home with my shopping. I\'ve made more friends here in a month than in ten years at home.'],
      ] },
      { body: 'p-gran', name: 'Old Mrs. Tani', at: { x: 86.4, z: 136.3, yaw: 0.2 }, hours: [[6.5, 10.5]], doing: ['idle', 'lookOut'], says: [
        ['I\'ve got everything I need, really. I like standing in the queue. You hear all the news.'],
        ['My mother had a stall here. She used to put me in a fish basket, so she\'d know where I was.'],
      ] },
    ],
  },
  {
    id: 'bus', jp: 'バス停', title: 'The bus stops here', at: 108, people: 2, see: { x: 62.5, z: 126.6 },
    news: 'The county has given Minato a bus stop. Riku has been out to look at it six times',
    note: 'A bus stop on the harbour road, with two buses a day.',
    folk: [
      { body: 'p-tourist', name: 'A visitor', at: { x: 66.7, z: 125.3, yaw: 2.4 }, hours: [[9.5, 17]], doing: ['lookOut', 'idle', 'stretch'], says: [
        ['Excuse me, is this the village with the little white truck? I saw a picture of it, and I wanted to come.', 'Is that it? Is that you? Could I take a photo?'],
        ['I meant to stay for an hour. I\'ve missed two buses now, and I don\'t mind at all.'],
        ['There\'s a whale painted on that shed! Did children do that? It\'s wonderful.'],
      ] },
      { body: 'p-gramps', name: 'Mr. Tani', at: { x: 59.4, z: 125.6, yaw: 2.9 }, up: 0.05, hours: [[7, 11], [14, 16.5]], doing: ['lookOut', 'idle'], says: [
        ['I don\'t need to go anywhere. I just like to see who gets off.'],
        ['Isamu wrote to the county five times, asking for a stop here. The first letter was in 1974. I\'d love to see his face.'],
      ] },
    ],
  },
  {
    id: 'noodles', jp: '屋台', title: 'The noodle cart', at: 134, people: 1, see: { x: 66, z: 135.8 },
    news: 'There\'s a noodle cart on the quay tonight, from five o\'clock',
    note: 'A noodle cart on the quay, from five until late. There are three stools, and one of them is usually free.',
    folk: [
      { body: 'p-cook', name: 'Ren', at: { x: 66.1, z: 139.6, yaw: Math.PI }, hours: [[17, 23.4]], doing: ['idle', 'drink', 'idle'], says: [
        ['It\'s soy broth tonight. It\'s always soy broth. I\'d rather do one thing properly. Sit down, it\'s hot.'],
        ['I had a restaurant in the city with forty seats, and I never came out of the kitchen. I wanted to see people eat.'],
      ] },
      { body: 'p-builder', name: 'Tetsu', at: { x: 65, z: 137.05, yaw: 0 }, hours: [[18, 22]], doing: ['sit'], says: [['Mm. Sorry. Eating.']] },
      { body: 'p-office', name: 'Mr. Kubo', at: { x: 67.2, z: 137.05, yaw: 0 }, hours: [[20, 22.5]], doing: ['sit'], says: [['I said I was going out to look at the stars. Please don\'t tell my wife I\'ve had two dinners.']] },
    ],
  },
  {
    id: 'lights', jp: '港の灯', title: 'The harbour lights', at: 162, people: 4, see: { x: 64, z: 135.4 },
    news: 'They\'ve put lights along the whole quay, and they\'re leaving them up',
    note: 'Lights along the whole quay, every night. The boats can see them from past the cape.', folk: [],
  },
];
export const changeOf = (id: ChangeId) => GROWTH.find((c) => c.id === id)!;
