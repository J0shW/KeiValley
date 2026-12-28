import type { Job } from '../game/Deliveries';
import type { State } from '../game/State';

/**
 * Letters: errands that never go up on the board. Each comes once, on a morning after what it hangs on
 * has happened, and never two on the same day. Taking one on makes an ordinary job of it.
 */
export interface Letter {
  id: string; jp: string; from: string; lines: string[];
  /** Story quests that have to be finished first, and deliveries made. */
  after: string[]; delivered?: number;
  job: Omit<Job, 'id' | 'kind' | 'reward'>;
}
const MARK = 'mail-';

export const LETTERS: Letter[] = [
  {
    id: 'sandals', jp: '祖父より', from: 'A favour, from Grandpa', after: ['garden'],
    lines: ['Dear you,', 'I am at an inn with thin walls, and have just remembered something at two in the morning.', 'I borrowed Father Asahi\'s good sandals for my sister\'s wedding. That was the spring you were born. They are in a parcel on the porch, and have been since I moved them there to remember them.', 'Take them up for me. If he asks, they were never late. They were resting.', 'Grandpa'],
    job: { title: 'Resting sandals', note: 'The parcel on the porch at home, up to Father Asahi at the shrine.', need: { parcelSmall: 1 }, from: 'home', to: 'shrine', who: 'priest', thanks: 'My sandals! I have been barefoot in spirit for years. Did he say they were late? No? Then neither did I.' },
  },
  {
    id: 'den', jp: 'けんたより', from: 'In orange crayon', after: ['ledger'], delivered: 4,
    lines: ['DEAR TRUCK,', 'We are making a den under the whale. It is a secret, so do not tell Miss Aoi. She gave us the box of things for it.', 'It is outside the school. It is too heavy, even with six of us. We tried with nine, but three of them were sitting on it.', 'You can come in the den. You have to say the password. I will tell you when I have thought of it.', 'Kenta'],
    job: { title: 'Secret den supplies', note: 'The crate outside the school, to Whale Point. Tell nobody. Tell Kenta.', need: { crate: 1 }, from: 'school', to: 'whale', who: 'kenta', thanks: 'You did it! The password is "truck". You can remember that one. You have got one.' },
  },
  {
    id: 'painting', jp: '美佳より', from: 'With paint on the envelope', after: ['tools'],
    lines: ['Hello,', 'I have painted Mr. Ono\'s bench with him not on it. It is the first time I have got the wind right.', 'He would never take it from me. He would say it was too good, and then talk about the bus. So I have left it at the hall, wrapped up. You could just happen to be passing.', 'Do not let him pay you. He will try with a fish.', 'Mika'],
    job: { title: 'The bench, without Ono', note: 'A wrapped painting at the hall, for old Ono at West Beach.', need: { parcel: 1 }, from: 'hall', to: 'beach', who: 'ono', thanks: 'That is my bench. And that is the short plank. She has put the short plank in. ...I have a fish here, if you would like it. No?' },
  },
  {
    id: 'clock', jp: '灯台より', from: 'The lighthouse, Cape Hino', after: ['tools'], delivered: 10,
    lines: ['Good evening,', 'It is very quiet here since the light went automatic. I did not notice for the first eleven years.', 'I am told there is a tall clock at the community hall that nobody will wind, because it strikes thirteen. I should like that very much. It would give us something to disagree about.', 'It ought to travel lying on something soft. So ought I.', 'Shimizu'],
    job: { title: 'The clock that strikes thirteen', note: 'The tall clock from the hall, out to the lighthouse on Cape Hino.', need: { clock: 1 }, from: 'hall', to: 'lighthouse', who: 'keeper', thanks: 'Listen. Ten, eleven, twelve... thirteen. Wonderful. It is quite wrong, and it is company.' },
  },
  {
    id: 'pillow', jp: '宿より', from: 'The hot spring inn', after: ['tea', 'cedar'],
    lines: ['Dear driver,', 'I am told that Nagi sleeps in the boat. Not on a boat. In the boat, on the slip, on a heap of sawdust, so that nobody can start without her.', 'I run an inn. I cannot know a thing like that and do nothing about it.', 'There is a bundle of bedding by my door. Say it was left over. We have never in our history had any left over.', 'Setsu'],
    job: { title: 'Left over bedding', note: 'A bundle of bedding from the inn, to Nagi at the Kitaura boatyard.', need: { futon: 1 }, from: 'onsen', to: 'boatyard', who: 'nagi', thanks: 'Left over. From an INN. ...It smells of cedar and hot water. Tell her I am not going to cry on it. Tell her it was very dusty in here.' },
  },
  {
    id: 'pine', jp: '友より', from: 'No name, but it smells of mikan', after: ['notice'], delivered: 16,
    lines: ['To the truck,', 'A certain doctor of stars looks at things that are four hundred light years away, and has not watered a plant since March.', 'There is a small pine outside the shop. It needs very little. That is why I picked it.', 'You do not know who sent it. If you think you do, you are mistaken, and you should also eat more.', 'A friend'],
    job: { title: 'Something nearer than a star', note: 'The little pine outside the shop, up to Dr. Hoshino at the observatory.', need: { plantpot: 1 }, from: 'shop', to: 'observatory', who: 'hoshino', thanks: 'A pine. It is alive, and it is only one metre away. I hardly know how to look at it. Was it Haru? It was Haru.' },
  },
  {
    id: 'tansu', jp: '祖父より', from: 'About the upstairs room', after: ['cedar', 'tea'], delivered: 20,
    lines: ['Dear you,', 'You will have wondered about the chest of drawers. It was your grandmother\'s. She and Setsu shared a room at the inn, the summer they both worked there, and shared that as well.', 'They drew lots for it when your grandmother married me. She won. Setsu said it was the worst thing about the wedding.', 'I think it has been here long enough. Have somebody help you down the stairs with it. Mind the third one.', 'Grandpa'],
    job: { title: 'Grandmother\'s drawers', note: 'The chest on the porch at home, to Setsu at the hot spring inn. Gently.', need: { tansu: 1 }, from: 'home', to: 'onsen', who: 'setsu', thanks: 'Oh. The second drawer still sticks. She put a comb in there and it... it is still here. Look. Forty-four years. Sit with me a minute, would you?' },
  },
];

export const mailed = (jobId: string) => jobId.startsWith(MARK);

/** What's in the letterbox, apart from postcards. */
export class Mail {
  constructor(private state: State, private done: (quest: string) => boolean) {}
  private get log() { return (this.state.s.mail ??= { read: [], day: 0 }); }
  get read() { return LETTERS.filter((l) => this.log.read.includes(l.id)); }
  /** The one waiting, if there is one. */
  get waiting() { const { read, day } = this.log, { s } = this.state; return s.day <= day ? undefined : LETTERS.find((l) => !read.includes(l.id) && l.after.every(this.done) && s.delivered >= (l.delivered ?? 0)); }
  open(l: Letter) { this.log.read.push(l.id); this.log.day = this.state.s.day; return { ...l.job, id: MARK + l.id, kind: 'parcel' as const }; }
  /** Changed your mind: it goes back in the envelope for another day. */
  refold(jobId: string) { const log = this.log; log.read = log.read.filter((id) => MARK + id !== jobId); log.day = this.state.s.day; }
}
