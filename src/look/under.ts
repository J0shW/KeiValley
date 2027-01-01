import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';
/** The dark there always is beneath a vehicle, and darker still where a tyre meets the road. */
export function underTruck() {
  const m = new Mesh(new PlaneGeometry(2.6, 4.6).rotateX(-Math.PI / 2), new ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40,
    vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vP; void main() { vec2 q = abs(vP) - vec2(0.5, 1.35); float d = length(max(q, 0.0)); float a = (1.0 - smoothstep(0.0, 0.62, d)) * 0.72;
      vec2 w = abs(abs(vP) - vec2(0.6, 0.95)); a = max(a, (1.0 - smoothstep(0.05, 0.42, length(w * vec2(1.3, 0.8)))) * 0.85); gl_FragColor = vec4(0.012, 0.012, 0.014, a); }`,
  }));
  m.renderOrder = -2; return m;
}
