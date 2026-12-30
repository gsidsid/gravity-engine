import { fleetRegistration } from '../citykit/letterpress/flank'
import type { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { AirLane } from '../simulation/aviation'
import type { Theme } from '../simulation/worlds'
import type { Painter } from './web'
import { inkTextures, Marking } from './marks'
export { craft } from './craft.wgsl.ts'

// Surfaces of the lift craft for the light stage: what they are painted with,
// how they are built from sheets, and what years of work left on them. Every
// craft gets its own livery and history from its seed.

type RGB = [number, number, number]
const linear = (rgb: number): RGB =>
  [16, 8, 0].map((k) => Math.pow(((rgb >> k) & 255) / 255, 2.2)) as RGB

/** Schemes as display colours: hull, second colour, stripe, equipment. Working
 * aircraft wear flat, slightly dirty paint, never pure white or black. */
const schemes: Record<string, readonly (readonly [number, number, number, number])[]> = {
  ice: [
    [0xc9c8c0, 0x4a5358, 0xc4531f, 0x8d8f8c],
    [0xb7421c, 0xc6c4bb, 0x23282b, 0x74797a],
    [0xc89a2b, 0x35393b, 0x23282b, 0xb5b3a9],
    [0x7f898c, 0x596268, 0xc4531f, 0x3b4245],
    [0x3d4f45, 0xa9aca3, 0xc89a2b, 0x5d6562],
    [0xc4c4bd, 0x23415c, 0xb2321f, 0x6f777a],
  ],
  badlands: [
    [0xb7a88c, 0x6d5a45, 0x9d4a22, 0x5a5d59],
    [0x8c8a7d, 0x4f4d46, 0xbd8a2a, 0x6b4a33],
    [0xc4bdac, 0x8d3d20, 0x2b2a28, 0x777366],
    [0x5f6256, 0x8f856c, 0xbd8a2a, 0x3e403b],
    [0xb98a35, 0x44423d, 0x2b2a28, 0x9a917d],
  ],
  alpine: [
    [0xbfc3c1, 0x3f5257, 0x1f6d70, 0x7c8482],
    [0x6d777b, 0x9ba2a1, 0xb9862a, 0x40484b],
    [0xc6c5bd, 0x8b2f22, 0x2a2f31, 0x73797a],
    [0x54604f, 0x858a78, 0xc0bdb0, 0x3a3f38],
    [0xbd8c2c, 0x33383a, 0x24292b, 0xb0afa6],
    [0x2f4a5e, 0xbcc0be, 0xb24a22, 0x5d676b],
    [0xa9a394, 0x5b5146, 0x1f5a7a, 0x4a4f50],
    [0x9c3b22, 0xb9b6ab, 0x24292b, 0x62696b],
  ],
}

/** Kinds that mark the livery in the craft's geometry, in the same order. */
export const liveryKinds = [0.166, 0.25, 0.086, 0.174] as const

/** Lift fans in the craft's own axes: x, distance from the keel, radius. */
const fans: Record<AirLane['fleet'], [RGB, RGB]> = {
  lighter: [
    [6.352, 7.55, 1.981],
    [-5.572, 7.55, 1.981],
  ],
  ferry: [
    [3.72, 5.354, 1.486],
    [-5.781, 7.661, 2.149],
  ],
  tender: [
    [4.844, 4.367, 1.61],
    [-4.327, 5.521, 2.214],
  ],
}

export type Dress = {
  /** Linear hull, second, stripe and equipment colours, 12 numbers. */
  coats: Float32Array
  /** Worn paint, dirt, soot and the age of the paint, each 0 to 1. */
  wear: [number, number, number, number]
  fans: Float32Array
}
export function draw(seed: number) {
  let v = (seed ^ 0x9e3779b9) | 0
  return () => {
    v = (v + 0x6d2b79f5) | 0
    let t = Math.imul(v ^ (v >>> 15), v | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Livery and condition of one craft. `place` keeps neighbours apart. */
export function dress(theme: Theme, fleet: AirLane['fleet'], seed: number, place: number): Dress {
  const next = draw(Math.imul(seed, 31) + place * 7919)
  const list = schemes[theme] ?? schemes.alpine
  // Neighbouring lanes never share a scheme.
  const scheme = list[place % list.length]
  const coats = new Float32Array(12)
  scheme.forEach((rgb, i) => {
    // Two batches of the same paint never match, and sun bleaches them.
    const shade = 0.86 + 0.26 * next()
    linear(rgb).forEach((c, k) => (coats[i * 3 + k] = c * shade * (0.97 + 0.06 * next())))
  })
  const age = next()
  return {
    coats,
    wear: [0.15 + 0.85 * age * next(), 0.25 + 0.75 * next(), 0.3 + 0.7 * next(), age],
    fans: Float32Array.from(fans[fleet].flat()),
  }
}

/** Middle and height of the registration on the flank, in units of the model:
 * a row of panels that no window, door or open frame interrupts. */
export const plates: Record<AirLane['fleet'], readonly [x: number, y: number, height: number]> = {
  ferry: [0.3, -0.32, 0.8],
  lighter: [0, 1.64, 0.56],
  tender: [2.35, 0.68, 0.56],
}

/** Stencilled registrations, one row for each craft. Only alpha counts. */
export function stencils(scene: Scene, theme: Theme, lanes: readonly AirLane[]) {
  const rows = Math.max(1, lanes.length),
    canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = rows * 128
  const marking = new Marking(
    canvas.getContext('2d', { willReadFrequently: true })!,
    [0, 0, 512, rows * 128],
    ['#ffffff'],
    8,
    true,
  )
  const c = marking.ctx
  c.fillStyle = '#ffffff'
  lanes.forEach(({ seed, fleet }, i) => {
    fleetRegistration(c, theme, { seed, fleet }, i * 128, 'flank')
  })
  return inkTextures(scene, marking)
}

export const craftAttributes = ['position', 'normal', 'color', 'uv', 'uv2']
export const craftUniforms = [
  'world',
  'worldViewProjection',
  'seconds',
  'serial',
  'size',
  'body',
  'rows',
  'plate',
  'inkGrid',
  'inkPlace',
  'wear',
  'coats',
  'fans',
]
export const craftSamplers = ['inkMap', 'inkFar', 'grainMap', 'finishMap']

/** What a ray sees of a craft in the given livery. */
export function craftPaint(mesh: Mesh, dress: Dress): Painter {
  const color = mesh.getVerticesData('color')!,
    finishes = mesh.getVerticesData('uv2')!
  return (t, index, out) => {
    const a = index[t * 3],
      kind = finishes[a * 2 + 1],
      coat = liveryKinds.findIndex((k) => Math.abs(k - kind) < 0.003)
    const rgb = [0, 1, 2].map((k) =>
      coat < 0 ? color[a * 4 + k] : Math.pow(dress.coats[coat * 3 + k], 1 / 2.2),
    )
    ;[out.r, out.g, out.b] = rgb
    // Approximate the broad material on the reduced traffic mesh. A
    // reflected ferry keeps its paint gloss and the dark heated laminate.
    const stock = finishes[a * 2]
    const bright = coat < 0 && kind > .57 && kind < 1
    out.rough = coat >= 0 ? .273 + .095 * dress.wear[3] + (coat === 3 ? .073 : coat === 1 ? .028 : 0)
      : bright ? Math.min(.37, .146 + stock * .385) : stock
    out.metal = bright ? Math.max(.75, kind) : coat < 0 && kind < 2 ? Math.max(0, .52 * kind) : 0
    if (kind > 3.8) out.glow = 3
    else if (kind > 2.9) {
      out.r = out.g = out.b = 0.1
      out.rough = kind > 3.04 && kind < 3.59 ? .134 : .05
    }
  }
}
