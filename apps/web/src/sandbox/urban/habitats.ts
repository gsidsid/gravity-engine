// Work in the leased rectangle. The finished floor is y=0, the court is
// at +v. The same section is cut twice, for the shell and its close fittings.
import { courtyardLobby, dooryard } from '../citykit/fitout/dooryard'
import { localRoof } from '../citykit/fitout/roofHomes'
import { dwelling, foldedFrame, gallery, homeWalls } from '../citykit/fitout/homestead'
import { cottage, cottageDeck, atrium, arcadeFloor } from './roofline/patterns'
import { plant, collector, well } from './roofline/dwelling'
import type { PortTheme } from '../berths/reserve'
import { type Works, tile } from '../port/kit'
import { metal, milled } from '../port/metalwork'
import { legend, label } from '../port/legends'
import { type Coating, type V, Y, Z } from '../vessel/geometry'
import { limbs, skin, loom, seam, zinc, concrete, warm, cool, web, panel } from '../headhouses/section'

const glass = metal.glass(0x304956)
const sill = metal.satin(0x686e6a)
const shadow = metal.carbon(0x262f32)

type Lot = {
  g: Works
  variant: number
  alternate: boolean
  u: number
  v: number
  h: number
  ice: boolean
  dry: boolean
  detail: boolean
  white: Coating
  accent: Coating
  dark: Coating
}

type Opening = [centre: number, width: number, sill: number, head: number]
type Apartment = { front: Opening, outer: Opening, outward: number }

// Cut the full masonry aperture before drawing a recess. Pre-existing
// balcony plates keep the same room pitch and meet both structural jambs.
function returnWall(
  g: Works, m: Coating, l: number, r: number, top: number,
  [x, w, low, high]: Opening, point: (a: number, h: number) => V, normal: V,
) {
  const a = x - w / 2, b = x + w / 2
  const face = (l: number, r: number, y: number, h: number): V[] =>
    [point(l, h), point(r, h), point(r, y), point(l, y)]
  g.g.face(face(l, r, 0, low), m, normal)
  g.g.face(face(l, r, high, top), m, normal)
  g.g.face(face(l, a, low, high), m, normal)
  g.g.face(face(b, r, low, high), m, normal)
  g.sheet(tile.windows, 0xffffff, face(a, b, low, high), normal)
}

function flats(p: Lot, family: number, hand: number) {
  return homeWalls(p.g, p.ice ? 'ice' : p.dry ? 'badlands' : 'alpine', family, p.variant, hand, p.alternate)
}

// The slab supplies the bottom. Do not put a second surface under the
// building. Side and rear curtains can be hung in place of a solid wall.
function shell(
  g: Works,
  m: Coating,
  x: number,
  w: number,
  a: number,
  b: number,
  y: number,
  side = 0,
  rear = 0,
  apartment?: Apartment,
  openFront = false,
) {
  const l = x - w / 2,
    r = x + w / 2
  const t = g.g
  for (const s of limbs) {
    const edge = x + (s * w) / 2
    if (apartment && s === apartment.outward)
      returnWall(g, m, a, b, y, apartment.outer, (z, h) => [edge, h, z], [s, 0, 0])
    else if (side) g.face(side, edge, y / 2, (a + b) / 2, b - a, y, s)
    else
      t.face(
        [
          [edge, 0, a],
          [edge, 0, b],
          [edge, y, b],
          [edge, y, a],
        ],
        m,
        [s, 0, 0],
      )
  }
  if (rear) panel(g, rear, x, y / 2, a, w, y)
  else
    t.face(
      [
        [l, 0, a],
        [r, 0, a],
        [r, y, a],
        [l, y, a],
      ],
      m,
      [0, 0, -1],
    )
  if (apartment) returnWall(g, m, l, r, y, apartment.front, (x, h) => [x, h, b], Z)
  else if (!openFront) t.face(
    [
      [l, 0, b],
      [r, 0, b],
      [r, y, b],
      [l, y, b],
    ],
    m,
    Z,
  )
  t.face(
    [
      [l, y, a],
      [r, y, a],
      [r, y, b],
      [l, y, b],
    ],
    m,
    Y,
  )
}

// A shared pressure threshold. Door widths, kick plates and reader heights
// stay at human scale even on the largest freight hall.
function entry(p: Lot, z: number, undercroft = false, domestic = false) {
  const { g, v, ice, dry, detail, white, accent } = p
  const t = g.g,
    edge = undercroft ? z + 2.245 : v - (dry ? 0.17 : ice ? 0.89 : 0.48)
  const front = z + 0.28
  if (!detail) {
    shell(g, shadow, 0, 4.54, z - 0.19, front, 2.98)
    for (const s of limbs) {
      const x = s * 0.693
      t.face(
        [
          [x - 0.655, 0.035, front + 0.018],
          [x + 0.655, 0.035, front + 0.018],
          [x + 0.655, 2.46, front + 0.018],
          [x - 0.655, 2.46, front + 0.018],
        ],
        glass,
        Z,
      )
    }
    web(g, ice ? accent : white, 0, 5.37, [
      [2.92, z - 0.25],
      [2.92, edge],
      [3.18, edge],
      [3.54, z - 0.25],
    ])
    if (domestic) {
      t.box(sill, [0, 2.442, front + .023], [2.807, .083, .097])
      foldedFrame(g, loom, 0, ice ? 2.841 : 2.755, front + .022, 2.73, .082, front)
    }
    panel(g, tile.light, 0, ice ? 2.841 : 2.755, front + 0.022, 2.73, 0.082, 1)
    g.lamp([0, 2.806, front + 0.44], 0xffd696, 1.8, -1)
    return
  }
  // A split frame, clear transom seal and return on each jamb.
  for (const s of limbs) {
    const a = s * 1.474
    t.box(sill, [a, 1.44, front + 0.072], [0.163, 2.87, 0.197])
    t.box(ice ? warm : cool, [s * 1.59, 1.729, front + 0.064], [0.047, 2.091, 0.149])
    t.box(zinc, [s * 0.693, 0.147, front + 0.034], [1.307, 0.199, 0.042])
    t.box(sill, [s * 0.693, 0.994, front + 0.037], [1.311, 0.104, 0.054])
    t.box(accent, [s * 0.693, 1.063, front + 0.044], [1.307, 0.021, 0.041])
    t.box(zinc, [s * 0.066, 1.245, front + 0.04], [0.063, 2.459, 0.078])
    t.pipe(zinc, [s * 0.231, 0.891, front + 0.164], [s * 0.231, 1.444, front + 0.164], 0.027, 7)
    for (const y of [0.951, 1.389]) t.box(loom, [s * 0.231, y, front + 0.091], [0.052, 0.042, 0.163])
    web(g, accent, s * 2.19, 0.25, [
      [0.012, z + 0.124],
      [0.012, z + 0.614],
      [2.945, ice ? z + 1.918 : z + 1.208],
      [2.945, z + 0.124],
    ])
  }
  t.box(zinc, [0, 0.036, front + 0.19], [3.073, 0.071, 0.397])
  t.box(sill, [0, 2.523, front + 0.1], [3.123, 0.099, 0.237])
  t.box(loom, [0, 2.893, edge - 0.448], [3.987, 0.101, 0.369])
  t.box(warm, [0, 2.839, edge - 0.448], [3.699, 0.042, 0.176])
  milled(t, loom, [1.847, 1.306, front + 0.086], 0.329, 0.566, 0.201, 0.049, 0.015, 2)
  t.box(glass, [1.847, 1.39, front + 0.187], [0.252, 0.21, 0.037])
  t.box(cool, [1.847, 1.318, front + 0.207], [0.172, 0.022, 0.018])
  for (const x of [-1, 0, 1])
    for (const j of [0, 1])
      t.box(zinc, [1.847 + x * 0.074, 1.193 - 0.068 * j, front + 0.192], [0.054, 0.041, 0.021])
  if (ice) legend(t, label.pressure, [0, 2.683, front + 0.047], 1.35, 0.222, 0.39)
}

// Paired homes share a narrow stair between offset end walls. Their bay
// windows and balconies shelter the storey below. The eaves shed towards
// the back in snow country and reach out over the sun side in the desert.
function maisonettes(p: Lot) {
  const { g, u, v, h, variant, dry, ice, detail, dark, white, accent } = p
  const t = g.g,
    stair = v - 3.71,
    crown = h - 1.26
  if (!detail) {
    shell(g, dark, 0, 6.05, 1.87 - v, stair, crown, 0, tile.glazing)
    const stairHead = crown - .081
    foldedFrame(g, accent, 0, (stairHead + 3.78) / 2, stair + .038, 3.397, stairHead - 3.78, stair)
    panel(g, tile.glazing, 0, (stairHead + 3.78) / 2, stair + .038, 3.397, stairHead - 3.78, 1)
  }
  entry(p, stair, false, true)
  if (detail) dooryard(p, 0, stair)
  plant(p, 0, -2.06, crown, 3.338, 1.097)
  // The escape stair is exposed at the back. A hood over the lower door
  // picks up the continuous coping of the two stair cheeks.
  if (!detail) {
    web(g, accent, 0, 3.129, [
      [0, 2.011 - v],
      [0, 1.341 - v],
      [crown - 0.716, 1.341 - v],
      [crown - 0.057, 2.011 - v],
    ])
    foldedFrame(g, loom, 0, 1.263, 1.301 - v, 1.577, 2.434, 1.341 - v)
    panel(g, tile.door, 0, 1.263, 1.301 - v, 1.577, 2.434)
  } else {
    t.box(sill, [0, 2.667, 0.94 - v], [3.292, 0.177, 1.027])
    for (let i = 3.634; i < crown - 0.79; i += 1.846)
      t.box(glass, [0, i, 1.302 - v], [1.972, 0.597, 0.136])
  }
  for (const s of limbs) {
    const { x, w, a, b, deck, lip, back, upper, tail, high, first, last, strip } = cottage(
      u,
      v,
      h,
      variant,
      s,
      ice,
      dry,
    )
    const cheek = s * (u - 1.463)
    const slope = (upper - tail) / (lip - back)
    if (high) well(p, x, w + 1.771, back, lip, deck - 0.116, tail, upper, first, last, strip, white)
    else if (p.alternate)
      localRoof(g, 0, variant, ice, dry, x, strip, first, last,
        tail + slope * (first - back), tail + slope * (last - back), detail ? 2 : 1)
    else
      collector(p, x, strip, first, last, tail + slope * (first - back), tail + slope * (last - back))
    if (!detail) {
      shell(flats(p, 0, s), high ? white : dark, x, w, a, b, deck, 0, tile.windows, {
        front: [x, w - 0.949, 0.89, deck - 0.446],
        outer: [(a + b) / 2 - 1.314, b - a - 4.388, 0.4995 - deck * 0.003, deck * 0.997 - 0.4995],
        outward: s,
      })
      // The folded fascia closes down over the insulated roof.
      if (!high)
        web(g, accent, x, w + 1.771, [
          [deck - 0.116, back],
          [deck - 0.116, lip],
          [upper, lip],
          [tail, back],
        ])
      web(g, dark, cheek, 0.684, [
        [0, b - 3.111],
        [0, lip - 0.232],
        [deck - 0.364, lip - 0.232],
        [deck - 0.043, lip - 0.553],
        [deck - 0.043, b - 3.111],
      ])
    } else {
      if (dry) {
        const outer = s * (Math.abs(x) + w * 0.5)
        for (let i = 0; i < 4; i++) {
          const z = a + 1.331 + i * 2.303
          t.box(sill, [outer + s * 0.471, deck * 0.49, z], [1.013, deck - 1.015, 0.178])
        }
      }
      if (!high)
        for (const k of limbs) {
          const line = x + k * w * 0.447
          const start = tail > upper ? 1.42 : 0.32,
            end = upper > tail ? 1.42 : 0.32
          t.beam(
            sill,
            [line, tail - 0.008 + slope * start, back + start],
            [line, upper - 0.008 - slope * end, lip - end],
            0.071,
            0.119,
          )
        }
      t.box(loom, [x, deck - 0.15, lip - 0.278], [w + 1.543, 0.12, 0.42])
      t.box(zinc, [x, deck - 0.145, lip - 0.058], [w + 1.517, 0.088, 0.047])
      t.box(accent, [x, 0.44, b + 0.015], [w - 0.031, 0.667, 0.167])
      // Drainage down the outside of the shear wall, clipped to its foot.
      const drain = cheek + s * 0.398
      t.pipe(sill, [drain, 0.279, b - 2.68], [drain, deck - 0.064, b - 2.68], 0.094, 7)
      for (let y = 0.487; y < deck - 0.27; y += 3.6)
        t.box(zinc, [drain, y, b - 2.68], [0.24, 0.103, 0.227])
    }
    const floors = Math.round((deck - 1.336) / 3.94)
    for (let j = 1; j < floors; j++) {
      const y = 0.89 + (j * (deck - 1.336)) / floors
      const { edge, mid, width } = cottageDeck(x, w, lip, variant, s, j)
      if (!detail) {
        t.box(
          high ? white : accent,
          [mid, y - 0.083, (b + edge) / 2 - 0.111],
          [width, 0.331, edge - b + 0.222],
        )
      }
      const ceiling = j === floors - 1 ? deck - .116 : y + (deck - 1.336) / floors - .2485
      gallery(p, 0, mid, s, width, b, edge, y + .0825, ceiling, j)
    }
  }
}

// A heated atrium joins two deep apartment wings. The glass over the
// winter garden turns onto the roof, rising towards the high return wall.
function wintergarden(p: Lot) {
  const { g, u, v, h, variant, ice, dry, white, dark, accent, detail } = p
  const t = g.g
  const { rear, door, face, ridge, eave } = atrium(u, v, h, variant, 1, ice, dry)
  const ledge = 4.377
  entry(p, door, false, true)
  if (detail) dooryard(p, 1, door)
  if (!detail) {
    shell(g, dark, 0, 10.732, rear, door, ledge)
    foldedFrame(g, shadow, 0, 2.236, rear - .037, 8.346, 2.141, rear)
    panel(g, tile.vent, 0, 2.236, rear - 0.037, 8.346, 2.141)
    t.box(white, [0, ledge + 0.101, (door + face) / 2], [10.717, 0.449, face - door + 1.051])
    panel(g, tile.glazing, 0, (ledge + eave) / 2, face, 10.378, eave - ledge, 1)
    panel(g, tile.windows, 0, (ridge + ledge) / 2, rear, 10.433, ridge - ledge)
    t.face(
      [
        [-5.221, ridge, rear],
        [5.221, ridge, rear],
        [5.221, eave, face],
        [-5.221, eave, face],
      ],
      glass,
      Y,
    )
  }
  const slope = (ridge - eave) / (face - rear)
  for (const s of limbs) {
    const { full, x, w, a, b, top, r, edge } = atrium(u, v, h, variant, s, ice, dry)
    if (full)
      well(
        p,
        x,
        w + 1.979,
        a - 0.976,
        edge,
        r - 0.129,
        top,
        top - (ice ? 0.454 : 0),
        0.433,
        edge - 3.721,
        dry ? 5.459 : 8.339,
        accent,
      )
    if (!detail) {
      shell(flats(p, 1, s), full ? white : dark, x, w, a, b, r, 0, tile.windows, {
        front: [x - s * 1.199, w - 3.874, r * 0.001 + 0.746, r * 1.001 - 0.746],
        outer: [(a + b) / 2, b - a - 4.147, 1.207, r - 1.207],
        outward: s,
      })
      if (!full)
        web(g, white, x, w + 1.979, [
          [r - 0.129, a - 0.976],
          [r - 0.129, edge],
          [top - (ice ? 0.454 : 0), edge],
          [top, a - 0.976],
        ])
      // Keep stair cheeks plumb, with one short bevel into the coping.
      web(g, full ? dark : accent, s * (u - 2.903), 2.606, [
        [0, b - 3.236],
        [0, b + 0.721],
        [r - 0.37, b + 0.721],
        [r - 0.079, b + 0.43],
        [r - 0.079, b - 3.236],
      ])
      web(g, white, s * 5.053, 0.526, [
        [ledge + 0.031, face + 0.734],
        [eave + 0.239, face + 0.734],
        [ridge + 0.249, rear - 0.113],
        [ledge + 0.031, rear - 0.113],
      ])
    } else {
      const core = s * (u - 2.903)
      t.beam(sill, [core, 0.18, b + 0.72], [core, r - 0.369, b + 0.72], full ? 0.197 : 0.127, 0.783)
      t.box(sill, [x, 0.398, b + 0.018], [w - 0.234, 0.616, 0.169])
      t.box(loom, [x, r - 0.109, edge - 0.337], [w + 1.82, 0.151, 0.401])
      for (let i = 1; i < 5; i++) {
        const z = rear + ((face - rear) * i) / 5,
          y = ridge - slope * (z - rear)
        t.beam(zinc, [s * 5.19, y + 0.036, z], [s * 0.022, y + 0.036, z], 0.153, 0.086)
      }
    }
    // Small paired flats open to the sunny half of the wing. The next
    // bedroom has a flush sill. Alternate decks leave a high sheltered bay.
    const floors = Math.round((r - 1.492) / 3.94)
    const pitch = (r - 1.492) / floors
    const curtain = x - s * 1.199
    for (let i = 1; i < floors; i++) {
      const y = .001 * r + .746 + i * pitch
      const lip = (i % 2 === 0) === full
      if (!lip) {
        if (detail) t.box(sill, [curtain, y, b + .204], [w - 3.31, .271, .561])
        continue
      }
      const dx = x - s * 2.761, width = 5.917
      const overhang = ice ? 1.573 : dry ? 2.146 : 1.826
      if (!detail) {
        t.box(white, [dx, y - .101, b + overhang * .5 - .077], [width, .367, overhang + .154])
      } else {
        for (const end of limbs)
          t.beam(sill, [dx + end * 2.057, y - .953, b - .088],
            [dx + end * 2.057, y - .147, b + overhang * .862], .164, .213)
        t.box(accent, [dx + s * 4.738, y + .227, b + .127], [3.34, .138, .586])
      }
      gallery(p, 1, dx, s, width, b, b + overhang, y + .0825,
        i === floors - 1 ? r - .129 : y + pitch - .119, i)
    }
    const roofPitch = ice ? -0.454 / (edge - a + 0.976) : 0
    if (full) plant(p, x, -4.22, top, 7.007, 1.592)
    else if (p.alternate)
      localRoof(g, 1, variant, ice, dry, x, w * 0.639, -7.282, 3.971,
        top + roofPitch * (-7.282 - a + 0.976), top + roofPitch * (3.971 - a + 0.976), detail ? 2 : 1)
    else
      collector(
        p,
        x,
        w * 0.639,
        -7.282,
        3.971,
        top + roofPitch * (-7.282 - a + 0.976),
        top + roofPitch * (3.971 - a + 0.976),
      )
    const rearWall = x + s * (w * 0.5 - 1.578)
    if (!detail) {
      web(g, full ? accent : white, rearWall, 2.461, [
        [0, a + 0.414],
        [0, a - 1.187],
        [r - 0.412, a - 1.187],
        [r - 0.034, a - 0.809],
        [r - 0.034, a + 0.414],
      ])
    } else {
      t.box(dark, [x - s * 0.932, 0.442, a - 0.142], [w - 3.419, 0.844, 0.382])
      for (let row = 1; row < Math.round(r / 3.94); row++) {
        const y = (row * r) / Math.round(r / 3.94)
        t.box(full ? white : sill, [x - s * 0.982, y, a - 0.304], [w - 2.978, 0.313, 0.831])
      }
      for (const dir of limbs) {
        const ex = rearWall + dir * 0.703
        t.beam(zinc, [ex, 0.33, a - 1.172], [ex, r - 0.473, a - 1.172], 0.137, 0.166)
      }
    }
  }
  // Ribs continue up the clerestory and across the same slope as the panes.
  for (const x of [-2.562, 0, 2.562]) {
    if (detail) t.box(zinc, [x, (eave + ledge) / 2, face + 0.371], [0.104, eave - ledge + 0.178, 0.788])
    const centreRib = x === 0
    if (detail !== centreRib) {
      t.beam(sill, [x, ridge + 0.098, rear], [x, eave + 0.098, face + 0.167], 0.282, 0.21)
    }
  }
  if (!detail) {
    t.box(dark, [0, eave + 0.027, face + 0.261], [10.574, 0.511, 0.916])
    if (dry) t.box(accent, [0, eave + 0.176, face + 0.884], [10.419, 0.252, 1.663])
  } else {
    const floors = Math.round((eave - ledge) / 3.94)
    for (let i = 1; i < floors; i++) {
      const y = ledge + ((eave - ledge) * i) / floors
      t.box(accent, [0, y, face + 0.338], [10.464, 0.234, 0.804])
      t.box(sill, [0, y + 0.163, face + 0.644], [10.419, 0.107, 0.184])
    }
  }
}

// Open ribs run plumb from slab to slab, exposing only their four sides.
function pier(
  g: Works,
  m: Coating,
  x: number,
  w: number,
  base: number,
  top: number,
  a: number,
  b: number,
) {
  const l = x - w / 2,
    r = x + w / 2,
    t = g.g
  t.face(
    [
      [l, base, b],
      [r, base, b],
      [r, top, b],
      [l, top, b],
    ],
    m,
    Z,
  )
  t.face(
    [
      [l, base, a],
      [r, base, a],
      [r, top, a],
      [l, top, a],
    ],
    m,
    [0, 0, -1],
  )
  for (const s of limbs) {
    const edge = x + (s * w) / 2
    t.face(
      [
        [edge, base, a],
        [edge, base, b],
        [edge, top, b],
        [edge, top, a],
      ],
      m,
      [s, 0, 0],
    )
  }
}

// A public arcade carries a centred stack of set-back terraces. The
// bottom of each upper room is closed by the slab of the one below.
function arcade(p: Lot) {
  const { g, u, v, h, variant, dry, ice, detail, white, dark, accent } = p
  const t = g.g,
    loft = 5.113,
    door = v - 6.54,
    rear = 1.96 - v
  entry(p, door, true, true)
  courtyardLobby(p, door, loft)
  if (!detail) {
    shell(g, loom, 0, 2 * u - 5.56, rear, door, loft, tile.glazing, tile.ribbon, undefined, true)
    t.box(white, [0, loft + 0.338, -0.214], [2 * u - 0.513, 0.986, 2 * v - 0.942])
  }
  for (const i of [-5, -3, -1, 1, 3, 5]) {
    const x = (i * (u - 3.437)) / 5,
      z = v - 2.294
    if (!detail) {
      // The arcade beam sits over the centre of each foot.
      pier(
        g,
        Math.abs(i) === 1 ? accent : white,
        x,
        1.053,
        0,
        loft,
        z - 0.71,
        z + 0.457,
      )
    } else {
      t.box(concrete, [x, 0.349, z - 0.159], [1.517, 0.691, 1.363])
      t.beam(sill, [x, 0.419, z + 0.496], [x, loft - 0.039, z + 0.496], 0.169, 0.419)
      t.beam(zinc, [x, 2.68, z - 0.167], [x, loft - 0.12, door + 0.31], 0.19, 0.224)
      t.box(loom, [x, 2.393, z + .594], [.284, .668, .304])
      t.box(warm, [x, 2.368, z + .759], [.201, .497, .078])
      const toward = x > 0 ? -1 : 1
      if (Math.abs(i) !== 1) {
        const mid = x + toward * 4.12
        t.box(loom, [mid, loft - 0.249, z - 0.181], [6.963, 0.287, 0.431])
        t.box(ice ? warm : cool, [mid, loft - 0.412, z - 0.224], [6.57, 0.071, 0.158])
      }
    }
  }
  const levels = 2 + variant
  const shaft = (variant === 1 ? -1 : 1) * 8.731
  if (!detail) {
    web(g, dark, shaft, 6.116, [
      [0, rear - 0.571],
      [0, rear + 4.277],
      [h - 2.477, rear + 4.277],
      [h - 0.421, rear + 1.572],
      [h - 0.421, rear - 0.571],
    ])
    panel(g, tile.glazing, shaft, (h - 1.152) / 2, rear - 0.606, 2.82, h - 2.422)
  } else {
    for (const s of limbs) {
      t.box(accent, [shaft + s * 2.274, (h - 0.702) / 2, rear - 0.722], [0.672, h - 0.714, 0.485])
      t.box(white, [shaft + s * 2.274, 1.178, rear - 0.721], [0.966, 2.334, 0.781])
    }
    for (let i = 2.439; i < h - 1.735; i += 3.79)
      t.box(zinc, [shaft, i, rear - 0.925], [4.087, 0.144, 0.746])
  }
  for (let i = 0; i < levels; i++) {
    const { s, x, w, y, next, soffit, a, b, lip } = arcadeFloor(u, v, h, variant, i, ice, dry)
    const core = x + s * (w / 2 - 1.622)
    if (!detail) {
      const rooms = flats(p, 2, s)
      panel(rooms, tile.windows, x, (y + soffit) / 2, b, w, soffit - y, 1)
      panel(rooms, tile.windows, x, (y + soffit) / 2, a, w, soffit - y)
      for (const side of limbs)
        rooms.face(tile.windows, x + (side * w) / 2, (y + soffit) / 2, (a + b) / 2, b - a, soffit - y, side)
      web(g, i === levels - 1 ? accent : white, x, w + 3.127, [
        [soffit - 0.078, a - 1.319],
        [soffit - 0.078, lip - 0.526],
        [soffit + 0.344, lip],
        [next, lip],
        [next, a - 1.319],
      ])
      pier(g, i === 1 ? accent : dark, core, 3.394, y, soffit, b - 2.672, b + 1.236)
    }
    const front = i === 0 ? v - 1.138 : lip + 2.236
    const width = w - (i === 0 ? 1.77 : 1.028)
    gallery(p, 2, x, s, width, b, front, i === 0 ? y + .076 : y, soffit - .078, i)
    if (detail) {
      foldedFrame(g, shadow, core, soffit - 1.442, b + 1.265, 2.209, .766, b + 1.236)
      t.box(accent, [x, soffit + 0.534, lip + 0.019], [w + 2.992, 0.103, 0.074])
      panel(g, tile.vent, core, soffit - 1.442, b + 1.265, 2.209, 0.766, 1)
      for (const side of limbs) {
        t.beam(
          zinc,
          [x + side * w * 0.374, soffit - 0.922, b],
          [x + side * w * 0.374, soffit - 0.02, lip - 0.667],
          0.116,
          0.193,
        )
      }
    }
    if (i === levels - 1) {
      plant(p, x + s * w * 0.21, (a + b) / 2, next, 8.386, 1.704)
      const rack = x - s * w * 0.237
      if (p.alternate)
        localRoof(g, 2, variant, ice, dry, rack, w * 0.327, a + 4.552, b - 0.944,
          next, next, detail ? 2 : 1)
      else collector(p, rack, w * 0.327, a + 4.552, b - 0.944, next, next + 0.937)
      if (detail && !p.alternate)
        for (const side of limbs) {
          const edge = rack + side * w * 0.131
          t.box(sill, [edge, next + 0.436, b - 1.237], [0.195, 0.877, 0.25])
          t.beam(sill, [edge, next - 0.026, b - 2.622], [edge, next + 0.74, b - 1.238], 0.144, 0.141)
        }
    }
  }
}

// The freight openings share an overhead shutter and matching track
// fittings. Their outer fenders sit outside the moving clear width.
function freight(p: Lot, x: number, z: number, w: number, h: number) {
  const { g, detail, ice, accent } = p
  const t = g.g
  if (!detail) {
    panel(g, tile.shutter, x, h / 2 + 0.059, z + 0.042, w, h, 1)
    panel(g, tile.glazing, x, h + 1.108, z + 0.041, w - 0.526, 1.172, 1)
    return
  }
  for (const s of limbs) {
    const edge = x + s * (w / 2 + 0.361)
    t.box(sill, [edge, h * 0.5 + 0.043, z + 0.246], [0.509, h + 0.024, 0.871])
    t.box(seam, [edge, 0.743, z + 0.655], [0.569, 1.417, 0.371])
    panel(g, tile.checker, edge, 1.135, z + 0.851, 0.46, 0.363, 1)
    t.box(accent, [edge, h - 0.387, z + 0.702], [0.343, 0.874, 0.113])
    t.box(ice ? warm : cool, [edge, h - 0.354, z + 0.771], [0.156, 0.464, 0.045])
  }
  t.box(loom, [x, h + 0.26, z + 0.517], [w + 1.497, 0.588, 1.203])
  t.box(zinc, [x, h + 0.264, z + 1.157], [w + 1.35, 0.309, 0.133])
  legend(t, label.warning, [x, h + 0.262, z + 1.237], 1.618, 0.271, 0.165)
  t.box(warm, [x, h - 0.038, z + 0.866], [w - 0.222, 0.078, 0.195])
}

// Northlight roof. Each sawtooth is one solid folded panel with a glazed
// vertical leg. The intake tower and duct are independent of the roof pitch.
function foundry(p: Lot) {
  const { g, u, v, h, variant, dry, ice, detail, white, dark, accent } = p
  const t = g.g,
    a = 1.978 - v,
    b = v - 4.538
  const hand = variant === 1 ? -1 : 1
  const roof = h - 2.618,
    rise = ice ? 4.062 : dry ? 2.185 : 3.428,
    y = roof - rise
  const teeth = 2 + variant,
    pitch = (b - a + 0.84) / teeth,
    w = 2 * u - 7.077
  const x = -hand * 1.865,
    end = hand * (u - 3.392),
    slot = a + 6.22
  const height = Math.min(9.64, y - 2.112)
  const lift = y - height
  if (lift > 4) {
    if (!detail) {
      panel(g, tile.ribbon, x, y - 1.806, b + 0.063, w - 3.719, 2.274, 1)
      t.box(sill, [x, y - 3.139, b + 0.433], [w - 0.493, 0.423, 1.164])
    } else {
      for (let j = -2; j <= 2; j++) {
        const run = x + j * w * 0.207
        t.box(accent, [run, y - 2.132, b + 0.337], [0.292, 3.917, 0.996])
        if (lift > 6.517)
          t.beam(sill, [run, height + 2.507, b + 0.52], [run, y - 3.043, b + 0.874], 0.427, 0.624)
      }
    }
  }
  if (!detail) {
    panel(g, tile.glazing, x, y - 1.797, a - 0.057, w - 3.434, 1.966)
    web(g, accent, x, 5.298, [
      [0, a - 0.182],
      [0, a + 1.527],
      [y - 0.547, a + 1.527],
      [y - 0.547, a - 0.182],
    ])
    panel(g, tile.door, x, 1.468, a - 0.209, 2.166, 2.814)
  } else {
    t.box(sill, [x, 3.126, a - 0.699], [4.724, 0.274, 1.759])
    for (const s of limbs) {
      const ex = x + s * 2.035
      t.pipe(sill, [ex, 0.473, a - 0.346], [ex, y - 0.709, a - 0.346], 0.172, 7)
      for (let j = 1.194; j < y - 0.69; j += 3.609)
        t.box(zinc, [ex, j, a - 0.38], [0.412, 0.187, 0.425])
      t.box(loom, [s * 10.773, y * 0.379 - 1.23, a - 0.357], [8.119, 0.254, 0.872])
    }
  }
  entry(p, b)
  if (!detail) {
    shell(g, dark, x, w, a, b, y, tile.cladding, tile.cladding)
    for (const s of limbs) {
      g.face(tile.ribbon, x + s * (w * 0.5 + 0.037), y - 1.432, (a + b) * 0.5, b - a - 3.207, 1.814, s)
      panel(g, tile.vent, s * 10.771, y * 0.379, a - 0.04, 7.341, 2.053)
    }
    // The intake chamber carries the riser and leaves a clear service
    // shelf on either side. A small machined return breaks the leading edge.
    web(g, accent, end, 5.198, [
      [0, slot - 4.872],
      [0, slot + 6.112],
      [3.995, slot + 6.112],
      [4.34, slot + 5.767],
      [4.34, slot - 4.527],
      [3.995, slot - 4.872],
    ])
    web(g, dark, end, 5.164, [
      [4.34, slot - 2.253],
      [4.34, slot + 2.253],
      [h - 2.72, slot + 2.253],
      [h - 2.72, slot - 2.253],
    ])
    t.box(loom, [end, h - 1.418, slot], [4.372, 2.836, 3.729])
    panel(g, tile.vent, end, h - 1.288, slot + 1.881, 3.843, 1.944, 1)
    web(g, white, x, w + 1.253, [
      [height + 1.944, b - 0.157],
      [height + 1.944, v - 0.551],
      [height + 2.291, v - 0.551],
      [height + 2.914, b - 0.157],
    ])
    for (const s of limbs) {
      const ex = x + s * (w / 2 - 0.815)
      web(g, white, ex, 1.596, [
        [0, b - 0.719],
        [0, b + 0.786],
        [height + 1.967, b + 0.786],
        [height + 1.967, b - 0.719],
      ])
      t.beam(dark, [ex, height - 0.454, b + 0.786],
        [ex, height + 1.967, v - 1.331], 0.546, 0.431)
    }
  } else {
    t.box(sill, [end, h - 2.633, slot], [5.292, 0.337, 4.753])
    g.face(tile.vent, end + hand * 2.616, h - 4.553, slot, 3.729, 2.551, hand)
    for (const s of limbs) {
      const z = slot + s * 1.437
      t.box(sill, [end + hand * 2.603, (h - 2.782) * 0.5, z], [0.469, h - 2.818, 0.579])
      for (let i = 0.73; i < h - 3.004; i += 3.47)
        t.box(loom, [end + hand * 2.619, i, z], [0.513, 0.198, 0.665])
      const outer = x + s * w * 0.5
      for (let i = 0; i <= teeth; i++) {
        const z = a + 0.574 + ((b - a - 1.148) * i) / teeth
        t.box(sill, [outer + s * 0.137, y * 0.491, z], [0.496, y * 0.979, 0.392])
        t.beam(zinc, [outer + s * 0.413, y * 0.412, z], [outer + s * 0.413, y - 0.391, z], 0.12, 0.269)
      }
      t.box(loom, [x + s * 9.71, height + 1.867, v - 1.08], [7.375, 0.25, 0.472])
      t.box(warm, [x + s * 9.71, height + 1.736, v - 1.072], [6.885, 0.072, 0.214])
    }
  }
  for (const s of limbs) freight(p, x + s * 10.881, b, 11.371, height)
  for (let i = 0; i < teeth; i++) {
    const low = a - 0.42 + pitch * i,
      high = low + pitch
    const top = roof - ((i + variant) % 2) * 0.417
    if (!detail) {
      web(g, dry ? white : sill, x, w + 1.381, [
        [y - 0.029, low],
        [y - 0.029, high],
        [top, high],
      ])
      panel(g, tile.glazing, x, (y + top) / 2, high + 0.033, w - 0.528, top - y - 0.473, 1)
      t.box(i === teeth - 1 ? accent : white, [x, top - 0.048, high], [w + 1.686, 0.384, 0.604])
    } else {
      for (let j = -3; j <= 3; j++) {
        const line = x + j * w * 0.153
        t.beam(zinc, [line, y + 0.052, low + 0.193], [line, top + 0.024, high - 0.066], 0.193, 0.188)
      }
    }
  }
}

// The depot has a lightweight dispatch room over a pair of truck bays.
// Its oversized suspended hood follows the outside edges of the docks.
function depot(p: Lot) {
  const { g, u, v, h, variant, ice, dry, detail, white, dark, accent } = p
  const t = g.g,
    a = 1.938 - v,
    b = v - 5.129
  const hand = variant === 2 ? 1 : -1
  const y = 6.776 + variant * 1.358,
    w = 2 * u - 3.528,
    dock = 4.419 + variant * 0.874
  const span = u + 1.142 + variant * 2.015,
    x = hand * (u - span / 2 - 1.972)
  const far = a + 1.614,
    near = b + (dry ? 0.562 : 1.328)
  const ledge = h - 1.609,
    brim = v - (dry ? 0.191 : ice ? 1.031 : 0.626)
  const cap = h - 0.68
  const slope = 0.477 / (near - far + 1.521)
  collector(
    p,
    x,
    span * 0.514,
    far + 3.378,
    near - 4.416,
    cap - 0.477 + slope * 4.102,
    cap - 0.477 + slope * (near - far - 3.692),
  )
  entry(p, b, true)
  if (!detail) {
    shell(g, dark, 0, w, a, b, y, 0, tile.cladding)
    for (const s of limbs) {
      g.face(tile.cladding, s * (w / 2 + 0.041), y * 0.514, (a + b) * 0.5, b - a - 1.414, y - 0.71, s)
      g.face(tile.vent, s * (w / 2 + 0.095), y * 0.568, a + 6.278, 7.238, 2.712, s)
      panel(g, tile.ribbon, s * 7.703, y - 1.715, a - 0.039, 12.091, 1.898)
    }
    web(g, ice ? white : accent, 0, w + 2.763, [
      [y - 0.362, b - 0.931],
      [y - 0.362, brim - 0.442],
      [y + 0.032, brim],
      [y + 0.391, brim],
      [y + 0.746, b - 0.931],
    ])
    // The solid service end shares a level beam with the dispatch cab.
    t.box(loom, [x, y + 0.37, (far + near) / 2], [span + 1.139, 0.918, near - far + 1.413])
    t.box(white, [x, (y + ledge + 0.493) / 2, (far + near) / 2], [span, ledge - y - 0.454, near - far])
    panel(g, tile.ribbon, x, (ledge + y + 0.797) / 2, near + 0.049, span - 1.461, ledge - y - 1.088, 1)
    panel(g, tile.vent, x, (ledge + y + 0.816) / 2, far - 0.053, span - 2.539, ledge - y - 1.167)
    for (const s of limbs)
      g.face(
        tile.glazing,
        x + s * (span / 2 + 0.045),
        (ledge + y + 0.79) / 2,
        near - 4.349,
        7.265,
        ledge - y - 1.201,
        s,
      )
    web(g, white, x, span + 1.332, [
      [ledge - 0.037, far - 0.724],
      [ledge - 0.037, near + 1.34],
      [cap, near + 0.797],
      [cap - 0.477, far - 0.724],
    ])
  } else {
    t.box(sill, [0, y - 0.192, brim - 0.355], [w + 2.512, 0.226, 0.276])
    t.box(loom, [x, ledge - 0.047, near + 0.934], [span + 1.011, 0.152, 0.411])
    for (const j of limbs) {
      const line = x + j * span * 0.421
      t.beam(sill, [line, cap - 0.379, far - 0.209], [line, cap + 0.057, near + 0.425], 0.238, 0.181)
    }
    for (const s of limbs) {
      const end = x + s * (span * 0.5 - 0.213)
      t.beam(dark, [end, y + 0.627, near + 0.231], [end, ledge, near + 0.231], 0.553, 0.533)
      t.box(accent, [end, (ledge + y + 0.807) / 2, far + 1.346], [0.723, ledge - y - 0.67, 2.473])
      const column = s * (w / 2 - 0.773)
      t.box(accent, [column, (y - 0.291) / 2, b + 0.192], [0.648, y - 0.379, 0.843])
      t.beam(zinc, [column, dock - 0.835, b + 0.44], [column, y - 0.281, brim - 0.978], 0.257, 0.342)
      t.box(loom, [s * 9.82, y - 0.383, brim - 1.729], [8.448, 0.216, 0.457])
      t.box(ice ? warm : cool, [s * 9.82, y - 0.496, brim - 1.729], [7.973, 0.061, 0.233])
      t.box(zinc, [s * (w / 2 + 0.216), y * 0.481, b - 1.71], [0.457, y * 0.946, 0.319])
    }
    const light = y + 0.878
    t.box(sill, [x, light, near + 0.329], [span - 0.667, 0.191, 0.81])
    t.box(warm, [x, light - 0.111, near + 0.555], [span - 1.435, 0.068, 0.297])
  }
  if (!detail) {
    // Fresh air is drawn in on the yard side, away from idling trucks.
    t.box(loom, [x, cap + 0.026, far + 1.479], [span * 0.707, 1.308, 2.781])
    panel(g, tile.vent, x, cap + 0.133, far + 0.064, span * 0.636, 0.737)
    panel(g, tile.door, 0, 1.356, a - 0.077, 2.118, 2.608)
    for (const s of limbs)
      web(g, dark, s * (w * 0.5 - 0.086), 1.297, [
        [0, a + 0.549],
        [0, a + 3.026],
        [y - 0.118, a + 3.026],
        [y - 0.118, a + 0.549],
      ])
  } else {
    t.box(white, [0, 2.872, a - 0.641], [3.713, 0.26, 1.587])
    for (const s of limbs) {
      t.box(sill, [s * 1.372, 1.406, a - 0.273], [0.277, 2.769, 0.622])
      const edge = s * (w * 0.5 + 0.359)
      t.box(sill, [edge, y * 0.567, a + 10.129], [0.754, 3.289, 0.329])
      t.box(white, [edge, y * 0.569 + 1.483, a + 6.231], [0.846, 0.219, 8.256])
    }
  }
  plant(p, -hand * 11.534, -4.012, y, 7.4, 1.926)
  for (const s of limbs) freight(p, s * 9.386, b, 9.324, dock)
}

// Indices mirror the first five survey entries in stock.json.
const stock = [maisonettes, wintergarden, arcade, foundry, depot]

export function habitat(
  g: Works,
  family: number,
  variant: number,
  u: number,
  v: number,
  h: number,
  theme: PortTheme,
  detail: boolean,
  alternate = false,
): void {
  stock[family]({
    g,
    variant,
    alternate,
    u,
    v,
    h,
    ice: theme === 'ice',
    dry: theme === 'badlands',
    detail,
    ...(family < 3 ? dwelling(theme, family, variant, alternate) : skin[theme]),
  })
}
