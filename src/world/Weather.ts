import { Color, Vector3 } from 'three';
import { clamp, damp, lerp, smoothstep } from '../core/math';
import { shared } from './materials';

export type WeatherKind = 'fair' | 'cloudy' | 'overcast' | 'rain' | 'storm' | 'mist';

/** What each kind of weather does. Everything blends, so nothing here is ever switched. */
const KINDS = {
  //          sun   sky light  cover    mist   fog per m     wind     rain   horizon by day
  fair:     { sun: 3.5, sky: 1.2, light: 0.9, cover: 0.22, mist: 0, fog: 0.0016, wind: 0.8, rain: 0, horizon: '#b3c6d1' },
  cloudy:   { sun: 2.5, sky: 1.2, light: 0.78, cover: 0.6, mist: 0, fog: 0.0019, wind: 1.1, rain: 0, horizon: '#a9b7c0' },
  overcast: { sun: 0.5, sky: 1.2, light: 0.58, cover: 1, mist: 0.12, fog: 0.0028, wind: 1, rain: 0, horizon: '#929ea5' },
  rain:     { sun: 0.18, sky: 0.95, light: 0.44, cover: 1, mist: 0.35, fog: 0.0048, wind: 1.3, rain: 0.6, horizon: '#7a868d' },
  storm:    { sun: 0.05, sky: 0.85, light: 0.34, cover: 1, mist: 0.4, fog: 0.0062, wind: 2.3, rain: 1, horizon: '#57626a' },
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
};
const NAMES: Record<WeatherKind, string> = { fair: 'Fair', cloudy: 'Cloudy', overcast: 'Overcast', rain: 'Rain', storm: 'Storm', mist: 'Mist' };

/** Real seconds per hour on the island: a whole day takes about 22 minutes, nights pass quicker. */
const HOUR = 60, NIGHT_HOUR = 42;
const STOPS = [6, 12, 17.6, 21.5];

const NIGHT = { horizon: new Color('#1b2638'), mid: new Color('#0d1626'), zenith: new Color('#050a16'), air: new Color(0.075, 0.1, 0.165) };
const DAY = { mid: new Color().setRGB(0.25, 0.46, 0.71), zenith: new Color().setRGB(0.07, 0.215, 0.5) };
const DUSK = { horizon: new Color('#e0955f'), mid: new Color('#7f7f9f'), air: new Color(1, 0.68, 0.52) };
const SUN_HIGH = new Color('#ffe9cd'), SUN_LOW = new Color('#ff8136'), MOON = new Color('#9db8ee');
const SKY_DAY = new Color('#b9d0e6'), SKY_NIGHT = new Color('#7f9ad6'), SOIL_DAY = new Color('#7d7455'), SOIL_NIGHT = new Color('#2b3448');

/** The clock and the weather, and all the light that follows from them. */
export class Weather {
  hour = 8.6;
  kind: WeatherKind = 'cloudy';
  /** Blended state of the weather right now. */
  readonly now = { sun: 0, sky: 0, light: 0, cover: 0, mist: 0, fog: 0, wind: 0, rain: 0 };
  /** Ground wetness: soaks in minutes, dries slowly. */
  wet = 0;
  /** 0 in full daylight, 1 on a dark night. Lamps go by this. */
  dark = 0;
  night = 0;
  /** Light for the scene, read by Sky. */
  readonly light = { dir: new Vector3(), color: new Color(), intensity: 0, sky: new Color(), soil: new Color(), ambient: 0 };
  /** Called when lightning strikes: seconds until the thunder, and how close (0..1). */
  onThunder: (delay: number, near: number) => void = () => {};

  private horizon = new Color(KINDS.cloudy.horizon);
  private tone = new Color();
  private left = 110;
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

  get sort() { return NAMES[this.kind]; }
  get clock() { return this.label.split(' ')[0]; }
  get label() {
    const m = Math.floor(this.hour * 6) * 10;
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')} · ${NAMES[this.kind]}`;
  }
  /** What a new day looks like. */
  dawn() {
    const r = Math.random();
    this.set(r < 0.42 ? 'fair' : r < 0.66 ? 'cloudy' : r < 0.78 ? 'overcast' : r < 0.93 ? 'rain' : 'mist', true, 150);
  }

  set(kind: WeatherKind, instantly = false, hold = 0) {
    this.kind = kind;
    this.left = hold || 100 + Math.random() * 110;
    this.rate = 0.11;
    if (instantly) { this.blend(1); this.wet = this.now.rain > 0 ? 1 : 0; }
  }
  /** Move on to the next kind, a little faster than nature would. */
  cycle() {
    const all = Object.keys(KINDS) as WeatherKind[];
    this.set(all[(all.indexOf(this.kind) + 1) % all.length]);
    this.rate = 0.5;
  }
  /** Skip to the next of morning, noon, evening, night. */
  skip() { this.hour = STOPS.find((h) => h > this.hour + 0.05) ?? STOPS[0]; }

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
    this.hour = (this.hour + dt / (this.hour > 20 || this.hour < 4.5 ? NIGHT_HOUR : HOUR)) % 24;
    this.drift(dt);
    this.blend(damp(this.rate, dt));
    const n = this.now, u = shared;
    this.wet = clamp(this.wet + (n.rain > 0.08 ? n.rain / 22 : -(n.sun * 0.35 + 0.35) / 75) * dt, 0, 1);

    // Sun and moon on opposite sides of the same tilted arc: up in the east, highest in the south
    const a = ((this.hour - 6) / 12) * Math.PI, sunDir = u.uSunDir.value, moonDir = u.uMoonDir.value;
    sunDir.set(Math.cos(a), Math.sin(a) * 0.86 + 0.1, 0.42).normalize();
    moonDir.set(-Math.cos(a) * 0.9, -Math.sin(a) * 0.8 + 0.12, 0.5).normalize();
    const day = smoothstep(-0.13, 0.2, sunDir.y), high = smoothstep(0.02, 0.42, sunDir.y);
    const night = (this.night = 1 - smoothstep(-0.2, 0.02, sunDir.y));
    const dusk = smoothstep(-0.2, 0.04, sunDir.y) * (1 - smoothstep(0.08, 0.4, sunDir.y)) * (1 - n.cover * 0.6) * (1 - n.mist * 0.4);

    // Broken cloud passing in front of the sun
    const t = u.uDrift.value, gap = Math.sin(t * 0.11) * 0.5 + Math.sin(t * 0.047 + 2) * 0.5;
    const passing = 1 - smoothstep(0.05, 0.75, gap) * 0.7 * smoothstep(0.3, 0.6, n.cover) * (1 - smoothstep(0.85, 1, n.cover));

    this.flash = Math.max(0, this.flash - dt * 3.2);
    if (n.rain > 0.85 && (this.strike -= dt) < 0) {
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
    this.dark = clamp(1 - (day * (0.25 + n.light * 1.05)), 0, 1);

    u.uAir.value.copy(NIGHT.air).lerp(this.tone.setRGB(1, 1, 1), day).lerp(this.tone.copy(DUSK.air).multiplyScalar(lerp(0.3, 1, day)), dusk * 0.65).multiplyScalar(lerp(1, n.light, day) + this.flash * 0.5);
    const dim = lerp(1, n.light, 0.8);
    u.uHorizon.value.copy(NIGHT.horizon).lerp(this.horizon, day).lerp(this.tone.copy(DUSK.horizon).multiplyScalar(lerp(0.22, 0.9, day)), dusk * 0.62);
    u.uHorizon.value.multiplyScalar(lerp(dim, 1, day) + this.flash * 0.5);
    u.uMid.value.copy(NIGHT.mid).lerp(DAY.mid, day).lerp(this.tone.copy(DUSK.mid).multiplyScalar(lerp(0.25, 1, day)), dusk * 0.5).multiplyScalar(dim);
    u.uZenith.value.copy(NIGHT.zenith).lerp(DAY.zenith, day).multiplyScalar(dim);
    u.uLightDir.value.copy(L.dir);
    u.uLightCol.value.copy(L.color).multiplyScalar(L.intensity / 3.5);
    u.uNight.value = night; u.uDusk.value = dusk; u.uCover.value = n.cover; u.uMist.value = n.mist;
    u.uFog.value = n.fog * lerp(1.25, 1, day); u.uWet.value = this.wet; u.uRain.value = n.rain; u.uGust.value = n.wind; u.uFlash.value = this.flash;
    // Accumulated, so a change of wind speed never makes the trees jump
    u.uBreeze.value += dt * (0.55 + n.wind * 0.5);
    u.uDrift.value += dt * (0.4 + n.wind);
  }
}
