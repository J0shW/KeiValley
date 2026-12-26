import type { Form, Paint, V3 } from './shapes';
import type { Bind, PRINT, Stuff } from '../../src/player/rig';

/** A piece of someone, given as a shape to be meshed. */
export interface Part { form: Form; min: V3; max: V3; cell: number; stuff: Stuff; paint: Paint; bind: Bind; print?: keyof typeof PRINT; /** Doesn't shade its neighbours. */ ghost?: boolean; uv?: (x: number, y: number, z: number) => [number, number] }
/** A line drawn along a surface: brows, lashes, laces, wire. Swept directly, so it stays crisp however small. */
export interface Stroke { pts: V3[]; r: number[]; stuff: Stuff; paint: string; bind: Bind; flat?: number }
/** An eyeball. */
export interface Orb { at: V3; r: number; iris: string; wide: number; lid: string; side: number }
export interface Pieces { parts: Part[]; strokes: Stroke[]; orbs: Orb[] }
