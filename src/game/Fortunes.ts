import type { Spots } from '../interaction/Spots';
import { by } from '../world/layout';
import type { State } from './State';

export const FORTUNE = 100;
/** What a good one is good for, until the end of the next day. */
export type Luck = 'sea' | 'road' | 'people';
interface Slip { rank: string; name: string; says: string; luck?: Luck; odds: number }

const SLIPS: Slip[] = [
  { rank: '大吉', name: 'Great blessing', says: 'Wait a little longer, and you will catch it.', luck: 'sea', odds: 2 },
  { rank: '大吉', name: 'Great blessing', says: 'What you carry will arrive safely, and so will you.', luck: 'road', odds: 2 },
  { rank: '大吉', name: 'Great blessing', says: 'Somebody will be very glad to see you.', luck: 'people', odds: 2 },
  { rank: '吉', name: 'Blessing', says: 'Fish: soon. Rain: also soon.', luck: 'sea', odds: 3 },
  { rank: '吉', name: 'Blessing', says: 'Travel: good. Take the hills in third gear.', luck: 'road', odds: 3 },
  { rank: '吉', name: 'Blessing', says: 'A neighbour is thinking of you, and has made too much supper.', luck: 'people', odds: 3 },
  { rank: '小吉', name: 'Small blessing', says: 'Lost things: look again in the first place you looked.', odds: 2 },
  { rank: '末吉', name: 'Blessing, but later', says: 'Not yet. Have some tea.', odds: 2 },
  { rank: '凶', name: 'Bad luck', says: 'Travel: poor. Moving house: wait. Haircuts: wait.', odds: 1.6 },
];
const MEANS: Record<Luck, string> = {
  sea: 'You fold it into your pocket. Fish will bite sooner, until tomorrow night.',
  road: 'You fold it into your pocket. Deliveries will pay a tenth more, until tomorrow night.',
  people: 'You fold it into your pocket. People will warm to you quicker, until tomorrow night.',
};

/** A box of paper fortunes by the shrine, once there's light to read them by. One a night. */
export class Fortunes {
  onDraw: (title: string, lines: string[]) => void = () => {};
  onShort: () => void = () => {};

  constructor(private state: State, spots: Spots, private hour: () => number, lit: () => boolean) {
    spots.add({ ...by('shrine', 4.9, 2.6), r: 2.3, prompt: () => (!lit() || !this.dark ? null : this.drawn ? 'Look at the fortunes' : `Draw a fortune (¥${FORTUNE})`), use: () => this.draw() });
  }

  private get dark() { const h = this.hour(); return h >= 18 || h < 5; }
  private get drawn() { return this.state.s.fortune?.day === this.state.s.day; }
  /** Is this kind of luck with you? */
  has(luck: Luck) { const { fortune, wish, day } = this.state.s; return [fortune, wish].some((f) => !!f && f.luck === luck && day <= f.day + 1); }

  private draw() {
    if (this.drawn) { this.onDraw('Paper fortunes', ['There are rows of folded paper, tied to strings. They\'re all bad fortunes, left here so they can\'t follow anybody home.', 'You\'ve had yours for tonight.']); return; }
    if (!this.state.pay(FORTUNE)) { this.onShort(); return; }
    let r = Math.random() * SLIPS.reduce((n, s) => n + s.odds, 0);
    const slip = SLIPS.find((s) => (r -= s.odds) < 0) ?? SLIPS[0];
    this.state.s.fortune = { day: this.state.s.day, ...(slip.luck ? { luck: slip.luck } : {}) };
    this.onDraw(`${slip.rank}  ${slip.name}`, [slip.says, slip.luck ? MEANS[slip.luck] : slip.rank === '凶' ? 'You tie it to the string with the others, and leave the bad luck behind.' : 'You tie it to the string, and look out at the boats for a bit.']);
  }
}
