// The gate interlock, warning lights and wear surfaces are standardized
// replacement parts in a district. Travel and structure vary by site.
import { add, mul, X, Y, Z, type V } from '../../vessel/geometry'
import { formedTube, press } from '../../port/metalwork'
import { stamp } from '../civic/joinery.ts'
import { shade, sides, socketHead, strand, tau } from '../foundry/form.ts'
import { scuff } from '../foundry/wear.ts'
import {
  amber,
  ash,
  at,
  black,
  boot,
  bronze,
  chalk,
  chrome,
  darkPane,
  iron,
  line,
  nickel,
  nose,
  oxide,
  ready,
  red,
  stripe,
  up,
  zinc,
  type Rig,
} from './fabrication.ts'

/** Two-channel reset box with a keyed isolator and a captive stop. The
 * base is the contact plane, and the receiving side faces the landing. */
export function station(m: Rig, c: V) {
  const { g, fine, paint } = m
  g.box(black, add(c, [0, 0.014, 0.017]), [0.191, 0.579, 0.061], 0.009)
  if (fine)
    press(
      g,
      paint,
      c,
      [
        [0.023, 0.208, 0.568, 0.019],
        [0.064, 0.209, 0.567, 0.019],
        [0.08, 0.185, 0.54, 0.016],
        [0.081, 0.161, 0.519, 0.016, zinc],
        [0.076, 0.161, 0.519, 0.016, black],
      ],
      4,
      true,
    )
  else g.box(paint, add(c, [0, 0, 0.049]), [0.189, 0.545, 0.072], 0.012)
  g.box(darkPane, add(c, [0, 0.156, 0.083]), [0.145, 0.172, 0.023], 0.005)
  const stop = add(c, [0, -0.159, 0.065])
  g.band(stripe, stop, -0.009, 0.027, 0.063, 0, 0.008, m.round, nose)
  g.band(boot, stop, 0.021, 0.068, 0.034, 0, 0.003, m.n, nose)
  g.band(red, stop, 0.062, 0.093, 0.048, 0, 0.007, m.n, nose)
  for (const s of sides) {
    const p = add(c, [s * 0.038, -0.011, 0.054])
    g.band(iron, p, 0.011, 0.047, 0.031, 0, 0.006, m.n, nose)
    g.band(s > 0 ? ready : amber, p, 0.044, 0.057, 0.023, 0, 0.003, m.n, nose)
    if (!fine) continue
    for (const t of sides) socketHead(g, add(c, [s * 0.07, 0.247 * t, 0.076]), Z, 0.007)
    formedTube(
      g,
      zinc,
      [
        add(c, [s * 0.086, 0.089, 0.032]),
        add(c, [s * 0.091, 0.087, 0.174]),
        add(c, [s * 0.091, -0.243, 0.173]),
        add(c, [s * 0.081, -0.244, 0.037]),
      ],
      0.009,
      0.034,
      9,
    )
  }
  if (!fine) return
  stamp(g, 'L2', add(c, [0, 0.175, 0.0945]), 0.061, ready, X, Y, 0.001)
  for (let j = 0; j < 6; j++)
    g.box(j === 5 ? zinc : ready, add(c, [j * 0.017 - 0.043, 0.105, 0.095]), [0.009, 0.012, 0.003])
  const conduit = add(c, [-0.041, -0.274, 0.03])
  g.band(iron, conduit, -0.061, 0.013, 0.027, 0, 0.004, 6, up)
  g.band(line, conduit, -0.093, -0.046, 0.014, 0, 0.002, 9, up)
}

// Open core helical shaft snubber, including guide post, sprung piston,
// abrasive wiper and a series of radiused wire coils.
export function snubber(m: Rig, base: V, r: number, h: number) {
  const { g, fine } = m
  g.band(zinc, base, -0.19 * r, 0.13 * h, 1.14 * r, 0, 0.069 * r, m.round, up)
  g.band(boot, base, 0.087 * h, 0.59 * h, 0.581 * r, 0, 0.06 * r, m.n, up)
  g.band(chrome, base, 0.47 * h, 0.889 * h, 0.371 * r, 0, 0.021 * r, m.n, up)
  g.band(iron, base, 0.84 * h, 0.941 * h, r, 0, 0.034 * r, m.round, up)
  g.band(boot, base, 0.916 * h, h, 0.82 * r, 0, 0.049 * r, m.round, up)
  if (fine) {
    const coil: V[] = []
    for (let i = 0; i <= 112; i++) {
      const a = (tau * i) / 16
      coil.push(
        at(base, up, h * (0.134 + (0.702 * i) / 112), 0.847 * r * Math.cos(a), 0.847 * r * Math.sin(a)),
      )
    }
    // Selected radius gives the coil room to compress under the cap.
    strand(g, oxide, coil, 0.104 * r, 8)
    for (const s of sides)
      for (const t of sides)
        socketHead(g, add(base, [s * 0.71 * r, 0.13 * h, t * 0.71 * r]), Y, 0.071 * r)
  } else {
    for (const k of [0.143, 0.36, 0.556, 0.758]) {
      g.band(oxide, base, k * h, (k + 0.098) * h, 0.89 * r, 0.551 * r, 0, 8, up)
    }
  }
}

// Shallow raised diamonds preserve the full door height. Their stamped
// pitch remains constant at street distance.
export function checks(m: Rig, w: number, z0: number, z1: number) {
  const { g, fine } = m
  const ny = Math.floor((z1 - z0) / 0.079)
  const nx = Math.floor(w / 0.089)
  for (let j = 0; j < ny; j++) {
    if (!fine) {
      g.box(j % 2 ? ash : iron, [0, 2.733, z0 + (j + 0.5) * 0.079], [w - 0.051, 0.009, 0.021])
      continue
    }
    for (let i = 0; i < nx; i++) {
      const angle = (i + j) % 2 ? 0.71 : -0.71
      const v: V = [Math.cos(angle), 0, Math.sin(angle)]
      const u: V = [-v[2], 0, v[0]]
      const c: V = [(i + 0.5 - nx * 0.5) * 0.089, 2.732, z0 + (j + 0.5) * 0.079]
      const stock = shade(nickel, 0.59 + 0.33 * Math.sin(i * 0.183 + j * 0.011) ** 2)
      const a = add(c, mul(v, -0.031)),
        b = add(c, mul(v, 0.031))
      const p = add(c, mul(u, 0.009)),
        q = add(c, mul(u, -0.009))
      // Flanks folded down below the floor plane, with a flattened crest.
      const peak = add(c, [0, 0.004, 0]),
        sink: V = [0, -0.003, 0]
      for (const [l, r] of [
        [a, p],
        [p, b],
        [b, q],
        [q, a],
      ])
        g.face([add(l, sink), add(r, sink), peak], stock, Y)
    }
  }
}

/** Steel transfer nosing. The upper front arris exactly hits the stated
 * deck height at z=1.85 in all six combinations. */
export function lip(m: Rig, width: number, depth: number, h: number) {
  const { g, fine, trim } = m
  const p: V = [0, 2.73 - h * 0.5, 1.85 - depth * 0.5]
  // The last 24 mm of the nose sit behind the mating plane. Rollers and
  // pallet corners scrape the exposed return, sparing the anchor heads.
  const skin = m.theme === 'ice' ? boot : iron
  const step = m.theme === 'badlands' ? 0.044 : 0.03
  g.box(
    skin,
    add(p, [0, -step * 0.37, -0.0105]),
    [width - 0.006, h - step * 0.74, depth - 0.027],
    0.006,
  )
  g.box(trim, [0, 2.73 - step * 0.5, p[2]], [width, step, depth])
  g.box(black, [0, 2.73 - h * 0.877, 1.823], [width - 0.03, h * 0.19, 0.026], 0.006)
  if (!fine) return
  const count = m.theme === 'badlands' ? 11 : m.theme === 'ice' ? 5 : 7
  const pitch = (width - 0.069) / count
  const y = 2.73 - h * 0.556
  const face: V = [0, y, 1.829]
  for (let j = 0; j < count; j++) {
    const x = (j + 0.5 - count * 0.5) * pitch
    const q = add(face, [x, 0, 0])
    const finish = m.theme === 'badlands' ? ash : m.theme === 'ice' ? m.paint : zinc
    g.box(
      shade(finish, 0.841 + 0.156 * Math.cos(j * 6.131)),
      q,
      [pitch - 0.014, h * 0.406, 0.022],
      0.005,
    )
    for (const s of sides) {
      const v = add(q, [s * (pitch * 0.5 - 0.035), 0, 0.011])
      socketHead(g, v, Z, 0.009)
    }
    if (m.theme === 'badlands') {
      for (let k = -1; k <= 1; k++) {
        const boss = add(q, [k * 0.026, 0, 0.011])
        g.box(k === 0 ? oxide : iron, boss, [0.014, h * 0.311, 0.009], 0.002)
      }
    } else if (m.theme === 'ice') {
      g.pipe(bronze, add(q, [-pitch * 0.316, 0, 0.012]), add(q, [pitch * 0.316, 0, 0.012]), 0.007, 8)
    } else {
      const start = add(q, [-pitch * 0.207, -0.011, 0.011])
      scuff(g, start, add(start, [pitch * 0.391, 0.017, 0]), Z, 0.012, j + 33)
    }
  }
  for (const s of sides) {
    for (let j = 0; j < 8; j++) {
      const u = s * (width * 0.5 - 0.076 - j * 0.104)
      if (j === 0 || j === 4) {
        const foot = add(p, [u, -h * 0.5, 0])
        g.band(black, foot, -0.02, 0.012, 0.027, 0, 0.005, 12, up)
        g.band(bronze, foot, -0.039, -0.016, 0.017, 0, 0.004, 6, up)
      }
      const v = add(p, [u, h * 0.5, 0])
      scuff(
        g,
        add(v, [-0.037, 0, -0.011]),
        add(v, [0.039, 0, 0.006]),
        Y,
        0.012,
        (j + 1) * 21 + s,
        j % 3 ? zinc : chalk,
      )
    }
  }
}
