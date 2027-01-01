import { Vector2, type IUniform } from 'three';
import { clamp, lerp, smoothstep } from '../core/math';

export type SeasonId = 'spring' | 'summer' | 'autumn' | 'winter';
export const SEASONS: SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];
export const SEASON_NAMES: Record<SeasonId, { name: string; jp: string }> = { spring: { name: 'Spring', jp: '春' }, summer: { name: 'Summer', jp: '夏' }, autumn: { name: 'Autumn', jp: '秋' }, winter: { name: 'Winter', jp: '冬' } };
/** Days in each. A year is four of these. */
export const SEASON_DAYS = 5;
/** Which moment to stay at when somebody asks for one season for good. */
const BEST: Record<SeasonId, number> = { spring: 0.4, summer: 1.5, autumn: 2.55, winter: 3.5 };

export const seasonOf = (day: number): SeasonId => SEASONS[Math.floor((day - 1) / SEASON_DAYS) % 4];
export const dayOfSeason = (day: number) => ((day - 1) % SEASON_DAYS) + 1;

/** What the year is doing to everything, for the shaders. All 0 to 1 unless it says otherwise. */
export const year = {
  /** Cherry trees in flower, new leaf on everything else, autumn colour, bare branches. */
  uBloom: { value: 0 }, uFresh: { value: 0 }, uTurn: { value: 0 }, uBare: { value: 0 },
  /** Deep winter: snow stays on the high ground, whatever the weather. */
  uCold: { value: 0 },
  /** Snow lying on the low ground. */
  uSnow: { value: 0 },
  /** Rice: how tall, how golden. And how dry the paddies are. */
  uRice: { value: new Vector2(1, 0) }, uDrained: { value: 0 },
  /** How soft the unmade roads are. */
  uMud: { value: 0 },
  /** Grass gone to straw. */
  uStraw: { value: 0 },
  /** How far each kind of flower is out. */
  uHydrangea: { value: 1 }, uSunflower: { value: 1 }, uRape: { value: 0 }, uLily: { value: 0 }, uAzalea: { value: 0 },
  /** Petals and leaves on the ground under the trees that dropped them. */
  uPetals: { value: 0 }, uLitter: { value: 0 },
  /** Summer's great towers of cloud. */
  uTowers: { value: 1 },
};
/** Add the year to a material's uniforms. */
export const withYear = (uniforms: Record<string, IUniform>) => Object.assign(uniforms, year);

/** Snow lying at a height, for shaders. The same sum as `snowAt`. */
export const SNOW_GLSL = 'uniform float uSnow, uCold; float snowAt(float y) { return clamp(max(uSnow * (1.0 + smoothstep(20.0, 110.0, y) * 0.5), uCold * smoothstep(48.0, 96.0, y)), 0.0, 1.0); }';
export const snowAt = (y: number) => clamp(Math.max(year.uSnow.value * (1 + smoothstep(20, 110, y) * 0.5), year.uCold.value * smoothstep(48, 96, y)), 0, 1);

/** Up from `a` to `b`, down again from `c` to `d`, going round the end of the year if it has to. */
const during = (t: number, a: number, b: number, c: number, d: number) => { let most = 0; for (const s of [t - 4, t, t + 4]) most = Math.max(most, smoothstep(a, b, s) * (1 - smoothstep(c, d, s))); return most; };

/** The calendar. One number goes round, and everything that grows, falls or freezes goes by it. */
export class Season {
  /** Seasons since the start of spring, 0 to 4. */
  t = 0;
  /** Stay in this one. */
  held: SeasonId | null = null;
  id: SeasonId = 'spring';
  day = 1;

  /** `day` counts from the first day of a spring. */
  set(day: number, intoDay: number, held: SeasonId | null) {
    this.held = held;
    this.id = held ?? seasonOf(day); this.day = dayOfSeason(day);
    this.t = held ? BEST[held] : (((day - 1 + clamp(intoDay / 24, 0, 0.999)) / SEASON_DAYS) % 4);
    const t = this.t, y = year, w = (a: number, b: number, c: number, d: number) => during(t, a, b, c, d);
    y.uBloom.value = w(-0.1, -0.01, 0.46, 0.72);
    y.uFresh.value = w(-0.02, 0.14, 0.7, 1.35);
    y.uTurn.value = w(2.0, 2.5, 3.0, 3.1);
    y.uBare.value = w(2.62, 3.04, 3.9, 4.16);
    y.uCold.value = w(2.94, 3.06, 3.86, 4.0);
    y.uStraw.value = w(2.15, 2.8, 3.95, 4.3);
    // Flooded and planted in late spring, waving by summer, gold in autumn, cut, and left to stand
    const cut = w(2.6, 2.66, 4.3, 4.36);
    y.uRice.value.set(lerp(0.3 + 0.7 * smoothstep(0.5, 1.35, t), 0.2, cut) * (t < 0.36 && cut < 0.5 ? 0 : 1), Math.max(w(1.8, 2.2, 4.3, 4.36), cut));
    y.uDrained.value = w(2.1, 2.3, 4.2, 4.34);
    y.uRape.value = w(-0.08, 0.08, 0.62, 0.86); y.uAzalea.value = w(0.42, 0.62, 0.95, 1.1);
    y.uHydrangea.value = w(0.86, 1.05, 1.6, 1.9); y.uSunflower.value = w(0.95, 1.25, 1.95, 2.15); y.uLily.value = w(1.96, 2.1, 2.42, 2.6);
    y.uTowers.value = w(0.7, 1.15, 1.95, 2.3);
    y.uPetals.value = w(0.14, 0.5, 0.75, 1.0); y.uLitter.value = w(2.15, 2.62, 3.3, 3.8);
  }
  /** What's coming down from the trees, 0 to 1. */
  get falling() { return { petals: Math.max(during(this.t, -0.04, 0.02, 0.62, 0.76) * 0.45, during(this.t, 0.1, 0.46, 0.62, 0.76)), leaves: during(this.t, 2.25, 2.6, 2.98, 3.08) }; }
  get cold() { return year.uCold.value; }
  is(...any: SeasonId[]) { return any.includes(this.id); }
}
export const season = new Season();
