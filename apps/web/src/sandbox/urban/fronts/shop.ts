import { tile } from '../../port/kit'
import { label, legend } from '../../port/legends'
import { X, Y, Z } from '../../vessel/geometry'
import { inscription } from '../estates/front'
import { type Site, face, wall, deck, sides, down, left, nickel, rubber, warm, bronze } from './site'
import type { Unit } from './plans'
import { display } from './fittings'

// Double return with a continuous recessed threshold. A service leaf is
// opaque below its vision panel. Public doors take glazing to the kick.
function doors(b: Site, x: number, stock: boolean) {
  const { box, plate, p, t, g } = b
  const z = -0.728
  for (const sign of sides) {
    const a = x + sign * 0.822,
      q = x + sign * 0.171
    box(p.frame, a, 1.497, z, 1.642, 2.994, 0.147)
    plate(p.glass, a, 1.787, z + 0.085, 1.44, 2.184)
    if (stock) plate(p.rib, a, 0.772, z + 0.102, 1.426, 1.171)
    box(nickel, a, 0.182, z + 0.067, 1.431, 0.336, 0.122)
    box(nickel, q, 1.448, z + 0.229, 0.053, 0.782, 0.071)
    for (const y of [1.119, 1.777]) box(nickel, q, y, z + 0.156, 0.073, 0.071, 0.179)
    box(rubber, x + sign * 1.692, 1.516, z + 0.038, 0.149, 3.006, 0.32)
  }
  box(p.flank, x, 2.993, z + 0.062, 3.517, 0.216, 0.361)
  box(b.light, x, 2.981, z + 0.251, 2.444, 0.067, 0.042)
  box(nickel, x, 0.036, z + 0.317, 3.388, 0.062, 0.763)
  box(p.frame, x - 1.841, 1.436, -0.019, 0.348, 0.684, 0.26)
  plate(rubber, x - 1.845, 1.522, 0.129, 0.266, 0.367)
  plate(b.light, x - 1.862, 1.639, 0.141, 0.142, 0.036)
  legend(t, stock ? label.cargo : label.pull, [x + 0.82, 1.839, z + 0.104], 0.543, 0.129, 0.118)
  g.lamp([x, 2.883, z + 0.31], b.light[0], 1.087)
}

function pocket(b: Site, a: number, c: number, y: number, h: number, z: number) {
  const { t, p } = b
  t.face(wall(a, y, h, z, 0), p.flank, X)
  t.face(wall(c, y, h, z, 0), b.shade, left)
  t.face(deck(a, c, h, z, 0), p.frame, down)
  if (y) t.face(deck(a, c, y, z, 0), b.floor, Y)
}

// A shop and a separate doorway share the same cut through a load-bearing
// wall. Keep solid mullions between the stops, the hinge and the display.
export function shop(b: Site, w: number, hand: number, [name, trade]: Unit, inside = false) {
  const { box, plate, t, p, ceiling, g, fine } = b
  const x = w * 0.5,
    store = -hand * x * 0.348,
    entrance = hand * x * 0.569
  const wide = Math.min(11.81, w * 0.396)
  const a = store - wide * 0.5,
    c = store + wide * 0.5
  const low = trade === 'ticket' ? 0.973 : trade === 'cafe' ? 0.769 : 0.573
  const high = 3.384
  const door = 1.781,
    doorHead = 3.212
  const shoe = inside ? 1.831 : 2.061
  const l = -x + shoe,
    r = x - shoe
  const hot = trade === 'repair' || trade === 'parts'
  const trim = trade === 'clinic' || trade === 'garden' ? b.p.trim : b.ink
  const sign = inside ? b.light : hot ? b.light : warm
  const material = b.ice ? p.rib : b.dry ? b.slab : p.shell
  const post = (x0: number, x1: number) => t.face(face(x0, x1, 0, ceiling, 0), material, Z)
  post(-x, l)
  post(r, x)
  const u = entrance - door,
    v = entrance + door
  if (!fine) {
    g.sheet(hot ? tile.shutter : tile.glazing, 0xd3d5c9, face(l, r, 0, ceiling, 0), Z)
    plate(p.frame, entrance, 1.561, 0.048, 3.376, 3.122)
    plate(p.glass, entrance, 1.673, 0.065, 2.853, 2.369)
    plate(nickel, entrance, 1.613, 0.081, 0.102, 2.864)
    plate(b.woodwork, store, low * 0.5, 0.041, wide, low)
  } else {
    const pane = (a: number, c: number) => {
      g.sheet(tile.glazing, 0xe7ddcd, face(a, c, 0.411, high, 0), Z)
      t.face(face(a, c, 0, 0.411, 0), b.shade, Z)
      box(p.rib, (a + c) * 0.5, 0.409, 0.062, c - a - 0.052, 0.116, 0.228)
      const n = Math.max(1, Math.ceil((c - a) / 2.623))
      for (let j = 1; j < n; j++) box(p.frame, a + ((c - a) * j) / n, 1.884, 0.052, 0.116, 3.007, 0.193)
    }
    if (hand === 1) {
      pane(l, a)
      pane(c, u)
      pane(v, r)
    } else {
      pane(l, u)
      pane(v, a)
      pane(c, r)
    }
    t.face(face(l, r, high, ceiling, 0), b.shade, Z)
    t.face(face(u, v, doorHead, high, 0), p.rib, Z)
    pocket(b, u, v, 0, doorHead, -0.941)
    t.face(face(u, v, 0, doorHead, -0.941), p.dark, Z)
    doors(b, entrance, hot)
    pocket(b, a, c, low, high, -1.672)
    t.face(face(a, c, 0, low, 0), trim, Z)
    g.sheet(hot ? tile.rib : tile.offices, 0xc0b6a8, face(a, c, low, high, -1.672), Z)
    box(nickel, store, low - 0.052, 0.071, wide + 0.34, 0.117, 0.239)
    for (const j of [a, c]) {
      box(p.frame, j, high * 0.5, 0.026, 0.181, high, 0.314)
      box(nickel, j, 1.987, 0.176, 0.081, 2.461, 0.079)
    }
    display(b, trade, store, wide, low)
    box(p.frame, store, high - 0.093, -0.389, wide - 0.108, 0.219, 0.556)
    box(sign, store, high - 0.213, -0.379, wide - 0.327, 0.062, 0.167)
    g.lamp([store, 3.064, -0.487], sign[0], 1.87, -1)
    for (const s of sides) {
      const q = s * (x - shoe * 0.5)
      box(p.rib, q, inside ? 0.361 : 0.332, 0.061, shoe - 0.177, 0.647, 0.313)
      box(trim, q, 2.652, 0.087, 0.348, 3.899, 0.226)
      box(p.frame, q, 2.73, 0.184, 0.132, 2.797, 0.119)
      box(b.light, q, 3.488, 0.259, 0.097, 1.059, 0.071)
    }
  }
  // The projecting sign is the end of the canopy beam on the street.
  // Its indoor counterpart is flush to the concrete above the counter.
  const reach = inside ? 0.421 : b.plan.porch - 0.668
  const board = wide + 0.724
  const y = inside ? 4.041 : 4.324
  if (!inside) {
    t.loft(
      b.dry ? p.flank : p.frame,
      [
        [-board * 0.601, 0.092, reach * 0.376, 0.041, -0.102, -reach * 0.084],
        [-board * 0.421, 0.197, reach * 0.581, 0.057, 0, -reach * 0.051],
        [board * 0.394, 0.191, reach * 0.519, 0.061, 0, -reach * 0.035],
        [board * 0.633, 0.117, reach * 0.318, 0.064, -0.098, -reach * 0.113],
      ],
      [store, y, reach * 0.481],
    )
  }
  box(trim, store, y, reach - 0.17, board, inside ? 0.822 : 1.035, 0.503)
  const lip = reach + 0.093
  plate(p.dark, store, y, lip, board - 0.313, inside ? 0.684 : 0.882)
  if (fine || !inside)
    inscription(
      g,
      name,
      [store, y, lip + (fine && !inside ? 0.034 : 0.018)],
      board - 0.872,
      inside ? 0.57 : 0.763,
      sign,
      fine && !inside,
      true,
    )
  else plate(sign, store, y, lip + 0.018, board * 0.63, 0.119)
  if (!fine) return
  box(nickel, store, y - (inside ? 0.406 : 0.464), reach, board + 0.068, 0.078, 0.301)
  if (!inside) {
    for (const s of sides) {
      const a = store + s * wide * 0.369
      t.beam(nickel, [a, y + 0.081, reach - 0.418], [a, ceiling - 0.072, 0.064], 0.091)
      t.beam(b.light, [a, y - 0.214, -0.041], [a, y - 0.231, reach - 0.412], 0.103, 0.083)
    }
    if (b.dry || b.ice) {
      const n = Math.floor(wide / 1.131)
      for (let j = 0; j < n; j++) {
        const q = store + ((j + 0.5) / n - 0.5) * wide * 0.869
        box(b.dry ? bronze : p.rib, q, y + 0.182, reach * 0.437, 0.107, 0.178, reach * 0.911)
      }
    }
  } else {
    const q = entrance + hand * 1.095
    box(trim, q, 3.754, 0.196, 1.472, 0.572, 0.463)
    legend(t, label.lift, [q, 3.739, 0.441], 1.203, 0.309, 0.221)
  }
}

function louvre(b: Site, x: number, width: number, y: number) {
  const { g, box, p } = b
  const z = 0.129
  g.sheet(tile.vent, 0xc7c3ba, face(x - width * 0.5, x + width * 0.5, 0.521, y, z), Z)
  if (!b.fine) return
  const n = Math.max(3, Math.round((y - 0.786) / 0.412))
  for (let k = 0; k < n; k++)
    box(p.flank, x, 0.672 + (k * (y - 0.824)) / n, 0.265, width - 0.111, 0.064, 0.162)
  box(nickel, x, 0.497, 0.295, width + 0.114, 0.182, 0.447)
}

export function service(b: Site, w: number, s: number, outer: boolean) {
  const { p, g, box, plate, t, ceiling, fine } = b
  const u = w * 0.5
  const h = ceiling - 0.934
  const l = -u + 1.577,
    r = u - 1.577
  const loading = outer || b.id >= 9
  const bay = loading ? Math.min(w * 0.369, 10.41) : 3.44
  const q = s * u * 0.414
  const a = q - bay * 0.5,
    c = q + bay * 0.5
  const vent = -s * u * 0.448,
    span = Math.min(7.12, w * 0.267)
  const two = vent - span * 0.5,
    three = vent + span * 0.5
  const walling = (a: number, c: number, m: typeof p.rib) => t.face(face(a, c, 0, ceiling, 0), m, Z)
  walling(-u, l, b.slab)
  walling(r, u, b.slab)
  const strip = (a: number, c: number) => {
    if (c - a < 1.013) walling(a, c, b.shade)
    else g.sheet(outer ? tile.ribbon : tile.rib, 0xc0beb1, face(a, c, 0, ceiling, 0), Z)
  }
  if (s > 0) {
    strip(l, two)
    strip(three, a)
    strip(c, r)
  } else {
    strip(l, a)
    strip(c, two)
    strip(three, r)
  }
  walling(two, three, p.frame)
  // Pocket in the secondary skin, in front of the plant chase.
  if (fine) {
    const w0 = span - 0.334,
      x = vent
    louvre(b, x, w0, h)
    for (const q of [two + 0.167, three - 0.167])
      box(p.flank, q, h * 0.5, 0.241, 0.139, h - 0.294, 0.491)
  } else g.sheet(tile.vent, 0xd0c3ab, face(two, three, 0.616, h, 0.019), Z)
  pocket(b, a, c, 0, h, -0.786)
  t.face(face(a, c, h, ceiling, 0), p.frame, Z)
  g.sheet(loading ? tile.shutter : tile.door, 0xd5cfbc, face(a, c, 0, h, -0.786), Z)
  box(b.ink, q, h - 0.089, 0.342, bay + 0.761, 0.384, 0.797)
  if (!fine) return
  for (const sign of sides) {
    const x = q + sign * (bay * 0.5 + 0.142)
    box(p.frame, x, (h - 0.231) * 0.5, 0.093, 0.327, h - 0.231, 0.41)
    for (let k = 0; k < 3; k++) box(p.trim, x, 0.273 + k * 0.43, 0.292, 0.297, 0.19, 0.064)
  }
  box(b.light, q, h - 0.312, 0.477, bay - 0.307, 0.084, 0.131)
  for (let k = 1; k <= 7; k++) {
    const y = (k * (h - 0.392)) / 8
    box(p.rib, q, y, -0.708, bay - 0.12, 0.073, 0.186)
  }
  box(p.dark, q, h + 0.271, 0.101, 2.319, 0.417, 0.294)
  legend(t, loading ? label.cargo : label.return, [q, h + 0.272, 0.258], 1.954, 0.327, 0.062)
  const target = -s * (u - 0.752)
  box(p.frame, target, 1.677, 0.193, 1.04, 2.733, 0.458)
  plate(p.rib, target, 1.856, 0.433, 0.871, 1.842)
  plate(rubber, target, 2.334, 0.449, 0.703, 0.463)
  plate(b.light, target, 2.456, 0.462, 0.452, 0.089)
  for (let k = 0; k < 3; k++) {
    const x = target + (k - 1) * 0.249
    t.pipe(nickel, [x, 1.651, 0.412], [x, 1.651, 0.559], 0.067, 7)
  }
  for (let k = 0; k < 2; k++) {
    const a = vent + (k ? 1 : -1) * span * 0.27
    const x = -s * (u - 1.013 - k * 0.391)
    const y = ceiling - 0.341 - k * 0.316
    t.pipe(nickel, [x, y, 0.276], [a, y, 0.276], 0.091, 7)
    t.pipe(p.rib, [a, y + 0.071, 0.276], [a, h - 0.354, 0.276], 0.112, 7)
    box(p.flank, a, h - 0.366, 0.157, 0.434, 0.307, 0.498)
  }
  if (outer) {
    const x = -s * u * 0.128
    box(p.dark, x, 2.451, 0.088, 2.28, 1.21, 0.243)
    legend(t, label.warning, [x, 2.492, 0.234], 1.912, 0.574, 0.037)
    box(p.trim, x, 1.988, 0.202, 1.923, 0.091, 0.121)
  }
}
