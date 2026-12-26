import { type V, Y } from '../vessel/geometry'
import { type Works, coat, tile, carbon, cream } from '../port/kit'
import { sides } from '../port/arcticSkin'
import type { Yard } from '../port/fabrication'

type Plan = [x: number, z: number]
const apron = 0.118
// Apron edges, in polar order. The flare in the north and south follows
// the mouths of the races. Passenger boarding and bulk loading use
// different approaches from their respective main terminals.
const polar: Plan[] = [
  [-234, -13],
  [-214, -41],
  [-214, -142],
  [-191, -166],
  [-114, -166],
  [-77, -202],
  [81, -202],
  [119, -159],
  [194, -159],
  [214, -139],
  [214, -52],
  [240, -29],
  [240, 35],
  [213, 55],
  [214, 76],
  [245, 103],
  [245, 146],
  [224, 162],
  [119, 162],
  [78, 202],
  [-79, 202],
  [-120, 157],
  [-194, 157],
  [-231, 122],
  [-231, 43],
]
const desert: Plan[] = [
  [-263, -39],
  [-226, -54],
  [-207, -76],
  [-207, -142],
  [-174, -167],
  [-97, -167],
  [-53, -211],
  [53, -211],
  [91, -169],
  [177, -169],
  [212, -144],
  [212, -75],
  [232, -46],
  [232, 54],
  [204, 74],
  [204, 143],
  [159, 199],
  [74, 199],
  [42, 221],
  [-46, 221],
  [-71, 199],
  [-163, 199],
  [-206, 153],
  [-206, 77],
  [-238, 49],
  [-263, 38],
]
function p([x, z]: Plan, h: number, k = 1): V {
  return [x * k, h, z * k]
}

// A shallow, splayed kerb with a stock strip, drain and expansion joint.
// No skirt triangle projects into airspace above the terrain decal layer.
function paving(g: Works, ice: boolean) {
  const plan = ice ? polar : desert
  const stone = ice ? 0x777f84 : 0x716054
  const lip = ice ? 0xa5aba8 : 0x99836b
  const trim = ice ? 0x425360 : 0x493e34
  for (let i = 0; i < plan.length; i++) {
    const a = plan[i],
      b = plan[(i + 1) % plan.length]
    const access = ice ? a[0] === 240 && b[0] === 240 : a[0] === -263 && b[0] === -263
    g.g.face([[0, apron, 0], p(a, apron, 0.913), p(b, apron, 0.913)], coat(stone), Y)
    const ring = (from: number, to: number, y: number, h: number, paint: number, id?: number) => {
      const corners = [p(a, y, from), p(b, y, from), p(b, h, to), p(a, h, to)]
      if (id === undefined) g.g.face(corners, coat(paint), Y)
      else g.sheet(id, paint, corners, Y)
    }
    ring(0.913, 0.943, apron, apron, access ? stone : lip)
    ring(0.943, 0.954, apron, 0.098, access ? stone : 0xa5a29a, access ? undefined : tile.grating)
    ring(0.954, 0.963, 0.098, 0.131, trim)
    ring(0.963, 0.994, 0.131, 0.141, access ? stone : lip)
    ring(0.994, 1, 0.141, 0.021, trim)
    if (!access && Math.hypot(a[0] - b[0], a[1] - b[1]) > 40) {
      const c: Plan = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5]
      g.lamp(p(c, 0.223, 0.972), ice ? 0xc6edf5 : 0xffbb77, 2.38)
    }
  }
}

// Both camera and ship can see the access lane. Include the wheel paths,
// entry bars, fork and the shoulders leading into the spray plant.
function band(g: Works, a: Plan, b: Plan, w: number, h: number, paint: number, offset = 0, id = 0) {
  const length = Math.hypot(a[0] - b[0], a[1] - b[1])
  const u = (a[1] - b[1]) / length,
    v = (b[0] - a[0]) / length
  const q = ([x, z]: Plan, d: number): V => [x + u * (offset + d), h, z + v * (offset + d)]
  g.sheet(id, paint, [q(a, -w), q(b, -w), q(b, w), q(a, w)], Y)
}

function entrance(g: Works, ice: boolean) {
  const sign = ice ? 1 : -1
  const edge: Plan = [(ice ? 249 : 269) * sign, 0]
  const split: Plan = [(ice ? 206 : 263.6) * sign, 0]
  const paint = ice ? 0xd0a768 : 0xe0b277
  band(g, edge, split, 18.34, 0.148, carbon)
  band(g, edge, split, 15.87, 0.156, ice ? 0x53585d : 0x50483f)
  for (const s of sides) {
    // One lane straddles either side of the western observation
    // bunker. The polar branch actually passes through the spray plant.
    const z = s * (ice ? (s < 0 ? 76 : 46) : 53)
    const dock: Plan = [sign * (ice ? 154 : 167), z]
    const bend: Plan = [ice ? 206 : -245, z]
    const pavement = ice ? 0x4b5051 : 0x52483f
    const radius = ice ? 7 : 4.36
    const turn: Plan = [split[0], ice ? z : s * 36]
    band(g, split, turn, radius, 0.162, pavement)
    band(g, split, turn, 0.42, 0.177, paint)
    if (!ice) {
      band(g, turn, bend, radius, 0.164, pavement)
      band(g, turn, bend, 0.39, 0.179, paint)
    }
    band(g, bend, dock, 7.01, 0.163, pavement)
    band(g, bend, dock, 0.42, 0.178, paint)
    for (const t of sides) {
      band(g, split, turn, 0.176, 0.184, cream, t * (radius - 0.63))
      band(g, bend, dock, 0.163, 0.185, cream, t * 6.4)
    }
    band(g, edge, split, 0.28, 0.175, cream, 15.27 * s)
    band(g, edge, split, 0.73, 0.177, 0x3e3d3a, s * 5.3)
    band(g, edge, split, 0.73, 0.177, 0x3e3d3a, s * 9.3)
  }
  band(g, edge, split, 0.49, 0.171, paint)
  // Loading bars are painted across the threshold at the road handoff.
  for (let i = -4; i <= 4; i++) {
    g.roof(i % 2 ? tile.light : 0, edge[0] - 2.74 * sign, 0.196, 3.4 * i, 1.23, 1.86, cream)
  }
}

export function hardstand(yard: Yard, x: number, z: number, ice: boolean) {
  yard.order(
    'Launch • ' + (ice ? 'thermal apron' : 'slag apron'),
    (g) => {
      paving(g, ice)
      entrance(g, ice)
      if (ice) {
        for (const k of sides) {
          const lane: Plan = [k * 93, -152]
          band(g, [k * 78, -127], lane, 4.83, 0.158, 0x464b4c)
          band(g, lane, [k * 166, -152], 4.86, 0.159, 0x464b4c)
          band(g, lane, [k * 166, -152], 0.39, 0.172, cream)
          band(g, [k * 73, 102], [k * 87, 142], 1.16, 0.16, carbon)
        }
      } else {
        for (const s of sides) {
          for (const t of sides) {
            const a: Plan = [39 * s, 187 * t],
              b: Plan = [61 * s, 119 * t]
            band(g, a, b, 3.81, 0.158, 0x41372d)
            band(g, a, b, 0.48, 0.181, 0x987343)
            band(g, [95 * s, 139 * t], [107 * s, 144 * t], 1.6, 0.178, 0xffffff, 0, tile.checker)
          }
        }
      }
    },
    [x, 0, z],
  )
}
