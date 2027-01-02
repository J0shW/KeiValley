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
    wants: [{ of: 'paint', why: '"The cedar needs paint. Or it goes grey."' }, { of: 'tea', why: '"...And some tea. It\'s a long job."' }], verb: 'Fit them',
    thanks: ['...Done. Pegged, not nailed. They\'ll outlast the truck.', 'You can stack higher now. ...Drive the same.'],
    word: 'Kanbe makes side boards for trucks, up at the sawmill. He won\'t bring it up himself, so have a look at his counter.',
  },
  {
    id: 'net', name: 'Cargo net', note: 'Holds the load down through corners and bumps', place: 'boatyard', maker: 'Nagi', who: 'nagi', cost: 700,
    wants: [{ of: 'lumber', why: '"I need timber for the frame I tie it on. I used the last one to mend a door."' }, { of: 'fish', why: '"Could you bring some fish, too? It takes me all evening, and I forget to eat."' }], verb: 'Hang it up',
    thanks: ['I got four hundred knots in, and one was wrong, so I started again. They\'re all right now. You can check.', 'It\'ll hold anything you can lift. I tested it on my workbench.'],
    word: 'Nagi ties nets for truck beds, over at the boatyard. She\'s shy about selling them, so you\'d have to go and ask.',
  },
  {
    id: 'winter', name: 'Winter tyres', note: 'Keeps its grip on snow and ice. Stays on all year', place: 'upstore', maker: 'Mr. Okuyama', cost: 1200,
    wants: [{ of: 'fish', why: '"We don\'t see fresh fish up here from one month to the next."' }, { of: 'veg', why: '"And something green, please. We\'ve had pickles since October."' }], verb: 'Fit them',
    thanks: ['We had two metres of snow last year, and I never missed a delivery on these.', 'They\'ll hold on ice. Still, go down the hill in second.'],
    word: 'If you want snow tyres, go to the store in Okuyama. They get more snow than anybody, and Mr. Okuyama fits them himself.',
  },
  {
    id: 'glass', name: 'The big telescope', note: 'Look through it on any clear night. There\'s something different to see each season', place: 'observatory', maker: 'Dr. Hoshino', who: 'hoshino', cost: 0,
    wants: [{ of: 'bulbs', why: '"I need some small lamps, to paint red! White light spoils your eyes for half an hour."' }, { of: 'net', why: '"And a net for the dome, please. The swallows keep getting in, and I don\'t like to shout at them."' }], verb: 'Hang the net, and look',
    thanks: ['Red light, and no swallows! I can leave it open all night now!', 'Use the telescope outside whenever it\'s clear. Come and find me, and I\'ll show you where to point it. Please do. I love showing people!'],
    word: 'Dr. Hoshino\'s got a big telescope up there that you can see Saturn with. It needs a few things before anybody can use it.',
  },
  {
    id: 'flask', name: 'A flask of mountain tea', note: 'Five cups. Kiyo fills it again whenever you pass the teahouse. You can pour one for anybody you meet', place: 'teahouse', maker: 'Kiyo', who: 'kiyo', cost: 400,
    wants: [{ of: 'wild', why: '"Bring me something wild, from the lanes. I like to put it out with the tea."' }, { of: 'rice', why: '"And some rice, for crackers. You shouldn\'t drink tea on an empty stomach."' }], verb: 'Take the flask',
    thanks: ['This was my husband\'s. He carried it up here every morning, and we shared it at the top.', 'It holds five cups. Share it with people. He always did.'],
    word: 'Kiyo has an old flask up at the tea hills that keeps tea hot all day. She might let you have it, if you asked.',
  },
  {
    id: 'hotshelf', name: 'The hot shelf', note: 'Pork buns, fried chicken and rice balls, day and night. You walk faster for a while, and don\'t feel the cold', place: 'konbini', maker: 'Sota', cost: 0,
    wants: [{ of: 'rice', why: '"The lorry only comes on Fridays, and we run out of rice balls by Saturday."' }, { of: 'fish', why: '"And some fish, for the filling. Please. People keep asking me."' }], verb: 'Switch it on',
    thanks: ['It\'s working! Would you like the first pork bun? Careful, they come out really hot.', 'I\'m on nights, so I\'m always here. It\'s nice when somebody comes in.'],
    word: 'The convenience store in Hamasaki never shuts. Sota\'s on his own there all night. There\'s a toy machine outside, too.',
  },
  {
    id: 'spots', name: 'Roof lamps', note: 'Lights up the whole road at night', place: 'petrol', maker: 'Mr. Endo', cost: 900,
    wants: [{ of: 'bulbs', why: '"I need the lamps. I bought the brackets nine years ago, for a customer who sold his truck."' }, { of: 'veg', why: '"And some greens. The doctor says I have to, and so does my wife."' }], verb: 'Fit them',
    thanks: ['They\'re bright, so try them on the cape road tonight. You\'ll see the bends in good time.', 'Dip them near the observatory, would you? He telephones me.'],
    word: 'Mr. Endo at the petrol station has roof lamps that would fit your truck. He\'s had the brackets for years.',
  },
  {
    id: 'rod', name: 'A very good rod', note: 'Gives you longer to pull, and catches the biggest fish', place: 'fishhall', maker: 'Shinji', cost: 2200,
    wants: [{ of: 'lumber', why: '"I need a piece of cedar for the handle. Kanbe\'s, if you can. Nothing else bends right."' }, { of: 'net', why: '"And a net. With this rod you\'ll catch things you can\'t lift."' }], verb: 'Take the rod',
    thanks: ['Look at that bend! I\'ve had that blank for six years, and I was waiting for somebody who\'d use it.', 'Come and show me what you catch. I mean it. I want to see the first big one!'],
    word: 'Shinji at the market in Hamasaki makes fishing rods. Genzo went to look at one, and he\'s been back twice since.',
  },
];
export const atPlace = (p: PlaceId) => SPECIALS.find((q) => q.place === p);

/** What to say about each kind of box: what it's called, and where a person would go for one. */
export const WANTS: Record<Want, { box: string; from: string; /** Whose picture to show. */ item: string }> = {
  veg: { box: 'A box of vegetables', from: 'Out of your own garden, any kind', item: 'carrot' }, fish: { box: 'A box of fish', from: 'Off any quay or shore, any kind', item: 'mackerel' }, wild: { box: 'A box of wild things', from: 'From the lanes and woods, any kind', item: 'mushroom' },
  rice: { box: 'A sack of rice', from: 'From Tomoe, or the station in Nogawa', item: 'rice' }, tea: { box: 'A chest of tea', from: 'From Kiyo, in the tea hills', item: 'tea' }, lumber: { box: 'A bundle of timber', from: 'From Kanbe at the sawmill, or the building yard', item: 'lumber' },
  net: { box: 'A net', from: 'From Nagi in Kitaura', item: 'net' }, paint: { box: 'A tin of paint', from: 'From the building yard in Hamasaki', item: 'paint' }, bulbs: { box: 'A box of lamps', from: 'From Nagi in Kitaura', item: 'bulbs' },
};

export interface Toy { id: string; name: string; note: string }
/** What comes out of the machine at the convenience store. They all fit along the dashboard. */
export const TOYS: Toy[] = [
  { id: 'toy-daruma', name: 'Small daruma', note: 'Wobbles on corners, and stands up again' }, { id: 'toy-frog', name: 'Green frog', note: 'The word for frog sounds like "come home". People carry one for a safe journey' },
  { id: 'toy-truck', name: 'Very small truck', note: 'White, with a green stripe, like yours' }, { id: 'toy-onigiri', name: 'Rice ball with a face', note: 'It\'s smiling' },
  { id: 'toy-squid', name: 'Little squid', note: 'Its arms wobble on gravel' }, { id: 'toy-duck', name: 'Yellow duck', note: 'Squeaks if you brake hard' },
];
export const TURN = 300, TURNS_A_DAY = 2;
export const SNACKS = [
  { id: 'bun', name: 'Pork bun', price: 160, color: '#f1e6cf', says: 'It\'s hot all the way through, and you burn your tongue.' },
  { id: 'chicken', name: 'Fried chicken', price: 200, color: '#c98436', says: 'Crisp and salty. You eat it standing up, and wipe your hands on the bag.' },
  { id: 'riceball', name: 'Rice ball', price: 120, color: '#33402f', says: 'Salmon. The seaweed\'s still crisp. You open the wrapper in the wrong order, as usual.' },
];
export const FLASK = { cups: 5, fill: 100 };
