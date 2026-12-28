import { slipRoof } from '../../citykit/crowns/slip'
import { core, web } from '../../headhouses/section'
import { tile } from '../../port/kit'
import { type V, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { legend, label } from '../../port/legends'
import {
  type District,
  sides,
  amber,
  edge,
  zinc,
  brass,
  steel,
  gasket,
  beam,
  code,
  strip,
  pane,
  gallery,
  passage,
  beacons,
  intake,
  rail,
  pipe,
} from './shop'
import { lift, loggia, lattice } from './plant'

const vermilion = metal.enamel(0xb34c24)

// A partially clad cargo keel sits in the transverse slip. The body
// shell and erection frames share stations so nothing protrudes through
// the nose or hangs clear of the underside. No engine bells on a hull
// that has not yet been delivered to propulsion.
function keel(b: District) {
  const { t, mid, close, shell, frame } = b
  const c: V = [0, 176, 49]
  const ribs = [
    [-119, 8, 17, 4, 3],
    [-94, 17, 21, 6, 0],
    [-68, 19, 22, 7, 0],
    [51, 19, 22, 7, 0],
    [77, 15, 19, 6, -2],
    [107, 9, 13, 4, -5],
    [119, 6, 9, 3, -6],
  ] as const
  for (const [j, r] of ribs.slice(1).entries()) {
    const [a, h, w, k, d] = ribs[j],
      [u, p, s, q, z] = r
    t.loft(
      j === 0 || j === 5 ? frame : j === 2 ? steel : shell,
      [
        [a, h, w, k, d],
        [u, p, s, q, z],
      ],
      c,
    )
  }
  for (const s of sides) {
    t.beam(frame, [-65, 166, 49 + 21.74 * s], [46, 166, 49 + 21.74 * s], 3.6, 2.31)
    t.beam(gasket, [-93, 181, 49 + 20.47 * s], [62, 181, 49 + 20.47 * s], 5.7, 2.91)
  }
  t.loft(
    vermilion,
    [
      [-71, 4, 13, 2, 1],
      [-59, 9, 16, 3, 2],
      [31, 9, 16, 3, 2],
      [52, 3, 11, 2, 0],
    ],
    [0, 194, 49],
  )
  const seats = [-61, -29, 3, 35]
  for (const x of seats) {
    t.loft(
      frame,
      [
        [-6, 4, 25, 2],
        [6, 4, 25, 2],
      ],
      [x, 155, 49],
    )
    for (const s of sides) {
      const v = 49 + s * 23.64
      t.beam(vermilion, [x, 153, v], [x, 173.21, v], 3.32, 4.67)
      t.beam(steel, [x, 150, v + s * 11.42], [x, 171, v], 3.41, 2.67)
    }
    if (mid) {
      t.loft(
        b.rib,
        [
          [-0.75, 19.63, 22.63, 7],
          [0.75, 19.63, 22.63, 7],
        ],
        [x, 176, 49],
      )
      for (const s of sides) t.beam(zinc, [x, 158, 49 + s * 21.4], [x, 190, 49 + s * 21.4], 1.94, 2.37)
      if (close)
        for (let j = 0; j < 4; j++) {
          const u = x + j * 3.28
          t.beam(gasket, [u, 205.26, 35], [u, 205.26, 63], 0.71, 0.957)
          t.beam(edge, [u, 205.68, 35.218], [u, 205.68, 62.782], 0.153, 0.616)
        }
    }
  }
  code(b, 'B1', -14, 188, 71.084, 6.17, b.light)
  if (mid) {
    for (const x of [-98, 96]) {
      t.beam(steel, [x, 150, 30], [x, 161, 41], 1.8, 2.16)
      t.beam(steel, [x, 150, 68], [x, 161, 57], 1.8, 2.16)
    }
    for (const z of [40, 49, 58]) {
      t.turn(
        gasket,
        [-119.12, 179, z],
        [
          [-0.66, 2.13],
          [0.81, 2.13],
          [0.81, 3.61],
          [-0.66, 3.61],
          [-0.66, 2.13],
        ],
        13,
        [X, Y, Z],
      )
    }
    legend(t, label.cargo, [17, 187, 71.1], 11.57, 2.83, 0.83)
  }
}

// The travelling crane rests over the assembly next to the hull. Its
// four lines converge to the same lifting beam at both detail levels.
function crane(b: District, x: number, z: number, low: number) {
  const { t, mid } = b
  t.beam(steel, [x - 13.33, 260, z], [x + 13.33, 260, z], 7.67, 16.91)
  t.beam(b.line, [x - 8.96, 254, z], [x + 8.96, 254, z], 6.37, 12.81)
  t.beam(vermilion, [x - 14, low, z], [x + 14, low, z], 3.02, 9.32)
  for (const s of sides) {
    for (const k of sides) {
      t.pipe(gasket, [x + s * 6.13, 251.4, z + k * 5], [x + s * 11.07, low + 1.36, z + k * 4.11], 0.269, 6)
    }
    if (!mid) continue
    const q = x + s * 5.23
    t.pipe(gasket, [q, 251, z - 6.58], [q, 251, z + 6.58], 1.79, 11)
    t.pipe(edge, [q, 251, z + 6.51], [q, 251, z + 7.01], 1.47, 10)
    t.pipe(amber, [q, 251, z + 6.94], [q, 251, z + 7.12], 0.48, 9)
  }
}

export function slip(b: District) {
  const { g, t, mid, close, h, shell, line, rib, frame, plinth: p } = b
  // A full-depth central freight bank takes the roof load behind the
  // travelling cranes. Both cliff lifts retain their rear connections.
  core(g,0,-59,[
    [p-.14,192,42,16,frame],
    [335.8,192,42,16,rib],
    [337,173,39,12,b.dark],
    [361,173,39,12,steel],
    [397,173,39,12,line],
    [412.8,173,39,12,rib],
    [414,161,36,11,frame],
  ])
  for (const s of sides) {
    const x = 168 * s
    core(g, x, 22, [
      [p-.17,33,63,11,b.dark],
      [78,33,63,11,shell],
      [111,33,63,11,rib],
      [154,33,63,11,frame],
      [173,33,63,11,steel],
      [238,33,63,11,frame],
      [265,33,63,11,rib],
      [294,33,63,11,line],
      [319,33,63,11,frame],
      [322,30,60,8,steel],
    ])
    lift(b,x,85,175,236,.46+s*.26)
    loggia(b,x,59,85,39,24)
    pane(b,s*201.081,202,22,67,47,tile.vent,s,true)
    lift(b,s*148,-101,49,301,s<0?.68:.26,-1)
    loggia(b,s*76,130,-101,99,133,-1,tile.offices)
    intake(b,s*76,252,-101,88,64,-1)
    // The front piers carry the crane track and close the end of the
    // diaphragm. Through-depth flanges leave the moving load visible.
    core(g,s*157,83,[
      [p-.151,14.1,14.3,4,frame],
      [146,14.1,14.3,4,rib],
      [265,14.1,14.3,4,line],
      [313.73,14.1,14.3,4,shell],
    ])
    t.beam(b.dark,[s*157,51,96.72],[s*157,312,96.72],2.24,9.61)
    strip(b,s*157,173,97.94,1.31,207,b.glow)
    for (const a of [93, 146]) {
      web(g, line, s * a, 16, [
        [243,-27],
        [274,-27],
        [274,83],
        [261,83],
        [243,65],
      ])
    }
    if (mid) {
      for (let i = 0; i < 11; i++) {
        const a = (19 + i * 14.2) * s
        t.beam(frame, [a, 249, -102], [a, 283, -102], 3.81, 1.41)
      }
      pipe(
        b,
        [
          [x, 103, 66],
          [x, 103, 92],
          [x, 151, 92],
          [x, 151, 66],
        ],
        1.69,
        brass,
      )
    }
  }
  // The lower shops and the edge of the slip form a continuous
  // firebreak under the hull. The inset lights are under the shelf.
  gallery(b, 0, 39, 149, 56, p - 0.28, 73, b.frame, tile.transit)
  core(g, 0, 26, [
    [73,148,69,13,b.rib],
    [106,148,69,13,rib],
    [126,148,69,13,b.frame],
    [144,148,69,13,line],
    [149,148,69,13,steel],
    [151,146,67,12,frame],
  ])
  for (const s of sides) intake(b, s * 62, 90, 95, 89, 19)
  strip(b, 0, 146.61, 95.083, 183, 0.81, b.glow)
  code(b, 'B1', 0, 89, 95.114, 16.3, amber)
  keel(b)
  lattice(b, [-171, 263, 82], [171, 263, 82], 17, 23, 2.43, vermilion)
  t.beam(gasket, [-147, 264, 47], [147, 264, 47], 4.41, 4.76)
  t.beam(gasket, [-147, 264, 60], [147, 264, 60], 4.41, 4.76)
  crane(b, 22, 54, 221)
  crane(b, -105, 54, 203)
  core(g, 0, 4, [
    [271,187,88,16,b.dark],
    [288,187,88,16,frame],
    [299,187,88,16,shell],
    [307,187,88,16,line],
    [312,187,88,16,steel],
    [314,182,85,14,steel],
  ])
  strip(b,0,292,92.1,287,1.41,b.glow)
  gallery(b,0,18,151,58,314,348,rib,tile.offices)
  gallery(b,0,-59,154,34,414,h-2,shell,tile.ribbon)
  beacons(b,0,h,-59,111)
  loggia(b,0,379,-98,241,23,-1,tile.transit)
  loggia(b,0,379,-20,216,21,1,tile.offices)
  passage(b, [-148, 214, -6], [151, 228, -6], 6.51, true)
  slipRoof(b)
  if (mid) {
    rail(b, [-134, 151, 93], [134, 151, 93])
    for (let i = 0; i < 12; i++) {
      const x = -133 + i * 24.3
      t.beam(b.frame, [x, 264, 46], [x, 264, 81.42], 1.87, 2.81)
      t.beam(beam, [x, 264, 51], [x, 275, 51], 1.84, 2.13)
      t.beam(b.trim, [x, 301, 92], [x, 312, 92], 9.43, 4.12)
      if (close) {
        t.pipe(edge, [x, 264, 41], [x, 264, 76], 0.618, 10)
        t.beam(amber, [x - 1.31, 264, 83.27], [x + 1.31, 264, 83.27], 0.359, 0.342)
      }
    }
  }
}
