import type { Look } from '../player/CharacterModel';

export type VillagerId = 'haru' | 'hayashi' | 'genzo' | 'tomoe' | 'priest' | 'keeper' | 'mika' | 'ono';

export interface VillagerDef {
  id: VillagerId;
  name: string;
  /** Where they spend the day, and which way they face (radians, 0 = +z). */
  x: number; z: number; yaw: number;
  /** Their place at the summer festival. */
  festival: [number, number, number];
  look: Look;
  /** Strolls between here and home. */
  stroll?: [number, number];
  /** Said now and then when it's wet, or late. */
  rain: string;
  night: string;
  /** Small talk, one remark per visit. */
  chat: string[];
}

export const CAST: VillagerDef[] = [
  {
    id: 'haru', name: 'Haru', x: 87, z: 114.6, yaw: 0.2, festival: [66, 139.6, 0.6],
    look: { umbrella: '#8a5a66', height: 0.92, girth: 1.08, stoop: 0.24, hair: '#c9c6c0', hairStyle: 'bun', hat: 'none', skin: '#d8ab88', top: '#8d7f9a', sleeves: 'long', bottoms: '#5b5148', outfit: 'apron', accent: '#d5cdb9', towel: null, boots: false, shoes: '#4a3a32', hands: 'behind' },
    rain: 'Good rain, this. The mikan will be sweeter for it. My knees will not.',
    night: 'Still up? So am I. At my age sleep is more of a suggestion.',
    chat: [
      'That truck has been running since before my knees gave out. Now it runs better than I do.',
      'If the swallows fly low, bring the washing in. They were low this morning.',
      'You drive just like your grandfather. Slower on the corners, though. Good.',
    ],
  },
  {
    id: 'hayashi', name: 'Mrs. Hayashi', x: 103.4, z: 120.2, yaw: 0, festival: [71, 137.8, 0.1],
    look: { umbrella: '#355a78', height: 0.96, girth: 1.02, hair: '#2a211d', hairStyle: 'bob', hat: 'none', skin: '#dcb08c', top: '#d9d4c6', sleeves: 'long', bottoms: '#4b4f5a', outfit: 'apron', accent: '#8c3b32', towel: null, boots: false, shoes: '#3b3430', glasses: true, hands: 'hips' },
    rain: 'Everyone wants umbrellas when it rains. I have one left. You are looking at it.',
    night: 'I should have closed hours ago. But then who would you talk to?',
    chat: [
      'The ferry brings bread on Tuesdays. By Wednesday it is all gone, and it is always Haru.',
      'Mind the vending machine. It gives you hot coffee whatever you press.',
      'I like it when you park outside. Makes the shop look busy.',
    ],
  },
  {
    id: 'genzo', name: 'Genzo', x: 47.5, z: 138.4, yaw: 1.3, stroll: [62, 141.5], festival: [79, 139.4, -0.5],
    look: { umbrella: '#3a4550', height: 1.03, girth: 1.16, hair: '#6a645e', hat: 'cap', hatColor: '#2c4256', skin: '#b98360', top: '#3e5566', sleeves: 'long', bottoms: '#3a4a3f', outfit: 'overalls', accent: '#3a4a3f', towel: '#d8d4c8', beard: '#837c74', shoes: '#27302c', hands: 'behind' },
    rain: 'This is not rain. This is the sea being friendly.',
    night: 'Squid boats are out. See their lights? Like a second village.',
    chat: [
      'Wind is coming round to the south. Good for squid, bad for hats.',
      'My boat is older than you are. We have an understanding.',
      'Drive off my pier again and I will charge you mooring.',
    ],
  },
  {
    id: 'tomoe', name: 'Tomoe', x: -52.5, z: 41, yaw: 0.35, festival: [83, 137.4, -0.7],
    look: { umbrella: '#7a8a4a', height: 0.99, hair: '#2b201b', hairStyle: 'bob', hat: 'straw', accent: '#5b7a5a', skin: '#c9946c', top: '#7d8f9c', sleeves: 'long', bottoms: '#54503f', outfit: 'trousers', towel: '#c7a89a', shoes: '#4b4a3a', hands: 'hips' },
    rain: 'The paddies are happy. I am standing here being happy for them.',
    night: 'Hear that? Told you it was frogs.',
    chat: [
      'Everyone photographs the paddies in June. Nobody comes to help weed them in June.',
      'You can hear the rice grow at night. Or it is frogs. Probably frogs.',
      'The gravel road wants to be driven gently. So do the crates.',
    ],
  },
  {
    id: 'priest', name: 'Father Asahi', x: 131.6, z: 66.2, yaw: -0.65, festival: [74.5, 136.2, 0],
    look: { umbrella: '#a03c32', height: 1.01, hair: '#6d6a68', hairStyle: 'none', hat: 'none', skin: '#cf9f7b', top: '#e7e3d8', bottoms: '#6f8a92', outfit: 'robe', accent: '#5c757d', towel: null, boots: false, shoes: '#d8d2c2', hands: 'behind' },
    rain: 'Rain on cedar. We have no bell half as good.',
    night: 'Mind the steps in the dark. The lanterns do what they can.',
    chat: [
      'One hundred and some steps. I have counted them often, and never got the same number.',
      'The big cedar was here before the shrine. We are its guests, really.',
      'Bow, clap twice, bow again. Or just enjoy the shade. That counts too.',
    ],
  },
  {
    id: 'keeper', name: 'Mr. Shimizu', x: -102.4, z: 208.4, yaw: 2.6, festival: [62.5, 137, 0.8],
    look: { umbrella: '#2b3440', height: 1.05, girth: 0.95, hair: '#8f8a84', hat: 'cap', hatColor: '#24303d', skin: '#cd9b77', top: '#dedbd0', sleeves: 'long', bottoms: '#2f3947', outfit: 'trousers', towel: null, boots: false, shoes: '#221f1e', glasses: true, stoop: 0.05, hands: 'behind' },
    rain: 'On days like this I stay near the light. In case it needs company.',
    night: 'There she goes, round and round. Best part of the day, the night.',
    chat: [
      'They automated the light in 1988. I come anyway. Somebody should say good evening to it.',
      'On a clear day you can see the mainland. On a very clear day you can ignore it.',
      'Thirty-one ships last night. I wave to all of them.',
    ],
  },
  {
    id: 'mika', name: 'Mika', x: 58.6, z: -69.6, yaw: 0.1, festival: [69, 142.6, 2.6],
    look: { umbrella: '#d3a03c', height: 0.97, girth: 0.94, hair: '#3a2820', hairStyle: 'bob', hat: 'none', skin: '#e0b392', top: '#b9893f', sleeves: 'short', bottoms: '#46586c', outfit: 'trousers', towel: null, boots: false, shoes: '#c9c4b8', hands: 'loose' },
    rain: 'My sky keeps running down the page. I think it is an improvement.',
    night: 'I have six blues for this and none of them are right.',
    chat: [
      'I came for one weekend to paint the harbour. That was in April.',
      'Look, from here the whole village fits behind my thumb.',
      'The light changes every ten minutes. My sandwiches do not last that long.',
    ],
  },
  {
    id: 'ono', name: 'Old Ono', x: -200.6, z: 31, yaw: 1.4, festival: [80.5, 142.4, -2.4],
    look: { umbrella: '#5b5348', height: 0.94, girth: 0.98, stoop: 0.17, hair: '#d4d1ca', hairStyle: 'none', hat: 'straw', hatColor: '#b99f6b', accent: '#4b4b48', skin: '#c08d68', top: '#a9a48f', sleeves: 'short', bottoms: '#6b6250', outfit: 'trousers', towel: '#e2ddd0', boots: false, shoes: '#5a4a3a', beard: '#d4d1ca', hands: 'behind' },
    rain: 'The bus will be late in this. I will wait. I was not going anywhere.',
    night: 'Last bus went. First bus is not long, if you are patient.',
    chat: [
      'The bus comes twice a day. I have never needed to be anywhere, but I like to see it arrive.',
      'Best beach on the island. Worst place to turn a truck around.',
      'Shells go on the left pocket, sea glass on the right. Otherwise it is chaos.',
    ],
  },
];
