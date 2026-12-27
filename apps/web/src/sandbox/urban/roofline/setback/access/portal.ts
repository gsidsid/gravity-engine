import { tile } from '../../../../port/kit'
import { metal, press } from '../../../../port/metalwork'
import { roll, type V } from '../../../../vessel/geometry'
import { inscription } from '../../../estates/front'
import {
  down,
  install,
  left,
  level,
  plane,
  seal,
  signs,
  X,
  Y,
  Z,
  zinc,
  bronze,
  milk,
  type Wall,
} from '../../../commons/district'
import type { Gate } from './survey'

const traction = metal.grate(0x344349)
const safety = metal.amber(0xd99046)
const eye = metal.glass(0x172a30)

// The two leaves share one glazing survey, sealed by rubber and a raised
// pressure bar on each side of the central seam.
function sliders(e: Wall, pass: number, sill: number, seat: number, height: number) {
  const { d } = e
  const { p, g, box, flat, t, fine, ice } = d
  const stop = seat + 0.046
  const low = ice ? 0.678 : 0.492,
    high = height - 0.253
  const colour = ice ? milk : e.b.belt
  // A single panel behind both leaves keeps the interior at room scale.
  g.sheet(tile.glazing, ice ? 0xd2dfe5 : 0xe3dbca, plane(-pass, pass, low, high, seat), Z)
  flat(colour, 0, (sill + low) * 0.5, seat, 2 * pass, low - sill)
  flat(colour, 0, (high + height) * 0.5, seat, 2 * pass, height - high)
  flat(seal, 0, (height + sill) * 0.5, seat + 0.011, 0.119, height - sill)
  for (const side of signs) {
    const center = side * pass * 0.5
    if (!fine) {
      flat(p.rib, center, 1.093, stop, pass - 0.089, 0.096)
      continue
    }
    box(p.frame, side * 0.051, (height + sill) * 0.5, stop, 0.076, height - sill, 0.081, 0.007)
    box(zinc, center, low * 0.5 + sill, stop - 0.017, pass - 0.067, low - 0.043, 0.05)
    box(colour, center, 0.229, stop + 0.016, pass - 0.163, 0.223, 0.034, 0.008)
    box(p.frame, center, height - 0.113, stop - 0.017, pass - 0.077, 0.237, 0.079)
    box(zinc, center, height - 0.22, stop + 0.02, pass - 0.101, 0.038, 0.038)
    box(ice ? bronze : p.rib, center, 1.093, stop, pass - 0.096, 0.076, 0.024)
    // Contrasting bands on the glass at standing and seated eye heights.
    for (const h of [1.085, 1.599]) {
      flat(milk, center, h, h < 1.4 ? stop + 0.018 : seat + 0.005, pass - 0.214, 0.018)
      for (let i = 0; i < 3; i++)
        flat(milk, center + side * (0.08 * i - 0.082), h + 0.068, seat + 0.006, 0.042, 0.028)
    }
    box(seal, side * (pass - 0.048), (high + low) * 0.5, stop - 0.009, 0.085, high - low + 0.022, 0.093)
  }
  if (fine) {
    box(eye, 0, height - 0.119, stop + 0.036, 0.297, 0.096, 0.064, 0.018)
    flat(d.signal, 0, height - 0.119, stop + 0.073, 0.096, 0.018)
    t.face(level(-pass, pass, height - 0.027, seat, seat + 0.094), seal, down)
  }
}

// A 15 mm sill, flush mat and foot-wide tactile strip. The pocket lies
// entirely over the bearing floor. Keep the 1.47 m service aisle step free.
function threshold(e: Wall, seat: number, pass: number) {
  const { d } = e
  const { t, box } = d
  const sill = 0.015
  box(zinc, 0, 0.003, seat * 0.5 + 0.027, pass * 2 + 0.051, 0.024, -seat + 0.083)
  t.face(level(-pass, pass, 0.009, 0.074, 1.082), traction, Y)
  if (d.fine) {
    for (const z of [seat + 0.079, seat + 0.139]) box(seal, 0, 0.015, z, pass * 2, 0.008, 0.033)
    for (const side of signs) {
      box(zinc, side * (pass - 0.046), 0.006, 0.576, 0.039, 0.012, 1.018)
      for (let i = 0; i < 4; i++)
        box(d.trellis, side * (pass - 0.162) - side * 0.091 * i, 0.011, 0.883, 0.042, 0.012, 0.245)
      box(d.signal, side * (pass - 0.193), 0.011, 0.26, 0.198, 0.009, 0.036)
    }
  }
  return sill
}

// Drip edge and recessed light on a folded, insulated hood. The leading
// edge is lower than the root, loading back into both jambs by a knee.
function shelter(e: Wall, g: Gate, pass: number, lintel: number) {
  const { d, b } = e
  const { t, ice, dry, p, box, fine } = d
  const r = g.half - 0.019
  const lip = ice ? 0.923 : dry ? 1.401 : 1.168
  const tilt = ice ? 0.221 : dry ? 0.076 : 0.139
  const top = lintel + 0.644
  const blade = (x: number): V[] => [
    [x, top, -0.111],
    [x, top - tilt, lip],
    [x, top - tilt - 0.116, lip],
    [x, top - tilt - 0.188, lip - 0.064],
    [x, top - 0.213, -0.111],
  ]
  const l = blade(-r),
    right = blade(r)
  t.face(l, b.belt, left)
  t.face(right, b.belt, X)
  const normals = [Y, Z, Z, down, [0, 0, -1] as V]
  for (let i = 0; i < l.length; i++) {
    const j = (i + 1) % l.length
    t.face([l[i], right[i], right[j], l[j]], i === 0 ? p.shell : i === 3 ? d.iron : b.belt, normals[i])
  }
  const v = lip - 0.214,
    light = top - tilt - 0.219
  box(p.frame, 0, light + 0.015, v, pass * 2 + 0.164, 0.127, 0.182)
  t.face(level(-pass, pass, light - 0.055, v - 0.057, v + 0.057), d.signal, down)
  if (!fine) return
  d.g.lamp([0, light - 0.071, v], d.signal[0], 1.931, -1)
  for (const side of signs) {
    const a = side * (r - 0.092)
    t.beam(
      ice ? zinc : d.trellis,
      [a, lintel - 0.083, -0.012],
      [a, light + 0.056, v + 0.031],
      0.099,
      0.093,
    )
    box(p.rib, a, lintel - 0.064, -0.002, 0.169, 0.167, 0.102, 0.021)
    box(zinc, 0, light - 0.055, v + side * 0.078, pass * 2 + 0.031, 0.047, 0.029)
  }
  box(ice ? bronze : zinc, 0, top - tilt - 0.114, lip - 0.012, r * 2 - 0.032, 0.052, 0.047)
  const label = b.bridge ? 'GALLERY' : g.code >= 20 ? 'ATRIUM' : g.code >= 10 ? 'WORKS' : 'COMMONS'
  inscription(d.g, label, [0, lintel + 0.154, 0.051], pass * 1.479, 0.19, d.signal, false, true)
}

// Close the space behind the hood up to the next floor. A workshop gets
// a ventilation louvre. The public and residential galleries borrow light
// through a high clerestory. Keep the projecting balcony's underside free.
export function transom(e: Wall, g: Gate, z: number, split: number) {
  const { d } = e,
    { p, box, t } = d
  const { x, half, head } = g
  const plant = g.code >= 10 && g.code < 20
  t.face(plane(x - half, x + half, head, split, z), p.frame, Z)
  const y = head + 0.141,
    high = split - 0.411
  if (!d.fine || high - y < 0.41) return
  const width = 2 * half - 0.243
  d.flat(plant ? seal : p.glass, x, (y + high) * 0.5, z + 0.007, width, high - y)
  box(p.rib, x, y, z + 0.082, width + 0.088, 0.092, 0.164)
  if (plant || d.dry) {
    const n = Math.ceil((high - y) / 0.234)
    for (let j = 0; j < n; j++)
      t.box(
        plant ? zinc : d.trellis,
        [x, y + ((j + 0.5) * (high - y)) / n, z + 0.091],
        [width, 0.042, 0.179],
        0,
        roll(0.407),
      )
  } else {
    for (const u of [-0.263, 0, 0.263])
      box(
        u === 0 ? e.b.belt : p.rib,
        x + u * width,
        (y + high) * 0.5,
        z + 0.037,
        0.072,
        high - y,
        0.073,
      )
  }
}

function call(e: Wall, x: number, z: number) {
  const { d } = e
  if (!d.fine) {
    d.flat(d.iron, x, 1.265, z + 0.012, 0.202, 0.518)
    d.flat(d.signal, x, 1.383, z + 0.021, 0.118, 0.039)
    return
  }
  press(
    d.t,
    d.p.rib,
    [x, 1.265, z],
    [
      [-0.018, 0.214, 0.574, 0.046],
      [0.044, 0.214, 0.574, 0.046],
      [0.067, 0.186, 0.546, 0.032, zinc],
      [0.067, 0.142, 0.502, 0.026, seal],
      [0.052, 0.128, 0.488, 0.02, eye],
    ],
    2,
    true,
  )
  d.flat(d.signal, x, 1.426, z + 0.055, 0.083, 0.035)
  d.t.pipe(d.ice ? safety : d.accent, [x, 1.293, z + 0.051], [x, 1.293, z + 0.074], 0.047, 10)
  for (const s of signs)
    for (let i = 0; i < 3; i++)
      d.box(zinc, x + s * 0.019, 1.106 + i * 0.036, z + 0.056, 0.014, 0.015, 0.013)
}

// Inset vestibule in one occupied bay. Fit a real threshold instead of
// placing a painted door on a raised concrete sill or a continuous pane.
export function portal(e: Wall, gate: Gate, z: number) {
  const { d, b } = e
  const { p, t, box, fine } = d
  const { level: floor, half } = gate
  const seat = Math.max(-1.107, z + 0.075)
  const height = gate.head - floor
  const lintel = Math.min(2.493, height - 0.693)
  const pass = Math.min(gate.code >= 10 && gate.code < 20 ? 1.217 : 1.07, half - 0.384)
  const jamb = half - pass
  install(
    d,
    gate.x,
    0,
    1,
    0,
    () => {
      const sill = threshold(e, seat, pass)
      // Lower the original loggia floor to the deck and return the cheek to
      // the glass. The deeper wall needs a closed reveal at both openings.
      for (const side of signs) {
        const u = side * half
        const inner = side * pass
        t.face(
          [
            [u, 0, z],
            [u, height, z],
            [u, height, 0],
            [u, 0, 0],
          ],
          b.belt,
          [side, 0, 0],
        )
        t.face(plane(Math.min(u, inner), Math.max(u, inner), 0, lintel, 0), b.main, Z)
        t.face(
          [
            [inner, 0, seat],
            [inner, lintel, seat],
            [inner, lintel, 0],
            [inner, 0, 0],
          ],
          d.shadow,
          [-side, 0, 0],
        )
        if (fine) {
          box(p.frame, inner + side * 0.027, lintel * 0.5, -0.029, 0.095, lintel, 0.126, 0.012)
          box(
            d.ice ? d.iron : d.trellis,
            side * (half - 0.058),
            lintel * 0.5,
            0.009,
            0.092,
            lintel,
            0.079,
            0.013,
          )
          box(p.rib, side * (pass + jamb * 0.5), 0.16, 0.006, jamb - 0.052, 0.32, 0.049, 0.008)
        }
      }
      t.face(level(-pass, pass, lintel, seat, 0), d.iron, down)
      t.face(plane(-half, half, lintel, height, 0), b.belt, Z)
      t.face(level(-half, half, height, z, 0), p.frame, Y)
      box(d.iron, 0, lintel + 0.144, -0.011, pass * 2 + 0.154, 0.297, 0.113, fine ? 0.021 : 0)
      sliders(e, pass, sill, seat, lintel)
      shelter(e, gate, pass, lintel)
      call(e, e.hand * (pass + jamb * 0.5), 0)
    },
    floor,
  )
}
