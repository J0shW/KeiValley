import type { Doing } from '../player/CharacterModel';
import { by } from '../world/layout';
import type { Look } from '../player/rig';

export type VillagerId = 'haru' | 'hayashi' | 'genzo' | 'tomoe' | 'priest' | 'keeper' | 'mika' | 'ono'
  | 'sachiko' | 'umeda' | 'daigo' | 'riku' | 'kiyo' | 'nagi' | 'setsu' | 'hoshino' | 'kanbe' | 'aoi' | 'kenta';

export interface VillagerDef {
  id: VillagerId;
  name: string;
  /** Where they spend the day, and which way they face (radians, 0 = +z). */
  x: number; z: number; yaw: number;
  /** Their place at the summer festival. */
  festival: [number, number, number];
  look: Look;
  /** What they do with their hands at their usual spot. */
  doing?: Doing[];
  /** Said now and then when it's wet, or late. */
  rain: string;
  night: string;
  /** Small talk, one remark per visit. */
  chat: string[];
}

/** You. */
export const YOU: Look = { hair: '#2a1f1a', hairStyle: 'crop', hat: 'ballcap', hatColor: '#efe5cc', peak: '#1c1b1e', top: '#f3f0ea', sleeves: 'elbow', outfit: 'dungarees', bottoms: '#6e4630', boots: false, shoes: '#c28c26', socks: ['#f1eee6', '#f1eee6'], towel: null, hands: 'pockets', eyes: 'calm', iris: '#4b3020', jaw: 0.88, chin: 0.84, wide: 0.95, nose: 0.8, cheeks: 0.98, smile: 0.34, broad: 1.04, neck: 0.82, young: true };

/** You, in the bath: no hat, and in up to the neck. */
export const BATHER: Look = { ...YOU, hat: 'none' };

/** Him. Three months of temples have not improved the hat. */
export const GRANDPA: Look = { hair: '#dcd8d0', hairStyle: 'crop', hat: 'none', skin: '#c48f69', top: '#e9e3d4', sleeves: 'long', layer: 'vest', layerColor: '#f7f4ec', layerTrim: '#d9d2c0', outfit: 'trousers', cut: 'gathered', bottoms: '#8d8672', shoes: '#e4e0d4', boots: false, towel: '#7d5a94', moustache: '#dcd8d0', age: 0.95, stoop: 0.1, height: 0.96, girth: 1.02, hands: 'behind', eyes: 'smile', smile: 1.1 };

// Bodies are worked out ahead of time: after changing a look, run `npm run people -- <id>`.
export const CAST: VillagerDef[] = [
  {
    id: 'haru', name: 'Haru', ...by('haru', -3, 6.6, 0.2), festival: [66, 139.6, 0.6], doing: ['sweep', 'lookOut'],
    look: { umbrella: '#9a6474', height: 0.9, girth: 1.12, stoop: 0.2, hair: '#e4e0da', hairStyle: 'bun', hat: 'none', skin: '#e3b591', top: '#a58fb5', pattern: 'check', sleeves: 'long', bottoms: '#6a5c50', outfit: 'apron', accent: '#f0e7d2', towel: null, boots: false, shoes: '#5a443a', hands: 'behind', eyes: 'smile', age: 0.9, cheeks: 1.15, nose: 1.05, bust: true, broad: 0.93, chin: 0.98 },
    rain: 'Good rain, this. The mikan will be sweeter for it. My knees will not.',
    night: 'Still up? So am I. At my age sleep is more of a suggestion.',
    chat: [
      'That truck has been running since before my knees gave out. Now it runs better than I do.',
      'If the swallows fly low, bring the washing in. They were low this morning.',
      'One truck in the whole village, and it lives next door to me. I have always been lucky with neighbours.',
    ],
  },
  {
    id: 'hayashi', name: 'Mrs. Hayashi', ...by('shop', -2.967, 6.033, -0.06), festival: [71, 137.8, 0.1], doing: ['write', 'idle'],
    look: { umbrella: '#3f6a8c', height: 0.95, girth: 1.02, hair: '#4a3a33', hairStyle: 'bob', hat: 'none', skin: '#e4b896', top: '#efe3cf', sleeves: 'long', bottoms: '#5a5f73', outfit: 'skirt', longSkirt: true, layer: 'cardigan', layerColor: '#b1493c', layerTrim: '#8f3a31', accent: '#b1493c', towel: null, boots: false, shoes: '#443b36', glasses: true, hands: 'hips', age: 0.5, nose: 0.95, bust: true, broad: 0.93, smile: 0.35, wide: 0.98, wears: ['pencil'] },
    rain: 'Everyone wants umbrellas when it rains. I have one left. You are looking at it.',
    night: 'I should have closed hours ago. But then who would you talk to?',
    chat: [
      'The van brings bread over the bridge on Tuesdays. By Wednesday it is all gone, and it is always Haru.',
      'Mind the vending machine. It gives you hot coffee whatever you press.',
      'Before you came, I moved the stock up from the quay by wheelbarrow. We do not talk about that spring.',
    ],
  },
  {
    id: 'genzo', name: 'Genzo', ...by('market', 1.6, 15.5, -0.271), festival: [79, 139.4, -0.5], doing: ['drink', 'stretch', 'lookOut'],
    look: { umbrella: '#40505e', height: 1.03, girth: 1.2, hair: '#8b857d', hat: 'cap', hatColor: '#2f4d68', skin: '#c08a66', top: '#f0ebdc', pattern: 'stripe', sleeves: 'long', bottoms: '#3f5a52', outfit: 'overalls', accent: '#3a4a3f', towel: null, beard: '#a39d94', shoes: '#2d3a35', hands: 'behind', eyes: 'sleepy', age: 0.8, nose: 1.35, jaw: 1.12, broad: 1.14 },
    rain: 'This is not rain. This is the sea being friendly.',
    night: 'Squid boats are out. See their lights? Like a second village.',
    chat: [
      'Wind is coming round to the south. Good for squid, bad for hats.',
      'I have the boats. You have the truck. Between us, that is the whole transport department.',
      'Drive off my pier again and I will charge you mooring.',
      'There was a coast boat once. Minato, Kitaura, the cape. She took one truck. She is under a sheet on the slip at Kitaura, and nobody has the money.',
    ],
  },
  {
    id: 'tomoe', name: 'Tomoe', ...by('farm', 5.5, 11, 0.35), festival: [83, 137.4, -0.7], doing: ['dig', 'stretch', 'lookOut'],
    look: { umbrella: '#8a9a52', height: 0.99, girth: 1.04, hair: '#3a2b24', hairStyle: 'tail', hat: 'straw', accent: '#6a8f5c', skin: '#cf9b72', top: '#86a0b4', pattern: 'check', sleeves: 'long', bottoms: '#665d48', outfit: 'trousers', towel: '#e0b7a6', shoes: '#5b5842', hands: 'hips', age: 0.5, cheeks: 1.1, bust: true, broad: 1, smile: 0.7, freckles: 0.5 },
    rain: 'The paddies are happy. I am standing here being happy for them.',
    night: 'Hear that? Told you it was frogs.',
    chat: [
      'Everyone photographs the paddies in June. Nobody comes to help weed them in June.',
      'You can hear the rice grow at night. Or it is frogs. Probably frogs.',
      'I hear your engine coming from the other side of the paddies. Everyone does. Everyone starts thinking of favours.',
    ],
  },
  {
    id: 'priest', name: 'Father Asahi', ...by('shrine', -2.374, 7.278, 0.025), festival: [74.5, 136.2, 0], doing: ['sweep', 'idle'],
    look: { umbrella: '#b14436', height: 1.02, hair: '#8a8682', hairStyle: 'none', hat: 'none', skin: '#d8a883', top: '#f6f2e8', bottoms: '#6fa0ab', outfit: 'robe', accent: '#4f7c88', towel: null, boots: false, shoes: '#eee8d8', hands: 'behind', eyes: 'smile', age: 0.7, nose: 1.1, jaw: 1.04, wide: 1.02, chin: 1.03, smile: 0.7 },
    rain: 'Rain on cedar. We have no bell half as good.',
    night: 'Mind the steps in the dark. The lanterns do what they can.',
    chat: [
      'One hundred and some steps. I have counted them often, and never got the same number.',
      'One truck, one road, one of you. I include all three in the morning prayers.',
      'Bow, clap twice, bow again. Or just enjoy the shade. That counts too.',
    ],
  },
  {
    id: 'keeper', name: 'Mr. Shimizu', ...by('lighthouse', 3.4, 7.6, -0.542), festival: [62.5, 137, 0.8], doing: ['lookOut', 'write'],
    look: { umbrella: '#2f3d4e', height: 1.07, girth: 0.95, hair: '#c9c5bf', hat: 'cap', hatColor: '#26364a', skin: '#d8a681', top: '#2f4258', sleeves: 'long', bottoms: '#39434f', outfit: 'coat', accent: '#d8b45c', towel: null, boots: false, shoes: '#2b2725', glasses: true, moustache: '#d8d4ce', stoop: 0.05, hands: 'behind', age: 0.8, nose: 1.15, jaw: 0.94, wide: 0.95, chin: 1.08, smile: 0.3 },
    rain: 'On days like this I stay near the light. In case it needs company.',
    night: 'There she goes, round and round. Best part of the day, the night.',
    chat: [
      'They automated the light in 1988. I come anyway. Somebody should say good evening to it.',
      'On a clear day you can see Minato from the gallery. On a very clear day you can see what Haru has hung out to dry.',
      'Thirty-one ships last night, and one truck. The truck is the only one that waved back.',
    ],
  },
  {
    id: 'mika', name: 'Mika', ...by('lookout', 4.6, 5.4, 0.1), festival: [69, 142.6, 2.6], doing: ['write', 'lookOut', 'write'],
    look: { umbrella: '#e0ae44', height: 0.97, girth: 0.92, hair: '#8a4b32', hairStyle: 'bob', hat: 'band', hatColor: '#4f86a0', skin: '#eebf9f', top: '#e9dfc8', pattern: 'stripe', sleeves: 'short', bottoms: '#d2c6aa', outfit: 'trousers', cut: 'wide', layer: 'hanten', layerColor: '#33527c', layerTrim: '#1f2f4c', socks: ['#4f8a86', '#e0a92e'], accent: '#d3853c', towel: null, boots: false, shoes: '#cf4a35', hands: 'loose', iris: '#4a6a4a', nose: 0.85, jaw: 0.95, bust: true, broad: 0.94, freckles: 0.8, smile: 0.6, wears: ['paint'] },
    rain: 'My sky keeps running down the page. I think it is an improvement.',
    night: 'I have six blues for this and none of them are right.',
    chat: [
      'I came for one weekend to paint the harbour. That was in April.',
      'From up here I can always find you. There is only one thing down there that moves.',
      'The light changes every ten minutes. My sandwiches do not last that long.',
    ],
  },
  {
    id: 'ono', name: 'Old Ono', x: -200.6, z: 31, yaw: 1.4, festival: [80.5, 142.4, -2.4], doing: ['lookOut', 'drink'],
    look: { umbrella: '#6b6254', height: 0.94, girth: 1.0, stoop: 0.15, hair: '#e6e3dc', hairStyle: 'none', hat: 'straw', hatColor: '#cdb27a', accent: '#5b6a5a', skin: '#c8946e', top: '#c3bda4', sleeves: 'short', bottoms: '#7a6f5a', outfit: 'trousers', cut: 'gathered', towel: '#f0ebde', boots: false, shoes: '#6a5644', beard: '#eeebe4', hands: 'behind', eyes: 'smile', age: 1, nose: 1.25, broad: 0.93, wide: 0.97 },
    rain: 'The bus will be late in this. I will wait. I was not going anywhere.',
    night: 'Last bus went. First bus is not long, if you are patient.',
    chat: [
      'The bus comes twice a day. I have never needed to be anywhere, but I like to see it arrive.',
      'There is the bus, and there is you. The bus will not carry my chairs.',
      'Shells go on the left pocket, sea glass on the right. Otherwise it is chaos.',
    ],
  },
  {
    id: 'sachiko', name: 'Sachiko', ...by('cafe', -3.6, 7.2, 0.15), festival: [76.5, 141.8, -2.7], doing: ['sweep', 'write'],
    look: { umbrella: '#56897a', height: 0.98, girth: 1.0, hair: '#6b4532', hairStyle: 'bun', hat: 'scarf', hatColor: '#e0a24a', skin: '#e8b795', top: '#e2a184', sleeves: 'short', bottoms: '#3f6b5c', outfit: 'skirt', longSkirt: true, accent: '#e0a24a', towel: null, boots: false, shoes: '#6b4c3a', hands: 'hips', cheeks: 1.12, nose: 0.9, bust: true, broad: 0.95, wide: 1.02, smile: 0.8 },
    rain: 'Rain means everyone stays for a second cup. I am not complaining.',
    night: 'Kitchen is closed. The kettle never is.',
    chat: [
      'I only have six tables. Somehow Genzo manages to sit at two of them.',
      'The trick to good coffee is telling people it is good coffee.',
      'When your grandfather stopped driving, we ate a lot of whatever grew within walking distance. Welcome back, truck. Hello, you.',
    ],
  },
  {
    id: 'umeda', name: 'Chef Umeda', ...by('restaurant', -2.2, 5.8, 0.1), festival: [66.5, 142.8, 2.2], doing: ['write', 'stretch'],
    look: { umbrella: '#efe9d8', height: 1.05, girth: 1.22, hair: '#3a3430', hairStyle: 'short', hat: 'scarf', hatColor: '#33557a', skin: '#d6a27c', top: '#f7f5ee', sleeves: 'long', bottoms: '#434a54', outfit: 'trousers', layer: 'cook', layerColor: '#33557a', accent: '#2c4a6c', towel: null, boots: false, shoes: '#33333a', moustache: '#3a3430', hands: 'behind', age: 0.4, nose: 1.2, jaw: 1.15, cheeks: 1.15, broad: 1.12, wide: 1.05, smile: 0.6 },
    rain: 'Squid like this weather. So do I, but for different reasons. Mostly squid.',
    night: 'Last orders was an hour ago. For you, soup.',
    chat: [
      'People ask for the recipe. The recipe is: be nice to the fisherman.',
      'If it swam this morning, it is on the menu. If not, it is in the soup.',
      'Everyone says the view is the best thing here. I try not to take it personally.',
    ],
  },
  {
    id: 'daigo', name: 'Daigo', ...by('garage', 3.2, 6.6, -0.35), festival: [84.5, 140.4, -1.3], doing: ['drink', 'stretch'],
    look: { umbrella: '#66707c', height: 1.05, girth: 1.1, hair: '#2a2320', hairStyle: 'tuft', hat: 'band', hatColor: '#3f6f8f', skin: '#cc946d', top: '#e9e4d6', sleeves: 'short', bottoms: '#a9623c', outfit: 'trousers', layer: 'tied', accent: '#3d4a55', towel: null, shoes: '#3a3431', hands: 'hips', nose: 1.12, jaw: 1.12, broad: 1.13, chin: 1.04, smile: 0.7, wears: ['wrench'] },
    rain: 'Hear that rattle on the roof? That is a loose sheet. I will fix it when it stops raining. It never comes up when it is dry.',
    night: 'I do my best welding at night. The neighbours do their best complaining.',
    chat: [
      'Boats, trucks, one washing machine. If it hums, I will look at it.',
      'It is the only truck in Minato, so officially I am the village truck expert. Unofficially too.',
      'Rust is just the sea trying to get its metal back.',
    ],
  },
  {
    id: 'riku', name: 'Riku', ...by('hall', -3.779, 7.927, 0.08), festival: [68.4, 145, 2.8], doing: ['write', 'stretch'],
    look: { umbrella: '#48a0c4', height: 1.0, girth: 0.94, hair: '#2b2522', hairStyle: 'tuft', hat: 'none', skin: '#e2b490', top: '#74a7bd', sleeves: 'short', bottoms: '#48566a', outfit: 'trousers', cut: 'shorts', socks: ['#f3efe4', '#f3efe4'], accent: '#3a5a70', towel: null, boots: false, shoes: '#eee9dc', glasses: true, hands: 'loose', nose: 0.95, wide: 0.97, smile: 0.7, wears: ['satchel'] },
    rain: 'I have moved the board under the roof. It was already under the roof. I moved it further.',
    night: 'I am technically off duty. I am always technically off duty.',
    chat: [
      'I put up a board that said "Can anyone move this?" Everyone knew who anyone was. There is only one truck.',
      'I run the hall, the post, the lost property and the brass band. We need a trumpet.',
      'Lost property this week: one sandal, one kite, and a very polite crab.',
    ],
  },
  {
    id: 'kiyo', name: 'Kiyo', ...by('teahouse', 1.6, 7.4, -0.142), festival: [64, 145.6, 2.2], doing: ['drink', 'sweep'],
    look: { umbrella: '#7a9a5c', height: 0.91, girth: 1.0, stoop: 0.12, hair: '#b9b3ab', hairStyle: 'bun', hat: 'scarf', hatColor: '#eef0e2', skin: '#d5a47e', top: '#5f8455', pattern: 'check', sleeves: 'long', bottoms: '#5a4a63', outfit: 'trousers', cut: 'gathered', layer: 'vest', layerColor: '#a8483c', layerTrim: '#3a2f3a', accent: '#c9543f', towel: null, boots: false, shoes: '#4d4438', hands: 'behind', eyes: 'smile', age: 0.9, cheeks: 1.1, bust: true, broad: 0.92, chin: 0.95 },
    rain: 'Listen to that on the leaves. That is money, that sound. Very small money.',
    night: 'The kettle is on. The kettle is always on. It is a tea farm.',
    chat: [
      'Steep it for sixty seconds. People say ninety. People are wrong, and their tea is bitter.',
      'You came all the way over the bridge? Sit. The hill will still be there afterwards.',
      'The deer eat the new leaves. I have asked them not to. They looked very sorry.',
    ],
  },
  {
    id: 'nagi', name: 'Nagi', ...by('boatyard', -9.6, -3.6, -2.842), festival: [86.4, 142.6, -2.2], doing: ['write', 'stretch', 'drink'],
    look: { umbrella: '#2f6a80', height: 1.02, girth: 1.0, hair: '#2e2a2c', hairStyle: 'tail', hat: 'band', hatColor: '#2f6a80', skin: '#c9946c', top: '#d8d3c4', sleeves: 'short', bottoms: '#6a5f4c', outfit: 'trousers', layer: 'vest', layerColor: '#2f6a80', layerTrim: '#234c5c', accent: '#c2703a', towel: '#d9a05a', shoes: '#4a4038', hands: 'hips', jaw: 0.95, nose: 0.9, iris: '#3f5a66', bust: true, broad: 1, chin: 0.98, smile: 0.45, wears: ['pencil'] },
    rain: 'Good. If she leaks, I will find out before the sea does.',
    night: 'Best light for planing is morning. Best light for thinking about planing is now.',
    chat: [
      'Wood remembers being a tree. You have to talk it into being a boat.',
      'Kitaura had forty boats once. Now it has two and a half. I am working on the half.',
      'That bed of yours is good cedar. I noticed it before I noticed you. Sorry.',
    ],
  },
  {
    id: 'setsu', name: 'Setsu', ...by('onsen', -1.614, 6.717, 0.15), festival: [78.4, 145.4, 3], doing: ['sweep', 'idle'],
    look: { umbrella: '#8c3f5a', height: 0.98, girth: 0.98, hair: '#2f2523', hairStyle: 'bun', hat: 'none', skin: '#ecc3a2', top: '#7f4a66', bottoms: '#7f4a66', outfit: 'robe', accent: '#e3c069', towel: null, boots: false, shoes: '#f0ebe0', hands: 'behind', age: 0.35, nose: 0.9, jaw: 0.95, bust: true, broad: 0.9, wide: 0.96, smile: 0.4, wears: ['comb'] },
    rain: 'Rain on the water, steam off it. You could not paint it. Mika has tried.',
    night: 'The lanterns are lit. If you are tired, that is a reason to stop. It is the only one you need.',
    chat: [
      'Welcome to Yunohana. The bath is hot, the towels are dry, and nobody will ask you anything.',
      'The monkeys came down in the big snow. They were better behaved than the tennis club.',
      'I hear you change gear at the bend by the bay. I have the tea poured by the time you park.',
    ],
  },
  {
    id: 'hoshino', name: 'Dr. Hoshino', ...by('observatory', 2.4, 7.4, 0.2), festival: [61, 141.4, 1.4], doing: ['write', 'lookOut', 'stretch'],
    look: { umbrella: '#2a3558', height: 1.06, girth: 0.93, hair: '#5a5450', hairStyle: 'curly', hat: 'none', skin: '#dcae8a', top: '#4a5478', sleeves: 'long', bottoms: '#5d5a54', outfit: 'coat', accent: '#e8d9a8', towel: null, boots: false, shoes: '#4a3a30', glasses: true, hands: 'loose', age: 0.4, nose: 1.1, eyes: 'open', iris: '#3a4a6a', wide: 0.96, chin: 1.05, smile: 0.6, wears: ['pens'] },
    rain: 'Cloud. Well. I shall do my paperwork. (There is no paperwork. I shall have a biscuit.)',
    night: 'Quick, there! No, you have missed it. No, there is another. There is always another.',
    chat: [
      'Good morning! Or whatever this is. I have only just got up.',
      'The road up is dreadful for the truck and wonderful for the sky. Nobody brings headlights here. Except you. Would you mind?',
      'I have named a small grey asteroid after the café. She was very polite about it.',
    ],
  },
  {
    id: 'kanbe', name: 'Kanbe', ...by('sawmill', 0, 6.223, -0.056), festival: [88.6, 139.6, -1.6], doing: ['drink', 'stretch', 'idle'],
    look: { umbrella: '#4a5a40', height: 1.12, girth: 1.24, hair: '#3a302a', hat: 'beanie', hatColor: '#a4553c', skin: '#c28d67', top: '#a8503c', pattern: 'check', sleeves: 'long', bottoms: '#54493c', outfit: 'trousers', layer: 'vest', layerColor: '#6b6a3f', layerTrim: '#4a4a2c', accent: '#54493c', towel: null, beard: '#4a3c33', shoes: '#4a3a2c', hands: 'loose', eyes: 'sleepy', nose: 1.3, jaw: 1.15, broad: 1.2, wide: 1.04, smile: 0.15 },
    rain: '...Wet.',
    night: '...Owl. Hear it? Same owl.',
    chat: [
      'Hm. Cedar is good this year.',
      '...You brake too late on the hill. I hear it. Otherwise fine.',
      'People talk a lot. Trees do not. ...You are all right, though.',
    ],
  },
  {
    id: 'aoi', name: 'Aoi', ...by('school', -1, 5.4, 0.071), festival: [75.2, 146.6, 3.1], doing: ['write', 'lookOut'],
    look: { umbrella: '#5aa0a8', height: 0.98, girth: 0.95, hair: '#3b2a26', hairStyle: 'long', hat: 'none', skin: '#edc0a0', top: '#f4eee0', sleeves: 'short', bottoms: '#4f7f8c', outfit: 'skirt', accent: '#e0a24a', towel: null, boots: false, shoes: '#7a4a3a', hands: 'loose', nose: 0.85, jaw: 0.94, bust: true, broad: 0.92, wide: 0.97, smile: 0.7, wears: ['whistle', 'clip'] },
    rain: 'Indoor break. Nine children, one piano, no survivors.',
    night: 'Marking. Kenta has written four pages about a whale. The question was about fractions.',
    chat: [
      'The children count your trips. You are a line on the wall chart. You are winning, against the bus.',
      'If you hear shouting, it is either sports or poetry.',
      'We can see the whole east road from the classroom. I have stopped trying to teach when you go past.',
    ],
  },
  {
    id: 'kenta', name: 'Kenta', ...by('playground', -2.4, 2.4, 0.371), festival: [70.6, 146.4, 2.9], doing: ['cheer', 'lookOut', 'stretch'],
    look: { umbrella: '#e2c23c', child: true, hair: '#2a2220', hairStyle: 'tuft', hat: 'none', skin: '#e4b48e', top: '#f0ebdc', pattern: 'stripe', sleeves: 'short', bottoms: '#3f5f8a', outfit: 'trousers', cut: 'shorts', socks: ['#f0eadc', '#f0eadc'], accent: '#d3533c', towel: null, boots: true, shoes: '#e2b23c', hands: 'loose', cheeks: 1.2, nose: 0.8, broad: 0.88, freckles: 0.9, smile: 1, wears: ['plaster'] },
    rain: 'I am not wet. I am a submarine.',
    night: 'I am allowed up because there is a planet. Dr. Hoshino wrote me a note.',
    chat: [
      'Is it true it goes fifty? FIFTY?',
      'I know all the parts of the truck. Wheel. Other wheel. The bed. The beep.',
      'If you ever need somebody to sit in the back and be cargo, I weigh twenty-six kilos.',
    ],
  },
];
