import { metal } from '../../port/metalwork'
import { Y, type V, type Coating } from '../../vessel/geometry'
import { tile, type Works } from '../../port/kit'
import { dwelling } from './homestead'

const liner = metal.carbon(0x313937)
const flashing = metal.satin(0x7a817f)
const drain = metal.elastic(0x252a2b)
const stone = metal.grit(0x797467)
const cedar = metal.grit(0x715241)
const frost = metal.glass(0x394c55)
type Door = { g: Works; v: number; h: number; ice: boolean; dry: boolean; variant: number; alternate: boolean }

// Secondary entrance fittings fit between the installed door returns and
// the measured canopy lip. The jambs remain clear all the way to the street.
export function dooryard(p: Door, family: number, door: number) {
  const {g: {g:t}, v, h, dry, ice, variant} = p
  const m = dwelling(ice ? 'ice' : dry ? 'badlands' : 'alpine', family, variant, p.alternate)
  const edge = v - (dry ? .17 : ice ? .89 : .48)
  const first = door + .842, stop = edge - .192
  const depth = stop - first, centre = (first + stop) * .5
  const hand = (variant === 1) !== p.alternate ? -1 : 1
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
      box(m.accent, x, 1.727, stop + .105, .232, 2.339, .081)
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
  // Reach the delivery or house service fitting from the covered return.
  // Nothing projects past the back of the shared entrance steps.
  if (ice) {
    // A ventilated boot seat for changing out of salted shoes. The warm
    // return sits over a scrape tray, with room for a broom underneath.
    const x = hand * 1.808
    const span = depth - .498
    box(m.roof, x, .139, centre, .423, .065, span)
    box(m.dark, x + hand*.087, .347, centre, .295, .224, span+.037)
    for (const y of [.303,.384]) box(liner, x-hand*.063, y, centre, .042, .044, span-.094)
    for (const s of [-1,1]) {
      box(s < 0 ? cedar : m.fill, x+hand*s*.116, .482, centre, .21, .078, span+.11)
      box(flashing, x+hand*.036, .311, centre+s*span*.478, .338, .373, .063)
    }
    box(m.roof, -hand*2.113, 1.284, stop+.201, .309, .469, .183)
    box(m.field, -hand*2.111, 1.321, stop+.291, .234, .269, .037)
    box(liner, -hand*2.108, 1.207, stop+.309, .187, .069, .043)
  } else if (variant === 2 || (family === 1 && !dry)) {
    // Recessed utility panel with a weather hood and a separate heel
    // plate. Mount it on the side without a bench.
    const s = dry ? -hand : hand
    const x = s * (dry ? 2.239 : 2.283)
    box(liner, x, .898, stop+.049, .364, .854, .246)
    box(m.zinc, x, .904, stop+.182, .323, .794, .068)
    box(m.roof, x, 1.323, stop+.139, .411, .071, .262)
    box(m.dark, x+s*.012, 1.081, stop+.219, .218, .136, .053)
    box(flashing, x-s*.103, .836, stop+.234, .037, .088, .088)
    box(m.return, x, .594, stop+.216, .347, .109, .054)
  } else {
    // The letter box is folded over the inner side of the porch post.
    // A watertight upper lip covers the slot and the collection door.
    const x = hand * (dry ? 2.121 : 2.138)
    box(liner, x, 1.122, stop+.027, .562, .512, .373)
    box(dry ? m.fill : cedar, x, 1.091, stop+.203, .527, .392, .086)
    box(m.roof, x, 1.397, stop+.027, .609, .067, .537)
    box(liner, x, 1.239, stop+.245, .399, .052, .032)
    box(m.zinc, x, 1.284, stop+.286, .437, .046, .119)
    box(drain, x-hand*.162, .997, stop+.251, .051, .048, .031)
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
    box(m.return, 0, y, door + .182, 3.454, ice ? .289 : .193, .467)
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
    box(drain, x, middle, door + .412, .071, rise + .12, .078)
  }
}

// The two street rooms are shared by the residents. One contains a
// letter return, the other has a fixed bench and a ventilated service
// cupboard. The clear passage stays between these walls and the piers.
export function courtyardLobby(p: Door & { u: number; detail: boolean }, door: number, height: number) {
  const {g, variant, dry, ice, detail} = p, t = g.g
  const m = dwelling(ice ? 'ice' : dry ? 'badlands' : 'alpine', 2, variant, p.alternate)
  const front: V = [0, 0, 1], down: V = [0, -1, 0]
  const post = (variant === 1) !== p.alternate ? -1 : 1
  const span = p.u - 2.78
  for (const s of [-1, 1]) {
    const mail = s === post
    const here = (u: number, y: number, out = 0): V => [u * s, y, door + out]
    const box = (mat: Coating, x: number, y: number, out: number, w: number, h: number, d: number) =>
      t.box(mat, here(x, y, out), [w, h, d])
    const panel = (l: number, r: number, y: number, h: number, out = 0) =>
      [here(l,h,out), here(r,h,out), here(r,y,out), here(l,y,out)]
    const depth = dry ? .685 : ice ? .374 : .456
    const rail = ice ? m.accent : dry ? m.dark : cedar
    if (!detail) {
      const windows = mail ?
        [[5.772,9.625,.818], [10.287,14.806,.818], [16.247,19.633,1.399]] :
        [[5.515,8.878,1.221], [9.251,11.704,1.221], [13.097,17.536,.738]]
      let start = 0
      for (const [i,[l,r,sill]] of windows.entries()) {
        const head = i === 2 && mail ? 3.354 : 3.779
        const frame = panel(l, r, sill, head)
        const inset = panel(l, r, sill, head, -depth)
        t.face(panel(start, l, 0, height), i === 1 ? m.field : m.white, front)
        t.face(panel(l, r, 0, sill), m.dark, front)
        t.face(panel(l, r, head, height), m.white, front)
        t.face([frame[0], frame[1], inset[1], inset[0]], liner, down)
        t.face([frame[1], frame[2], inset[2], inset[1]], m.return, [-s,0,0])
        t.face([frame[2], frame[3], inset[3], inset[2]], m.zinc, Y)
        t.face([frame[3], frame[0], inset[0], inset[3]], m.return, [s,0,0])
        if (s < 0) g.sheet(tile.glazing, 0xffffff, [inset[1],inset[0],inset[3],inset[2]], front)
        else g.sheet(tile.glazing, 0xffffff, inset, front)
        start = r
      }
      t.face(panel(start, span, 0, height), m.field, front)
      continue
    }
    box(m.zinc, 12.592, .168, .024, 16.937, .283, .116)
    box(rail, 12.438, 3.84, .096, 17.133, .159, .326)
    if (mail) {
      // Galvanised letters and a wider bottom hatch for the parcel drop.
      box(liner, 4.191, 1.182, .118, 2.345, 1.389, .318)
      box(m.roof, 4.174, 1.89, .158, 2.447, .128, .408)
      box(m.field, 4.511, .75, .273, 1.558, .411, .078)
      box(flashing, 4.537, .875, .319, .388, .043, .08)
      box(rail, 3.385, 1.157, .288, .594, 1.201, .08)
      box(m.zinc, 3.389, 1.544, .341, .452, .051, .11)
      for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) {
        const x = 4.007 + j * .524, y = 1.177 + i * .405
        box(j === 2 ? m.roof : m.zinc, x, y, .284, .497, .379, .064)
        box(liner, x, y + .049, .315, .369, .047, .028)
        box(flashing, x, y + .092, .328, .395, .044, .084)
      }
      // An opening light over the sorting bench.
      box(m.zinc, 12.334, 2.303, .014, .089, 2.999, .178)
      box(rail, 12.529, 3.071, .02, 4.641, .112, .188)
      continue
    }
    box(m.dark, 4.092, 1.468, .067, 2.274, 2.925, .216)
    box(m.accent, 4.115, 1.562, .164, 1.968, 2.461, .097)
    box(m.zinc, 3.335, 1.131, .237, .069, .564, .137)
    box(liner, 4.113, 2.357, .212, 1.746, .693, .091)
    for (let i = 0; i < 5; i++) box(m.roof, 4.122, 2.106 + i * .124, .265, 1.679, .068, .115)
    const x = variant === 0 ? 7.774 : 9.614
    // Wall brackets leave the sweeping channel free under the bench.
    for (const a of [x - 1.077, x + 1.077]) {
      box(liner, a, .392, .24, .128, .107, .588)
      t.beam(m.roof, here(a,.158,-.033), here(a,.397,.474), .101, .067)
      box(m.zinc, a, .704, .083, .121, .517, .247)
    }
    if (ice) {
      box(m.roof, x, .325, .137, 2.778, .35, .343)
      for (const y of [.238,.312]) box(liner, x, y, .316, 2.592, .048, .056)
    }
    for (let j = 0; j < 3; j++)
      box(dry ? m.field : cedar, x, .478, .155 + j * .156, 3.027, .094, .143)
    box(m.fill, x, .873, .17, 3.083, .284, .113)
  }
}
