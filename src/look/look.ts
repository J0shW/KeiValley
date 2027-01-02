import { Color, Matrix4 } from 'three';

/** How plants stand and take the light. */
export const grown = {
  uTall: { value: 1 }, uThrough: { value: 1 }, uWrap: { value: 1 }, uGrassTint: { value: new Color(1, 1, 1) }, uFlowers: { value: 0 }, uPlumes: { value: 0 }, uRoom: { value: 0 },
  /** Turns a place in the world into one beneath the truck, where nothing stands up. */
  uTruck: { value: new Matrix4() },
};
/** 1 while the picture goes through the film, 0 when it's drawn straight to the screen. */
export const filmed = { value: 1 };
/** Air, lens and print. Set by the mood of the moment. */
export const film = {
  away: new Color(), towards: new Color(), lobe: 6, thick: 0, thin: 0.02, mist: 0, mistTop: 3, shafts: 1,
  bloom: 0.1, flare: 0, streak: 0, near: 1, far: 0.2, farFrom: 14, exposure: 0.9, vignette: 0.3, grain: 0.03,
  shadows: new Color(0.5, 0.5, 0.5), lights: new Color(0.5, 0.5, 0.5), sat: 1, contrast: 1, warm: 0, motes: 0,
};
