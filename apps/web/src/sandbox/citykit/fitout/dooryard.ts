import { metal } from '../../port/metalwork'
import type { Coating } from '../../vessel/geometry'
import type { Works } from '../../port/kit'
import { dwelling } from './homestead'

const liner = metal.carbon(0x313937)
const flashing = metal.satin(0x7a817f)
const drain = metal.elastic(0x252a2b)
const stone = metal.grit(0x797467)
const cedar = metal.grit(0x715241)
const frost = metal.glass(0x394c55)
type Door = { g: Works; v: number; h: number; ice: boolean; dry: boolean; variant: number }

// Secondary entrance fittings fit between the installed door returns and
// the measured canopy lip. The jambs remain clear all the way to the street.
export function dooryard(p: Door, family: number, door: number) {
  const {g: {g:t}, v, h, dry, ice, variant} = p
  const m = dwelling(ice ? 'ice' : dry ? 'badlands' : 'alpine', family, variant)
  const edge = v - (dry ? .17 : ice ? .89 : .48)
  const first = door + .842, stop = edge - .192
  const depth = stop - first, centre = (first + stop) * .5
  const hand = variant === 1 ? -1 : 1
  const box = (mat: Coating, x: number, y: number, z: number, width: number, high: number, deep: number) =>
    t.box(mat, [x, y, z], [width, high, deep])
  // Hook the rolled drip onto the existing lintel. The zinc edge covers
  // the soffit joint without projecting beyond the assigned lease.
  box(m.roof, 0, 3.099, edge + .026, 5.391, .197, .117)
  box(m.zinc, 0, 3.158, edge + .078, 5.424, .056, .068)
  if (ice) {
    for (const s of [-1, 1]) {
      // Insulated dwarf walls and channel-set wind glass. The external
      // jamb is continuous to the ground and carries a replaceable skirt.
      const x = s * 2.116
      box(m.field, x, .558, centre, .296, 1.116, depth + .15)
      box(m.zinc, x, 1.118, centre, .334, .126, depth + .104)
      box(frost, x, 1.965, centre, .079, 1.692, depth)
      box(m.roof, x, 2.821, centre, .274, .243, depth + .172)
      box(m.dark, x, 1.471, stop, .383, 2.938, .214)
      box(m.zinc, x, .226, stop + .016, .421, .386, .277)
      box(m.accent, x, 1.727, stop + .105, .274, 2.339, .081)
      box(liner, x, 1.937, first, .17, 1.801, .142)
      box(m.roof, x, .18, centre - .083, .349, .239, depth - .31)
    }
  } else if (dry) {
    // One return is masonry over a rammed-earth plinth. Interrupt the
    // upper field with air slots in two staggered courses of hollow tile.
    const x = hand * 2.239
    box(m.dark, x, .396, centre, .365, .792, depth + .133)
    box(m.white, x, .804, centre, .412, .134, depth + .093)
    box(m.field, x, 1.49, stop, .423, 2.972, .329)
    box(m.dark, x, 2.788, centre, .391, .291, depth + .176)
    box(m.fill, x, 1.805, centre, .262, .176, depth + .074)
    const count = family === 1 ? 6 : 5
    for (let row = 0; row < 2; row++) for (let i = 0; i < count; i++) {
      const z = first + (i + (row ? .25 : .58)) * (depth - .143) / count
      box((row + i) % 3 ? m.accent : m.fill, x, row ? 2.247 : 1.294, z, .229, row ? .881 : .934, .212)
    }
    box(m.white, -x, .249, stop, .483, .498, .496)
    box(m.dark, -x, 1.632, stop, .224, 2.526, .224)
    box(m.accent, -x, 2.787, stop - .226, .431, .357, .842)
    // A low resting ledge turns under the solid side of the canopy.
    box(m.field, x - hand * .318, .433, centre, .518, .171, depth - .274)
    box(m.dark, x - hand * .253, .222, stop - .396, .43, .424, .271)
  } else {
    // Glulam cheek posts bear on isolated metal shoes. The diagonal
    // knee braces carry the canopy in the long direction, not the glass.
    for (const s of [-1, 1]) {
      const x = s * 2.283
      box(stone, x, .194, stop, .389, .386, .437)
      box(m.roof, x, .436, stop, .309, .242, .327)
      box(m.fill, x, 1.688, stop, .229, 2.396, .244)
      box(cedar, x, 2.802, centre, .274, .319, depth + .305)
      box(m.zinc, x, 2.602, stop, .267, .171, .281)
      t.beam(m.accent, [x, 1.978, stop], [x, 2.718, stop - .832], .169, .157)
      for (const y of [.398, 2.603]) t.pipe(flashing, [x,y,stop+.091], [x,y,stop+.189], .038, 6)
    }
    // A timber bench is tied into the post and the existing wall cheek.
    const x = -hand * 2.078
    box(liner, x, .384, centre, .223, .146, depth + .163)
    for (const s of [-1, 0, 1])
      box(s ? m.fill : cedar, x + s * .148, .477, centre - .093, .133, .077, depth - .067)
    box(m.roof, x, .199, first + .249, .105, .392, .095)
    box(m.fill, x - hand * .172, .782, centre - .122, .097, .301, depth - .046)
    box(cedar, x - hand * .172, .583, first + .264, .092, .58, .124)
  }
  if (family !== 0) return

  // Opening over the cottage stair. Each climate uses the same landings
  // behind a different screen. Nothing covers the pressure reader below.
  const crown = h - 1.26, low = 3.731, high = crown - .198
  const middle = (low + high) * .5, rise = high - low
  const n = Math.max(2, Math.round(rise / 3.61))
  for (const s of [-1, 1])
    box(m.roof, s * 1.695, middle, door + .094, .131, rise + .237, .292)
  for (let i = 0; i <= n; i++) {
    const y = low + rise * i / n
    box(m.return, 0, y, door + .182, 3.521, ice ? .289 : .193, .467)
    box(m.zinc, 0, y + .089, door + .402, 3.556, .076, .094)
  }
  if (ice) {
    const x = hand * .614
    box(liner, x, middle, door + .258, .444, rise + .199, .634)
    box(m.accent, x, middle, door + .573, .297, rise + .143, .113)
    for (let i = 0; i < n; i++) {
      const y = low + rise * (i + .5) / n
      box(m.field, -hand * 1.233, y, door + .142, .949, rise / n - .147, .218)
      box(m.roof, -hand * 1.247, y + .613, door + .25, .644, .694, .104)
      for (const dy of [.453,.633,.813])
        box(m.zinc, -hand * 1.239, y + dy, door + .31, .571, .072, .107)
    }
  } else if (dry) {
    for (const s of [-1, 1])
      box(m.field, s * 1.587, middle, door + .416, .232, rise + .246, .829)
    // Deep vertical clay fins screen a different side of alternate flights.
    for (let i = 0; i < n; i++) {
      const t = (i % 2 ? -1 : 1) * hand, y = low + rise * (i + .5) / n
      for (let j = 0; j < 4; j++)
        box(j === 3 ? m.fill : m.accent, t * (.251 + j * .347), y, door + .494,
          .167, rise / n - .083, .595)
    }
  } else {
    for (const s of [0, 1, 2, 3]) {
      const x = hand * (-1.394 + s * .178)
      box(s === 1 ? cedar : m.fill, x, middle, door + .332, .129, rise + .164, .137)
    }
    const x = hand * 1.484
    box(m.zinc, x, middle, door + .251, .092, rise + .178, .328)
    box(drain, x, middle, door + .394, .071, rise + .12, .078)
  }
}
