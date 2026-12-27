import { type Yard, sides, ink, zinc, bronze, rib } from '../../urban/admiralty/works'
import { type Coating, type V, sub, cross } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { slab, weld, cast, identity, lamp, screw } from './armour'

const jade = metal.enamel(0x37564f)
const clay = metal.enamel(0x824d39)
const frost = metal.ceramic(0xbac3c4)
const seal = metal.elastic(0x282829)
const copper = metal.turned(0x9c5d35)
const receiver = metal.optic(0x9ecfd7)
type Course = [out: number, depth: number, stock: Coating]

// A press-brake section swept over an open threshold. Each station is a
// full 45-degree offset, including the steel channel on the inside. The
// frame ends on the landing, with no cross piece in the floor plane.
function collar(d: Yard, x: number, z: number, u: number, h: number, corner: number, rows: Course[]) {
  const rim = ([b, depth]: Course): V[] => {
    const a = x - u - b, c = x + u + b, top = h + b
    const cut = corner + (2 - Math.SQRT2) * b, q = z + depth
    return [[a, 0, q], [a, top - cut, q], [a + cut, top, q],
      [c - cut, top, q], [c, top - cut, q], [c, 0, q]]
  }
  let p = rim(rows[0])
  for (let i = 1; i <= rows.length; i++) {
    const row = rows[i % rows.length], r = rim(row)
    for (let j = 0; j < 5; j++) {
      const a = p[j], b = p[j + 1], c = r[j + 1], e = r[j]
      d.t.face([a, b, c, e], row[2], cross(sub(e, a), sub(b, a)))
    }
    p = r
  }
}

// Range has a suspended drive outboard of the rain glass. A continuous
// bronze edge feeds the downstands. The collector breaks over each pair
// of doors, exposing the individual runners and the hanging leaf stops.
function rain(d: Yard, x: number, z: number, pitch: number, h: number, mode: number) {
  const { box, mid, fine } = d
  const w = pitch - .128
  collar(d, x, z, 1.68, h, .194, [
    [.243, .369, jade], [.243, .927, d.lip], [.188, .982, bronze],
    [.038, .982, jade], [0, .944, zinc], [0, .369, d.alum],
  ])
  box(jade, x, h + .472, z + .731, w, .468, .664)
  box(bronze, x, h + .341, z + 1.073, w - .051, .082, .088)
  if (!mid) return
  const count = mode === 0 ? 3 : mode === 1 ? 5 : 4
  for (let j = 0; j < count; j++) {
    const a = x + w * ((j + .5) / count - .5)
    box(j === 0 && mode === 2 ? d.lip : d.alum, a, h + .537, z + 1.049,
      w / count - .053, .221, .089)
  }
  for (const s of sides) {
    const u = x + s * (pitch * .5 - .343)
    box(d.alum, u, 1.931, z + .65, .382, 3.862, .543)
    box(jade, u, 1.811, z + .924, .223, 3.371, .092)
    box(bronze, u - s * .055, 1.826, z + .977, .047, 3.176, .038)
    box(cast, u, .244, z + .835, .481, .488, .614)
    if (fine) {
      box(zinc, u, .402, z + 1.137, .329, .054, .039)
      for (const v of [.764, 2.781]) box(d.lip, u, v, z + .981, .305, .077, .079)
    }
  }
}

// Frost's door has a thick insulated collar and a second, much smaller
// reveal into the heated pressure seal. Its two heater bars are protected
// by the bearing plates rather than placed across the line of sight.
function polar(d: Yard, x: number, z: number, pitch: number, h: number) {
  const { box, mid, fine, feature } = d
  const rows: Course[] = [
    [.711, .282, cast], [.711, .901, d.service], [.576, 1.036, d.lip],
    [.287, 1.036, frost], [.239, .988, zinc], [.239, .917, seal],
    [.119, .917, d.service], [0, .798, d.alum], [0, .282, d.lip],
  ]
  collar(d, x, z, 1.71, h, .509, mid ? rows : [rows[0], rows[1], rows[2], [0, 1.036, frost], rows[8]])
  box(feature, x, h + .438, z + 1.041, 1.813, .147, .067)
  if (!mid) return
  for (const s of sides) {
    const u = x + s * 2.187
    box(d.hull, u, .409, z + .978, .444, .818, .283)
    box(d.service, u, .637, z + 1.106, .339, .114, .087)
    box(cast, u, 2.619, z + 1.044, .14, 1.184, .053)
    box(lamp, u, 2.619, z + 1.069, .072, 1.051, .032)
    const q = x + s * (pitch / 2 - .191)
    box(d.hull, q, 2.372, z + .553, .223, 4.744, .259)
    if (fine) {
      for (const y of [.932, 1.811, 3.317]) screw(d, u, y, z + 1.036, .041)
      for (let j = 0; j < 3; j++) box(feature, q, 3.201 + j * .128, z + .68, .155, .061, .047)
    }
  }
}

// Copper: the replaceable sand curtain is fed from a split plenum.
// The tall outboard lines are the dusty return. Two polished leading
// edges take abrasion before the catch trays or the sliding glass do.
function blast(d: Yard, x: number, z: number, pitch: number, h: number, mode: number) {
  const { box, mid, fine, feature, t } = d
  collar(d, x, z, 1.674, h, .319, [
    [.403, .304, cast], [.403, .857, clay], [.32, .94, copper],
    [.091, .94, d.service], [0, .849, d.lip], [0, .304, ink],
  ])
  slab(d, [x, h + .516, pitch - .107, .681, .188], z + .366, z + 1.112, clay, mid ? .063 : 0, d.lip)
  box(ink, x, h + .496, z + 1.121, pitch - .952, .321, .081)
  box(feature, x, h + .627, z + 1.159, pitch - 1.084, .063, .056)
  if (!mid) return
  for (const s of sides) {
    const a = x + s * (pitch * .5 - .462)
    box(rib, a, 1.978, z + .533, .412, 3.956, .253)
    const n = fine ? 10 : 6
    t.pipe(copper, [a, .338, z + .779], [a, h + .214, z + .779], .156, n)
    for (const y of [.531, h - .34]) box(d.lip, a, y, z + .771, .397, .166, .432)
    box(clay, a, .23, z + .648, .561, .46, .818)
    if (fine) {
      for (const y of [1.097, 2.753]) box(cast, a, y, z + .809, .346, .079, .397)
      box(feature, a, .341, z + 1.056, .321, .069, .063)
    }
  }
  if (fine) {
    for (const y of [.423, .513])
      box(weld, x, h + y, z + 1.168, pitch - 1.131, .037, .075)
    const n = mode === 1 ? 5 : 3
    for (let j = 0; j < n; j++)
      box(d.spine, x + (j - (n - 1) * .5) * .768, h + .47, z + 1.181, .048, .257, .08)
  }
}

export function portal(d: Yard, x: number, z: number, pitch: number, mode: number, i: number) {
  const { box, ice, dry, mid, fine, service, light } = d
  const h = mode === 0 ? 3.674 : mode === 1 ? i === 0 ? 4.054 : 3.712 : 3.526
  const depth = z + .21
  const open = 1.746
  const pocket = pitch * .5 - open
  const top = 5.347, soffit = h - .024
  box(dry ? d.spine : service, x, (soffit + top) / 2, depth, pitch - .011, top - soffit, .663)
  for (const s of sides)
    box(ice ? d.hull : d.p.frame, x + s * (open + pocket / 2), h / 2, z + .173,
      pocket - .016, h, .727)

  if (ice) polar(d, x, z, pitch, h)
  else if (dry) blast(d, x, z, pitch, h, mode)
  else rain(d, x, z, pitch, h, mode)
  box(ink, x, h + .066, z + .862, 2.67, .214, .341)
  box(i === 0 ? d.fire : light, x, h + .051, z + 1.032, mode === 2 ? 1.612 : 2.413, .076, .043)
  if (!mid) return

  // The trolley for an accessible central lane has a longer stroke.
  // All three sets of door leaves are shown parked in their pockets.
  const stop = i === 0 ? 1.547 : mode === 2 ? 1.289 : 1.408
  const clear = h - (ice ? .367 : .212)
  for (const s of sides) {
    const u = x + s * (stop + .22), a = x + s * stop
    box(d.sheen, u, clear * .5 + .019, z + .172, .44, clear, .13)
    box(zinc, a, clear * .5 + .028, z + .239, .099, clear, .194)
    box(service, u, .266, z + .244, .454, .421, .071)
    box(identity, u, 1.237, z + .243, .45, .055, .031)
    const face = x + s * (ice ? 1.932 : 1.851)
    box(ink, face, 1.471, z + .947, .25, .492, .217)
    box(light, face, 1.559, z + 1.058, .131, .111, .032)
    if (!fine) continue
    box(zinc, u, .112, z + .284, .429, .077, .033)
    box(seal, a - s * .046, clear * .5 + .037, z + .212, .053, clear - .074, .127)
    for (let j = 0; j < 3; j++)
      box(weld, face, 1.337 + .038 * j, z + 1.053, .118, .012, .038)
  }
  // Ceiling-slot air curtain and the recessed motor lintel above.
  box(weld, x, h - .039, z + .313, 3.277, .138, .506)
  box(lamp, x, h - .104, z + .377, 2.946, .046, .21)
  if (fine) {
    box(cast, x, 5.016, z + .55, pitch - .442, .238, .093)
    box(d.lip, x, 5.067, z + .598, pitch - .501, .041, .054)
    for (const s of sides) box(i === 0 ? light : d.alum,
      x + s * (pitch * .5 - .829), 4.993, z + .602, .479, .055, .038)
  }
}

// Retain the surveyed turnstile shoe and the full three-metre aisle.
// Clear routes out, paired ticket readers in, rail-guided transfer bays.
export function laneGuide(d: Yard, x: number, z: number, mode: number) {
  const { box, light, t } = d
  for (const s of sides) {
    const u = x + s * 1.771
    box(cast, u, .098, z + 3.144, .296, .196, 1.933)
    if (mode === 1) {
      box(d.p.frame, u, .659, z + 3.112, .279, 1.082, 1.902)
      box(d.hull, u, 1.214, z + 3.103, .321, .271, 2.049, .061)
      box(ink, u, 1.348, z + 3.731, .246, .043, .561)
      box(receiver, u, 1.373, z + 3.818, .152, .037, .182)
      box(zinc, u, .822, z + 4.068, .169, .411, .055)
      box(light, u, .927, z + 4.091, .117, .111, .031)
    } else if (mode === 0) {
      for (const q of [-.712, .712]) {
        box(d.service, u, .674, z + 3.111 + q, .178, 1.113, .249)
        box(d.lip, u, .313, z + 3.11 + q, .234, .353, .337)
      }
      box(d.sheen, u, .705, z + 3.111, .071, .861, 1.341)
      box(d.alum, u, 1.245, z + 3.121, .227, .157, 1.941, .042)
      box(light, u, 1.24, z + 4.087, .128, .052, .041)
    } else {
      box(d.hull, u, .714, z + 3.843, .308, 1.171, .537, .063)
      box(d.lip, u, .573, z + 2.321, .237, .924, .264)
      for (const y of [.517, .975])
        t.pipe(zinc, [u, y, z + 2.384], [u, y, z + 3.631], .057, 8)
      box(ink, u, 1.295, z + 3.843, .244, .077, .402)
      box(light, u, 1.333, z + 3.834, .181, .028, .164)
      box(light, u, 1.055, z + 4.106, .182, .073, .043)
    }
    box(d.dim, u, .106, z + 4.112, .163, .062, .031)
  }
}
