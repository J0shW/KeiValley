import { MathUtils, PerspectiveCamera, Quaternion, Vector3, type Object3D } from 'three';
import { grown } from '../look/look';
import type { Terrain } from '../world/Terrain';
import type { Weather } from '../world/Weather';
import { season } from '../world/Season';

/**
 * How the truck is looked at, in metres from it: to its left, up, and ahead.
 * `title/*.jpg` are photographs of exactly this, one for a tall screen and one for a wide one, so what's drawn here fits over them.
 * Move anything and they want taking again, one for each season.
 */
const SHOTS = {
  tall: { eye: [3.2, 1.6, -13], to: [-0.8, 4.2, 6], fov: 48, shape: 390 / 844 },
  wide: { eye: [3.2, 1.5, -12], to: [2.6, 3.2, 6], fov: 36, shape: 1280 / 720 },
} as const;
/** Screens squarer than this get the wide one. The page itself goes by the same figure, in index.html. */
const SQUARE = 0.95;
/** Where on the coast road: out past the beach, heading for home in the left-hand lane, with nothing but sky behind. */
const AT = { road: 'coast', i: 1100, over: -0.5 };

/** The road behind the title. Only the picture is moved about: the truck itself, and the game, are wherever they were left. */
export class Opening {
  readonly at = new Vector3();
  private turn = new Quaternion();
  private was: { p: Vector3; q: Quaternion };
  private hidden: Object3D[];

  constructor(terrain: Terrain, scene: Object3D, private camera: PerspectiveCamera, private truck: Object3D, keep: Object3D[]) {
    const road = terrain.roads.find((r) => r.def.id === AT.road)!, ahead = road.dir(AT.i), on = (i: number) => road.side(i, road.half * AT.over, new Vector3()).setY(road.at(i).y);
    this.at.copy(on(AT.i)); this.at.y += 0.04;
    this.turn.setFromAxisAngle(new Vector3(0, 1, 0), Math.atan2(ahead.x, ahead.z));
    this.was = { p: truck.position.clone(), q: truck.quaternion.clone() };
    // Everybody else is still at home
    this.hidden = scene.children.filter((o) => o.visible && o !== truck && !keep.includes(o));
    for (const o of this.hidden) o.visible = false;
    grown.uRoom.value = 11.5;
    truck.position.copy(this.at); truck.quaternion.copy(this.turn); truck.updateMatrixWorld(true);
  }

  /** The last of the sun on a fair evening, whatever time that comes at this time of year. */
  light(w: Weather) {
    if (w.kind !== 'fair') w.set('fair', true, 1e9);
    w.hour = 17.9 - (1 - Math.cos(((season.t - 1.5) / 2) * Math.PI)) * 0.42;
  }

  frame(time: number) {
    const c = this.camera, { eye, to, fov, shape } = c.aspect < SQUARE ? SHOTS.tall : SHOTS.wide, place = (v: readonly [number, number, number], out: Vector3) => out.set(...v).applyQuaternion(this.turn).add(this.at);
    place(eye, c.position);
    c.lookAt(place(to, new Vector3()));
    // Cropped the way a picture that has to cover the screen is
    const tan = Math.tan(MathUtils.degToRad(fov / 2)), high = 2 * MathUtils.radToDeg(Math.atan(c.aspect > shape ? (tan * shape) / c.aspect : tan));
    if (Math.abs(c.fov - high) > 1e-3) { c.fov = high; c.updateProjectionMatrix(); }
    // Nobody holds a camera quite still
    c.rotateY(Math.sin(time * 0.23) * 0.0012); c.rotateX(Math.sin(time * 0.31) * 0.0009);
    c.updateMatrixWorld(true);
  }

  /** Put everything back. */
  end() {
    grown.uRoom.value = 0;
    for (const o of this.hidden) o.visible = true;
    this.truck.position.copy(this.was.p); this.truck.quaternion.copy(this.was.q);
  }
}
