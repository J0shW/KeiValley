import type { CargoKind } from '../cargo/CrateModels';
import type { VillagerId } from './cast';

/**
 * Favours: carry real things to real places. No timers, no money. Everything about a favour is
 * data, so adding one means adding an entry here.
 */
export interface Favour {
  id: string;
  title: string;
  from: VillagerId;
  to: VillagerId;
  /** Favours that must be finished first. */
  after?: string[];
  need: Partial<Record<CargoKind, number>>;
  /** Where the goods wait. Topped up if the island has run short. */
  pickup: [number, number];
  drop: { x: number; z: number; r: number };
  offer: string[];
  /** Asked again before it's done. */
  remind: string;
  thanks: string[];
}

export const FAVOURS: Favour[] = [
  {
    id: 'mikan', title: 'Mikan for the shop', from: 'haru', to: 'hayashi', need: { mikan: 2 }, pickup: [70, 109.2], drop: { x: 100.8, z: 121.6, r: 3 },
    offer: [
      'There you are. I picked two crates of mikan this morning and then remembered I am eighty-one.',
      'They are stacked beside your truck. Would you run them along to Mrs. Hayashi at the shop?',
      'Set them down out front. And try one on the way. I counted them, but I will pretend I did not.',
    ],
    remind: 'Two crates of mikan, next to your truck. The shop is just along the road.',
    thanks: [
      'Haru\'s mikan! People have been asking since Monday.',
      'She sent you with exactly two crates? She must like you. I usually have to beg for one.',
      'Word gets around, you know. A truck and a kind driver. You will be busy by tomorrow.',
    ],
  },
  {
    id: 'fish', title: 'Fish on ice', from: 'genzo', to: 'tomoe', after: ['mikan'], need: { fish: 2 }, pickup: [41.6, 139.6], drop: { x: -49, z: 42.6, r: 3.4 },
    offer: [
      'You are the one with the truck. Good. Mine is in the harbour. Do not ask.',
      'Two boxes of horse mackerel for Tomoe at the farm. They are on ice by the co-op door.',
      'She trades me rice for them. It is the only bank I trust.',
    ],
    remind: 'Two fish boxes, by the co-op. Tomoe\'s farm is inland, past the paddies.',
    thanks: ['Oh, they are still cold! Genzo said he would come himself. In March.', 'I will salt half of these tonight. Thank you, truly.'],
  },
  {
    id: 'bento', title: 'Lunch for a painter', from: 'hayashi', to: 'mika', after: ['mikan'], need: { parcelSmall: 1 }, pickup: [100.4, 118.2], drop: { x: 56, z: -67.4, r: 3 },
    offer: [
      'Could you do me a small one? Mika went up to the lookout at dawn and left her lunch on my counter.',
      'It is the little parcel out front. Take the pass road and then the gravel, all the way to the top.',
      'Go gently. There is soup.',
    ],
    remind: 'The small parcel, up to Mika at the lookout. Mind the soup.',
    thanks: ['My lunch! I had started looking at the pine cones.', 'Stay a minute. You drove all the way up, you may as well have the view.'],
  },
  {
    id: 'lamp', title: 'Glass for the lighthouse', from: 'hayashi', to: 'keeper', after: ['bento'], need: { parcel: 1 }, pickup: [99.7, 118], drop: { x: -104.6, z: 206.6, r: 3 },
    offer: [
      'The ferry left a parcel for Mr. Shimizu at the lighthouse. It says "glass" on it three times.',
      'Follow the coast road west, then the gravel out along the cape.',
    ],
    remind: 'Any sound parcel marked for the lighthouse. Coast road west, then out along the cape.',
    thanks: ['Is that the new pane? They told me autumn!', 'The light does not need me any more, but its windows still do. Thank you.'],
  },
  {
    id: 'rice', title: 'An offering of rice', from: 'tomoe', to: 'priest', after: ['fish'], need: { rice: 1 }, pickup: [-49, 37], drop: { x: 129.6, z: 67.6, r: 3.2 },
    offer: [
      'First sack of the year always goes to the shrine. It is by the barn, tied with red string. Well, it was red.',
      'You can drive as far as the steps. After that it is you, the sack, and your conscience.',
    ],
    remind: 'One sack of rice for the hilltop shrine. The steps start from the lane behind the village.',
    thanks: ['You carried that up all of the steps? Sit. Breathe. The view is free.', 'Tomoe\'s family has sent the first sack for two hundred years. Never by kei truck, I think, until lately.'],
  },
  {
    id: 'tools', title: 'Something for the beach', from: 'keeper', to: 'ono', after: ['lamp'], need: { crate: 1 }, pickup: [-99, 206.8], drop: { x: -198.4, z: 32.6, r: 3 },
    offer: [
      'Ono lent me his tools in the spring. He has been too polite to mention it, so he mentions it to everyone.',
      'The crate is packed. He will be down at West Beach, by the bus stop, not taking the bus.',
    ],
    remind: 'The wooden crate, to old Ono at West Beach.',
    thanks: ['My tools! Shimizu had them? I never said a word.', 'Good. Now I can mend the bench, and sit on it, and watch the bus.'],
  },
  {
    id: 'festival', title: 'The summer festival', from: 'priest', to: 'genzo', after: ['fish', 'bento', 'lamp', 'rice', 'tools'], need: { tomato: 1, longCrate: 1, mikan: 1 }, pickup: [-46, 39], drop: { x: 72, z: 140, r: 5 },
    offer: [
      'I have been hearing your engine all over the island. So has everyone else, which gives me an idea.',
      'We have not held the harbour festival in six years. Too few hands. Too few wheels.',
      'Bring the long crate of lanterns from Tomoe\'s barn, a crate of tomatoes, and a crate of mikan, down to the quay by the pier.',
      'Genzo will see to the rest. I will see to the weather.',
    ],
    remind: 'Lanterns in the long crate, tomatoes, and mikan, down on the quay.',
    thanks: ['That is everything. Stand back a moment. No, further. Mind the rope.', 'EVERYONE! LANTERNS!'],
  },
];
