import { type Coating, X, Y, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { castText } from '../letterpress/cast.ts'
import { type Patch, felt, trench, sheet, lime, clinker, edging, oxidized, sides, ink } from './vergeKit.ts'

const black = metal.carbon(0x2c3231), bronze = metal.turned(0x946b38), lead = metal.satin(0x474e50)
const coil = metal.ceramic(0xbc8150), slate = metal.satin(0x758896)
const snow = metal.grit(0xb4bfba), rubber = metal.elastic(0x394144)

// A cleanout beside the kerb. The gutter, bypass, access cap and fasteners
// share the same seat. Keep the chamfered perimeter below a trolley wheel.
export function catchbasin(p: Patch) {
  const { w, t, dry, ice, fine, edition, box, random, particle } = p
  const width = [1.413, 1.834, 1.213][edition]
  const depth = dry ? .542 : ice ? .461 : .403
  const u = width * .5, v = depth * .5
  const rail = dry ? oxidized : ice ? slate : lead
  const cap = edition === 1 ? -1 : 1
  const strainer = -cap * .129
  const run = width - .366
  const contact = (x: number, z: number, h: number) => {
    if (!fine) return
    t.turn(black, [x, h, z], [[-.003, 0], [-.003, .014], [.002, .014], [.002, 0]], 10, [Y, Z, X])
    t.turn(edging, [x, h, z], [[.001, 0], [.001, .009], [.0039, .009], [.0039, 0]], 6, [Y, Z, X])
    box(trench, x, h + .0043, z, .011, .0012, .002)
  }
  const tray = () => {
    t.loft(felt, [[0, v, u, .024], [.009, v - .016, u - .016, .013]], [0, 0, 0], [Y, Z, X])
    t.loft(rail, [[.008, v - .017, u - .017, .013], [.024, v - .035, u - .035, .012]], [0, 0, 0], [Y, Z, X])
    box(trench, strainer, .024, 0, run + .015, .006, depth - .156)
    const tap = cap * (u - .179), radius = Math.min(v - .079, .104)
    t.turn(black, [tap, 0, 0], [[.021, 0], [.021, radius + .009], [.028, radius + .009], [.028, 0]], fine ? 36 : 12, [Y, Z, X])
    const dial: Coating = dry ? bronze : sheet
    t.turn(dial, [tap, 0, 0], [[.026, 0], [.026, radius], [.031, radius], [.034, radius - .006], [.034, 0]],
      fine ? 36 : 12, [Y, Z, X])
    // The cover opens with a two-pin key. Its stamps identify the network,
    // keeping the same lettering the mechanic sees on the roadside cabinets.
    for (const s of sides) {
      box(rail, strainer, .027, s * (v - .076), run + .043, .011, .023)
      if (!fine) continue
      t.pipe(trench, [tap + s * radius * .681, .033, 0], [tap + s * radius * .681, .0352, 0], .0076, 10)
      for (const f of sides) contact(f * (u - .067), s * (v - .055), .024)
    }
    if (fine) castText(t, p.theme, (ice ? 'HX' : dry ? 'SD' : 'RW') + (edition + 2),
      .107, .056, ink, Y, (a, b, d) => [tap + a, .0357 + d, -b], .002, lead, true)
    const n = Math.round(run / (dry ? .109 : ice ? .078 : .05))
    const pitch = run / n
    if (edition === 2) {
      // Retrofit blocks use individual, lift-out iron baskets. Leave
      // sectors open between the strainer ribs down to the wet pan.
      const count = dry ? 2 : 3, r = (depth - .186) * .5
      const blades = dry ? 11 : ice ? 10 : 7
      const loops = fine ? 32 : 14
      for (let i = 0; i < count; i++) {
        const x = strainer + (i - (count - 1) * .5) * run / count
        const radius = Math.min(r, run / (2 * count) - .014)
        t.turn(rail, [x, 0, 0], [[.024, radius], [.037, radius], [.04, radius - .006], [.04, radius - .021],
          [.032, radius - .023], [.024, radius - .023]], loops, [Y, Z, X])
        t.turn(dial, [x, 0, 0], [[.02, 0], [.02, .035], [.037, .035], [.041, .03], [.041, 0]], fine ? 18 : 7, [Y, Z, X])
        for (let k = 0; k < blades; k++) {
          const a = 2 * Math.PI * k / blades
          const b = a + (ice ? .064 : dry ? .417 : .261)
          t.beam(lead, [x + Math.sin(a) * .024, .032, Math.cos(a) * .024],
            [x + Math.sin(b) * (radius - .014), .032, Math.cos(b) * (radius - .014)], .009, .01)
        }
        if (fine) {
          contact(x, 0, .041)
          for (const s of sides) contact(x + (radius - .014) * s, 0, .04)
        }
      }
    }
    for (let j = 0; j < n && edition !== 2; j++) {
      const x = strainer + (j - (n - 1) * .5) * pitch
      if (ice) {
        // Heating cable runs visibly under the slots, isolated from the
        // stainless treads. The tabs are recessed under the removable grate.
        for (const s of sides) box(j % 2 ? slate : sheet, x + .013 * s, .032, s * (v - .103),
          .034, .009, .048)
        box(lead, x, .031, 0, pitch * .43, .01, depth - .157)
        if (fine) box(edging, x - pitch * .098, .0362, .004, pitch * .11, .0016, depth - .206)
      } else if (dry) {
        // Sand drops into a detachable cassette through offset louvres.
        // Each blade has a rolled upper return on its windward edge.
        t.loft(j % 3 ? rail : lead, [[-.5 * depth + .067, .005, pitch * .322, 0],
          [.5 * depth - .067, .005, pitch * .322, 0]], [x, .033, 0],
          [Z, [-.113, .993595, 0], [.993595, .113, 0]])
        if (fine) box(bronze, x - pitch * .29, .037, 0, .006, .005, depth - .172)
      } else if (edition === 1) {
        // Drop-in fishbone strainer for leaf-heavy avenues. Both runs
        // discharge to the central rib, away from the inspection cap.
        for (const s of sides) {
          t.beam(j % 3 ? sheet : lead, [x - pitch * .34, .031, .005 * s],
            [x + .34 * pitch, .031, (v - .08) * s], .011, pitch * .46)
        }
      } else {
        box(sheet, x, .031, 0, pitch * .51, .011, depth - .162)
        if (fine) for (const s of sides) box(lead, x + s * .005, .0361, 0, .002, .002, depth - .187)
      }
    }
    if (ice) {
      for (const s of sides) box(coil, strainer, .0278, s * .047, run, .0029, .01)
    } else if (!dry && edition !== 2) {
      box(black, strainer, .032, 0, run, .008, .023)
    }
    if (!fine) return
    // Rubber seal in three lengths, including the shorter lifting end.
    for (const s of sides) box(rubber, strainer, .0241, s * (v - .05), run - .109, .0023, .009)
    const deposit = ice ? snow : dry ? clinker : lime
    for (let j = 0; j < 24; j++) {
      const x = width * (.5 - random(261 + j)) * .91, z = -v - .019 - random(429 + j) ** 2 * .096
      particle(x, z, .004 + random(731 + j) * .013, .004 + .015 * random(893 + j), j + 412, j % 4 ? deposit : rail)
    }
  }
  if (ice) w.heatedFloor(tray)
  else tray()
}
