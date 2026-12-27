import { tile } from '../../port/kit'
import { Y } from '../../vessel/geometry'
import { metal, formedTube } from '../../port/metalwork'
import { type Bank, type Cut, steel, brass, black, iron, warm, cold, edge, sides } from './survey'
import type { Plot } from './plan'
import { freight, caption } from './thresholds'

const copper = metal.satin(0xb36c45),
  oxide = metal.enamel(0x893825)

// Two structurally independent rails carry a travelling crane. The load
// is always hung from its four corner castings. The receiving platform
// extends off the back of the cut, above the railway clearance.
export function gantry(b: Bank, p: Plot) {
  const { interchange: h, depth, livery, theme, counter, skin, lamp, detail } = b.site
  const { l, r, east } = p
  const a = l + 0.186 * (r - l),
    c = r - 0.186 * (r - l)
  const y = depth - 15.47,
    z = 26.91
  const u = a + (c - a) * (east ? 0.28 : 0.695)
  const deck = h + 13.49
  const hook = deck + (east ? 8.92 : 17.4)
  const truss = theme === 'ice' ? livery : theme === 'badlands' ? oxide : steel
  if (!detail) {
    b.cut(
      a,
      c,
      [
        [h, 8.91, iron],
        [h + 5.11, 8.91, steel],
        [deck - 1.97, 23.09, livery],
        [deck, 23.09, steel],
        [deck, 6.41, tile.hangar],
        [y - 6.29, 6.41, iron],
        [y - 3.51, 10.91, counter],
        [y + 7.67, 10.91, iron],
        [y + 7.67, 1.2, iron],
      ],
      1.2,
    )
    for (const [left, right] of [
      [l, a - 0.18],
      [c + 0.18, r],
    ]) {
      b.cut(
        left,
        right,
        [
          [h, 14.49, counter],
          [h + 6.57, 14.49, iron],
          [deck - 0.89, z + 0.94, counter],
          [deck + 0.14, z + 0.94, livery],
          [deck + 4.74, z - 0.85, steel],
          [deck + 8.64, z - 5.03, iron],
          [y - 10.7, z - 5.03, tile.transit],
          [y - 6.33, z - 5.03, skin],
          [y - 1.17, z + 2.17, steel],
          [y + 5.26, z + 2.17, iron],
          [y + 8.81, z - 4.2, iron],
          [y + 8.81, 1.2, iron],
        ],
        1.2,
      )
      b.panel(tile.vent, left + 1.1, right - 1.1, deck + 9.62, y - 11.29, z - 4.94)
      const x = left === l ? right - 1.41 : left + 1.41
      b.beam(truss, [x, deck + 1.89, z + 0.21], [x, y - 0.16, z + 0.21], 2, 1.816)
      b.stripe(lamp, x - 0.29, x + 0.29, deck + 4.44, y - 3.19, z + 1.247)
      b.lamp(x, y - 0.58, z + 0.47, lamp, 4.31)
    }
    for (const v of [z - 2.36, z]) {
      b.beam(truss, [a - 0.47, y, v], [c + 0.47, y, v], 1.26, 1.211)
      b.beam(truss, [a - 0.47, y + 5.01, v], [c + 0.47, y + 5.01, v], 1.03, 1.21)
    }
    const count = Math.ceil((c - a) / 10.41)
    for (let k = 0; k < count; k++) {
      const x = a + ((c - a) * k) / count,
        dy = k % 2 ? 5.01 : 0
      b.beam(truss, [x, y + dy, z], [x + (c - a) / count, y + 5.01 - dy, z], 0.726, 0.916)
    }
    b.beam(steel, [u - 3.76, y - 0.97, z - 1.18], [u + 3.76, y - 0.97, z - 1.18], 2.831, 4.184)
    b.stripe(warm, u - 2.61, u + 2.61, y - 1.94, y - 1.56, z + 0.969)
    for (const s of sides) {
      b.beam(black, [u + s * 0.87, y - 2.14, z - 0.14], [u + s * 2.93, hook + 2.826, z - 0.14], 0.13, 0.162)
      b.beam(black, [u + s * 0.87, y - 2.14, z - 2.41], [u + s * 2.93, hook + 2.826, z - 2.41], 0.13, 0.162)
    }
    b.beam(truss, [u - 3.17, hook + 2.986, z - 1.27], [u + 3.17, hook + 2.986, z - 1.27], 0.539, 2.637)
    b.beam(edge, [a, deck - 0.06, 22.99], [c, deck - 0.06, 22.99], 0.154, 0.232)
  } else {
    for (let i = 0; i < 9; i++) {
      const x = a + ((c - a) * (i + 0.5)) / 9
      b.beam(black, [x, y + 0.03, z + 0.52], [x, y + 0.03, z - 2.78], 0.44, 0.59)
      b.beam(lamp, [x - 0.77, deck - 1.19, 23.18], [x + 0.77, deck - 1.19, 23.18], 0.317, 0.22)
    }
    for (const s of sides) {
      b.pipe(iron, [u + s * 1.03, y - 2.25, z + 0.55], [u + s * 1.03, y - 2.25, z - 2.93], 0.58, 10)
      b.pipe(steel, [u + s * 1.03, y - 2.25, z + 0.51], [u + s * 1.03, y - 2.25, z + 0.78], 0.43, 9)
    }
    caption(b, (a + c) / 2, y - 1.64, 10.97, 3, 8.69)
  }
  freight(b, u, hook, z - 1.27)
  for (const x of [a + 5.46, c - 6.41]) freight(b, x, deck, 18.76)
}

function rotor(b: Bank, u: number, y: number, z: number, r: number) {
  const { g, detail } = b.site
  const point = (a: number, k: number, d: number) =>
    b.at(u + r * k * Math.cos(a), y + r * k * Math.sin(a), z + d)
  if (!detail) {
    // Closed airbox and machined intake lip. The rotor sits behind it.
    b.pipe(black, [u, y, z - 0.82], [u, y, z + 0.13], r, 16)
    g.g.turn(
      steel,
      b.at(u, y, z),
      [
        [-0.41, r],
        [0.79, r],
        [1.32, r * 0.93],
        [1.32, r * 0.836],
        [0.06, r * 0.808],
      ],
      16,
      [b.forward, b.right, Y],
    )
    b.pipe(brass, [u, y, z + 0.11], [u, y, z + 0.78], r * 0.293, 10, r * 0.196)
    for (let j = 0; j < 9; j++) {
      const a = (j * Math.PI * 2) / 9
      g.g.face(
        [
          point(a, 0.24, 0.36),
          point(a + 0.23, 0.86, 0.39),
          point(a + 0.656, 0.86, 0.57),
          point(a + 0.82, 0.24, 0.57),
        ],
        iron,
        b.forward,
      )
    }
  } else {
    for (let j = 0; j < 6; j++) {
      const a = (j * Math.PI) / 3
      g.g.beam(edge, point(a, 0.22, 1.07), point(a, 0.854, 1.07), 0.115, 0.182)
    }
    g.g.turn(
      steel,
      b.at(u, y, z),
      [
        [0.87, r * 0.247],
        [1.22, r * 0.247],
        [1.22, r * 0.193],
        [0.87, r * 0.193],
      ],
      16,
      [b.forward, b.right, Y],
    )
    for (let j = 1; j < 6; j++) {
      const w = r * (0.26 + j * 0.091)
      g.g.turn(
        iron,
        b.at(u, y, z),
        [
          [0.987, w],
          [1.094, w],
        ],
        24,
        [b.forward, b.right, Y],
      )
    }
  }
}

// Furnace and pressure districts share a maintenance gallery, not the
// plant on it. Water runs in paired equal-bore mains. The furnace gets
// a single recessed airbox in a deep, clay-coloured heat shield.
export function machineRoom(b: Bank, p: Plot) {
  const { interchange: h, depth, skin, theme, livery, detail, counter } = b.site
  const { l, r, east } = p
  const hot = p.use === 'F'
  const x = l + (r - l) * (east ? 0.39 : 0.61)
  const a = Math.min(17, (r - l) * 0.251)
  const top = depth - (hot ? 3.17 : 10.27),
    deck = h + 12.24
  const front = hot ? 24.14 : 19.34
  const nose = front + (hot ? 4.43 : 7.58)
  const m = hot ? copper : theme === 'ice' ? livery : skin
  if (!detail) {
    for (const [left, right] of [
      [l, x - a - 0.31],
      [x + a + 0.31, r],
    ]) {
      const peak = top - (right - left > 20 ? 7.13 : 17.09)
      const face: Cut[] = [
        [h, 12.86, iron],
        [h + 6.37, 12.86, steel],
        [deck, 16.42, counter],
        [deck + 6.41, 16.42, iron],
        [deck + 8.31, 13.62, tile.vent],
        [peak - 6.89, 13.62, steel],
        [peak - 5.91, 18.76, livery],
        [peak - 4.19, 18.76, tile.ribbon],
        [peak - 0.9, 18.76, steel],
        [peak, 17.2, iron],
        [peak, 1.2, iron],
      ]
      b.cut(left, right, face, 1.2)
      b.stripe(hot ? warm : cold, left + 0.47, right - 0.47, peak - 5.53, peak - 5.17, 18.82)
      const u = left === l ? right - 2.35 : left + 2.35
      b.beam(steel, [u, deck + 1.69, 16.49], [u, peak - 5.04, 16.49], 1.432, 1.651)
    }
    b.cut(
      x - a,
      x + a,
      [
        [h, 14.73, counter],
        [h + 6.58, 14.73, iron],
        [deck - 1.67, nose + 0.23, m],
        [deck, nose, iron],
        [deck, front, black],
        [top - 11.96, front, steel],
        [top - 7.27, front + 5.16, m],
        [top - 5.04, front + 5.16, tile.vent],
        [top - 1.46, front + 5.16, steel],
        [top, front + 1.79, iron],
        [top, 1.2, iron],
      ],
      1.2,
    )
    b.stripe(hot ? warm : cold, x - a + 1.41, x + a - 1.41, top - 6.47, top - 6.09, front + 5.21)
  }
  if (hot) {
    const y = (deck + top - 11.96) * 0.5
    const radius = Math.min(a - 0.95, (top - 12.39 - deck) * 0.443)
    rotor(b, x, y, front + 0.47, radius)
    for (const s of sides) {
      const u = x + s * (a - 0.79)
      if (!detail) {
        b.beam(oxide, [u, deck, front + 1.99], [u, top - 7.04, front + 1.99], 2.94, 1.61)
        b.stripe(warm, u - 0.32, u + 0.32, deck + 0.83, top - 9.39, front + 3.59)
      } else {
        b.pipe(brass, [u, deck + 0.06, front + 3.96], [u, top - 6.41, front + 3.96], 0.36, 12)
        for (let v = deck + 1.51; v < top - 9.32; v += 5.47)
          b.pipe(steel, [u, v, front + 3.96], [u, v + 0.309, front + 3.96], 0.62, 10)
      }
    }
  } else {
    for (const s of sides) {
      const u = x + s * 4.54,
        z = front + 3.03
      if (!detail) {
        b.pipe(steel, [u, deck, z], [u, deck + 3.91, z], 3.94, 9, 3.34)
        b.pipe(livery, [u, deck + 3.83, z], [u, top - 10.41, z], 3.14, 12)
        b.pipe(steel, [u, top - 12.69, z], [u, top - 7.14, z], 3.46, 10, 3.95)
      } else {
        for (let y = deck + 6.17; y < top - 12.74; y += 6.18) {
          b.pipe(steel, [u, y, z], [u, y + 0.41, z], 3.361, 14)
          b.beam(iron, [u, y + 0.16, front - 0.74], [u, y + 0.16, z], 0.42, 7.04)
        }
        const a = u + s * 4.86
        formedTube(
          b.site.g.g,
          brass,
          [
            b.at(u, deck + 6.91, z),
            b.at(a, deck + 6.91, z),
            b.at(a, top - 13.43, z),
            b.at(u, top - 13.43, z),
          ],
          0.42,
          1.312,
          10,
        )
      }
    }
  }
}
