import { SEASONS, type SeasonId } from '../world/Season';
import type { Calming } from '../ui/Calm';
import { VIEWS, type DrivingView } from '../camera/CameraRig';

/** How each player likes it. Kept apart from the game itself, so starting again doesn't undo it. */
export interface Choices {
  view: DrivingView;
  /** Quest notes on screen: the one being followed, all of them, or none. */
  notes: 'one' | 'all' | 'none';
  /** Along each slider, 0 to 1: all of it, and then the parts it's made of. */
  sound: number; music: number; truck: number; effects: number; nature: number;
  /** Whether the arrow and maps lead you along the roads, or only point the way. */
  lead: 'road' | 'straight';
  /** How far the view turns for a given swipe. */
  look: number;
  /** How long a day lasts. */
  day: 'long' | 'medium' | 'short';
  /** Let the year go round, or stay in the season you like best. */
  season: 'auto' | SeasonId;
  /** The list of keys in the corner. */
  guide: boolean;
  /** The strip along the bottom that names the song. */
  songs: boolean;
  /** The small round map on screen. */
  corner: boolean;
  /** The view behind, while reversing. */
  rear: boolean;
  /** Haze, glow and the lens, or a plainer picture that asks less of the machine. */
  picture: 'full' | 'simple';
  /** Whether everything you can do without fades once you're under way. */
  calm: Calming;
}

/** How much faster the clock runs for each length of day: about 88, 44 and 22 minutes. */
export const PACE = { long: 1, medium: 2, short: 4 };
const KEY = 'kei-truck-island-settings', REV = 3;

export class Settings {
  readonly now: Choices = { view: 'close', notes: 'one', sound: 1, music: 1, truck: 1, effects: 1, nature: 1, look: 1, lead: 'road', day: 'medium', season: 'auto', guide: true, songs: true, corner: true, rear: true, picture: 'full', calm: 'auto' };
  onChange: () => void = () => {};

  constructor() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>;
      for (const k of Object.keys(this.now) as (keyof Choices)[]) if (typeof saved[k] === typeof this.now[k]) Object.assign(this.now, { [k]: saved[k] });
      // Long used to be how days came, so nobody had picked it
      if (saved.rev === undefined && this.now.day === 'long') this.now.day = 'medium';
      // It used to be loud, quiet or off, and quiet was this far along
      if (this.now.sound === 0.45 && Number(saved.rev ?? 0) < 3) this.now.sound = 0.7;
    } catch { /* the usual will do */ }
    for (const k of ['sound', 'music', 'truck', 'effects', 'nature'] as const) this.now[k] = Math.max(0, Math.min(1, this.now[k]));
    if (!(this.now.day in PACE)) this.now.day = 'medium';
    if (this.now.season !== 'auto' && !SEASONS.includes(this.now.season)) this.now.season = 'auto';
    if (!['auto', 'show', 'quiet'].includes(this.now.calm)) this.now.calm = 'auto';
    if (!['full', 'simple'].includes(this.now.picture)) this.now.picture = 'full';
    if (!['road', 'straight'].includes(this.now.lead)) this.now.lead = 'road';
    if (!(this.now.view in VIEWS)) this.now.view = 'close';
  }

  set<K extends keyof Choices>(key: K, value: Choices[K]) {
    this.now[key] = value;
    try { localStorage.setItem(KEY, JSON.stringify({ ...this.now, rev: REV })); } catch { /* lasts until the page closes */ }
    this.onChange();
  }
}
