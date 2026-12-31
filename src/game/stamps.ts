import type { SiteId } from '../world/layout';

export interface Stamp {
  id: string; name: string; jp: string;
  /** Pencilled on the page while it's empty. */
  note: string;
  /** What you'd write under it. */
  mine: string;
  /** Where its stand is, from the middle of a site. */
  at: [site: SiteId, x: number, z: number, yaw: number];
}

/** The pages he never filled. Every one is a place he drove past with something in the back. */
export const STAMPS: Stamp[] = [
  { id: 'station', name: 'Nogawa roadside station', jp: '野川', at: ['station', 2.5, 1.25, 0], note: 'Stopped here four hundred times, engine running. They say the rice smells of something.', mine: 'It smells of rice cooking. I stopped for lunch.' },
  { id: 'teahouse', name: 'The tea hills', jp: '茶山', at: ['teahouse', -3, 6.5, 0.15], note: 'Kiyo puts the kettle on when she hears a truck. I always had to be somewhere.', mine: 'Kiyo had the kettle on. You can see the whole road from here.' },
  { id: 'boatyard', name: 'Kitaura boatyard', jp: '北浦', at: ['boatyard', -2.4, -6.1, Math.PI], note: 'There are three little islands. Nagi\'s mother offered to row me out. Next week, I said.', mine: 'Three islands. I counted them for him.' },
  { id: 'onsen', name: 'The hot spring inn', jp: '湯', at: ['onsen', -4, 6.5, 0.1], note: 'Delivered the towels for this bath for eleven years. Never once got wet.', mine: 'I got in. I\'m going to tell him what he missed.' },
  { id: 'fishhall', name: 'Hamasaki market', jp: '浜崎', at: ['fishhall', 4.5, 5, 0], note: 'Go before it is light. Everybody shouts. It is meant kindly.', mine: 'He was right about the shouting.' },
  { id: 'passview', name: 'The top of the pass', jp: '峠', at: ['passview', -4.75, 0.5, 0], note: 'Second gear all the way up, and then you daren\'t stop, or she won\'t start again.', mine: 'I stopped, and she started again first time.' },
  { id: 'foxshrine', name: 'The fox shrine', jp: '稲荷', at: ['foxshrine', -3.6, 4.4, 0.2], note: 'Something looks at you from the trees here. Take it a fish. I only ever waved.', mine: 'Something moved in the trees. I waved, too.' },
  { id: 'upstore', name: 'Okuyama', jp: '奥山', at: ['upstore', 7, 2.75, 0], note: 'They would give their front teeth for a box of mackerel. Mind the ice.', mine: 'It\'s cold up here, even in the sun. The store has a stove.' },
  { id: 'observatory', name: 'The observatory', jp: '星', at: ['observatory', 2.5, 7.25, 0], note: 'Go at night. I never did. My lamps were not up to it.', mine: 'I came up after dark, like he said. I\'ve never seen so many stars.' },
  { id: 'sawmill', name: 'The sawmill', jp: '杉', at: ['sawmill', -4, 6.5, 0.1], note: 'You can smell it two bends before you see it. Best timber on the coast, and half the price of town.', mine: 'I smelled it two bends before, just like he said.' },
  { id: 'beachstop', name: 'Hino Beach', jp: '日野浜', at: ['beachstop', 2.25, 3.5, 0], note: 'Your grandmother wanted to stop here. We had ice on. It was melting.', mine: 'I stopped, and took my shoes off. The water\'s warm.' },
  { id: 'lighthouse', name: 'The lighthouse at Cape Hino', jp: '灯台', at: ['lighthouse', -3.25, 6.5, 0.1], note: 'The end of everything. Shimizu says you can go up. Ninety-one steps. My knees said no.', mine: 'This is as far as you can drive. Ninety-one steps, and I did them all.' },
];
/** The ones he did fill, on his days off. All six of them. */
export const HIS: Pick<Stamp, 'id' | 'name' | 'jp' | 'mine'>[] = [
  { id: 'harbour', name: 'Minato harbour', jp: '港', mine: 'Ferry late.' }, { id: 'shrine', name: 'The shrine', jp: '神社', mine: 'Steps: too many.' }, { id: 'lookout', name: 'The lookout', jp: '展望', mine: 'With H. Rain.' },
  { id: 'beach', name: 'West Beach', jp: '西浜', mine: 'Ono asleep.' }, { id: 'school', name: 'The school', jp: '学校', mine: 'Sports day. Lost.' }, { id: 'whale', name: 'Whale Point', jp: '鯨岬', mine: 'No whale.' },
];
export const PAGES = STAMPS.length + HIS.length;
