import { Color } from 'three';
import { clamp, lerp, smoothstep } from '../core/math';
import { shared } from '../world/materials';
import { season, year } from '../world/Season';
import type { Weather } from '../world/Weather';
import { film, filmed, grown } from './look';

/** What the air, the lens and the print are like. */
interface Air {
  horizon: Color; mid: Color; zenith: Color; air: Color; fill: Color; soil: Color; away: Color; towards: Color; shadows: Color; lights: Color; grass: Color;
  ambient: number; lobe: number; thick: number; thin: number; bloom: number; flare: number; streak: number; far: number; exposure: number; vignette: number; grain: number; sat: number; contrast: number; warm: number; through: number;
}
type Plain = { [K in keyof Air]: Air[K] extends Color ? string : number };
const air = (p: Plain) => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, typeof v === 'string' ? new Color(v) : v])) as unknown as Air;

/** The sun low enough to drive into. This is what the island is for, so it's given more of the day than it's due. */
const GOLD = air({
  horizon: '#f0c89a', mid: '#a9b4b8', zenith: '#5b7f9f', air: '#ffe2c4', fill: '#a8bccb', soil: '#8a7a52', away: '#a9b0a4', towards: '#ffc27a', shadows: '#7a8076', lights: '#8a8070', grass: '#fff2c8',
  ambient: 1.5, lobe: 5, thick: 0.0042, thin: 0.028, bloom: 0.14, flare: 1.15, streak: 0.25, far: 0.3, exposure: 0.92, vignette: 0.35, grain: 0.035, sat: 0.96, contrast: 1.04, warm: 0.2, through: 1,
});
/** The middle of the day: clean and deep, and you can see the other islands. */
const NOON = air({
  horizon: '#cfdadb', mid: '#7ba3c1', zenith: '#2b5c8c', air: '#fffaf0', fill: '#b6c9da', soil: '#8c7d56', away: '#a3bac6', towards: '#e6d4ae', shadows: '#788086', lights: '#858078', grass: '#f5f1cf',
  ambient: 1.6, lobe: 6, thick: 0.0016, thin: 0.024, bloom: 0.08, flare: 0.5, streak: 0, far: 0.16, exposure: 0.86, vignette: 0.28, grain: 0.03, sat: 0.97, contrast: 1.06, warm: 0.06, through: 0.85,
});
/** Cloud right over, or rain: the ground shines and the only warm thing is somebody's window. */
const GREY = air({
  horizon: '#a3b0b0', mid: '#84949a', zenith: '#5d6d76', air: '#8f9a9d', fill: '#b4c6c8', soil: '#74826a', away: '#93a3a4', towards: '#a5b0b0', shadows: '#6f8084', lights: '#85807a', grass: '#b9d8a2',
  ambient: 2.6, lobe: 2, thick: 0.0024, thin: 0.016, bloom: 0.2, flare: 0, streak: 0, far: 0.24, exposure: 0.92, vignette: 0.42, grain: 0.04, sat: 1.02, contrast: 1.1, warm: -0.05, through: 0.35,
});
const DARK = { bloom: 0.2, far: 0.2, exposure: 1.25, vignette: 0.26, grain: 0.045, sat: 0.9, contrast: 0.98, warm: 0, shadows: new Color('#707c8c'), lights: new Color('#858078') };
/** Snow on the ground turns the low light pink and the shade blue. */
const COLD = { horizon: new Color('#ead0ba'), mid: new Color('#a7b4c2'), zenith: new Color('#6a86a4'), away: new Color('#a9b2bd'), towards: new Color('#ffc99c'), greyHorizon: new Color('#a4b0ba'), greyMid: new Color('#7f8d98'), greyAway: new Color('#97a4af') };
const SUN_GOLD = new Color('#ffb066'), SUN_NOON = new Color('#ffeccf'), SUN_GREY = new Color('#c3ced2'), SUN_FIRST = new Color('#ff8f48'), MOONLIT = new Color('#2f405c');
/** The quarter of an hour either side of the sun going. */
const LAST = { horizon: new Color('#f2a271'), mid: new Color('#b48f9f'), zenith: new Color('#42557f'), away: new Color('#a88a90'), towards: new Color('#ff9455'), fill: new Color('#a795b0'), soil: new Color('#7c6552') };
const SUMMER = new Color('#e9f0b6'), AUTUMN = new Color('#f5dfae');

/** Turns the clock, the weather and the time of year into one picture. Comes after the weather has had its say. */
export class Mood {
  private now = air({ horizon: '#000', mid: '#000', zenith: '#000', air: '#000', fill: '#000', soil: '#000', away: '#000', towards: '#000', shadows: '#000', lights: '#000', grass: '#000', ambient: 0, lobe: 0, thick: 0, thin: 0, bloom: 0, flare: 0, streak: 0, far: 0, exposure: 0, vignette: 0, grain: 0, sat: 0, contrast: 0, warm: 0, through: 0 });
  private c = new Color();

  update(w: Weather) {
    const u = shared, n = w.now, L = w.light, high = u.uSunDir.value.y, cold = season.cold, a = this.now;
    // The sun never gets far up in winter, and it never quite stops being evening
    const noon = smoothstep(0.36 + cold * 0.14, 0.7 + cold * 0.2, high), day = smoothstep(-0.06, 0.12, high), grey = smoothstep(0.55, 0.98, n.cover), wet = Math.max(n.rain * 1.4, w.wet * grey);
    for (const k in a) {
      const key = k as keyof Air, g = GOLD[key], m = NOON[key], r = GREY[key];
      if (typeof g === 'number') (a as unknown as Record<string, number>)[k] = lerp(lerp(g, m as number, noon), r as number, grey);
      else (a[key] as Color).copy(g).lerp(m as Color, noon).lerp(r as Color, grey);
    }
    if (cold > 0) {
      const dry = cold * (1 - grey) * (1 - noon * 0.5), dull = cold * grey;
      a.horizon.lerp(COLD.horizon, dry).lerp(COLD.greyHorizon, dull); a.mid.lerp(COLD.mid, dry).lerp(COLD.greyMid, dull); a.zenith.lerp(COLD.zenith, dry);
      a.away.lerp(COLD.away, dry).lerp(COLD.greyAway, dull); a.towards.lerp(COLD.towards, dry * (1 - noon)).lerp(COLD.greyAway, dull);
    }
    const last = smoothstep(-0.2, -0.02, high) * (1 - smoothstep(0.03, 0.17, high)) * (1 - grey), fade = lerp(0.3, 1, smoothstep(-0.2, 0.02, high));
    // Under a storm it's all a good deal darker than under plain cloud. Lightning lights the lot.
    const under = lerp(1, clamp(0.42 + n.light, 0.66, 1.05), grey), flash = u.uFlash.value, lift = under + flash * 0.5;
    for (const c of [a.horizon, a.mid, a.zenith, a.air, a.away, a.towards]) c.multiplyScalar(lift);

    // Light. The weather's own nights were right already, so it only hands over once the sun's about.
    const sun = high > -0.02;
    if (sun) {
      L.color.copy(SUN_FIRST).lerp(SUN_GOLD, smoothstep(0.02, 0.2, high)).lerp(SUN_NOON, noon).lerp(SUN_GREY, grey);
      L.intensity = lerp(5.2 - cold * 0.7, 4.5, noon) * (n.sun / 3.5) * smoothstep(-0.02, 0.15, high) * w.passing;
    }
    else { L.intensity *= 1.5; L.ambient *= 1.55; }
    L.sky.lerp(a.fill, day); L.soil.lerp(a.soil, day);
    L.ambient = lerp(L.ambient, a.ambient * lerp(1, under, grey) + flash * 2.2, day);
    u.uHorizon.value.lerp(a.horizon, day); u.uMid.value.lerp(a.mid, day); u.uZenith.value.lerp(a.zenith, day); u.uAir.value.lerp(a.air, day);
    if (last > 0) {
      u.uHorizon.value.lerp(this.c.copy(LAST.horizon).multiplyScalar(fade), last * 0.85); u.uMid.value.lerp(this.c.copy(LAST.mid).multiplyScalar(fade), last * 0.75); u.uZenith.value.lerp(this.c.copy(LAST.zenith).multiplyScalar(fade), last * 0.6);
      L.sky.lerp(LAST.fill, last * 0.6); L.soil.lerp(LAST.soil, last * 0.5); L.ambient = lerp(L.ambient, 1.5 * lerp(0.75, 1, fade), last * 0.8);
    }
    u.uDusk.value = lerp(u.uDusk.value, 0.35 * (1 - noon) * (1 - grey), day);
    u.uLightCol.value.copy(L.color).multiplyScalar(L.intensity / 3.5);

    // People put a lamp on when it rains
    w.lit = Math.max(w.dark, 0.85 * smoothstep(0.1, 0.5, wet) * grey); u.uLit.value = Math.max(u.uNight.value, 0.9 * smoothstep(0.1, 0.5, wet) * grey);

    // Air
    const f = film, thick = a.thick + Math.max(0, n.fog - 0.0016) * lerp(0.5, 1, grey), early = smoothstep(4.5, 5.6, w.hour) * (1 - smoothstep(7.4, 9, w.hour));
    f.thick = lerp(0.0022 + n.fog * 0.7, thick, day); f.thin = a.thin; f.lobe = a.lobe;
    f.mist = Math.max(0.06 * smoothstep(0.1, 0.4, wet) * grey * (1 - w.frozen), 0.075 * smoothstep(0.4, 1, n.mist), 0.014 * early * (1 - grey)) * (1 - smoothstep(1.6, 3, n.wind)); f.mistTop = lerp(1.1, 2.4, grey);
    f.away.copy(u.uHorizon.value).multiplyScalar(1.15).lerp(a.away, day);
    f.towards.copy(u.uHorizon.value).lerp(MOONLIT, u.uNight.value).lerp(a.towards, day); f.away.lerp(this.c.copy(LAST.away).multiplyScalar(fade), last * 0.8); f.towards.lerp(this.c.copy(LAST.towards).multiplyScalar(fade), last * 0.8); f.shafts = lerp(0.6, lerp(1, 0.2, grey), day);

    // Lens and print
    const d = lerp(0, 1, day), num = (k: 'bloom' | 'far' | 'exposure' | 'vignette' | 'grain' | 'sat' | 'contrast' | 'warm') => lerp(DARK[k], a[k], d);
    f.bloom = num('bloom'); f.far = num('far'); f.exposure = num('exposure'); f.vignette = num('vignette'); f.grain = num('grain'); f.sat = num('sat'); f.contrast = num('contrast'); f.warm = num('warm');
    f.shadows.copy(DARK.shadows).lerp(a.shadows, day); f.lights.copy(DARK.lights).lerp(a.lights, day);
    f.flare = a.flare * smoothstep(-0.01, 0.06, high) * w.passing; f.streak = a.streak;
    f.motes = day * (1 - grey) * (1 - cold * 0.8) * (1 - noon * 0.5);

    // Everything that grows
    const g = grown, straw = year.uStraw.value;
    g.uTall.value = 0.9 * (1 - cold * 0.6); g.uThrough.value = a.through * lerp(0.6, 1, day);
    g.uGrassTint.value.copy(a.grass).lerp(this.c.copy(SUMMER).lerp(AUTUMN, straw), (1 - grey) * 0.6 * Math.max(straw, year.uSunflower.value));
    g.uPlumes.value = year.uTurn.value * (1 - cold * 0.7) ; g.uFlowers.value = (1 - Math.max(straw, cold)) * lerp(1, 0.6, year.uSunflower.value);

    // The air does this itself when there's film in. Otherwise it's left to the old fog.
    if (filmed.value) { u.uFog.value = 0.00002; u.uMist.value = 0; }
    else u.uFog.value = lerp(u.uFog.value, Math.max(u.uFog.value, a.thick * 0.55), day);
  }
  /** What the fog would be without the film, for the small view behind. */
  get haze() { return film.thick * 0.55; }
}
