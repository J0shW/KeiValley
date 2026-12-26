// The study only looks at the island, so nothing in it needs to be solid. Stands in for core/Physics.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const nothing: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : nothing), apply: () => nothing, construct: () => nothing });
export const RAPIER = nothing, Layer = { Static: 1, Truck: 2, Cargo: 4, Player: 8, Thin: 16 }, groups = () => 0, ALL = 0xffff, SOLID = 17;
export const Physics = nothing;
