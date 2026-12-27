import type { XZ } from '../world/layout';

/** Small things by the road. Nobody sends you to them, and there's nothing to gain but having stopped. */
export interface Find { id: string; road: string; at: XZ; side: 1 | -1; prompt: string; title: string; says: string[] }

export const FINDS: Find[] = [
  { id: 'jizo27', road: 'valley27', at: [170, -1130], side: 1, prompt: 'Look at the little statues', title: 'Three in red bibs', says: ['Three small stone figures, looking after the road.', 'Somebody has knitted them new bibs. One of them has a toy truck at his feet. It is white.'] },
  { id: 'bridgeview', road: 'route', at: [-70, -889], side: 1, prompt: 'Look through the viewer', title: 'Home, from here', says: ['You can see the whole island. The lighthouse, the lookout, the village behind its little quay.', 'It looks like something you could pick up.'] },
  { id: 'stand', road: 'paddies', at: [22, -1262], side: -1, prompt: 'Look at the stand', title: 'The honesty box', says: ['Aubergines, one hundred yen a bag. Nobody about. A tin with a slot in it.', 'You put a hundred yen in the tin. The tin is very full, and nobody has ever taken it.'] },
  { id: 'oldbus', road: 'pass', at: [292, -2292], side: 1, prompt: 'Look at the old bus', title: 'The last bus to Okuyama', says: ['A bus, up to its windows in ferns. The blind on the front still says OKUYAMA.', 'It got within two kilometres. Somebody has been growing mushrooms on the back seat.'] },
  { id: 'passfox', road: 'pass', at: [690, -2405], side: -1, prompt: 'Look at the little shrine', title: 'Tofu for the fox', says: ['A slice of fried tofu on a clean saucer. Still warm.', 'There is not a house for two kilometres. You decide not to think about it.'] },
  { id: 'cedarjizo', road: 'cedar', at: [1320, -2440], side: -1, prompt: 'Look at the little statues', title: 'Kanbe\'s hats', says: ['Three stone figures, each in a very small straw hat.', 'The stitching is extremely good. On the inside of one it says: "Kanbe. Do not tell anyone."'] },
  { id: 'cedarbench', road: 'cedar', at: [1400, -2190], side: 1, prompt: 'Sit a moment', title: 'Cedars', says: ['Straight up, all of them, as far as you can see.', 'Cedar, damp earth, and warm brakes. It is a very good smell.'] },
  { id: 'rocks', road: 'capeway', at: [2214, -838], side: 1, prompt: 'Look at the rocks', title: 'Married', says: ['Two rocks, tied together with a rope as thick as your arm. A new rope, every New Year.', 'The small one leans in a little. They have been married for four hundred years.'] },
  { id: 'capeview', road: 'capeway', at: [2556, -318], side: 1, prompt: 'Look through the viewer', title: 'The far side', says: ['Nothing but sea, all the way to the edge.', 'On the frame somebody has scratched: "I waited here. She came on the bus." And below it, in other writing: "The bus was early."'] },
  { id: 'westview', road: 'west', at: [-350, -850], side: -1, prompt: 'Look through the viewer', title: 'Under the bridge', says: ['The bridge from the side, and one fishing boat going underneath it.', 'The fisherman waves. He cannot possibly see you. You wave back.'] },
  { id: 'bayview', road: 'bay', at: [740, -1345], side: -1, prompt: 'Look through the viewer', title: 'The other bridge', says: ['The whole bay, and Route 27 going over it on its long legs.', 'You can count the lorries. There is one. Now there are none.'] },
  { id: 'starshrine', road: 'startrack', at: [1300, -2664], side: -1, prompt: 'Look at the little shrine', title: 'For the ones up there', says: ['A row of glass marbles, laid out on the step in a pattern.', 'It takes a while to see it. The Plough. One marble has been moved, and there is a note in Dr. Hoshino\'s writing: "Corrected."'] },
];
