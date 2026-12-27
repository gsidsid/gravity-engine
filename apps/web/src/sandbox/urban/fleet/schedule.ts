import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { Rig } from '../../motorpool/shop'
import type { V } from '../../vessel/geometry'

// Survey envelopes in metres, pivot halfway along the road tangent.
// Dimensions include the steering envelope at full lock.
export const spec = [
  [4.9, 1.94, 1.51, 5.6],
  [4.14, 2.16, 2.38, 4.8],
  [6.44, 2.4, 2.12, 6.9],
  [5.8, 2.22, 2.6, 6.1],
  [4.9, 1.94, 1.89, 5.6],
  [6.44, 2.4, 2.89, 6.9],
] as const
// Two body builders use the existing steering and lighting hard points.
export const family = [0, 1, 2, 3, 0, 2] as const
const wheels = [
  [0.343, 0.714],
  [0.406, 0.783],
  [0.477, 0.857],
  [0.402, 0.819],
] as const
const lenses = [
  [0.552, 0.594, 2.445, -2.445],
  [0.61, 0.624, 2.065, -2.065],
  [0.726, 0.68, 3.215, -3.215],
  [0.667, 0.642, 2.895, -2.895],
] as const
const centers = [
  [-1.51, 1.49],
  [-1.22, 1.18],
  [-2.23, -1.01, 2.05],
  [-1.88, 1.88],
]
export const lamps = family.map((i) => lenses[i])
export const axles = family.map((i) => centers[i])
export const rolling = family.map((i) => wheels[i])
export const sides = [-1, 1] as const
export const rear: V = [0, 0, -1],
  down: V = [0, -1, 0]
export const tyre = metal.elastic(0x222424),
  seal = metal.elastic(0x11181d)
export const steel = metal.satin(0x797f81),
  alloy = metal.turned(0xadaea9),
  iron = metal.carbon(0x34393f)
export const leather = metal.cord(0x423932),
  fibre = metal.cord(0x283238)
export const pane = metal.glass(0x182932)
const colour = {
  alpine: [0x9db9b0, 0x388474, 0xb26242, 0xdee0d1, 0x344e67, 0x427975],
  ice: [0xefae39, 0xe16b31, 0x4e708a, 0xa6babe, 0x994338, 0xdeece9],
  badlands: [0xd3a154, 0x80776a, 0x873b30, 0xa98870, 0x585953, 0xc9703a],
}
export function vehicle(g: Works, theme: PortTheme, model: number, lod: number) {
  const id = family[model]
  const [length, width, height] = spec[model],
    [r, track] = rolling[model]
  const cab = colour[theme][model]
  const rig = new Rig(g, 'service', {
    site: theme === 'ice' ? 'frost' : theme === 'badlands' ? 'copper' : 'range',
    paint: cab,
    variant: id,
    detail: lod > 1 ? 'near' : 'road',
  })
  const halfTyre = [0.102, 0.109, 0.127, 0.117][id]
  const half = width * 0.5,
    nose = length * 0.5
  const belt = [0.806, 0.983, 1.121, 0.984][id],
    sill = [0.167, 0.238, 0.255, 0.209][id]
  const ink = metal.enamel(cab)
  const accent = metal.enamel(theme === 'ice' ? 0xe8e7dc : theme === 'alpine' ? 0x295653 : 0x603729)
  const livery = metal.ceramic(theme === 'ice' ? 0xe0e5dc : theme === 'alpine' ? 0xe4e1c8 : 0xe1c699)
  const beam = lamps[id][1]
  return {
    g,
    t: g.g,
    id,
    model,
    theme,
    rig,
    r,
    track,
    axles: axles[id],
    half,
    nose,
    height,
    halfTyre,
    belt,
    sill,
    ink,
    accent,
    livery,
    beam,
    mid: lod > 0,
    fine: lod > 1,
  }
}
export type Car = ReturnType<typeof vehicle>
