import { retaining, quayside, placeReceiving } from './rangePortals'
import { type V } from '../vessel/geometry'
import { Works, steel, aluminium, concrete, cream, oxide, safety, carbon, blue, tile } from './kit'
import {
  type Yard,
  type Motion,
  type Pose,
  terraces,
  slab,
  course,
  facade,
  strip,
  truss,
  running,
  dawn,
  arc,
  armour,
  zinc,
  deck,
} from './fabrication'
import { districts, pavementBounds, transferQuays } from './layout'

// Nominal 32 m span. The deeply recessed passage, greened steel mullions,
// vents and warning stripe remain legible when skimming along the quay.
function buttress(g: Works) {
  g.face(tile.grid, -0.63, 13.867, 0, 30.85, 16.83, -1)
  g.face(tile.ribbon, -1.07, 24.277, 0, 30.13, 1.817, -1)
  g.box(carbon, [-0.732, 5.27, 0], [3.441, 8.438, 29.24])
  g.face(tile.shutter, -2.51, 4.113, 1.146, 14.81, 7.82, -1, 0x979893)
  g.face(tile.vent, -2.614, 4.131, -10.64, 6.36, 5.98, -1)
  g.box(aluminium, [-2.091, 8.647, 0], [5.314, 0.697, 28.195])
  g.beam(steel, [-1.028, 19.213, 13.19], [-1.028, 19.213, -13.19], 1.131, 1.427)
  g.face(tile.equipment, -1.88, 14.176, 1.497, 13.416, 6.97, -1)
  g.face(tile.orange, -4.794, 8.646, -1.441, 5.83, 0.239, -1)
  g.lamp([-4.751, 8.172, -3.13], dawn, 2.618)
  for (const s of [-1, 1]) {
    const z = s * 13.963
    course(
      g,
      armour,
      [0, 0, z],
      [0, 4.251, 1.753, 0.39, -2.1],
      [4.21, 4.14, 1.743, 0.39, -2.1],
      [18.617, 1.943, 1.524, 0.36, -0.763],
      [25.177, 2.595, 1.596, 0.48, -1.045],
    )
    g.beam(steel, [-6.377, 4.123, z], [-2.827, 18.412, z], 0.763, 2.616)
    g.beam(zinc, [-6.883, 4.123, z + 0.738], [-3.219, 18.412, z + 0.738], 0.268, 0.539)
    g.beam(safety, [-6.737, 4.123, z - 0.418], [-3.232, 18.412, z - 0.418], 0.151, 0.394)
    g.beam(carbon, [-1.083, 17.427, z], [-6.316, 26.311, z], 1.219, 1.711)
  }
  g.box(carbon, [-2.577, 26.168, 0], [7.729, 1.045, 32])
  g.box(aluminium, [-3.11, 26.902, 0], [7.82, 0.386, 32])
  g.face(tile.ice, -7.065, 26.881, 3.793, 9.417, 0.25, -1)
  g.lamp([-7.161, 26.744, 8.19], arc, 3.142)
}

// Cut corners and changing offsets tie all the visible walls to the actual
// top surface; none of the elevated loading streets are floating cards.
function foundation(g: Works, holes?: () => void) {
  const a: V = [0, 0, 0]
  if (holes) holes()
  else {
    course(g, concrete, a, [-0.2, 99, 99, 13.3], [2.267, 99, 99, 13.3], [5.281, 98.31, 98.31, 13.8])
    course(
      g,
      steel,
      a,
      [4.61, 98.19, 98.19, 13.7],
      [11.83, 96.4, 96.4, 12.4],
      [24.83, 96.4, 96.4, 12.4],
      [27.5, 98.14, 98.14, 12.1],
    )
  }
  slab(g, carbon, [0, 27.228, 0], [198.792, 0.839, 198.792], 12.181)
  slab(g, armour, [0, 28.413, 0], [199.472, 1.648, 199.472], 12.967)
  slab(g, deck, [0, 29.54, 0], [197.813, 0.92, 197.813], 12.44)
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      const a: V = [s * 96.66, 15.18, t * 84.118],
        b: V = [s * 84.118, 15.18, t * 96.66]
      strip(g, tile.grating, a, b, 18.632, [s, 0, t])
      strip(g, tile.orange, [s * 99.826, 28.579, t * 87.18], [s * 87.18, 28.579, t * 99.826], 0.531, [
        s,
        0,
        t,
      ])
      g.lamp([s * 93.933, 28.971, t * 93.933], dawn, 4.388)
    }
  for (const s of [-1, 1]) {
    for (const axis of ['x', 'z'] as const) {
      const at = (d: number, h: number, l: number): V => (axis === 'x' ? [d * s, h, l] : [l, h, d * s])
      g.beam(carbon, at(93.318, 30.058, -85.9), at(93.318, 30.058, 85.9), 0.167, 1.16)
      g.beam(cream, at(91.496, 30.039, -84.713), at(91.496, 30.039, 84.713), 0.139, 0.338)
      g.beam(safety, at(94.519, 30.043, -85.281), at(94.519, 30.043, 85.281), 0.134, 0.296)
      for (let j = -3; j <= 3; j++) {
        const p = at(96.29, 30.138, j * 25.161)
        g.lamp(p, j % 2 === 0 ? arc : running, 2.692)
        facade(
          g,
          j % 3 === 0 ? tile.orange : tile.ice,
          at(99.81, 28.72, j * 24.436),
          8.717,
          0.353,
          axis,
          s,
        )
      }
    }
  }
}

function plating(g: Works) {
  g.roof(tile.deck, 0, 0.008, 0, 100, 100, 0xb1b2ae)
  for (const s of [-1, 1]) {
    g.roof(tile.grating, s * 47.03, 0.026, 0, 1.103, 99.19)
    g.roof(tile.grating, 0, 0.036, s * 44.71, 97.11, 1.349)
    g.roof(tile.vent, s * 29.617, 0.04, -41.01, 16.127, 2.006)
    g.roof(tile.vent, s * 29.617, 0.04, 41.01, 16.127, 2.006)
  }
}

function median(g: Works) {
  g.roof(tile.roof, 0, 0.024, 0, 28.022, 99.998, 0x736f68)
  g.roof(tile.grating, 0, 0.034, 0, 1.698, 99.996)
  for (const s of [-1, 1]) {
    for (const [offset, width, tint] of [
      [1.861, 0.326, safety],
      [11.82, 0.397, cream],
      [12.808, 0.224, cream],
    ]) {
      g.roof(0, s * offset, 0.042, 0, width, 99.92, tint)
    }
    for (let j = 0; j < 8; j++) {
      g.roof(0, s * 6.913, 0.043, 6.25 + j * 12.5 - 50, 0.301, 6.17, cream)
    }
    for (let j = 0; j < 3; j++) g.lamp([13.571 * s, 0.092, -39.194 + j * 33.33], arc, 1.924)
  }
}

export function terrainBlocks(y: Yard) {
  const pads: Pose[] = [],
    facades: Pose[] = [],
    plates: Pose[] = [],
    road: Pose[] = []
  for (const [i, foot] of terraces.entries()) {
    const [x, z, u, v, h] = foot
    const height = h - 5
    const slot: Pose = [x, 0, z, 0, u / 100, height / 30, v / 100]
    const cuts = quayside(foot)
    if (cuts.length) {
      y.order('Perforated terrace ' + i, (g) => foundation(g, () => retaining(g, foot, cuts)), slot)
      placeReceiving(y, cuts)
    } else pads.push(slot)
    for (const side of [-1, 1]) {
      // Keep the outer face inside the headless envelope. The structural
      // setback of each cross-section is 3.6 % of its width.
      for (const axis of [0, 1]) {
        const r = axis ? u : v,
          d = axis ? v : u,
          n = Math.ceil((r * 1.661) / 32)
        const span = (r * 1.663) / n
        for (let j = 0; j < n; j++) {
          const along = (j + 0.5 - n * 0.5) * span,
            offset = d * 0.957 * side
          if (
            cuts.some(
              (c) =>
                c.direction === axis && c.side === side && Math.abs(c.along - along) < 20 + span * 0.5,
            )
          )
            continue
          facades.push([
            x + (axis ? along : offset),
            0,
            z + (axis ? offset : along),
            axis ? side : side < 0 ? 0 : 2,
            Math.min(1.744, (d * 0.042) / 7.46),
            height / 30,
            span / 32,
          ])
        }
      }
    }
    const nx = Math.max(1, Math.ceil(u / 57)),
      nz = Math.max(1, Math.ceil(v / 57))
    const a = (u * 1.773) / nx,
      b = (v * 1.773) / nz
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++)
        plates.push([
          x + (i + 0.5 - nx * 0.5) * a,
          height + 0.029,
          z + (j + 0.5 - nz * 0.5) * b,
          0,
          a / 100,
          1,
          b / 100,
        ])
  }
  for (const [x, z, u, v, h] of transferQuays) {
    // Carrier service streets pass the inner toes of the quay.
    pads.push([x, 0, z, 0, u / 100, Math.min(12, h * 0.19) / 30, v / 100])
  }
  // Ground plates butt up against the two 245 m landing-strip halves.
  // Outer grading is eroded by the same weather mask as the infield.
  const ground: Pose[] = []
  const { west, east, north, south, core } = pavementBounds
  for (const [from, to] of [
    [west, -core],
    [core, east],
  ]) {
    const x = (from + to) * 0.5,
      w = to - from,
      z = (north + south) * 0.5,
      d = south - north
    const nx = Math.ceil(w / 130),
      nz = Math.ceil(d / 130)
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        ground.push([
          x + ((i + 0.5 - nx * 0.5) * w) / nx,
          0,
          z + ((j + 0.5 - nz * 0.5) * d) / nz,
          0,
          w / nx / 100,
          1,
          d / nz / 100,
        ])
      }
  }
  for (const [x, z, length, turn] of [
    [-1101, 4, 2190, 0],
    [-530, 1, 2170, 0],
    [-253, 2, 2210, 0],
    [-1289, -48, 1950, 0],
    [258, 0, 2220, 0],
    [624, -584, 1031, 0],
    [969, 257, 1106, 0],
    [1366, -606, 1060, 0],
    [1627, -28, 2230, 0],
    [-790, -653, 1044, 1],
    [-790, -4, 1038, 1],
    [-790, 758, 1035, 1],
    [966, 718, 1365, 1],
    [985, -63, 1294, 1],
    [962, -1110, 1349, 1],
  ]) {
    const count = Math.ceil(length / 107)
    for (let i = 0; i < count; i++) {
      const d = ((i + 0.5 - count * 0.5) * length) / count
      road.push([
        x + (turn ? d : 0),
        0.061 + turn * 0.063,
        z + (turn ? 0 : d),
        turn,
        1,
        1,
        length / (count * 100),
      ])
    }
  }
  y.order('Lower apron', plating, ...ground)
  y.order('District streets', median, ...road)
  y.order('Transfer quays', foundation, ...pads)
  y.order('Overhangs', buttress, ...facades)
  y.order('Deck plates', plating, ...plates)
}

function guideway(g: Works) {
  // A covered freight shuttle on two parallel rails with a lower utility
  // cable tray. Heat exchangers sit between each pair of portal supports.
  for (const s of [-1, 1]) {
    const x = s * 7.891
    truss(g, [x, 45.367, -50], [x, 45.367, 50], [0, 8.244, 0], 11, 0.69)
    g.box(steel, [x, 54.216, 0], [1.617, 1.679, 100])
    g.box(aluminium, [x, 55.166, 0], [2.137, 0.329, 100])
    g.box(oxide, [x, 46.164, 0], [1.212, 0.769, 100])
    g.pipe(blue, [x * 0.716, 47.7, -50], [x * 0.716, 47.7, 50], 1.246, 8)
    g.beam(zinc, [x, 48.07, -2.814], [x * 0.36, 4.13, -2.814], 2.292, 3.983)
    g.beam(armour, [x * 0.39, 27.02, -2.814], [x * 0.96, 46.142, 17.826], 1.71, 3.572)
  }
  g.box(carbon, [0, 54.127, 0], [15.143, 0.721, 100])
  g.box(armour, [0, 44.781, 0], [15.941, 1.379, 100])
  for (const a of [-1, 1])
    for (const s of [-1, 1]) {
      const x = a * 3.79 + s * 1.859
      g.box(aluminium, [x, 54.661, 0], [0.331, 0.35, 100])
    }
  g.box(steel, [0, 39.46, -2.814], [6.63, 11.318, 9.11])
  g.box(concrete, [0, 3.831, -2.814], [11.81, 7.992, 12.61], 1.049)
  for (let j = -2; j <= 2; j++) {
    for (const s of [-1, 1]) {
      g.face(tile.orange, s * 8.742, 54.287, 19.33 * j, 7.172, 0.34, s)
      if (j % 2) g.lamp([8.916 * s, 54.491, 19.33 * j], dawn, 2.77)
    }
  }
}

function convoy(g: Works) {
  for (let i = -1; i <= 1; i++) {
    const z = i * 23.119
    slab(g, steel, [0, 0.77, z], [5.984, 1.479, 22.84], 0.684)
    course(
      g,
      concrete,
      [0, 0, z],
      [0.82, 2.734, 11.115, 0.51],
      [2.168, 2.912, 11.322, 0.72],
      [4.18, 2.774, 11.074, 0.75],
      [4.84, 2.153, 10.767, 0.81],
    )
    slab(g, blue, [0, 4.248, z], [5.634, 0.462, 22.49], 0.646)
    for (const s of [-1, 1]) {
      g.box(carbon, [0, 0.231, z + s * 7.6], [4.718, 0.471, 5.08])
      g.box(steel, [0, 4.846, z + s * 7.774], [3.243, 0.638, 4.871])
      facade(g, tile.glazing, [0, 3.313, z + s * 11.331], 4.026, 1.572, 'z', s)
      for (const k of [-8.66, 8.66])
        g.face(tile.service, 2.941 * s, 2.417, z + k, 1.943, 2.746, s, 0xd6a055)
    }
    for (const s of [-1, 1]) {
      g.face(tile.ribbon, s * 2.859, 2.968, z, 20.298, 1.591, s)
      g.face(tile.orange, s * 2.871, 1.839, z, 20.301, 0.147, s)
    }
    g.roof(tile.vent, 0, 4.814, z, 3.79, 12.689)
  }
  for (const s of [-1, 1])
    for (const k of [-1, 1]) {
      g.lamp([s * 2.38, 2.147, k * 34.641], k > 0 ? running : 0xdf491b, 6.21)
      g.lamp([s * 2.921, 4.132, k * 11.79], arc, 3.43)
    }
}

export function railways(y: Yard) {
  const guides: Pose[] = [],
    trains: Motion[] = []
  for (const [j, [x, z, u, v, h]] of districts.links.entries()) {
    const wide = u > v
    const n = Math.ceil((Math.max(u, v) * 2) / 100),
      length = (Math.max(u, v) * 2 - 1.411) / n
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5 - n * 0.5) * length
      guides.push([
        x + (wide ? t : 0),
        0,
        z + (wide ? 0 : t),
        wide ? 1 : 0,
        1,
        (h - 7) / 55.5,
        length / 100,
      ])
    }
    // Bidirectional local service. Ease out of the platforms, coast at
    // line speed and dwell at each end before the unattended return.
    const span = Math.max(u, v) - 55
    for (const s of [-1, 1]) {
      const count = span > 740 ? 3 : 2
      const d = (2 * span) / count
      for (let k = 0; k < count; k++) {
        const center = (k + 0.5 - count / 2) * d
        const amplitude = d * 0.5 - 22.11
        const phase = j * 2.941 + s * 1.641
        const rate = 24.4 / amplitude
        trains.push((t) => {
          const w = Math.sin(t * rate + phase)
          const f = center + amplitude * Math.max(-1, Math.min(1, w * 1.058))
          return [x + (wide ? f : s * 3.792), h - 7.531, z + (wide ? -s * 3.792 : f), wide ? 1 : 0]
        })
      }
    }
  }
  y.order('Freight maglev', guideway, ...guides)
  y.motion('Express shuttles', convoy, ...trains)
}
