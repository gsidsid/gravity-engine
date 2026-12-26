import { Shell, Y, add, tau, type V, type Coating } from '../../vessel/geometry'
import { basalt, bronze, gasket, lamp, nickel, stone } from './atelier'

// Sweep a section around a constant-radius coping. Each straight terminates
// tangentially at the quarter arcs. Interpolate normals around the corner,
// but keep the breaks between stone, stainless return, and recessed throat.
type Step = [inset: number, height: number]
export function mould(g: Shell, o: V, w: number, l: number, radius: number) {
  const count = 9,
    perimeter = 4 * (count + 1)
  const rim = Array.from({ length: perimeter }, (_, j) => {
    const side = Math.floor(j / (count + 1))
    const a = (side + (j % (count + 1)) / count) * tau * 0.25
    const x = side === 0 || side === 3 ? w - radius : radius - w
    const z = side <= 1 ? l - radius : radius - l
    return { x, z, c: Math.cos(a), s: Math.sin(a) }
  })
  function point(i: number, [inset, height]: Step): V {
    const { x, z, c, s } = rim[i]
    return add(o, [x + c * (radius - inset), height, z + s * (radius - inset)])
  }
  function edge(paint: Coating, ...profile: Step[]) {
    for (let j = 1; j < profile.length; j++) {
      const a = profile[j - 1],
        b = profile[j],
        dy = b[1] - a[1],
        dr = b[0] - a[0]
      const h = Math.hypot(dy, dr),
        base = g.pos.length / 3
      for (let i = 0; i < perimeter; i++) {
        const { c, s } = rim[i],
          n: V = [(c * dy) / h, dr / h, (s * dy) / h]
        g.vertex(point(i, a), n, paint)
        g.vertex(point(i, b), n, paint)
        const u = base + 2 * i,
          v = base + 2 * ((i + 1) % perimeter)
        g.idx.push(u, v, u + 1, v, v + 1, u + 1)
      }
    }
  }
  function lid(paint: Coating, inset: number, y: number) {
    const centre = g.vertex(add(o, [0, y, 0]), Y, paint)
    for (let i = 0; i < perimeter; i++) {
      const j = g.vertex(point(i, [inset, y]), Y, paint)
      g.idx.push(centre, j, centre + 1 + ((i + 1) % perimeter))
    }
  }
  return { edge, lid }
}

const wetStone: Coating = [0x43494a, 0.419, 11]
const water: Coating = [0x205457, 0.122, 8]
const grit: Coating = [0x403729, 0.932, 19]
const cobble: Coating = [0x4c4c42, 0.672, 11]

export function basin(g: Shell, o: V) {
  const { edge, lid } = mould(g, o, 2.479, 0.862, 0.511)
  edge(basalt, [0.133, -0.009], [0.131, 0.084], [0.126, 0.093], [0.113, 0.112])
  edge(lamp, [0.111, 0.108], [0.106, 0.124])
  edge(nickel, [0.106, 0.121], [0.048, 0.131], [0.042, 0.139])
  edge(wetStone, [0.042, 0.137], [0.029, 0.148], [0.012, 0.391], [0.018, 0.399])
  edge(gasket, [0.018, 0.398], [0.021, 0.409])
  edge(bronze, [0.021, 0.407], [0.008, 0.418], [0.009, 0.429])
  edge(
    basalt,
    [0.009, 0.427],
    [0.003, 0.434],
    [0, 0.464],
    [0.004, 0.481],
    [0.017, 0.498],
    [0.031, 0.501],
    [0.124, 0.501],
    [0.132, 0.498],
    [0.148, 0.483],
    [0.151, 0.453],
    [0.153, 0.374],
  )
  edge(cobble, [0.153, 0.375], [0.162, 0.31])
  lid(water, 0.15, 0.421)
  // Machined outlet slot and its two submerged return screens.
  for (const sign of [-1, 1]) {
    const p = add(o, [-2.312, 0.446, sign * 0.245])
    g.box(gasket, p, [0.031, 0.038, 0.311], 0.006)
    for (let j = -6; j <= 6; j++)
      g.box(nickel, add(p, [0.016, 0, j * 0.021]), [0.006, 0.038, 0.006], 0.001)
  }
}

export function planter(g: Shell, o: V, w: number, l: number, h: number) {
  const { edge, lid } = mould(g, o, w, l, Math.min(0.357, w * 0.711))
  edge(basalt, [0.114, -0.011], [0.107, 0.091], [0.093, 0.131])
  edge(lamp, [0.095, 0.129], [0.088, 0.149])
  edge(nickel, [0.088, 0.146], [0.045, 0.163], [0.042, 0.181])
  edge(stone, [0.042, 0.179], [0.039, 0.207], [0.027, h - 0.106], [0.033, h - 0.089])
  edge(gasket, [0.035, h - 0.092], [0.034, h - 0.078])
  edge(
    stone,
    [0.034, h - 0.079],
    [0.009, h - 0.069],
    [0, h - 0.046],
    [0.002, h - 0.028],
    [0.012, h - 0.011],
    [0.037, h],
    [0.067, h],
    [0.083, h - 0.003],
    [0.098, h - 0.017],
  )
  edge(bronze, [0.098, h - 0.017], [0.109, h - 0.031], [0.109, h - 0.092])
  lid(grit, 0.108, h - 0.063)
  const side = w > l
  const limit = Math.max(w, l) - 0.247
  const count = Math.floor(limit / 0.196)
  // The hood and drain tile relieve pressure below the weather lip.
  for (let s = -1; s <= 1; s += 2) {
    const h = 0.218,
      q = Math.min(w, l) - 0.026
    for (const j of [-count, count]) {
      const a = add(o, side ? [j * 0.171, h, q * s] : [q * s, h, 0.171 * j])
      g.box(gasket, a, side ? [0.15, 0.031, 0.021] : [0.021, 0.031, 0.15], 0.006)
      for (let i = -2; i <= 2; i++) {
        const b = add(a, side ? [i * 0.024, 0, 0.011 * s] : [0.011 * s, 0, i * 0.024])
        g.box(bronze, b, [0.006, 0.031, 0.006], 0.001)
      }
    }
  }
}
