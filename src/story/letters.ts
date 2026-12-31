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
    job: { title: 'Resting sandals', note: 'The parcel on the porch at home, up to Father Asahi at the shrine.', need: { parcelSmall: 1 }, from: 'home', to: 'shrine', who: 'priest', thanks: 'My good sandals! I\'d written those off. I had them down as a loss in the accounts. ...Did he say they weren\'t late? He did, didn\'t he?' },
  },
  {
    id: 'den', jp: 'けんたより', from: 'In orange crayon', after: ['ledger'], delivered: 4,
    lines: ['DEAR TRUCK,', 'We\'re making a DEN under the whale. It\'s a secret. Miss Aoi knows, because she gave us the box of things for it.', 'The box is outside the school. Six of us tried to carry it and we got as far as the gate. PLEASE can you bring it in your truck?', 'You can come in the den if you say the password. I haven\'t decided what it is yet.', 'Kenta'],
    job: { title: 'Secret den supplies', note: 'The crate outside the school, to Whale Point. It\'s a secret.', need: { crate: 1 }, from: 'school', to: 'whale', who: 'kenta', thanks: 'You did it! The password is TRUCK! I chose it for you! Don\'t tell the little ones.' },
  },
  {
    id: 'painting', jp: '美佳より', from: 'With paint on the envelope', after: ['tools'],
    lines: ['Hello,', 'I\'ve painted Mr. Ono\'s bench. I did it early, before he got there. I think the sky came out right. I\'m not sure about the sand.', 'I\'d like him to have it, but if I take it myself he\'ll say it\'s too good to give away. So I\'ve wrapped it up and left it at the hall. Would you take it to him?', 'He\'ll try to pay you. Please don\'t let him.', 'Mika'],
    job: { title: 'The bench, without Ono', note: 'A wrapped painting at the hall, for old Ono at West Beach.', need: { parcel: 1 }, from: 'hall', to: 'beach', who: 'ono', thanks: 'That\'s my bench. Look, she\'s even put the short plank in. ...That\'s where Isamu sits. Will you tell her thank you? I\'ll tell her myself, too, when I can.' },
  },
  {
    id: 'clock', jp: '灯台より', from: 'The lighthouse, Cape Hino', after: ['tools'], delivered: 10,
    lines: ['Good evening,', 'It has been very quiet here since the light became automatic. There used to be three of us.', 'I am told there is a tall clock at the community hall that nobody will wind, because it strikes thirteen. If nobody wants it, I should very much like to have it. I would enjoy the sound.', 'It should travel lying down, on something soft. I would be most grateful.', 'Shimizu'],
    job: { title: 'The clock that strikes thirteen', note: 'The tall clock from the hall, out to the lighthouse on Cape Hino.', need: { clock: 1 }, from: 'hall', to: 'lighthouse', who: 'keeper', thanks: 'Listen. Ten, eleven, twelve... thirteen. Wonderful. I shall not correct it. Thank you. It\'s good to hear something in the house.' },
  },
  {
    id: 'pillow', jp: '宿より', from: 'The hot spring inn', after: ['tea', 'cedar'],
    lines: ['Dear driver,', 'I hear that Nagi has been sleeping in the boat she\'s building, on a heap of sawdust, so that she can start as soon as it\'s light.', 'I\'ve been worrying about it all week. I can\'t have somebody up the road sleeping on sawdust when I\'ve got forty good quilts.', 'There\'s a bundle of bedding by my door. Would you take it to her? Please say it was spare, or she won\'t accept it.', 'Setsu'],
    job: { title: 'Spare bedding', note: 'A bundle of bedding from the inn, to Nagi at the Kitaura boatyard.', need: { futon: 1 }, from: 'onsen', to: 'boatyard', who: 'nagi', thanks: 'Oh. Um. It isn\'t spare, is it? It\'s brand new. ...I was cold last night. Tell her thank you. Tell her I\'ll come and mend her gate.' },
  },
  {
    id: 'pine', jp: '友より', from: 'No name, but it smells of mikan', after: ['notice'], delivered: 16,
    lines: ['To the truck,', 'I\'m worried about Dr. Hoshino, all alone up on that mountain. There isn\'t a single living thing in that room.', 'I\'ve left a little pine outside the shop. It doesn\'t need much looking after. Would you take it up, dear?', 'You needn\'t say who it\'s from. And make sure you have a proper lunch before you go.', 'A friend'],
    job: { title: 'Something nearer than a star', note: 'The little pine outside the shop, up to Dr. Hoshino at the observatory.', need: { plantpot: 1 }, from: 'shop', to: 'observatory', who: 'hoshino', thanks: 'A tree! For me? Oh, that\'s wonderful! I\'ll put it by the window, so it can see out. Was it Haru? It was Haru, wasn\'t it?' },
  },
  {
    id: 'tansu', jp: '祖父より', from: 'About the upstairs room', after: ['cedar', 'tea'], delivered: 20,
    lines: ['Dear you,', 'You will have wondered about the chest of drawers. It was your grandmother\'s. She and Setsu shared a room at the inn, the summer they both worked there, and shared that as well.', 'They drew lots for it when your grandmother married me. She won. Setsu said it was the worst thing about the wedding.', 'I think it has been here long enough. Have somebody help you down the stairs with it. Mind the third one.', 'Grandpa'],
    job: { title: 'Grandmother\'s drawers', note: 'The chest on the porch at home, to Setsu at the hot spring inn. Gently.', need: { tansu: 1 }, from: 'home', to: 'onsen', who: 'setsu', thanks: 'Oh. I know this chest. We shared it, one whole summer. The second drawer always stuck, and... look. Her comb\'s still in it. After forty-four years. Would you sit with me for a minute?' },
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
