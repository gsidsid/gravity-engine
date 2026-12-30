import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { counterBench } from './dayBake'

type Desk = ReturnType<typeof counterBench>
const core = metal.elastic(0x171a1a), joint = metal.carbon(0x313c3c)
const tube = metal.satin(0x737875), trim = metal.turned(0xb3ae99)
const glaze = metal.glass(0x081a21), strap = metal.cord(0x746552)
const card = metal.grit(0xe0dbbf), fibre = metal.ceramic(0xc9c8b7)
const amber = metal.optic(0xedb868), mint = metal.optic(0x8dd7bc)
const frost = metal.optic(0xb1d9e8), white = metal.optic(0xd7d6bc)
const rust = metal.enamel(0x8b462b), sides = [-1, 1]

// Three separate destination cassettes can be exchanged without taking
// the rest of the bank out of service. Keep the code column aligned even
// with the short distance to the reader. The lower rail carries blank
// ticket stock, away from dripping coats and the scale on the right.
function destinations(b: Desk, x: number) {
  const { cold, dry, fine, mid, line, cap, mark, shell } = b
  const labels = [cold ? 'F2' : 'R1', 'P1', 'A1']
  const route = ['INTERCITY', 'PORT', 'LIFTS']
  const lamps = [cold ? frost : mint, white, amber]
  line(core, x, 1.954, .871, 2.335, .987, .164, .014)
  for (let i = 0; i < 3; i++) {
    const y = 2.254 - .305 * i
    const light = lamps[i]
    line(dry ? tube : joint, x, y, .966, 2.286, .294, .102, .009)
    line(glaze, x + .019, y, 1.034, 2.145, .251, .045, .006)
    line(i === 2 ? rust : shell, x - .84, y, 1.054, .405, .249, .039)
    line(light, x + 1.017, y, 1.056, .029, .156, .017)
    if (!mid) continue
    mark(labels[i], x - .841, y, 1.0735, .328, .173, white)
    mark(route[i], x + .169, y, 1.0565, 1.336, .155, light)
    if (fine) {
      line(tube, x - .608, y, 1.061, .018, .198, .019)
      for (const s of sides) cap(x + 1.115 * s, y, 1.016, .016)
      // Recessed route-availability lenses, unlit glass over the last.
      for (let k = -1; k <= 1; k++) {
        const a = x + .91 + k * .052
        line(core, a, y, 1.059, .044, .041, .013)
        line(k < i ? tube : light, a, y, 1.066, .024, .018, .008)
      }
    }
  }
  for (const s of sides) {
    const a = x + s * .567
    line(tube, a, 1.335, .934, 1.111, .223, .203, .012)
    line(core, a, 1.346, 1.037, .874, .106, .047)
    if (!mid) continue
    line(trim, a, 1.356, 1.064, .81, .028, .046, .004)
    if (s > 0) line(card, a + .138, 1.341, 1.103, .27, .013, .144)
    if (fine) for (const k of sides) cap(a + k * .498, 1.327, 1.033)
  }
}

// A short feed path from the tag printer to the ticket tear-off comb.
// Range has an overhanging rain channel. Frost encloses the slot behind
// a heater loop. Copper uses a deep, replaceable air filter above it.
function waybills(b: Desk, x: number) {
  const { t, line, cap, fine, cold, dry, shell, mark, mid } = b
  line(tube, x, 1.805, .869, .745, 1.17, .206, .024)
  line(shell, x, 1.99, .949, .704, .785, .137, .021)
  if (dry) {
    line(core, x, 2.141, 1.022, .626, .386, .048)
    const n = mid ? 7 : 4
    for (let j = 0; j < n; j++) line(tube, x, 1.963 + (j + .5) * .347 / n, 1.061, .584, .028, .066)
    for (const s of sides) line(trim, x + s * .294, 2.143, 1.066, .027, .38, .069)
  } else {
    line(cold ? fibre : joint, x, 2.144, 1.029, .617, .329, .077, .018)
    line(glaze, x, 2.139, 1.073, .494, .203, .058, .009)
    if (mid) mark(cold ? 'SEAL' : 'TAG', x, 2.146, 1.102, .375, .101, mint)
    if (!cold) {
      line(tube, x, 2.362, 1.059, .731, .061, .307, .011)
      line(trim, x, 2.344, 1.202, .713, .06, .026)
    }
  }
  line(core, x, 1.772, 1.028, .523, .302, .093, .016)
  line(dry ? amber : mint, x, 1.86, 1.071, .362, .023, .021)
  line(trim, x, 1.724, 1.087, .429, .036, .049, .006)
  line(fibre, x, 1.44, .997, .587, .328, .219, .022)
  line(glaze, x, 1.439, 1.113, .438, .211, .066, .015)
  if (mid) {
    line(card, x, 1.708, 1.116, .221, .012, .089)
    line(card, x, 1.615, 1.157, .218, .193, .013)
    for (let i = 0; i < 5; i++) {
      line(i === 4 ? rust : strap, x - .021, 1.657 - i * .023, 1.164,
        i === 4 ? .082 : .126, i === 0 ? .017 : .009, .006)
    }
    t.pipe(trim, [x, 1.41, 1.14], [x, 1.41, 1.171], .068, fine ? 20 : 10)
    t.pipe(dry ? amber : mint, [x, 1.41, 1.165], [x, 1.41, 1.181], .039, fine ? 16 : 8)
  }
  for (const s of sides) {
    if (cold) {
      const a = x + s * .304
      t.pipe(tube, [a, 1.557, 1.034], [a, 1.937, 1.034], .039, fine ? 12 : 6)
      for (const y of [1.58, 1.923]) line(trim, a, y, 1.022, .094, .051, .144)
    }
    if (fine) cap(x + s * .306, 2.372, 1.015)
  }
}

function freight(b: Desk, x: number) {
  const { line, mid, fine, cap, mark, dry, cold, shell, t } = b
  line(joint, x, 1.819, .868, 1.282, 1.212, .202, .014)
  line(tube, x, 2.231, .982, 1.248, .336, .115, .024)
  line(core, x, 2.233, 1.055, 1.15, .238, .063)
  if (mid) {
    mark('CREW LIFT', x - .084, 2.23, 1.0865, .838, .131, white)
    const p = x + .421
    line(mint, p - .034, 2.23, 1.087, .108, .028, .007)
    // One solid head without beam mitres breaking the point of the arrow.
    t.face([[p + .012, 2.167, 1.086], [p + .095, 2.23, 1.093],
      [p + .012, 2.293, 1.086]], mint, Z)
  }
  // Rolling seal, dispatch tray and its weighed parcel.
  line(core, x, 1.71, .97, 1.202, .656, .041)
  const n = dry ? 7 : 4
  for (let j = 0; j < n; j++) {
    const h = .576 / n
    line(j % 2 && dry ? tube : shell, x, 2.011 - h * (j + .5), .995,
      1.116, h - .013, .039, .004)
  }
  for (const s of sides) {
    const u = x + s * .584
    line(cold ? fibre : tube, u, 1.723, 1.013, .083, .7, .149, .013)
    if (fine) for (const y of [1.498, 1.983]) cap(u, y, 1.086)
  }
  line(joint, x, 1.278, 1.034, 1.191, .128, .352, .016)
  line(trim, x, 1.352, 1.047, 1.246, .043, .368, .007)
  line(cold ? fibre : dry ? strap : card, x - .102, 1.564, 1.094, .739, .399, .196, .017)
  if (!mid) return
  for (const s of sides) line(soot, x - .102 + s * .259, 1.564, 1.095, .039, .406, .203)
  line(card, x - .098, 1.568, 1.196, .333, .191, .016)
  mark(dry ? 'CN 4' : cold ? 'FX 2' : 'RG 7', x - .098, 1.596, 1.204, .257, .072, joint)
  if (fine) for (let i = 0; i < 12; i++) {
    line(core, x - .208 + i * .019, 1.521, 1.204, i % 3 === 0 ? .012 : .006, .049, .005)
  }
  line(core, x + .427, 1.27, 1.207, .242, .088, .028)
  line(mint, x + .427, 1.27, 1.221, .183, .023, .007)
}
const soot = metal.cord(0x434345)

export function dispatchDesk(g: Works, theme: PortTheme, lod: number) {
  const b = counterBench(g, theme, lod)
  const { line, shell, fine, cold, dry } = b
  const x = -.494
  // Two independent cross rails are bedded into the cabin, clear of
  // the top of the service door. Return the drip rail past each jamb.
  line(joint, x, 1.137, .945, 4.98, .162, .569, .023)
  line(shell, x, .979, .875, 4.674, .166, .294)
  line(core, x, 1.863, .789, 4.768, 1.346, .134)
  for (const y of [1.423, 2.221]) line(tube, x, y, .849, 4.723, .096, .16)
  line(tube, x, 2.493, .96, 4.85, .082, .453, .009)
  line(cold ? frost : white, x, 2.454, 1.132, 4.453, .021, .044)
  for (const s of sides) {
    const p = x + s * 2.347
    line(shell, p, 1.841, .952, .087, 1.272, .357, .013)
    if (fine) for (const h of [1.33, 1.872, 2.359]) b.cap(p, h, 1.129)
  }
  // Copper groups the printer with its dust baffle on the outer jamb.
  // Keep the crew arrow pointing to the real lift on the right.
  destinations(b, -1.615)
  waybills(b, dry ? 1.404 : -.012)
  freight(b, dry ? .249 : 1.094)
}
