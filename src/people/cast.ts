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
export const YOU: Look = { hair: '#2a1f1a', hairStyle: 'crop', hat: 'ballcap', hatColor: '#efe5cc', peak: '#1c1b1e', top: '#f3f0ea', sleeves: 'elbow', outfit: 'dungarees', bottoms: '#6e4630', boots: false, shoes: '#c28c26', socks: ['#f1eee6', '#f1eee6'], towel: null, hands: 'pockets', eyes: 'calm', jaw: 0.99, chin: 0.95, wide: 0.95, nose: 0.88, cheeks: 0.92, smile: 0.22, broad: 1.04, neck: 0.82, young: true };

/** You, in the bath: no hat, and in up to the neck. */
export const BATHER: Look = { ...YOU, hat: 'none' };

/** Him. Three months of temples have not improved the hat. */
export const GRANDPA: Look = { hair: '#dcd8d0', hairStyle: 'crop', hat: 'none', skin: '#c48f69', top: '#e9e3d4', sleeves: 'long', layer: 'vest', layerColor: '#f7f4ec', layerTrim: '#d9d2c0', outfit: 'trousers', cut: 'gathered', bottoms: '#8d8672', shoes: '#e4e0d4', boots: false, towel: '#7d5a94', moustache: '#dcd8d0', age: 0.95, stoop: 0.1, height: 0.96, girth: 1.02, hands: 'behind', eyes: 'smile', smile: 1.1 };

// Bodies are worked out ahead of time: after changing a look, run `npm run people -- <id>`.
export const CAST: VillagerDef[] = [
  {
    id: 'haru', name: 'Haru', ...by('haru', -3, 6.6, 0.2), festival: [66, 139.6, 0.6], doing: ['sweep', 'lookOut'],
    look: { umbrella: '#9a6474', height: 0.9, girth: 1.12, stoop: 0.2, hair: '#e4e0da', hairStyle: 'bun', hat: 'none', skin: '#e3b591', top: '#a58fb5', pattern: 'check', sleeves: 'long', bottoms: '#6a5c50', outfit: 'apron', accent: '#f0e7d2', towel: null, boots: false, shoes: '#5a443a', hands: 'behind', eyes: 'smile', age: 0.9, cheeks: 1.15, nose: 1.05, bust: true, broad: 0.93, chin: 0.98 },
    rain: 'We needed this rain. Drive slowly, though. The hill road gets slippery.',
    night: 'You\'re out late. I leave my porch light on, so you can always find the house.',
    chat: [
      'It\'s good to hear that truck again. It was too quiet here all winter.',
      'Have you had lunch? There\'s rice on if you haven\'t. You\'re too thin to be lifting crates.',
      'If the swallows fly low, it\'s going to rain. They\'re low today, so I\'ve brought the washing in.',
    ],
  },
  {
    id: 'hayashi', name: 'Mrs. Hayashi', ...by('shop', -2.967, 6.033, -0.06), festival: [71, 137.8, 0.1], doing: ['write', 'idle'],
    look: { umbrella: '#3f6a8c', height: 0.95, girth: 1.02, hair: '#4a3a33', hairStyle: 'bob', hat: 'none', skin: '#e4b896', top: '#efe3cf', sleeves: 'long', bottoms: '#5a5f73', outfit: 'skirt', longSkirt: true, layer: 'cardigan', layerColor: '#b1493c', layerTrim: '#8f3a31', accent: '#b1493c', towel: null, boots: false, shoes: '#443b36', glasses: true, hands: 'hips', age: 0.5, nose: 0.95, bust: true, broad: 0.93, smile: 0.35, wide: 0.98, wears: ['pencil'] },
    rain: 'Umbrellas are by the door. I sell more on a day like this than in the whole of spring.',
    night: 'I\'m only open because I\'m doing the stocktake. Come in, but be quick.',
    chat: [
      'Bread comes on Tuesdays. If you want any, come before noon, because Haru buys three loaves.',
      'Daigo\'s bought nothing but instant noodles for two weeks. If you see him, tell him I\'ve got vegetables.',
      'Before you came I pushed all this stock up from the quay in a wheelbarrow. My back\'s still sore, so thank you.',
    ],
  },
  {
    id: 'genzo', name: 'Genzo', ...by('market', 1.6, 15.5, -0.271), festival: [79, 139.4, -0.5], doing: ['drink', 'stretch', 'lookOut'],
    look: { umbrella: '#40505e', height: 1.03, girth: 1.2, hair: '#8b857d', hat: 'cap', hatColor: '#2f4d68', skin: '#c08a66', top: '#f0ebdc', pattern: 'stripe', sleeves: 'long', bottoms: '#3f5a52', outfit: 'overalls', accent: '#3a4a3f', towel: null, beard: '#a39d94', shoes: '#2d3a35', hands: 'behind', eyes: 'sleepy', age: 0.8, nose: 1.35, jaw: 1.12, broad: 1.14 },
    rain: 'Rain doesn\'t matter. Wind matters. If the flag\'s straight out, stay off the pier.',
    night: 'Those lights are the squid boats. They\'ll be out until four.',
    chat: [
      'Wind\'s going south. Squid tonight.',
      'Don\'t park on my pier. I need the room for nets.',
      'If you\'re fishing, let the float go right under. Everybody pulls too early.',
      'There used to be a coast boat. Minato, Kitaura, the cape. She took one truck. She\'s under a sheet on the slip at Kitaura, and nobody has the money to mend her.',
    ],
  },
  {
    id: 'tomoe', name: 'Tomoe', ...by('farm', 5.5, 11, 0.35), festival: [83, 137.4, -0.7], doing: ['write', 'stretch', 'lookOut'],
    look: { umbrella: '#8a9a52', height: 0.99, girth: 1.04, hair: '#3a2b24', hairStyle: 'tail', hat: 'straw', accent: '#6a8f5c', skin: '#cf9b72', top: '#86a0b4', pattern: 'check', sleeves: 'long', bottoms: '#665d48', outfit: 'trousers', towel: '#e0b7a6', shoes: '#5b5842', hands: 'hips', age: 0.5, cheeks: 1.1, bust: true, broad: 1, smile: 0.7, freckles: 0.5 },
    rain: 'Good, that\'s one job I don\'t have to do. Check your ditches aren\'t blocked.',
    night: 'I\'m checking the water level. If it drops in the night I lose the whole corner.',
    chat: [
      'Everybody comes to photograph the paddies. If they each pulled ten weeds I\'d be finished by lunch.',
      'You\'re watering too late in the day. Do it in the morning, before the sun\'s on it.',
      'I can hear your truck from the far paddy. When it comes this way I start thinking of things that need moving.',
    ],
  },
  {
    id: 'priest', name: 'Father Asahi', ...by('shrine', -2.374, 7.278, 0.025), festival: [74.5, 136.2, 0], doing: ['sweep', 'idle'],
    look: { umbrella: '#b14436', height: 1.02, hair: '#8a8682', hairStyle: 'none', hat: 'none', skin: '#d8a883', top: '#f6f2e8', bottoms: '#6fa0ab', outfit: 'robe', accent: '#4f7c88', towel: null, boots: false, shoes: '#eee8d8', hands: 'behind', eyes: 'smile', age: 0.7, nose: 1.1, jaw: 1.04, wide: 1.02, chin: 1.03, smile: 0.7 },
    rain: 'I\'ve put buckets out. There are four leaks this year, and there were six last year, so we\'re improving.',
    night: 'Please take care on the steps. Two of the lanterns are out, and I haven\'t replaced them yet.',
    chat: [
      'I count the steps every morning when I sweep. Forty-one. I like that it\'s always the same.',
      'I say a prayer for safe roads each day. Since you came, I\'ve had somebody particular in mind.',
      'Bow twice, clap twice, then bow once more. If you forget, nobody minds. Stand in the shade for a while instead.',
    ],
  },
  {
    id: 'keeper', name: 'Mr. Shimizu', ...by('lighthouse', 3.4, 7.6, -0.542), festival: [62.5, 137, 0.8], doing: ['lookOut', 'write'],
    look: { umbrella: '#2f3d4e', height: 1.07, girth: 0.95, hair: '#c9c5bf', hat: 'cap', hatColor: '#26364a', skin: '#d8a681', top: '#2f4258', sleeves: 'long', bottoms: '#39434f', outfit: 'coat', accent: '#d8b45c', towel: null, boots: false, shoes: '#2b2725', glasses: true, moustache: '#d8d4ce', stoop: 0.05, hands: 'behind', age: 0.8, nose: 1.15, jaw: 0.94, wide: 0.95, chin: 1.08, smile: 0.3 },
    rain: 'Visibility\'s under two kilometres. I\'ll stay by the lamp until it clears.',
    night: 'The light came on at six minutes past. I always check it.',
    chat: [
      'The light\'s been automatic since 1988. I still come up each evening and write in the log.',
      'You can see Minato from the gallery on a clear day. You\'re welcome to go up. Please hold the rail.',
      'I counted thirty-one ships last night. I count your truck as well, in a separate column.',
    ],
  },
  {
    id: 'mika', name: 'Mika', ...by('lookout', 4.6, 5.4, 0.1), festival: [69, 142.6, 2.6], doing: ['write', 'lookOut', 'write'],
    look: { umbrella: '#e0ae44', height: 0.97, girth: 0.92, hair: '#8a4b32', hairStyle: 'bob', hat: 'band', hatColor: '#4f86a0', skin: '#eebf9f', top: '#e9dfc8', pattern: 'stripe', sleeves: 'short', bottoms: '#d2c6aa', outfit: 'trousers', cut: 'wide', layer: 'hanten', layerColor: '#33527c', layerTrim: '#1f2f4c', socks: ['#4f8a86', '#e0a92e'], accent: '#d3853c', towel: null, boots: false, shoes: '#cf4a35', hands: 'loose', iris: '#4a6a4a', nose: 0.85, jaw: 0.95, bust: true, broad: 0.94, freckles: 0.8, smile: 0.6, wears: ['paint'] },
    rain: 'Wait, look at the road. It\'s gone purple. No, you have to see it from here.',
    night: 'I can\'t get this blue. It looks right until I hold it up.',
    chat: [
      'I came for a weekend to paint the harbour. I\'ve started it nine times now.',
      'Sorry, were you there long? I was trying to work out what colour that roof is.',
      'I can see your truck from up here. It helps, actually. It shows me how big everything else is.',
    ],
  },
  {
    id: 'ono', name: 'Old Ono', x: -200.6, z: 31, yaw: 1.4, festival: [80.5, 142.4, -2.4], doing: ['lookOut', 'drink'],
    look: { umbrella: '#6b6254', height: 0.94, girth: 1.0, stoop: 0.15, hair: '#e6e3dc', hairStyle: 'none', hat: 'straw', hatColor: '#cdb27a', accent: '#5b6a5a', skin: '#c8946e', top: '#c3bda4', sleeves: 'short', bottoms: '#7a6f5a', outfit: 'trousers', cut: 'gathered', towel: '#f0ebde', boots: false, shoes: '#6a5644', beard: '#eeebe4', hands: 'behind', eyes: 'smile', age: 1, nose: 1.25, broad: 0.93, wide: 0.97 },
    rain: 'The bus runs about six minutes late in the rain. The driver takes the bends gently.',
    night: 'The last bus has gone. I like to sit a bit longer, now it\'s cooler.',
    chat: [
      'It\'s due in twenty minutes. Sit down, if you like. There\'s room.',
      'You came round that bend well. Third gear, nice and early. A lot of people leave it too late.',
      'I look for shells while I wait. The best ones turn up after a windy night.',
    ],
  },
  {
    id: 'sachiko', name: 'Sachiko', ...by('cafe', -3.6, 7.2, 0.15), festival: [76.5, 141.8, -2.7], doing: ['sweep', 'write'],
    look: { umbrella: '#56897a', height: 0.98, girth: 1.0, hair: '#6b4532', hairStyle: 'bun', hat: 'scarf', hatColor: '#e0a24a', skin: '#e8b795', top: '#e2a184', sleeves: 'short', bottoms: '#3f6b5c', outfit: 'skirt', longSkirt: true, accent: '#e0a24a', towel: null, boots: false, shoes: '#6b4c3a', hands: 'hips', cheeks: 1.12, nose: 0.9, bust: true, broad: 0.95, wide: 1.02, smile: 0.8 },
    rain: 'Come in, you\'re soaked! I\'ll find you a towel. Everybody\'s staying for a second cup today.',
    night: 'I\'m closed, but the kettle\'s still hot. Do you want one to take with you?',
    chat: [
      'Where are you off to today? Tell me when you get back. I like to know what\'s going on over there.',
      'Genzo\'s been here since seven. He\'s had one coffee. He says he\'s waiting for the wind.',
      'When your grandfather stopped driving, I cooked with whatever I could carry home. It was a lot of onions. I\'m so glad you came.',
    ],
  },
  {
    id: 'umeda', name: 'Chef Umeda', ...by('restaurant', -2.2, 5.8, 0.1), festival: [66.5, 142.8, 2.2], doing: ['write', 'stretch'],
    look: { umbrella: '#efe9d8', height: 1.05, girth: 1.22, hair: '#3a3430', hairStyle: 'short', hat: 'scarf', hatColor: '#33557a', skin: '#d6a27c', top: '#f7f5ee', sleeves: 'long', bottoms: '#434a54', outfit: 'trousers', layer: 'cook', layerColor: '#33557a', accent: '#2c4a6c', towel: null, boots: false, shoes: '#33333a', moustache: '#3a3430', hands: 'behind', age: 0.4, nose: 1.2, jaw: 1.15, cheeks: 1.15, broad: 1.12, wide: 1.05, smile: 0.6 },
    rain: 'Squid! In this weather, they come right in. Has Genzo gone out? Go and ask him. Please!',
    night: 'The kitchen\'s shut. But you look terrible. Sit, I\'m heating some soup.',
    chat: [
      'Smell this. Go on. That was in the ground two hours ago! You can\'t buy that in a city.',
      'I won\'t cook a fish that came yesterday. If there\'s nothing today, there\'s soup, and I tell people so.',
      'What are you growing? Pick it small! Everybody waits too long, and then it tastes of water.',
    ],
  },
  {
    id: 'daigo', name: 'Daigo', ...by('garage', 3.2, 6.6, -0.35), festival: [84.5, 140.4, -1.3], doing: ['drink', 'stretch'],
    look: { umbrella: '#66707c', height: 1.05, girth: 1.1, hair: '#2a2320', hairStyle: 'tuft', hat: 'band', hatColor: '#3f6f8f', skin: '#cc946d', top: '#e9e4d6', sleeves: 'short', bottoms: '#a9623c', outfit: 'trousers', layer: 'tied', accent: '#3d4a55', towel: null, shoes: '#3a3431', hands: 'hips', nose: 1.12, jaw: 1.12, broad: 1.13, chin: 1.04, smile: 0.7, wears: ['wrench'] },
    rain: 'Hear that rattle? Loose roof sheet, second from the end. I\'ll get to it when it\'s dry.',
    night: 'I\'m just finishing a weld. Don\'t look at it! Right, you can look now.',
    chat: [
      'Pop the seat up when you\'ve got a minute. I want to hear how she\'s idling.',
      'Let her warm up for a minute before you pull away. She\'s got small pistons and cold oil. She\'ll last longer.',
      'That\'s salt, that rust. Rinse underneath when you\'ve been along the coast road.',
      'I go camping when it\'s quiet here. I drive up to the pass, put the tent up, and nobody can find me to ask about their moped.',
    ],
  },
  {
    id: 'riku', name: 'Riku', ...by('hall', -3.779, 7.927, 0.08), festival: [68.4, 145, 2.8], doing: ['write', 'stretch'],
    look: { umbrella: '#48a0c4', height: 1.0, girth: 0.94, hair: '#2b2522', hairStyle: 'tuft', hat: 'none', skin: '#e2b490', top: '#74a7bd', sleeves: 'short', bottoms: '#48566a', outfit: 'trousers', cut: 'shorts', socks: ['#f3efe4', '#f3efe4'], accent: '#3a5a70', towel: null, boots: false, shoes: '#eee9dc', glasses: true, hands: 'loose', nose: 0.95, wide: 0.97, smile: 0.7, wears: ['satchel'] },
    rain: 'I\'ve moved all the notes under cover and put them in order. If you can\'t read one, ask me. I\'ve got copies.',
    night: 'I finished at five. I just wanted to get tomorrow\'s list done.',
    chat: [
      'You\'ve been getting through the board faster than I can fill it. I had to buy more pins!',
      'I do the hall, the post, lost property and the brass band. If you know anybody who plays the trumpet, please tell me.',
      'Has anybody over there lost a sandal? It\'s a left one. I\'ve had it since May.',
    ],
  },
  {
    id: 'kiyo', name: 'Kiyo', ...by('teahouse', 1.6, 7.4, -0.142), festival: [64, 145.6, 2.2], doing: ['drink', 'sweep'],
    look: { umbrella: '#7a9a5c', height: 0.91, girth: 1.0, stoop: 0.12, hair: '#b9b3ab', hairStyle: 'bun', hat: 'scarf', hatColor: '#eef0e2', skin: '#d5a47e', top: '#5f8455', pattern: 'check', sleeves: 'long', bottoms: '#5a4a63', outfit: 'trousers', cut: 'gathered', layer: 'vest', layerColor: '#a8483c', layerTrim: '#3a2f3a', accent: '#c9543f', towel: null, boots: false, shoes: '#4d4438', hands: 'behind', eyes: 'smile', age: 0.9, cheeks: 1.1, bust: true, broad: 0.92, chin: 0.95 },
    rain: 'This is the right sort of rain. Light, and no wind. The leaves will be softer tomorrow.',
    night: 'Sit down for a cup before you drive back. This one won\'t keep you awake.',
    chat: [
      'Sixty seconds, and not quite boiling. If it\'s bitter, you waited too long.',
      'You came a long way. Sit down first, and then tell me what you need.',
      'The deer have been at the top row again. I leave them that one now, and they leave me the rest.',
    ],
  },
  {
    id: 'nagi', name: 'Nagi', ...by('boatyard', -9.6, -3.6, -2.842), festival: [86.4, 142.6, -2.2], doing: ['write', 'stretch', 'drink'],
    look: { umbrella: '#2f6a80', height: 1.02, girth: 1.0, hair: '#2e2a2c', hairStyle: 'tail', hat: 'band', hatColor: '#2f6a80', skin: '#c9946c', top: '#d8d3c4', sleeves: 'short', bottoms: '#6a5f4c', outfit: 'trousers', layer: 'vest', layerColor: '#2f6a80', layerTrim: '#234c5c', accent: '#c2703a', towel: '#d9a05a', shoes: '#4a4038', hands: 'hips', jaw: 0.95, nose: 0.9, iris: '#3f5a66', bust: true, broad: 1, chin: 0.98, smile: 0.45, wears: ['pencil'] },
    rain: 'I\'m letting the rain test the deck. I\'ve marked where it\'s coming through. Two places.',
    night: 'I should stop. I can\'t see the grain any more. I\'ll just do this edge.',
    chat: [
      'Is that cedar? In your truck bed? Sorry. Hello. Is it, though?',
      'Kitaura had forty boats once. There are two now, and the one I\'m building. I\'d like to get it back to ten.',
      'I don\'t get many visitors. You can stay and watch, if you don\'t mind me not talking.',
    ],
  },
  {
    id: 'setsu', name: 'Setsu', ...by('onsen', -1.614, 6.717, 0.15), festival: [78.4, 145.4, 3], doing: ['sweep', 'idle'],
    look: { umbrella: '#8c3f5a', height: 0.98, girth: 0.98, hair: '#2f2523', hairStyle: 'bun', hat: 'none', skin: '#ecc3a2', top: '#7f4a66', bottoms: '#7f4a66', outfit: 'robe', accent: '#e3c069', towel: null, boots: false, shoes: '#f0ebe0', hands: 'behind', age: 0.35, nose: 0.9, jaw: 0.95, bust: true, broad: 0.9, wide: 0.96, smile: 0.4, wears: ['comb'] },
    rain: 'I like the bath best in the rain. Most people stay away, so you\'d have it to yourself.',
    night: 'It\'s a long drive back in the dark. Stop and rest first if you\'re tired.',
    chat: [
      'Welcome to Yunohana. The bath\'s open if you\'d like a rest before you drive back.',
      'Monkeys come down to the bath when it snows. If you\'re here in winter, come and see.',
      'I can see your lights from the bay road, so I put the kettle on. It should be ready about now.',
    ],
  },
  {
    id: 'hoshino', name: 'Dr. Hoshino', ...by('observatory', 2.4, 7.4, 0.2), festival: [61, 141.4, 1.4], doing: ['write', 'lookOut', 'stretch'],
    look: { umbrella: '#2a3558', height: 1.06, girth: 0.93, hair: '#5a5450', hairStyle: 'curly', hat: 'none', skin: '#dcae8a', top: '#4a5478', sleeves: 'long', bottoms: '#5d5a54', outfit: 'coat', accent: '#e8d9a8', towel: null, boots: false, shoes: '#4a3a30', glasses: true, hands: 'loose', age: 0.4, nose: 1.1, eyes: 'open', iris: '#3a4a6a', wide: 0.96, chin: 1.05, smile: 0.6, wears: ['pens'] },
    rain: 'Cloud! All the way up! I might actually have to sleep tonight.',
    night: 'Oh, good, you\'re here! Turn round. No, higher. Did you see it?',
    chat: [
      'Is it morning? I thought it was still yesterday. Have you got anything to eat?',
      'Could you dip your headlamps on the last bend? You\'re the brightest thing I\'ve seen all week, and I\'ve been looking at Jupiter.',
      'I found a new asteroid! It\'s only small. I\'ve asked if I can call it Sachiko.',
    ],
  },
  {
    id: 'kanbe', name: 'Kanbe', ...by('sawmill', 0, 6.223, -0.056), festival: [88.6, 139.6, -1.6], doing: ['drink', 'stretch', 'idle'],
    look: { umbrella: '#4a5a40', height: 1.12, girth: 1.24, hair: '#3a302a', hat: 'beanie', hatColor: '#a4553c', skin: '#c28d67', top: '#a8503c', pattern: 'check', sleeves: 'long', bottoms: '#54493c', outfit: 'trousers', layer: 'vest', layerColor: '#6b6a3f', layerTrim: '#4a4a2c', accent: '#54493c', towel: null, beard: '#4a3c33', shoes: '#4a3a2c', hands: 'loose', eyes: 'sleepy', nose: 1.3, jaw: 1.15, broad: 1.2, wide: 1.04, smile: 0.15 },
    rain: '...Wet. Wood\'s slippery. Mind your feet.',
    night: '...Owl. Listen.',
    chat: [
      'Cedar\'s good this year.',
      '...You brake late on the hill. Use a lower gear.',
      '...I don\'t talk much. You can stay, though.',
    ],
  },
  {
    id: 'aoi', name: 'Aoi', ...by('school', -1, 5.4, 0.071), festival: [75.2, 146.6, 3.1], doing: ['write', 'lookOut'],
    look: { umbrella: '#5aa0a8', height: 0.98, girth: 0.95, hair: '#3b2a26', hairStyle: 'long', hat: 'none', skin: '#edc0a0', top: '#f4eee0', sleeves: 'short', bottoms: '#4f7f8c', outfit: 'skirt', accent: '#e0a24a', towel: null, boots: false, shoes: '#7a4a3a', hands: 'loose', nose: 0.85, jaw: 0.94, bust: true, broad: 0.92, wide: 0.97, smile: 0.7, wears: ['whistle', 'clip'] },
    rain: 'They\'ve been indoors all day, all nine of them. Can you hear that? That\'s them being quiet.',
    night: 'I\'m still marking. Kenta was asked about fractions, and he\'s written four pages about a whale. It\'s rather good.',
    chat: [
      'We\'ve got a chart on the wall of how many trips you make. They\'re using it for their sums.',
      'If you\'ve got ten minutes one day, would you come in and tell them about the mainland? Most of them have never been.',
      'I give up when your truck goes past. They all run to the window, so I go and look too.',
    ],
  },
  {
    id: 'kenta', name: 'Kenta', ...by('playground', -2.4, 2.4, 0.371), festival: [70.6, 146.4, 2.9], doing: ['cheer', 'lookOut', 'stretch'],
    look: { umbrella: '#e2c23c', child: true, hair: '#2a2220', hairStyle: 'tuft', hat: 'none', skin: '#e4b48e', top: '#f0ebdc', pattern: 'stripe', sleeves: 'short', bottoms: '#3f5f8a', outfit: 'trousers', cut: 'shorts', socks: ['#f0eadc', '#f0eadc'], accent: '#d3533c', towel: null, boots: true, shoes: '#e2b23c', hands: 'loose', cheeks: 1.2, nose: 0.8, broad: 0.88, freckles: 0.9, smile: 1, wears: ['plaster'] },
    rain: 'I\'m not even cold! I\'ve been out here for an HOUR!',
    night: 'I\'m allowed up! Dr. Hoshino says there\'s a planet, and he wrote my mum a note!',
    chat: [
      'How fast does it go? Does it go fifty? Did you ever do fifty?',
      'Have you got anything in the back? Can I see? What is it? Is it heavy?',
      'I looked for the whale before school, and I\'m looking again after. You can look too, but if you see it you have to tell me.',
    ],
  },
];
