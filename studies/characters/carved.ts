import { BufferAttribute, BufferGeometry, Color, Euler, Group, Matrix4, Mesh, MeshPhysicalMaterial, Quaternion, Vector3 } from 'three';
import { ConvexHull } from 'three/examples/jsm/math/ConvexHull.js';
import { BONES, skeleton, type Actor, type Bone, type Who } from './model';
import { NOISE } from './cloth';

/**
 * Carved cypress folk: every form is a block taken down with a flat chisel, brushed with mineral
 * paint, then handled for forty years. Paint goes first from the corners, so each facet knows how
 * far any point on it is from the nearest cut edge.
 */
type V = [number, number, number];
const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const WOOD = 'wood';
interface Tone { paint: string; /** How much paint has gone, 0 to 1. */ worn?: number; gold?: boolean; stripe?: number }

class Carver {
  private lots = new Map<Bone, { p: number[]; n: number[]; e: number[]; c: number[]; g: number[] }>();
  private R: () => number;
  verts = 0;
  constructor(seed: number) { this.R = rng(seed); }

  /** The block left when a chisel has cut flat between all these points. */
  hull(bone: Bone, pts: Vector3[], tone: Tone | string, grain = new Vector3(0, 1, 0), m?: Matrix4) {
    const t: Tone = typeof tone === 'string' ? { paint: tone } : tone, lot = this.lots.get(bone) ?? { p: [], n: [], e: [], c: [], g: [] }; this.lots.set(bone, lot);
    if (m) { pts = pts.map((p) => p.clone().applyMatrix4(m)); grain = grain.clone().transformDirection(m); }
    const h = new ConvexHull().setFromPoints(pts), bare = t.paint === WOOD, col = new Color(bare ? '#d9b184' : t.paint);
    for (const f of h.faces) {
      const v: Vector3[] = [], sharp: boolean[] = []; let e = f.edge;
      do { v.push(e.head().point); sharp.push(e.twin!.face.normal.dot(f.normal) < 0.955); e = e.next; } while (e !== f.edge);
      // e runs tail -> head, so edge i is the side that ends at v[i]; opposite it is v[i + 1]
      const area = new Vector3().subVectors(v[1], v[0]).cross(new Vector3().subVectors(v[2], v[0])).length();
      for (let i = 0; i < 3; i++) {
        lot.p.push(v[i].x, v[i].y, v[i].z); lot.n.push(f.normal.x, f.normal.y, f.normal.z);
        for (let k = 0; k < 3; k++) { const tail = v[(k + 2) % 3], len = v[k].distanceTo(tail); lot.e.push(!sharp[k] ? 1 : (k + 1) % 3 === i ? area / len : 0); }
        lot.c.push(col.r, col.g, col.b, bare ? 2 : t.gold ? 3 : t.worn ?? 0.42); lot.g.push(grain.x, grain.y, grain.z, t.stripe ?? 0); this.verts++;
      }
    }
    return this;
  }
  /** A post turned on the chisel: rings of [y, half width, half depth, x, z], n sides, never quite even. */
  post(bone: Bone, rings: number[][], n: number, tone: Tone | string, o: { turn?: number; wob?: number; at?: V; rot?: V } = {}) {
    const pts: Vector3[] = [], w = o.wob ?? 0.05, off = o.turn ?? 0.5;
    const jag = Array.from({ length: n }, () => (this.R() - 0.5) * w * 2);
    rings.forEach(([y, a, b, x = 0, z = 0]) => { for (let i = 0; i < n; i++) { const t = ((i + off + jag[i]) / n) * 6.2832, k = 1 + (this.R() - 0.5) * w; pts.push(new Vector3(x + Math.sin(t) * a * k, y + (this.R() - 0.5) * 0.004, z + Math.cos(t) * b * k)); } });
    return this.hull(bone, pts, tone, undefined, o.at || o.rot ? new Matrix4().compose(new Vector3(...(o.at ?? [0, 0, 0])), new Quaternion().setFromEuler(new Euler(...(o.rot ?? [0, 0, 0]))), new Vector3(1, 1, 1)) : undefined);
  }
  /** A limb between two places. */
  bar(bone: Bone, a: V, b: V, ra: number, rb: number, n: number, tone: Tone | string, flat = 1) {
    const A = new Vector3(...a), B = new Vector3(...b), d = B.clone().sub(A), l = d.length(), m = new Matrix4().compose(A, new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()), new Vector3(1, 1, 1)), pts: Vector3[] = [];
    for (const [t, r] of [[0, ra * 0.72], [0.07, ra], [0.55, (ra + rb) * 0.515], [0.94, rb], [1, rb * 0.76]]) for (let i = 0; i < n; i++) { const q = ((i + 0.5 + (this.R() - 0.5) * 0.12) / n) * 6.2832; pts.push(new Vector3(Math.sin(q) * r, t * l, Math.cos(q) * r * flat)); }
    return this.hull(bone, pts, tone, undefined, m);
  }
  /** A chip: a flat polygon in x and y with some thickness, bevelled. */
  chip(bone: Bone, shape: [number, number][], thick: number, at: V, rot: V, tone: Tone | string, bevel = 0.8) {
    const cx = shape.reduce((s, p) => s + p[0], 0) / shape.length, cy = shape.reduce((s, p) => s + p[1], 0) / shape.length;
    return this.hull(bone, shape.flatMap(([x, y]) => [new Vector3(x, y, -thick), new Vector3(cx + (x - cx) * bevel, cy + (y - cy) * bevel, thick)]), tone, undefined, new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...rot)), new Vector3(1, 1, 1)));
  }
  mount(rest: Record<Bone, V>, height: number, face: V): Actor {
    const joints = skeleton(rest), group = new Group(); group.add(joints.hips);
    for (const b of BONES) {
      const l = this.lots.get(b); if (!l) continue;
      const g = new BufferGeometry(), f = (a: number[], n: number) => new BufferAttribute(new Float32Array(a), n);
      g.setAttribute('position', f(l.p, 3)); g.setAttribute('normal', f(l.n, 3)); g.setAttribute('aEdge', f(l.e, 3)); g.setAttribute('aPaint', f(l.c, 4)); g.setAttribute('aGrain', f(l.g, 4)); g.translate(-rest[b][0], -rest[b][1], -rest[b][2]);
      const m = new Mesh(g, wood()); m.castShadow = m.receiveShadow = true; joints[b].add(m);
    }
    return { group, joints, height, face: new Vector3(...face), blink: () => {}, verts: this.verts };
  }
}
let mat: MeshPhysicalMaterial | null = null;
function wood() {
  if (mat) return mat;
  const m = (mat = new MeshPhysicalMaterial({ roughness: 0.7, clearcoat: 0.12, clearcoatRoughness: 0.5 }));
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aEdge; attribute vec4 aPaint,aGrain; varying vec3 vEdge,vAt; varying vec4 vPaint,vGrain;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge=aEdge;vPaint=aPaint;vGrain=aGrain;vAt=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vEdge,vAt; varying vec4 vPaint,vGrain;').replace('#include <normal_pars_fragment>', `#include <normal_pars_fragment>\n${NOISE}\nfloat gH=0.,gCoat=0.,gGold=0.;`)
      .replace('#include <color_fragment>', /* glsl */ `
        vec3 P=vAt, G=normalize(vGrain.xyz); float along=dot(P,G), px=length(fwidth(P))+1e-6, fine=smoothstep(.0035,.0008,px); vec3 A=P-G*along;
        // Growth rings, stretched the way the tree grew
        vec3 W=A+G*along*.045; float warp=nN(W*16.)*1.7; float rings=length((A+vec3(.35,.0,.21)))*150.+warp*3.+along*2.; float late=smoothstep(.35,.95,.5+.5*sin(rings)); float fib=nN(A*760.+G*along*22.);
        vec3 bare=mix(vec3(.55,.32,.155),vec3(.34,.165,.07),late*.62)*(.82+.3*fib); bare*=.9+.2*nN(P*9.);
        float d=min(vEdge.x,min(vEdge.y,vEdge.z)), n1=nN(P*34.), n2=nN(P*120.), n3=nN(P*11.+3.);
        float paint=0.; float w=vPaint.a; vec3 col=bare; float rough=.62;
        gH=late*.00022*fine+fib*.00012*fine;
        // Shallow scallops where the blade was pushed
        gH+=(abs(fract(along*31.+n3*1.4)-.5)*.0011+nN(P*20.)*.0014);
        if(w<1.5||w>2.5){
          float worn=w>2.5?.32:w;
          float reach=.0005+mix(.001,.013,worn)*smoothstep(.36,.78,n1*.45+n3*.55)*1.35;
          reach*=mix(1.,.34,smoothstep(.0025,.011,px));
          float keep=clamp((d-reach)/(px*.75+.0006)+.5,0.,1.); keep=mix(keep,max(keep,.62),smoothstep(.004,.012,px)); // from afar the wear is a hint, not an outline
          keep*=1.-smoothstep(.70,.725,n1*.55+n2*.3+n3*.2+worn*.09-.02);
          float thin=nN(A*260.+G*along*13.); keep*=1.-smoothstep(.80,.9,thin)*.55*fine*worn*1.7;
          vec3 pig=vPaint.rgb*(.86+.2*n3+.1*(fib-.5));
          if(vGrain.w>.5){ float q=fract(P.y/.052+.2); pig=mix(pig,vec3(.60,.17,.075),smoothstep(.47,.5,q)*smoothstep(1.,.97,q)); }
          paint=keep; float lip=smoothstep(reach+.0045,reach+.0008,d); pig*=1.-.16*lip;
          col=mix(bare*.86,pig,keep); rough=mix(.6,.82,keep); gH+=keep*.00042; if(w>2.5){gGold=keep;rough=mix(.6,.34,keep);}
        } else { col=mix(bare,bare*vec3(1.08,1.02,.96)+.03,.5); rough=.56; }
        col*=mix(.80,1.,smoothstep(0.,.0022,d+.0004)); // the grime a cut edge collects
        float ends=nN(P*5.); col*=.9+.18*ends; gCoat=1.-paint*.8;
        diffuseColor.rgb=col;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rough;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor=gGold*.8;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=bumped(normal,gH);').replace('#include <clearcoat_normal_fragment_maps>', 'clearcoatNormal=normal;').replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=gCoat;');
  };
  return m;
}
const ink: Tone = { paint: '#1d1916', worn: 0.12 };
const boots = (c: Carver, x: number, tone: Tone, top: number, r: number) => c.post('hips', [[0.05, r * 0.92, r * 0.92], [top - 0.02, r * 1.1, r * 1.1], [top, r * 1.04, r * 1.04]], 7, tone, { at: [x, 0, -0.02] }).hull('hips', [[-1, 0, -0.09], [1, 0, -0.09], [-1.02, 0, 0.1], [1.02, 0, 0.1], [-0.55, 0, 0.185], [0.55, 0, 0.185], [-0.9, 0.085, -0.08], [0.9, 0.085, -0.08], [-0.9, 0.1, 0.06], [0.9, 0.1, 0.06], [-0.5, 0.05, 0.165], [0.5, 0.05, 0.165]].map(([a, y, z]) => new Vector3(x + a * r * 0.92, y, z)), tone);

export function carve(who: Who): Actor { return ({ genzo, haru, mika })[who](); }

/** A barrel of a man, wider than the door he built. */
function genzo() {
  const c = new Carver(4), ochre: Tone = { paint: '#d08a1e', worn: 0.5 }, wool: Tone = { paint: '#d9caa8', worn: 0.36 }, navy: Tone = { paint: '#23395c', worn: 0.44 }, white: Tone = { paint: '#e6dcc6', worn: 0.2 };
  for (const x of [-0.145, 0.145]) { boots(c, x, { paint: '#24403a', worn: 0.4 }, 0.27, 0.092); c.post('hips', [[0.25, 0.1, 0.1, x], [0.3, 0.118, 0.115, x], [0.5, 0.128, 0.128, x * 0.86], [0.56, 0.1, 0.1, x * 0.8]], 7, ochre); }
  c.post('spine', [[0.47, 0.2, 0.16], [0.56, 0.285, 0.232, 0, 0.012], [0.76, 0.312, 0.262, 0, 0.022], [0.93, 0.292, 0.232, 0, 0.012], [0.965, 0.265, 0.205]], 9, ochre, { wob: 0.04 });
  c.post('spine', [[0.88, 0.284, 0.222], [1.02, 0.296, 0.205, 0, -0.008], [1.16, 0.262, 0.17, 0, -0.012], [1.215, 0.165, 0.125]], 9, wool, { wob: 0.05 });
  c.chip('spine', [[-0.135, -0.11], [0.135, -0.11], [0.112, 0.11], [-0.112, 0.11]], 0.026, [0, 1.02, 0.205], [-0.16, 0, 0], ochre); c.chip('spine', [[-0.07, -0.05], [0.07, -0.05], [0.066, 0.045], [-0.066, 0.045]], 0.012, [0, 1.0, 0.24], [-0.16, 0, 0], { paint: '#b87414', worn: 0.6 });
  for (const s of [-1, 1]) { c.bar('spine', [s * 0.108, 1.1, 0.205], [s * 0.132, 1.232, 0.02], 0.024, 0.024, 4, { paint: '#7a4b1c', worn: 0.5 }, 0.55).bar('spine', [s * 0.132, 1.232, 0.03], [s * 0.09, 1.0, -0.218], 0.024, 0.024, 4, { paint: '#7a4b1c', worn: 0.5 }, 0.55); c.post('spine', [[-0.012, 0.022, 0.022], [0.012, 0.018, 0.018]], 6, { paint: '#c9a24a', gold: true }, { at: [s * 0.108, 1.1, 0.234], rot: [1.4, 0, 0] }); }
  // Arms, pegged on at the shoulder
  const arm = (b: 'R' | 'L', S: V, E: V, W: V) => { const u = `arm${b}` as Bone, f = `fore${b}` as Bone, k = b === 'R' ? -1 : 1; c.bar(u, S, E, 0.092, 0.077, 7, wool).bar(f, E, W, 0.079, 0.064, 7, wool); const d = new Vector3(...W).sub(new Vector3(...E)).normalize(), p = (t: number) => new Vector3(...W).addScaledVector(d, t).toArray() as V; c.bar(f, p(-0.012), p(0.024), 0.07, 0.068, 7, { paint: '#cdbd9a', worn: 0.5 }).bar(f, p(0.018), p(0.115), 0.054, 0.046, 6, WOOD, 0.8); c.bar(u, [S[0] + k * 0.06, S[1] + 0.005, S[2]], [S[0] + k * 0.105, S[1], S[2]], 0.02, 0.018, 7, WOOD); };
  arm('R', [-0.31, 1.1, 0], [-0.392, 0.87, 0], [-0.4, 0.7, 0.09]); arm('L', [0.31, 1.1, 0], [0.41, 0.9, 0.04], [0.24, 0.965, 0.215]);
  // Head: one block; the beard is most of it
  const h = 1.36;
  c.post('head', [[1.19, 0.1, 0.1], [1.23, 0.137, 0.137, 0, 0.012], [1.36, 0.15, 0.147, 0, 0.01], [1.47, 0.142, 0.14, 0, 0.0], [1.5, 0.12, 0.12]], 8, WOOD, { wob: 0.03 });
  c.hull('head', [[0, 1.045, 0.215], [-0.05, 1.07, 0.2], [0.05, 1.07, 0.2], [-0.115, 1.17, 0.165], [0.115, 1.17, 0.165], [-0.158, 1.34, 0.06], [0.158, 1.34, 0.06], [-0.15, 1.24, 0.03], [0.15, 1.24, 0.03], [-0.095, 1.315, 0.158], [0.095, 1.315, 0.158], [0, 1.29, 0.185], [0, 1.14, 0.235]].map((p) => new Vector3(...p)), white);
  for (const s of [-1, 1]) {
    c.hull('head', [[0, 1.337, 0.192], [0, 1.297, 0.226], [0, 1.283, 0.19], [s * 0.06, 1.302, 0.207], [s * 0.118, 1.263, 0.146], [s * 0.052, 1.265, 0.196]].map((p) => new Vector3(...p)), { paint: '#fbf4e4', worn: 0.12 });
    c.chip('head', [[-0.046, -0.006], [0.04, -0.018], [0.052, 0.006], [0.012, 0.026], [-0.042, 0.017]].map(([x, y]) => [x * s, y]) as [number, number][], 0.013, [s * 0.062, h + 0.052, 0.147], [0, s * 0.36, s * -0.1], white);
    c.chip('head', [[-0.024, -0.005], [0, -0.015], [0.025, -0.002], [0.003, 0.01]].map(([x, y]) => [x * s, y]) as [number, number][], 0.006, [s * 0.06, h + 0.012, 0.148], [0, s * 0.36, 0], ink); c.post('head', [[-0.036, 0.012, 0.02], [0.0, 0.017, 0.03], [0.03, 0.012, 0.022]], 5, WOOD, { at: [s * 0.155, h - 0.005, 0.0] });
  }
  c.hull('head', [[0, h + 0.03, 0.145], [-0.018, h + 0.01, 0.15], [0.018, h + 0.01, 0.15], [-0.036, h - 0.038, 0.155], [0.036, h - 0.038, 0.155], [0, h - 0.024, 0.212], [0, h - 0.047, 0.19], [-0.016, h - 0.03, 0.2], [0.016, h - 0.03, 0.2]].map((p) => new Vector3(...p)), { paint: '#c9694a', worn: 0.75 });
  c.post('head', [[1.435, 0.161, 0.16, 0, 0.0], [1.485, 0.163, 0.162]], 9, navy, { wob: 0.02 }).post('head', [[1.48, 0.166, 0.165], [1.53, 0.196, 0.19, 0, -0.012], [1.56, 0.182, 0.175, 0, -0.018], [1.585, 0.09, 0.08, 0, -0.02]], 9, navy, { wob: 0.03 });
  c.hull('head', [[-0.125, 1.447, 0.1], [0.125, 1.447, 0.1], [-0.1, 1.424, 0.2], [0.1, 1.424, 0.2], [0, 1.418, 0.235], [-0.12, 1.462, 0.1], [0.12, 1.462, 0.1], [0, 1.45, 0.2]].map((p) => new Vector3(...p)), { paint: '#15191f', worn: 0.4 }).chip('head', [[-0.022, 0], [0, -0.024], [0.022, 0], [0, 0.026]], 0.008, [0, 1.525, 0.183], [-0.25, 0, 0], { paint: '#d9a83c', gold: true });
  // Glass float, as faceted as he is
  c.bar('prop', [-0.402, 0.6, 0.142], [-0.402, 0.485, 0.142], 0.011, 0.011, 5, { paint: '#b39660', worn: 0.3 }); c.post('prop', [[0.255, 0.05, 0.05], [0.3, 0.1, 0.1], [0.37, 0.122, 0.122], [0.44, 0.1, 0.1], [0.485, 0.045, 0.045]], 9, { paint: '#2f8f7a', worn: 0.3 }, { at: [-0.402, 0, 0.142] });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, q = (t: number): V => [-0.402 + Math.sin(a + t * 0.5) * Math.sin(t) * 0.126, 0.37 + Math.cos(t) * 0.121, 0.142 + Math.cos(a + t * 0.5) * Math.sin(t) * 0.126]; for (let k = 0; k < 4; k++) c.bar('prop', q(0.3 + k * 0.62), q(0.3 + (k + 1) * 0.62), 0.0075, 0.0075, 4, { paint: '#c8ac74', worn: 0.2 }); }
  return c.mount({ hips: [0, 0.5, 0], spine: [0, 0.52, 0], head: [0, 1.2, 0], armR: [-0.31, 1.1, 0], foreR: [-0.392, 0.87, 0], armL: [0.31, 1.1, 0], foreL: [0.41, 0.9, 0.04], prop: [-0.402, 0.6, 0.142] }, 1.6, [0, 1.33, 0.1]);
}

/** Round as a daruma, and as hard to knock over. */
function haru() {
  const c = new Carver(11), white: Tone = { paint: '#e6dcc8', worn: 0.42 }, plum: Tone = { paint: '#6d3f79', worn: 0.45 }, grey: Tone = { paint: '#cfcac1', worn: 0.3 }, blue: Tone = { paint: '#2c4d86', worn: 0.4 };
  for (const x of [-0.085, 0.085]) { c.post('hips', [[0.06, 0.05, 0.05, x], [0.1, 0.08, 0.078, x], [0.27, 0.105, 0.1, x], [0.33, 0.09, 0.09, x]], 7, plum); c.hull('hips', [[-0.045, 0.02, -0.06], [0.045, 0.02, -0.06], [-0.05, 0.02, 0.1], [0.05, 0.02, 0.1], [-0.026, 0.02, 0.132], [0.026, 0.02, 0.132], [-0.036, 0.075, -0.045], [0.036, 0.075, -0.045], [-0.03, 0.055, 0.095], [0.03, 0.055, 0.095]].map((p) => new Vector3(p[0] + x, p[1], p[2])), white).hull('hips', [-1, 1].flatMap((s) => [[s * 0.058, 0, -0.08], [s * 0.062, 0, 0.12], [s * 0.034, 0, 0.158], [s * 0.056, 0.022, -0.078], [s * 0.06, 0.022, 0.118], [s * 0.032, 0.022, 0.154]]).map((p) => new Vector3(p[0] + x, p[1], p[2])), { paint: '#b5452f', worn: 0.45 }); }
  c.post('spine', [[0.24, 0.215, 0.19], [0.27, 0.238, 0.215], [0.45, 0.232, 0.212, 0, 0.004], [0.66, 0.206, 0.186, 0, 0.012], [0.8, 0.165, 0.15, 0, 0.035], [0.85, 0.1, 0.1, 0, 0.045]], 10, white, { wob: 0.045 });
  c.chip('spine', [[-0.052, -0.045], [0.052, -0.045], [0.058, 0.04], [-0.058, 0.04]], 0.011, [0.085, 0.38, 0.212], [0, 0.38, 0], { paint: '#fbf5e8', worn: 0.3 });
  for (const s of [-1, 1]) c.bar('spine', [s * 0.075, 0.862, 0.1], [s * -0.02, 0.735, 0.205], 0.026, 0.024, 4, plum, 0.6);
  const arm = (b: 'R' | 'L', k: number) => { const u = `arm${b}` as Bone, f = `fore${b}` as Bone; c.bar(u, [k * 0.182, 0.765, 0.035], [k * 0.262, 0.605, 0.07], 0.07, 0.074, 7, white).bar(f, [k * 0.262, 0.605, 0.07], [k * 0.205, 0.56, 0.205], 0.075, 0.05, 7, white).bar(f, [k * 0.205, 0.56, 0.2], [k * 0.165, 0.535, 0.29], 0.036, 0.032, 6, WOOD, 0.8).bar(u, [k * 0.235, 0.772, 0.035], [k * 0.268, 0.77, 0.035], 0.016, 0.014, 7, WOOD); };
  arm('R', -1); arm('L', 1);
  // Head, tipped down over the basket
  const at: V = [0, 0.98, 0.085], n = new Matrix4().makeRotationFromEuler(new Euler(0.08, 0, 0)).setPosition(...at), put = (p: V[]) => p.map((q) => new Vector3(...q).applyMatrix4(n));
  c.post('head', [[-0.15, 0.085, 0.085, 0, 0.012], [-0.11, 0.138, 0.13, 0, 0.012], [-0.01, 0.17, 0.155, 0, 0.004], [0.09, 0.15, 0.142], [0.14, 0.09, 0.09]], 9, WOOD, { at, rot: [0.08, 0, 0], wob: 0.03 });
  c.post('head', [[0.05, 0.171, 0.158, 0, -0.012], [0.1, 0.163, 0.152, 0, -0.012], [0.165, 0.1, 0.098, 0, -0.02]], 9, grey, { at, rot: [-0.12, 0, 0] }).post('head', [[0.145, 0.045, 0.045], [0.175, 0.076, 0.072], [0.215, 0.07, 0.068], [0.243, 0.034, 0.034]], 8, grey, { at: [0, 0.98, 0.045] }).bar('head', [-0.115, 1.17, 0.05], [0.115, 1.2, 0.045], 0.008, 0.008, 5, { paint: '#b5352a', worn: 0.4 });
  c.post('head', [[0.062, 0.18, 0.168, 0, -0.008], [0.098, 0.175, 0.163, 0, -0.01]], 9, blue, { at, rot: [-0.1, 0, 0], wob: 0.015 });
  for (const s of [-1, 1]) { c.hull('head', put([[s * 0.002, 0.075, 0.165], [s * 0.05, 0.11, 0.16], [s * 0.062, 0.078, 0.156], [s * 0.012, 0.088, 0.18], [s * 0.05, 0.09, 0.178]]), blue);
    // Eyes smiling shut: two strokes each
    c.chip('head', [[-0.03, -0.012], [-0.026, -0.018], [0.002, 0.004], [0.002, 0.014]], 0.004, [s * 0.062, 0.99, 0.232], [0.02, s * 0.36, 0], ink).chip('head', [[0.03, -0.014], [0.026, -0.02], [0, 0.004], [0, 0.014]], 0.004, [s * 0.062, 0.99, 0.232], [0.02, s * 0.36, 0], ink);
    c.chip('head', [[-0.026, 0], [-0.012, -0.018], [0.014, -0.018], [0.026, 0], [0.012, 0.017], [-0.013, 0.017]], 0.005, [s * 0.098, 0.943, 0.202], [0.1, s * 0.66, 0], { paint: '#d9705a', worn: 0.5 }).chip('head', [[-0.02, -0.002], [0.02, -0.006], [0.017, 0.004], [-0.015, 0.006]], 0.003, [s * 0.06, 1.022, 0.226], [-0.12, s * 0.34, s * -0.14], grey); c.post('head', [[-0.03, 0.01, 0.016], [0, 0.015, 0.025], [0.028, 0.01, 0.018]], 5, WOOD, { at: [s * 0.168, 0.965, 0.075] });
    c.chip('head', [[0, -0.006], [0, 0.0], [s * 0.032, 0.018], [s * 0.035, 0.012]], 0.0035, [0, 0.905, 0.232], [0.2, s * 0.12, 0], { paint: '#a63c30', worn: 0.15 }); }
  c.hull('head', put([[0, 0.012, 0.15], [-0.02, -0.026, 0.155], [0.02, -0.026, 0.155], [0, -0.014, 0.183], [0, -0.032, 0.17]]), WOOD);
  c.post('prop', [[0.45, 0.145, 0.115], [0.47, 0.162, 0.13], [0.575, 0.188, 0.152], [0.588, 0.18, 0.146]], 11, { paint: '#b98a45', worn: 0.35 }, { at: [0, 0, 0.3] }).post('prop', [[0.572, 0.202, 0.165], [0.6, 0.203, 0.166]], 11, { paint: '#8a5a28', worn: 0.4 }, { at: [0, 0, 0.3], wob: 0.02 });
  ([[0, 0.632, 0], [0.085, 0.62, 0.05], [-0.085, 0.622, 0.045], [0.08, 0.618, -0.05], [-0.078, 0.618, -0.052], [0.0, 0.61, 0.092], [0.14, 0.606, 0], [-0.14, 0.606, 0], [0.03, 0.694, 0.02], [-0.045, 0.685, 0.0]] as V[]).forEach(([x, y, z], i) => { c.post('prop', [[-0.04, 0.018, 0.018], [-0.028, 0.04, 0.04], [0.004, 0.05, 0.05], [0.03, 0.036, 0.036], [0.038, 0.014, 0.014]], 7, { paint: i % 3 ? '#e87a16' : '#f09a24', worn: 0.24 }, { at: [x, y, 0.3 + z], turn: i * 0.4, rot: [0.1 * (i % 3), 0, 0.12 * (i % 2)] }); if (i % 2 === 0) c.chip('prop', [[0, 0], [0.02, 0.012], [0.05, 0.002], [0.022, -0.012]], 0.0035, [x, y + 0.042, 0.3 + z], [-1.2, 0, i * 0.7], { paint: '#3f7a3c', worn: 0.2 }); });
  return c.mount({ hips: [0, 0.28, 0], spine: [0, 0.32, 0], head: [0, 0.86, 0.05], armR: [-0.182, 0.765, 0.035], foreR: [-0.262, 0.605, 0.07], armL: [0.182, 0.765, 0.035], foreL: [0.262, 0.605, 0.07], prop: [0, 0.52, 0.3] }, 1.23, [0, 1.0, 0.12]);
}

/** A brush stood on its handle. */
function mika() {
  const c = new Carver(23), indigo: Tone = { paint: '#24508c', worn: 0.45 }, cream: Tone = { paint: '#e9dec6', worn: 0.38 }, rust: Tone = { paint: '#a5431f', worn: 0.3 }, dark: Tone = { paint: '#14243f', worn: 0.35 };
  for (const [x, z, t] of [[-0.105, 0.045, -0.3], [0.085, -0.01, 0.15]]) { const m = new Matrix4().makeRotationY(t).setPosition(x, 0, z), q = (p: V[]) => p.map((v) => new Vector3(...v)); c.hull('hips', q([[-0.045, 0.03, -0.06], [0.045, 0.03, -0.06], [-0.046, 0.03, 0.1], [0.046, 0.03, 0.1], [-0.026, 0.03, 0.142], [0.026, 0.03, 0.142], [-0.04, 0.12, -0.055], [0.04, 0.12, -0.055], [-0.036, 0.12, 0.02], [0.036, 0.12, 0.02], [-0.03, 0.062, 0.11], [0.03, 0.062, 0.11]]), { paint: '#cf3f28', worn: 0.45 }, undefined, m).hull('hips', q([-1, 1].flatMap((s) => [[s * 0.05, 0, -0.068], [s * 0.052, 0, 0.105], [s * 0.028, 0, 0.152], [s * 0.05, 0.03, -0.068], [s * 0.052, 0.03, 0.105], [s * 0.028, 0.03, 0.152]]) as V[]), cream, undefined, m); c.bar('hips', [x, 0.09, z - 0.015], [x, 0.21, z - 0.015], 0.036, 0.038, 6, { paint: x < 0 ? '#2f8a80' : '#e0a51f', worn: 0.4 }); c.post('hips', [[0.19, 0.092, 0.09, x, z - 0.01], [0.22, 0.1, 0.096, x, z - 0.01], [0.55, 0.09, 0.088, x * 0.8, z * 0.4], [0.76, 0.095, 0.095, x * 0.55, 0]], 7, cream); }
  c.post('spine', [[0.7, 0.125, 0.1], [0.9, 0.13, 0.1, 0, 0.012], [1.13, 0.14, 0.1, 0, 0.01], [1.2, 0.085, 0.075]], 8, { ...cream, stripe: 1 });
  // The coat hangs as two boards and a back
  for (const s of [-1, 1]) c.hull('spine', [[s * 0.062, 1.2, 0.1], [s * 0.075, 0.95, 0.142], [s * 0.1, 0.61, 0.162], [s * 0.205, 0.6, 0.095], [s * 0.198, 0.9, 0.08], [s * 0.176, 1.17, 0.045], [s * 0.07, 1.225, 0.0], [s * 0.1, 0.62, 0.115], [s * 0.21, 0.61, 0.03], [s * 0.168, 1.16, -0.03]].map((p) => new Vector3(...p)), indigo).bar('spine', [s * 0.06, 1.225, 0.075], [s * 0.088, 0.66, 0.168], 0.021, 0.022, 4, dark, 0.7);
  c.post('spine', [[0.59, 0.212, 0.135, 0, -0.045], [0.62, 0.218, 0.142, 0, -0.045], [0.92, 0.196, 0.118, 0, -0.045], [1.16, 0.178, 0.09, 0, -0.03], [1.215, 0.1, 0.06, 0, -0.03]], 9, indigo).chip('spine', [[-0.055, 0], [-0.028, -0.048], [0.028, -0.048], [0.055, 0], [0.028, 0.048], [-0.028, 0.048]], 0.008, [0, 0.98, -0.166], [0.07, Math.PI, 0], cream);
  const arm = (b: 'R' | 'L', S: V, E: V, W: V) => { const u = `arm${b}` as Bone, f = `fore${b}` as Bone, k = b === 'R' ? -1 : 1, d = new Vector3(...W).sub(new Vector3(...E)).normalize(), p = (t: number) => new Vector3(...W).addScaledVector(d, t).toArray() as V; c.bar(u, S, E, 0.062, 0.062, 6, indigo).bar(f, E, W, 0.063, 0.071, 6, indigo).bar(f, p(-0.02), p(0.006), 0.074, 0.074, 6, dark).bar(f, p(-0.03), p(0.1), 0.033, 0.031, 6, WOOD, 0.8).bar(u, [S[0] + k * 0.045, S[1], S[2]], [S[0] + k * 0.075, S[1], S[2]], 0.015, 0.013, 7, WOOD); };
  arm('R', [-0.195, 1.13, 0], [-0.29, 0.945, 0.07], [-0.235, 1.06, 0.215]); arm('L', [0.195, 1.13, 0], [0.285, 0.93, 0.02], [0.215, 0.87, 0.165]);
  c.bar('foreR', [-0.245, 1.01, 0.3], [-0.165, 1.25, 0.275], 0.0085, 0.012, 6, { paint: '#c23a27', worn: 0.3 }).bar('foreR', [-0.166, 1.247, 0.275], [-0.155, 1.28, 0.272], 0.0135, 0.0135, 6, { paint: '#d3ab4c', gold: true }).bar('foreR', [-0.155, 1.278, 0.272], [-0.138, 1.337, 0.268], 0.0165, 0.004, 6, { paint: '#1c64a8', worn: 0.05 });
  c.chip('foreL', [[-0.13, -0.02], [-0.085, -0.085], [0.03, -0.1], [0.125, -0.055], [0.14, 0.03], [0.07, 0.09], [-0.06, 0.088], [-0.125, 0.045]], 0.009, [0.2, 0.86, 0.3], [-0.55, 0.12, -0.1], WOOD, 0.95);
  ['#cf3f28', '#e9ab1f', '#f6efe0', '#2164a8', '#2f8a66'].forEach((p, i) => { const a = 0.35 + i * 0.68; c.post('foreL', [[0, 0.02, 0.018], [0.008, 0.013, 0.011]], 6, { paint: p, worn: 0 }, { at: [0.2 + Math.cos(a) * 0.086, 0.875 + Math.sin(a) * 0.052, 0.307 - Math.sin(a) * 0.032 + 0.004], rot: [1.02, 0, 0] }); });
  // Head
  const hy = 1.4;
  c.bar('head', [0, 1.17, 0], [0, 1.29, 0.008], 0.043, 0.043, 7, WOOD); c.post('head', [[-0.128, 0.035, 0.035, 0, 0.045], [-0.1, 0.08, 0.085, 0, 0.025], [-0.02, 0.116, 0.118, 0, 0.008], [0.07, 0.114, 0.116], [0.11, 0.07, 0.07]], 9, WOOD, { at: [0, hy, 0], wob: 0.03 });
  c.post('head', [[0.035, 0.137, 0.135, 0, -0.018], [0.085, 0.135, 0.133, 0, -0.014], [0.14, 0.09, 0.088, 0, -0.014], [0.158, 0.04, 0.04, 0, -0.014]], 9, rust, { at: [0, hy, 0], rot: [-0.14, 0, 0.03] }).post('head', [[-0.12, 0.1, 0.05, 0, -0.075], [-0.08, 0.142, 0.075, 0, -0.07], [0.05, 0.135, 0.078, 0, -0.066]], 8, rust, { at: [0, hy, 0] });
  for (const s of [-1, 1]) { c.hull('head', [[s * 0.12, 0.06, 0.05], [s * 0.1, 0.075, -0.05], [s * 0.148, -0.02, 0.0], [s * 0.152, -0.105, 0.052], [s * 0.118, -0.14, 0.066], [s * 0.112, -0.08, -0.06], [s * 0.112, 0.02, 0.085], [s * 0.112, -0.1, 0.082]].map((p) => new Vector3(p[0], p[1] + hy, p[2])), rust);
    c.chip('head', [[-0.011, 0], [-0.007, -0.018], [0.007, -0.018], [0.011, 0], [0.007, 0.018], [-0.007, 0.018]], 0.004, [s * 0.044, hy - 0.003, 0.124], [0, s * 0.3, 0], ink).chip('head', [[-0.02, -0.004], [0.022, -0.006], [0.02, 0.002], [-0.016, 0.005]].map(([x, y]) => [x * s, y]) as [number, number][], 0.0035, [s * 0.046, hy + 0.03, 0.12], [0, s * 0.3, s * -0.08], rust);
    c.chip('head', [[-0.015, 0], [-0.007, -0.01], [0.008, -0.01], [0.015, 0], [0.007, 0.01], [-0.007, 0.01]], 0.003, [s * 0.066, hy - 0.037, 0.109], [0.1, s * 0.52, 0], { paint: '#dd7a60', worn: 0.45 }); for (const [x, y] of [[0.05, -0.028], [0.062, -0.022], [0.07, -0.03]]) c.chip('head', [[-0.0028, 0], [0, -0.0028], [0.0028, 0], [0, 0.0028]], 0.0055, [s * x, hy + y, 0.1165 - (x - 0.05) * 0.4], [0.05, s * 0.45, 0], { paint: '#8a4526', worn: 0 }); }
  // A fringe cut in five strokes
  [[-0.085, 0.3], [-0.045, 0.1], [0, -0.05], [0.045, -0.2], [0.085, -0.4]].forEach(([x, r], i) => c.chip('head', [[-0.028, 0.045], [0.028, 0.045], [0.022, -0.012], [0.004, -0.03 - (i % 2) * 0.008], [-0.018, -0.01]], 0.013, [x, hy + 0.057, 0.127 - Math.abs(x) * 0.55], [-0.2, x * 6.5, r * 0.5], rust));
  c.hull('head', [[0, 0.004, 0.118], [-0.012, -0.03, 0.12], [0.012, -0.03, 0.12], [0, -0.024, 0.143], [0, -0.034, 0.128]].map((p) => new Vector3(p[0], p[1] + hy, p[2])), WOOD).chip('head', [[-0.02, 0.003], [-0.004, -0.007], [0.006, -0.007], [0.024, 0.007], [0.004, 0.0]], 0.0035, [0, hy - 0.062, 0.115], [0.18, 0, 0], { paint: '#b03a2c', worn: 0.1 });
  c.bar('head', [0.12, hy + 0.03, -0.12], [-0.13, hy + 0.15, -0.07], 0.007, 0.01, 6, { paint: '#e0a51f', worn: 0.3 }).bar('head', [-0.13, hy + 0.15, -0.07], [-0.175, hy + 0.172, -0.061], 0.0135, 0.004, 6, { paint: '#2f8a66', worn: 0.05 }); c.post('head', [[0.1, 0.04, 0.04], [0.125, 0.062, 0.06], [0.165, 0.056, 0.054], [0.19, 0.026, 0.026]], 8, rust, { at: [0, hy, -0.075] });
  return c.mount({ hips: [0, 0.68, 0], spine: [0, 0.74, 0], head: [0, 1.25, 0], armR: [-0.195, 1.13, 0], foreR: [-0.29, 0.945, 0.07], armL: [0.195, 1.13, 0], foreL: [0.285, 0.93, 0.02], prop: [0, 1, 0] }, 1.58, [0, 1.42, 0.05]);
}
