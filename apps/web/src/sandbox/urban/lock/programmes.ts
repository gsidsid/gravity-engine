// Each cut has one dominant trade. The public front of that trade sits
// in the double-height interval between the lower city and the metro.
// The folds below are drawn in bank coordinates, so the same workshop
// can face either the broadside or the bow of a descending ship.
import { tile } from '../../port/kit'
import { formedTube, metal, gland } from '../../port/metalwork'
import { letters } from '../../frontage/sign'
import { Y } from '../../vessel/geometry'
import { type Bank, iron, steel, edge, black, brass, warm, cold, sides } from './survey'
import { plot } from './plan'
import { railing } from './ring'

type Hall = { bank: Bank; x: number; r: number; h: number; H: number }
function pier({ bank: b, x, r, h, H }: Hall) {
  const { detail, skin, edge: accent, lamp } = b.site
  if (!detail) {
    // Passenger ferry halls face one another across the channel. The two
    // upper galleries cantilever over the queue behind a sweeping parapet.
    b.cut(
      x - r,
      x + r,
      [
        [h, 19.83, iron],
        [h + 1.2, 20.19, skin],
        [h + 1.6, 19.97, tile.transit],
        [h + H * 0.38, 19.97, steel],
        [h + H * 0.47, 24.11, accent],
        [h + H * 0.51, 24.11, skin],
        [h + H * 0.57, 23.49, tile.glazing],
        [h + H * 0.83, 23.49, iron],
        [h + H * 0.89, 26.82, skin],
        [h + H * 0.94, 26.21, steel],
        [h + H * 0.94, 14.3, iron],
      ],
      14.27,
    )
  }
  for (const s of sides) {
    const u = x + s * r * 0.819
    if (!detail) {
      b.beam(steel, [u, h, 20.27], [u, h + H * 0.492, 23.39], 1.58, 1.28)
      b.beam(skin, [u, h + H * 0.415, 22.69], [u - s * r * 0.37, h + H * 0.89, 26.12], 1.72, 1.26)
      b.beam(skin, [u, h + H * 0.415, 22.69], [x + s * r * 0.963, h + H * 0.89, 26.12], 1.72, 1.26)
      b.beam(
        lamp,
        [x + s * r * 0.318, h + H * 0.871, 26.044],
        [x + s * r * 0.976, h + H * 0.871, 26.044],
        0.255,
        0.216,
      )
    } else {
      for (let i = 0; i < 5; i++) {
        const k = x + s * (0.19 + i * 0.13) * r
        b.beam(iron, [k, h + H * 0.841, 23.62], [k, h + H * 0.898, 26.13], 0.429, 0.321)
        b.beam(lamp, [k, h + H * 0.833, 23.63], [k, h + H * 0.89, 26.18], 0.061, 0.261)
      }
    }
  }
}

function foundry({ bank: b, x, r, h, H }: Hall) {
  const { detail, skin, livery } = b.site
  const copper = metal.satin(0xa35c37)
  if (!detail) {
    b.cut(
      x - r,
      x + r,
      [
        [h, 21.42, iron],
        [h + 3.82, 21.42, steel],
        [h + 4.1, 20.59, tile.shutter],
        [h + H * 0.68, 20.59, iron],
        [h + H * 0.723, 22.58, brass],
        [h + H * 0.764, 22.58, tile.vent],
        [h + H * 0.867, 22.58, livery],
        [h + H * 0.884, 23.11, steel],
        [h + H * 0.884, 14.13, steel],
      ],
      14.13,
    )
  }
  for (const s of sides) {
    const u = x + s * r * 0.732
    if (!detail) {
      // All cooling drums on a line have the same bore and mounting seat.
      b.pipe(iron, [u, h, 22.5], [u, h + 4.1, 22.5], 4.19, 10, 3.43)
      b.pipe(copper, [u, h + 3.92, 22.5], [u, h + H * 0.754, 22.5], 3.146, 12)
      b.pipe(livery, [u, h + H * 0.742, 22.5], [u, h + H * 0.839, 22.5], 3.593, 10, 3.892)
      b.pipe(steel, [u, h + H * 0.814, 22.5], [u, h + H * 0.926, 22.5], 3.67, 10, 2.816)
      b.beam(warm, [u - s * 4.18, h + 4.8, 20.76], [u - s * 4.18, h + H * 0.655, 20.76], 0.33, 0.41)
      for (const q of [-1, 1]) {
        const a = u + q * 4.47
        b.beam(iron, [a, h, 22.04], [a, h + H * 0.83, 22.04], 1.012, 1.24)
      }
    } else {
      for (const f of [0.22, 0.28, 0.45, 0.61, 0.687]) {
        const y = h + H * f
        b.pipe(steel, [u, y, 22.5], [u, y + 0.423, 22.5], 3.311, 16)
        b.beam(iron, [u - 4.52, y, 22.51], [u + 4.52, y, 22.51], 0.841, 0.733, 0.121)
      }
      for (const off of [-1.2, 0, 1.2]) {
        const z = 26.01
        formedTube(
          b.site.g.g,
          skin,
          [
            b.at(u + off, h + 6.22, 23.51),
            b.at(u + off, h + 6.22, z),
            b.at(u + off, h + H * 0.791, z),
            b.at(u + off, h + H * 0.791, 23.51),
          ],
          0.246,
          0.656,
          10,
        )
      }
    }
  }
}

function exchange({ bank: b, x, r, h, H }: Hall) {
  const { detail, skin, edge: accent, lamp } = b.site
  const t = b.site.g.g
  if (!detail) {
    // Three nested winter-garden lanterns. The radius follows the number
    // of planted storeys within, rather than a randomized roof outline.
    for (const j of [-1, 0, 1]) {
      const c = x + j * r * 0.659,
        a = j === 0 ? r * 0.324 : r * 0.302
      const top = h + H * (j === 0 ? 0.965 : 0.764)
      b.cut(
        c - a,
        c + a,
        [
          [h, 20.26, iron],
          [h + 1.03, 21.89, skin],
          [h + 1.81, 21.89, tile.windows],
          [top - 5.38, 21.89, steel],
          [top - 3.12, 21.39, skin],
          [top - 0.98, 18.62, accent],
          [top, 16.47, iron],
          [top, 14.33, iron],
        ],
        14.32,
      )
      for (const s of sides) {
        const u = c + s * (a - 0.42)
        b.beam(skin, [u, h, 22.14], [u, h + 4.69, 23.87], 0.94, 1.09)
        b.beam(skin, [u, h + 4.28, 23.8], [u, top - 6.37, 23.8], 1.04, 1.09)
        b.beam(skin, [u, top - 6.58, 23.82], [u, top - 0.441, 17.391], 1.32, 1.13)
      }
      b.beam(lamp, [c - a, top - 5.398, 21.99], [c + a, top - 5.398, 21.99], 0.309, 0.344)
    }
  } else {
    for (const j of [-1, 0, 1]) {
      const c = x + j * r * 0.659,
        a = j === 0 ? r * 0.324 : r * 0.302
      const top = h + H * (j === 0 ? 0.965 : 0.764)
      for (let k = 1; k <= 3; k++) {
        const y = h + 1.94 + (k * (top - h - 7.45)) / 4
        b.beam(accent, [c - a, y, 22.531], [c + a, y, 22.531], 0.736, 1.71, 0.129)
        b.beam(warm, [c - a + 0.85, y - 0.332, 23.429], [c + a - 0.85, y - 0.332, 23.429], 0.156, 0.141)
        for (let i = -3; i <= 3; i++) {
          const u = c + a * 0.214 * i
          t.pipe(steel, b.at(u, y + 0.286, 23.15), b.at(u, y + 1.416, 23.15), 0.085, 7)
        }
        b.pipe(edge, [c - a, y + 1.408, 23.15], [c + a, y + 1.408, 23.15], 0.086)
      }
    }
  }
}

function crane({ bank: b, x, r, h, H }: Hall) {
  const { detail, skin, livery, edge: accent } = b.site
  const y = h + H * 0.73,
    z = 25.613
  if (!detail) {
    b.cut(
      x - r,
      x + r,
      [
        [h, 18.72, tile.hangar],
        [y, 18.72, steel],
        [y + 1.46, 20.61, skin],
        [y + 2.79, 20.61, iron],
        [y + 2.79, 14.47, iron],
      ],
      14.41,
    )
    for (const s of sides) {
      const u = x + s * (r - 3.44)
      b.beam(livery, [u, h, 21.824], [u, y + 3.671, z], 1.484, 2.339)
      b.beam(iron, [u, h, 21.824], [u, h + H * 0.31, 18.51], 1.431, 1.772)
      b.beam(steel, [u, y + 2.349, 17.911], [u, y + 2.349, z], 1.649, 1.694)
      b.beam(livery, [x - r, y + 2.99 + s * 1.449, z], [x + r, y + 2.99 + s * 1.449, z], 0.712, 1.36)
    }
    const count = 10
    for (let i = 0; i < count; i++) {
      const u = x - r + (2 * r * i) / count,
        f = i % 2 ? -1 : 1
      b.beam(
        accent,
        [u, y + 2.99 + 1.449 * f, z],
        [u + (2 * r) / count, y + 2.99 - 1.449 * f, z],
        0.463,
        0.541,
      )
    }
    const sleigh = x + (b.index % 2 === 0 ? 0.29 : -0.36) * r
    b.beam(steel, [sleigh - 2.34, y + 1.457, z], [sleigh + 2.34, y + 1.457, z], 2.34, 2.713)
    for (const s of sides) {
      b.pipe(black, [sleigh + s * 1.429, y + 0.39, z], [sleigh + s * 0.787, y - 6.71, z], 0.097, 5)
    }
    b.beam(accent, [sleigh - 0.963, y - 6.71, z], [sleigh + 0.963, y - 6.71, z], 1.11, 1.042)
  } else {
    const sleigh = x + (b.index % 2 === 0 ? 0.29 : -0.36) * r
    formedTube(
      b.site.g.g,
      brass,
      [
        b.at(sleigh, y - 6.71, z),
        b.at(sleigh, y - 7.41, z),
        b.at(sleigh - 0.56, y - 7.91, z),
        b.at(sleigh - 0.41, y - 8.83, z),
        b.at(sleigh + 0.496, y - 8.84, z),
        b.at(sleigh + 0.641, y - 8.21, z),
      ],
      0.144,
      0.331,
      12,
    )
    for (const s of sides) {
      const u = x + s * (r - 3.44)
      for (const y0 of [h + 2.421, h + 2.93, h + 3.439])
        b.beam(warm, [u - 0.556, y0, 23.454], [u + 0.556, y0, 23.454], 0.198, 0.619)
    }
  }
}

function arrayHall({ bank: b, x, r, h, H }: Hall) {
  const { detail, skin, edge: accent } = b.site
  const hue = metal.optic(0xe4a6ec)
  if (!detail) {
    b.cut(
      x - r,
      x + r,
      [
        [h, 21.38, accent],
        [h + 2.16, 21.38, iron],
        [h + 2.61, 21.06, metal.glass(0x192737)],
        [h + H * 0.831, 21.06, steel],
        [h + H * 0.88, 22.17, skin],
        [h + H * 0.911, 22.17, iron],
        [h + H * 0.911, 14.38, iron],
      ],
      14.33,
    )
  }
  const n = 17
  for (let j = 0; j < n; j++) {
    const f = j / (n - 1),
      u = x + r * 0.94 * (f * 2 - 1)
    const height = H * (0.42 + 0.26 * Math.cos(Math.PI * f * 4 + 0.7) ** 2)
    if (!detail) {
      b.beam(steel, [u, h + 2.11, 21.473], [u, h + height + 1.39, 21.473], 0.641, 0.941)
      b.beam(j % 4 ? cold : hue, [u, h + 2.93, 21.987], [u, h + height, 21.987], 0.399, 0.21)
    } else {
      for (let i = 0; i < 3; i++)
        b.beam(
          black,
          [u, h + height - 0.291 - i * 0.672, 22.01],
          [u, h + height - 0.427 - i * 0.672, 22.01],
          0.427,
          0.26,
        )
      b.pipe(edge, [u, h + height + 0.917, 21.833], [u, h + height + 0.917, 22.359], 0.219, 10)
    }
  }
}

function pumps({ bank: b, x, r, h, H }: Hall) {
  const { detail, skin, livery } = b.site
  if (!detail)
    b.cut(
      x - r,
      x + r,
      [
        [h, 19.74, iron],
        [h + 1.76, 19.74, tile.vent],
        [h + H * 0.765, 19.74, livery],
        [h + H * 0.819, 21.02, skin],
        [h + H * 0.873, 21.02, iron],
        [h + H * 0.873, 14.33, iron],
      ],
      14.33,
    )
  for (const j of [-1, 0, 1]) {
    const u = x + j * r * 0.612
    const top = h + H * 0.834
    if (!detail) {
      b.pipe(iron, [u, h, 22.44], [u, h + 3.84, 22.44], 3.07, 10)
      b.pipe(livery, [u, h + 3.74, 22.44], [u, top - 1.09, 22.44], 2.296, 12)
      b.pipe(steel, [u, top - 1.43, 22.44], [u, top + 0.31, 22.44], 2.84, 10)
      b.pipe(steel, [u, h + H * 0.41, 23.719], [u, h + H * 0.41, 27.311], 1.368, 10)
      b.pipe(livery, [u, h + H * 0.41, 27.21], [u, h + H * 0.41, 27.719], 1.618, 10)
    } else {
      for (const r of [0.25, 0.59, 0.69]) {
        const y = h + H * r
        b.pipe(steel, [u, y, 22.44], [u, y + 0.46, 22.44], 2.487, 16)
        b.beam(iron, [u, y, 19.52], [u, y, 22.29], 1.1, 4.9)
      }
      b.pipe(brass, [u, h + H * 0.41, 27.69], [u, h + H * 0.41, 27.886], 1.29, 24)
      for (const s of sides) {
        const x = u + s * 2.941,
          z = 23.9
        formedTube(
          b.site.g.g,
          edge,
          [b.at(u, h + 3.667, z), b.at(x, h + 3.667, z), b.at(x, top, z), b.at(u, top, z)],
          0.211,
          0.533,
          10,
        )
        gland(b.site.g.g, b.at(x, h + 5.61, z), Y, 0.211, 10)
      }
    }
  }
}

// North is the public frontage. The other three sides hold the services
// this trade needs. A passenger channel gets its own departure hall,
// route board, winter concourse and freight crane, never four copies of
// a terminal. Supply and return faces are distinct in every program.
const trades = [
  [pier, arrayHall, exchange, crane],
  [foundry, pumps, crane, pier],
  [exchange, pier, arrayHall, pumps],
  [crane, foundry, pier, pumps],
  [arrayHall, exchange, pier, foundry],
  [pumps, crane, foundry, exchange],
]
export function landmark(b: Bank) {
  const { detail, id, interchange, lower: h, lamp, theme } = b.site
  const p = plot(b, Math.floor(b.count * 0.5))
  const r = Math.min((p.r - p.l) * 0.43, 43)
  const x = p.centre,
    H = interchange - h - 4.68
  // Project a public walk in front of each heavy installation. Its rear
  // edge and the coping meet on the same survey line. The remainder of
  // the same deck keeps its original narrower parapet.
  const half = r + 3.72
  const a = x - half,
    c = x + half,
    front = 29.61
  railing(b, -b.stop, a, h, 21.931, b.site.counter)
  railing(b, c, b.stop, h, 21.931, b.site.counter)
  railing(b, a, c, h, front - 0.4, b.site.counter)
  if (!detail) {
    b.cut(
      a,
      c,
      [
        [h - 1.97, 22.29, iron],
        [h - 1.97, 26.01, steel],
        [h - 0.79, front, b.site.skin],
        [h, front, iron],
        [h, 22.23, iron],
      ],
      22.23,
    )
    for (const i of sides) {
      const u = x + i * half
      b.beam(b.site.counter, [u, h + 0.527, 21.931], [u, h + 0.527, front - 0.4], 1.064, 0.313)
      b.beam(iron, [u - i * 1.47, h - 3.83, 14.62], [u - i * 1.47, h - 1.12, 27.63], 0.78, 1.35)
    }
  }
  trades[id][b.index]({ bank: b, x, r, h, H })
  const top = h + H * 0.704
  // An entry lobby with a high-contrast route code, recessed under the
  // local weather treatment. It projects into the footpath, never the well.
  const u = x + (b.index % 2 ? -1 : 1) * (r + 2.615)
  if (!detail) {
    b.beam(iron, [u, h + 0.14, 17.411], [u, top + 1.3, 17.411], 2.981, 2.816)
    b.beam(lamp, [u, h + 1.36, 18.859], [u, h + 5.711, 18.859], 0.174, 0.262)
    b.lamp(u, h + 4.27, 19.1, lamp, 3.64)
    b.beam(b.site.skin, [u - 2.13, top, 18.61], [u + 2.13, top, 18.61], 0.528, 0.826)
    if (theme === 'badlands') {
      for (let i = 0; i < 4; i++)
        b.beam(
          brass,
          [u - 1.959, h + 6.11 + i * 0.727, 18.924],
          [u + 1.959, h + 6.11 + i * 0.727, 18.924],
          0.321,
          0.712,
        )
    } else if (theme === 'alpine') {
      for (const s of sides)
        b.beam(b.site.skin, [u, h + 4.469, 18.18], [u + s * 1.96, top, 18.72], 0.418, 0.63)
    } else {
      b.beam(steel, [u, h + 4.98, 18.79], [u, top, 18.79], 0.784, 0.524)
      b.beam(warm, [u, h + 5.11, 19.065], [u, top - 0.28, 19.065], 0.243, 0.108)
    }
  } else {
    const z = 19.15
    b.beam(black, [u - 1.84, top + 0.207, z], [u + 1.84, top + 0.207, z], 1.831, 1.26, 0.163)
    letters(
      b.site.g,
      b.site.route,
      b.at(u, top + 0.207, z + 0.67),
      b.right,
      [0, -1, 0],
      1.281,
      0xeff5e4,
      true,
    )
  }
}
