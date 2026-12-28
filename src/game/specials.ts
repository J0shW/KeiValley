import type { VillagerId } from '../people/cast';
import type { Line } from './market';
import type { PlaceId } from './places';

/** A box of something, as somebody would ask for it. */
export type Want = Line | 'paint' | 'bulbs';
export interface Special {
  id: string; name: string;
  /** What it does for you. */
  note: string;
  place: PlaceId;
  /** Whoever makes it, by name, and as one of the villagers if that's what they are. */
  maker: string; who?: VillagerId;
  cost: number;
  /** One box of each, from somewhere else entirely. */
  wants: { of: Want; why: string }[];
  /** What the button says once the boxes have come. */
  verb: string;
  thanks: string[];
  /** What other people say about it. */
  word: string;
}

/**
 * One thing that can only be had in each place over the bridge. Nobody has everything they need to make it, and what
 * they're short of is always made, grown or caught somewhere else, so every road has a reason to be driven both ways.
 */
export const SPECIALS: Special[] = [
  {
    id: 'boards', name: 'Tall side boards', note: 'Doubles the height of the bed, so you can stack', place: 'sawmill', maker: 'Kanbe', who: 'kanbe', cost: 2000,
    wants: [{ of: 'paint', why: '"Bare cedar goes grey. Paint."' }, { of: 'tea', why: '"...And tea. Good tea. It is a long job."' }], verb: 'Fit them',
    thanks: ['...There. Cedar. Pegged, not nailed.', 'Stack what you like. ...Within reason.'],
    word: 'Kanbe makes side boards for trucks, up at the sawmill. He will not mention it. You have to look at his counter.',
  },
  {
    id: 'net', name: 'Cargo net', note: 'Holds the load down through corners and bumps', place: 'boatyard', maker: 'Nagi', who: 'nagi', cost: 700,
    wants: [{ of: 'lumber', why: '"I tie it on a frame, and I have used the frame for something else. Twice."' }, { of: 'fish', why: '"It takes all evening, and I live by the sea, and I cannot fish. Do not tell anyone."' }], verb: 'Hang it up',
    thanks: ['Four hundred and twelve knots! I counted. I had to start again at three hundred.', 'Throw what you like in the back. It is not going anywhere now.'],
    word: 'Nagi ties nets that hold a load down like a hand. She only does it for people who turn up at the boatyard.',
  },
  {
    id: 'winter', name: 'Winter tyres', note: 'Snow and ice hardly matter. Stays on all year', place: 'upstore', maker: 'Mr. Okuyama', cost: 1200,
    wants: [{ of: 'fish', why: '"Nothing swims up here. I dream about mackerel."' }, { of: 'veg', why: '"And something green. It has been pickles since October."' }], verb: 'Fit them',
    thanks: ['Nobody knows snow like Okuyama. We get everybody else\'s.', 'Those will hold on a frozen roof. Do not ask how I know.'],
    word: 'If you want tyres for the snow, ask where they get the most of it. The store in Okuyama.',
  },
  {
    id: 'glass', name: 'The big telescope', note: 'Look through it on any clear night. What is up there changes with the seasons', place: 'observatory', maker: 'Dr. Hoshino', who: 'hoshino', cost: 0,
    wants: [{ of: 'bulbs', why: '"Small lamps, to paint red. A white one spoils your eyes for half an hour."' }, { of: 'net', why: '"And a net for the dome. The swallows have views about astronomy."' }], verb: 'Hang the net, and look',
    thanks: ['Red light, and no swallows! It is a proper observatory again.', 'The glass outside is yours, any clear night after dark. I will tell you what you are looking at. You will not be able to stop me.'],
    word: 'You can look at the rings of Saturn from the top of the mountain. If Dr. Hoshino ever gets that telescope sorted out.',
  },
  {
    id: 'flask', name: 'A flask of mountain tea', note: 'Five cups, filled again at the teahouse whenever you pass. Pour one for anybody you meet', place: 'teahouse', maker: 'Kiyo', who: 'kiyo', cost: 400,
    wants: [{ of: 'wild', why: '"Whatever is out on the lanes. I like to put something sweet beside a cup."' }, { of: 'rice', why: '"And rice, for the crackers. Tea on its own is only medicine."' }], verb: 'Take the flask',
    thanks: ['It was my husband\'s. It has been up every hill you can see from here, and it has never once been full by the top.', 'Do not drink it alone. That is the only rule.'],
    word: 'Kiyo has an old flask up at the tea hills that keeps hot all day. Nobody turns down a cup of that.',
  },
  {
    id: 'hotshelf', name: 'The hot shelf', note: 'Pork buns, fried chicken and rice balls, all day and all night. Puts a spring in your step, and keeps the cold out', place: 'konbini', maker: 'Sota', cost: 0,
    wants: [{ of: 'rice', why: '"The lorry only comes on Fridays. I have been selling people the picture of a rice ball."' }, { of: 'fish', why: '"And something to go in the middle."' }], verb: 'Switch it on',
    thanks: ['It lights up! It is lovely and warm. I might stand here all night.', 'I do stand here all night. But now I will enjoy it.'],
    word: 'The convenience store in Hamasaki never shuts. There is a machine outside with little toys in it, too. Not that I have any.',
  },
  {
    id: 'spots', name: 'Roof lamps', note: 'Lights up the whole road at night', place: 'petrol', maker: 'Mr. Endo', cost: 900,
    wants: [{ of: 'bulbs', why: '"I have the brackets. I have had the brackets for nine years."' }, { of: 'veg', why: '"And greens. My wife says if I eat one more pork bun she is telling the doctor."' }], verb: 'Fit them',
    thanks: ['Try them on the cape road, after dark. You will see tomorrow coming.', 'Dip them when you pass the observatory. He writes letters.'],
    word: 'Endo at the petrol station has roof lamps for a truck like yours. He was saving them for somebody who drives at night.',
  },
  {
    id: 'rod', name: 'A very good rod', note: 'All the time in the world to pull, and the biggest fish there are', place: 'fishhall', maker: 'Shinji', cost: 2200,
    wants: [{ of: 'lumber', why: '"For the butt. It has to be Kanbe\'s cedar, or it has no soul. I read that somewhere."' }, { of: 'net', why: '"And a net, for landing what you catch with it. You will see."' }], verb: 'Take the rod',
    thanks: ['Look at it bend! It is a beautiful thing. Take it away before I keep it.', 'Bring me whatever you catch. Me first. We shook on it. We did, just now, in my head.'],
    word: 'The best rod on the coast is behind the counter at the market in Hamasaki. Genzo went to look at it, and said nothing all the way home.',
  },
];
export const atPlace = (p: PlaceId) => SPECIALS.find((q) => q.place === p);

/** What to say about each kind of box: what it's called, and where a person would go for one. */
export const WANTS: Record<Want, { box: string; from: string }> = {
  veg: { box: 'A box of vegetables', from: 'Out of your own garden, any kind' }, fish: { box: 'A box of fish', from: 'Off any quay or shore, any kind' }, wild: { box: 'A box of wild things', from: 'From the lanes and woods, any kind' },
  rice: { box: 'A sack of rice', from: 'From Tomoe, or the station in Nogawa' }, tea: { box: 'A chest of tea', from: 'From Kiyo, in the tea hills' }, lumber: { box: 'A bundle of timber', from: 'From Kanbe at the sawmill, or the building yard' },
  net: { box: 'A net', from: 'From Nagi in Kitaura, or the market in Hamasaki' }, paint: { box: 'A tin of paint', from: 'From the building yard in Hamasaki' }, bulbs: { box: 'A box of lamps', from: 'From the building yard in Hamasaki' },
};

export interface Toy { id: string; name: string; note: string }
/** What comes out of the machine at the convenience store. They all fit along the dashboard. */
export const TOYS: Toy[] = [
  { id: 'toy-daruma', name: 'Small daruma', note: 'Falls over on corners. Gets up again' }, { id: 'toy-frog', name: 'Green frog', note: 'For getting home safely. It is a pun, and an old one' },
  { id: 'toy-truck', name: 'Very small truck', note: 'White, with a green stripe. You check it for rust' }, { id: 'toy-onigiri', name: 'Rice ball with a face', note: 'It looks pleased about something' },
  { id: 'toy-squid', name: 'Little squid', note: 'Its arms wobble over gravel' }, { id: 'toy-duck', name: 'Yellow duck', note: 'It has seen the sea. It is not impressed' },
];
export const TURN = 300, TURNS_A_DAY = 2;
export const SNACKS = [
  { id: 'bun', name: 'Pork bun', price: 160, color: '#f1e6cf', says: 'Hot all the way through. You burn your tongue, exactly as you knew you would.' },
  { id: 'chicken', name: 'Fried chicken', price: 200, color: '#c98436', says: 'It comes in a paper bag, and then for a while everything you touch shines.' },
  { id: 'riceball', name: 'Rice ball', price: 120, color: '#33402f', says: 'There is a way to open the wrapper. There are three little numbers. You tear it in half.' },
];
export const FLASK = { cups: 5, fill: 100 };
