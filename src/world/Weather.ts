import { Color, Vector3 } from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/math';
import { shared } from './materials';
import { season, year } from './Season';

export type WeatherKind = 'fair' | 'cloudy' | 'overcast' | 'rain' | 'storm' | 'mist' | 'typhoon';

/** What each kind of weather does. Everything blends, so nothing here is ever switched. */
const KINDS = {
  //          sun   sky light  cover    mist   fog per m     wind     rain   horizon by day
  fair:     { sun: 3.5, sky: 1.2, light: 0.9, cover: 0.22, mist: 0, fog: 0.0016, wind: 0.8, rain: 0, horizon: '#b3c6d1' },
  cloudy:   { sun: 2.5, sky: 1.2, light: 0.78, cover: 0.6, mist: 0, fog: 0.0019, wind: 1.1, rain: 0, horizon: '#a9b7c0' },
  overcast: { sun: 0.5, sky: 1.2, light: 0.58, cover: 1, mist: 0.12, fog: 0.0028, wind: 1, rain: 0, horizon: '#929ea5' },
  rain:     { sun: 0.18, sky: 0.95, light: 0.44, cover: 1, mist: 0.35, fog: 0.0048, wind: 1.3, rain: 0.6, horizon: '#7a868d' },
  storm:    { sun: 0.05, sky: 0.85, light: 0.34, cover: 1, mist: 0.4, fog: 0.0062, wind: 2.3, rain: 1, horizon: '#57626a' },
  typhoon:  { sun: 0.02, sky: 0.8, light: 0.3, cover: 1, mist: 0.45, fog: 0.0085, wind: 3.4, rain: 1.35, horizon: '#4a555c' },
  mist:     { sun: 0.9, sky: 1.1, light: 0.66, cover: 0.85, mist: 1, fog: 0.0125, wind: 0.35, rain: 0, horizon: '#a7b0b1' },
} satisfies Record<WeatherKind, Record<string, number | string>>;

/** What tends to follow what: [kind, chance]. */
const NEXT: Record<WeatherKind, [WeatherKind, number][]> = {
  fair: [['cloudy', 0.75], ['fair', 0.25]],
  cloudy: [['fair', 0.4], ['overcast', 0.45], ['rain', 0.15]],
  overcast: [['rain', 0.5], ['cloudy', 0.4], ['mist', 0.1]],
  rain: [['storm', 0.25], ['overcast', 0.45], ['mist', 0.3]],
  storm: [['rain', 0.7], ['overcast', 0.3]],
  mist: [['cloudy', 0.6], ['fair', 0.4]],
  typhoon: [['fair', 1]],
};
const NAMES: Record<WeatherKind, string> = { fair: 'Fair', cloudy: 'Cloudy', overcast: 'Overcast', rain: 'Rain', storm: 'Storm', mist: 'Mist', typhoon: 'Typhoon' };

/** Real seconds per hour on the long clock: a whole day takes 88 minutes, and nights pass quicker. */
const HOUR = 240, NIGHT_HOUR = 180;

const NIGHT = { horizon: new Color('#1b2638'), mid: new Color('#0d1626'), zenith: new Color('#050a16'), air: new Color(0.075, 0.1, 0.165) };
const DAY = { mid: new Color().setRGB(0.25, 0.46, 0.71), zenith: new Color().setRGB(0.07, 0.215, 0.5) };
const DUSK = { horizon: new Color('#e0955f'), mid: new Color('#7f7f9f'), air: new Color(1, 0.68, 0.52) };
const SUN_HIGH = new Color('#ffe9cd'), SUN_LOW = new Color('#ff8136'), MOON = new Color('#9db8ee');
const SKY_DAY = new Color('#b9d0e6'), SKY_NIGHT = new Color('#7f9ad6'), SOIL_DAY = new Color('#7d7455'), SOIL_NIGHT = new Color('#2b3448');

/** The clock and the weather, and all the light that follows from them. */
export class Weather {
  hour = 8.6;
  /** How fast the clock runs: 1 for the long day, more for a shorter one. */
  pace = 1;
  kind: WeatherKind = 'cloudy';
  /** Blended state of the weather right now. */
  readonly now = { sun: 0, sky: 0, light: 0, cover: 0, mist: 0, fog: 0, wind: 0, rain: 0 };
  /** Ground wetness: soaks in minutes, dries slowly. */
  wet = 0;
  /** How soft the unmade roads have got. It takes a while to come, and a good deal longer to go. */
  mud = 0;
  /** 0 in full daylight, 1 on a dark night. Lamps go by this. */
  dark = 0;
  night = 0;
  /** How much people want a lamp on: after dark, or under a wet sky. */
  lit = 0;
  /** Sun left once whatever's drifting across it has had its share. */
  passing = 1;
  /** Light for the scene, read by Sky. */
  readonly light = { dir: new Vector3(), color: new Color(), intensity: 0, sky: new Color(), soil: new Color(), ambient: 0 };
  /** Called when lightning strikes: seconds until the thunder, and how close (0..1). */
  onThunder: (delay: number, near: number) => void = () => {};

  private horizon = new Color(KINDS.cloudy.horizon);
  private tone = new Color();
  private skyline = new Color();
  private left = 270;
  private rate = 0.11;
  private flash = 0;
  private strike = 6;
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    const q = new URLSearchParams(location.search), kind = q.get('weather'), time = parseFloat(q.get('time') ?? '');
    if (kind && kind in KINDS) this.set(kind as WeatherKind, true);
    else this.set('cloudy', true);
    if (time >= 0 && time < 24) this.hour = time;
    this.update(0);
  }

  /** Is it cold enough to snow? 0 to 1. */
  get frozen() { return smoothstep(0.35, 0.65, season.cold); }
  /** What's falling, by kind. */
  get raining() { return this.now.rain * (1 - this.frozen); }
  get snowing() { return this.now.rain * this.frozen; }
  /** Snow on the low ground, 0 to 1. */
  snow = 0;
  /** Start as the season would have left things. */
  settle() { this.snow = season.cold * 0.8; this.thaw(0); }
  /** The rains, in early summer, when nothing ever quite dries. */
  private get rains() { return smoothstep(0.92, 1.04, season.t) * (1 - smoothstep(1.4, 1.52, season.t)); }
  /** Hours for a sodden road to dry out: quick in high summer, slow the rest of the year. */
  private get drying() { return season.is('summer') ? 7 : 12; }
  /** Hours going by while nobody is looking. */
  dry(hours: number) { if (this.raining < 0.08) this.mud = Math.max(0, this.mud - (hours * 0.45) / this.drying); }
  private soften(dt: number) {
    const rain = this.raining;
    this.mud = clamp(this.mud + (rain > 0.08 ? rain / 110 : -(0.6 + this.now.sun * 0.1) / (this.drying * HOUR)) * dt, this.rains * 0.5, 1);
    // Frozen hard, or under snow
    year.uMud.value = this.mud * (1 - smoothstep(0.1, 0.45, Math.max(this.frozen, this.snow)));
  }
  private thaw(dt: number) {
    const least = season.cold * 0.5;
    if (this.snowing > 0.05) this.snow = Math.min(1, this.snow + (this.snowing * dt) / 70);
    else if (this.snow > least) this.snow = Math.max(least, this.snow - (dt / 700) * (1 + (1 - season.cold) * 9));
    else this.snow = least;
    year.uSnow.value = this.snow;
  }
  get sort() { return this.frozen > 0.5 && this.kind === 'rain' ? 'Snow' : this.frozen > 0.5 && this.kind === 'storm' ? 'Heavy snow' : NAMES[this.kind]; }
  get clock() { return this.label.split(' ')[0]; }
  get label() {
    const m = Math.floor(this.hour * 6) * 10;
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')} · ${this.sort}`;
  }
  /** What a new day looks like. */
  dawn() {
    // The rains come in early summer; autumn is clear; winter is grey, with snow in it
    const early = season.t > 0.95 && season.t < 1.4, odds = early ? [0.2, 0.4, 0.55, 0.93] : { spring: [0.46, 0.72, 0.8, 0.92], summer: [0.5, 0.74, 0.8, 0.97], autumn: [0.52, 0.74, 0.82, 0.9], winter: [0.36, 0.52, 0.64, 0.98] }[season.id];
    const r = Math.random(), i = odds.findIndex((o) => r < o);
    this.set((['fair', 'cloudy', 'overcast', 'rain'] as const)[i] ?? 'mist', true, 300);
  }

  set(kind: WeatherKind, instantly = false, hold = 0) {
    this.kind = kind;
    this.left = hold || 240 + Math.random() * 270;
    this.rate = 0.11;
    if (instantly) { this.blend(1); this.wet = this.raining > 0 ? 1 : 0; if (this.raining > 0) this.mud = Math.max(this.mud, 0.8); }
  }
  /** Move on to the next kind, a little faster than nature would. */
  cycle() {
    const all = Object.keys(KINDS) as WeatherKind[];
    this.set(all[(all.indexOf(this.kind) + 1) % all.length]);
    this.rate = 0.5;
  }

  private blend(k: number) {
    const to = KINDS[this.kind];
    for (const key of Object.keys(this.now) as (keyof typeof this.now)[]) this.now[key] = lerp(this.now[key], to[key], k);
    this.horizon.lerp(this.tone.set(to.horizon), k);
  }

  private drift(dt: number) {
    if ((this.left -= dt) > 0) return;
    let r = Math.random();
    const next = NEXT[this.kind].find(([, p]) => (r -= p) < 0)?.[0] ?? 'cloudy';
    this.set(next);
  }

  update(dt: number) {
    this.hour = (this.hour + (dt * this.pace) / (this.hour >= 21 || this.hour < 5 ? NIGHT_HOUR : HOUR)) % 24;
    this.drift(dt * Math.sqrt(this.pace));
    this.blend(damp(this.rate, dt));
    const n = this.now, u = shared, flakes = this.snowing;
    // Snow clouds are paler than rain clouds, and the ground throws the light back up
    const pale = Math.max(n.light, Math.min(0.66, n.light + flakes * 0.5));
    const rain = this.raining;
    this.thaw(dt);
    this.soften(dt * this.pace);
    this.wet = clamp(this.wet + (rain > 0.08 ? rain / 22 : -(n.sun * 0.35 + 0.35) / 75) * dt, 0, 1);

    // Sun and moon on opposite sides of the same tilted arc: up in the east, highest in the south
    const c = Math.cos(((season.t - 1.5) / 2) * Math.PI), late = (1 - c) * 0.42, h = this.hour, lit = h > 6 + late && h < 18 - late;
    // Short days in winter, with the sun never getting far up
    const a = lit ? ((h - 6 - late) / (12 - 2 * late)) * Math.PI : Math.PI + ((((h - 18 + late + 24) % 24) / (12 + 2 * late)) * Math.PI), sunDir = u.uSunDir.value, moonDir = u.uMoonDir.value;
    sunDir.set(Math.cos(a), Math.sin(a) * (0.73 + c * 0.13) + 0.1, 0.56 - c * 0.14).normalize();
    moonDir.set(-Math.cos(a) * 0.9, -Math.sin(a) * 0.8 + 0.12, 0.5).normalize();
    const day = smoothstep(-0.13, 0.2, sunDir.y), high = smoothstep(0.02, 0.42, sunDir.y);
    const night = (this.night = 1 - smoothstep(-0.2, 0.02, sunDir.y));
    const dusk = smoothstep(-0.2, 0.04, sunDir.y) * (1 - smoothstep(0.08, 0.4, sunDir.y)) * (1 - n.cover * 0.6) * (1 - n.mist * 0.4);

    // Broken cloud passing in front of the sun
    const t = u.uDrift.value, gap = Math.sin(t * 0.11) * 0.5 + Math.sin(t * 0.047 + 2) * 0.5;
    const passing = this.passing = 1 - smoothstep(0.05, 0.75, gap) * 0.7 * smoothstep(0.3, 0.6, n.cover) * (1 - smoothstep(0.85, 1, n.cover));

    this.flash = Math.max(0, this.flash - dt * 3.2);
    if (rain > 0.85 && (this.strike -= dt) < 0) {
      this.strike = 9 + Math.random() * 16;
      const near = Math.random();
      if (!this.calm) this.flash = 0.45 + near * 0.55;
      this.onThunder(0.5 + (1 - near) * 3.5, near);
    }

    const L = this.light, bySun = sunDir.y > -0.02;
    L.dir.copy(bySun ? sunDir : moonDir);
    L.dir.y = Math.max(L.dir.y, 0.13); // keep shadows from stretching for ever
    L.dir.normalize();
    L.intensity = bySun ? n.sun * smoothstep(-0.02, 0.24, sunDir.y) * passing : 0.95 * (0.15 + n.sun / 4.1) * smoothstep(0.02, 0.17, -sunDir.y);
    if (bySun) L.color.copy(SUN_LOW).lerp(SUN_HIGH, high); else L.color.copy(MOON);
    L.sky.copy(SKY_NIGHT).lerp(SKY_DAY, day);
    L.soil.copy(SOIL_NIGHT).lerp(SOIL_DAY, day);
    L.ambient = n.sky * lerp(0.62, 1, day) + this.flash * 2.2;
    this.dark = clamp(1 - (day * (0.25 + pale * 1.05)), 0, 1);

    u.uAir.value.copy(NIGHT.air).lerp(this.tone.setRGB(1, 1, 1), day).lerp(this.tone.copy(DUSK.air).multiplyScalar(lerp(0.3, 1, day)), dusk * 0.65).multiplyScalar(lerp(1, pale, day) + this.flash * 0.5);
    const dim = lerp(1, pale, 0.8);
    u.uHorizon.value.copy(NIGHT.horizon).lerp(this.skyline.copy(this.horizon).lerp(this.tone.set('#a3aeb8'), Math.min(1, flakes * 1.2)), day).lerp(this.tone.copy(DUSK.horizon).multiplyScalar(lerp(0.22, 0.9, day)), dusk * 0.62);
    u.uHorizon.value.multiplyScalar(lerp(dim, 1, day) + this.flash * 0.5);
    u.uMid.value.copy(NIGHT.mid).lerp(DAY.mid, day).lerp(this.tone.copy(DUSK.mid).multiplyScalar(lerp(0.25, 1, day)), dusk * 0.5).multiplyScalar(dim);
    u.uZenith.value.copy(NIGHT.zenith).lerp(DAY.zenith, day).multiplyScalar(dim);
    u.uLightDir.value.copy(L.dir);
    u.uLightCol.value.copy(L.color).multiplyScalar(L.intensity / 3.5);
    u.uNight.value = night; u.uDusk.value = dusk; u.uCover.value = n.cover; u.uMist.value = n.mist;
    u.uFog.value = n.fog * lerp(1.25, 1, day); u.uWet.value = this.wet; u.uRain.value = rain; u.uGust.value = n.wind; u.uFlash.value = this.flash;
    // Accumulated, so a change of wind speed never makes the trees jump
    u.uBreeze.value += dt * (0.55 + n.wind * 0.5);
    u.uDrift.value += dt * (0.4 + n.wind);
  }
}
