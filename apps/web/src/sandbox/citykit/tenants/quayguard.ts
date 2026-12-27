import { type Axes, type Coating, type V, Y, cross, tau } from '../../vessel/geometry'
import { metal, formedTube } from '../../port/metalwork'
import { type Yard, sides, ink, rib, zinc, bronze } from '../../urban/admiralty/works'
import { inscription } from '../../urban/estates/front'
import apron from '../../urban/admiralty/apron/clearance.json' with { type: 'json' }

const lamp = metal.optic(0xff982c)
const oxide = metal.enamel(0x8e392a)
const ochre = metal.amber(0xbd7f2e)
const rope = metal.cord(0x98774a)
const hose = metal.cord(0x632d24)
const white = metal.ceramic(0xd2ceba)

// Local +Z faces the working side of the apron. The side walk has only
// 658.5 mm between its slot drain and the steel edge of the plate.
function frame(d: Yard, row: number) {
  const [x, z, u, v] = apron[row]
  const side = v > u
  const n: V = side ? [-Math.sign(x), 0, 0] : [0, 0, -1]
  const a = cross(Y, n)
  const basis: Axes = [a, Y, n]
  const at = (r: number, y: number, s: number): V => [x + r*a[0] + s*n[0], y, z + r*a[2] + s*n[2]]
  const block = (m: Coating, r: number, y: number, s: number, l: number, h: number, w: number, cut = 0) => {
    const p = at(r, y, s)
    if (h === 2*y) {
      // Use the common apron as the underside of every welded foot.
      d.box(m, p[0], y, p[2], side ? w : l, h, side ? l : w)
    } else if (cut) {
      d.t.loft(m, [[-l/2, h/2, w/2, cut], [l/2, h/2, w/2, cut]], p, basis)
    } else d.t.box(m, p, [l, h, w], 0, basis)
  }
  return { ...d, at, block, span: Math.max(u, v), side, n, a }
}
type Frame = ReturnType<typeof frame>

// Six bays between expansion collars. The outboard toe plate stops loose
// tools, the inboard rubbing strip takes trolley impacts. Leave a scupper
// below the toe plate. The handrail is continuous at every viewing range.
function fence(f: Frame) {
  const { block, at, side, span, ice, dry, lip, spine, alum, mid, fine, t } = f
  const half = span - .06
  const bays = side ? 96 : 30
  const post = half - .224
  block(ice ? alum : zinc, 0, 1.243, .007, 2*half, .118, .172, .023)
  block(dry ? ochre : lip, 0, .667, .082, 2*post, dry ? .162 : .099, .084, .016)
  block(spine, 0, ice ? .214 : .123, -.097, 2*post, ice ? .359 : .186, .077, .014)
  if (ice) {
    // Heated return beneath the grip and a stand-off drift guard.
    block(ink, 0, 1.144, -.082, 2*post, .089, .069, .013)
    block(lip, 0, .377, -.068, 2*post-.074, .071, .18, .013)
  } else if (!dry) {
    block(ochre, 0, .21, -.117, 2*post-.053, .042, .073, .009)
  }
  if (fine) block(rib, 0, .662, .128, 2*post-.117, .042, .029, .006)

  for (let i = 0; i <= bays; i += mid ? 1 : 2) {
    const r = post*(2*i/bays - 1)
    const key = i % 6 === 0
    const end = i === 0 || i === bays
    const width = key ? .187 : .106
    const shoe = mid && (fine || key || i%2 === 0)
    if (shoe) block(rib, r, .048, 0, key ? .386 : .258, .096, key ? .438 : .325)
    const h = shoe ? .081 : 0
    block(key ? spine : lip, r, (1.209+h)/2, 0, width, 1.209-h, key ? .175 : .145)
    if (fine && (key || i%2 === 0)) {
      // Web welded to the inboard half of a slotted plinth. Its cut
      // face terminates before the rubbing strip and the deck fasteners.
      const reach = key ? .194 : .153
      const rise = reach + .03
      t.beam(zinc, at(r, .096, reach-.019), at(r, rise, .047), .043, .041)
      for (const s of sides) block(zinc, r+s*width*.62, .106, reach-.044, .048, .038, .045)
    }
    if (!key) continue
    if (mid) {
      block(rib, r, .67, .065, .246, .191, .151, .014)
      block(dry ? alum : ochre, r, .67, .148, .214, .116, .043)
      if (fine) {
        for (const s of sides) {
          block(zinc, r+s*.072, .67, .175, .031, .031, .023)
          if (!end || r*s < 0) t.beam(spine, at(r+s*.042, .795, -.026), at(r+s*.467, 1.22, -.026), .064, .062)
        }
      }
    }
    if (!(end || i % 18 === 0)) {
      if (mid) block(ice ? rib : ochre, r, 1.243, .003, .318, .149, .21, .029)
      continue
    }
    // Passive amber marker, deliberately not a runway sequencer.
    block(ink, r, 1.345, 0, .363, .121, .231)
    block(lamp, r, 1.452, 0, .297, .111, .187, mid ? .018 : 0)
    if (mid) block(spine, r, 1.529, 0, .322, .062, .209, .014)
  }
}

// A radial flange, four turns of laid hose and its brass tail retained
// below the drum. Only circular machined parts share smooth normals.
function reel(f: Frame, r: number, life: boolean) {
  const { t, mid, fine, at, block, a, n, spine, lip } = f
  const c = at(r, 1.39, 0)
  const basis: Axes = [n, a, Y]
  const count = fine ? 32 : mid ? 18 : 12
  const jacket = life ? rope : hose
  block(rib, r, 1.39, -.284, .599, .882, .67, mid ? .11 : 0)
  t.turn(spine, c, [[-.231, 0], [-.231, .732], [-.118, .732], [-.118, 0]], count, basis)
  t.turn(jacket, c, [[-.138, .166], [-.138, .65], [.372, .65], [.405, .617], [.405, .164]], count, basis)
  t.turn(lip, c, [[-.211, .189], [.468, .189], [.509, .148], [.509, 0]], count, basis)
  if (!mid) return
  t.turn(zinc, c, [[.339, .635], [.355, .722], [.433, .722], [.468, .687], [.468, .635],
    [.339, .635]], count, basis)
  t.turn(bronze, c, [[.493, .114], [.565, .114], [.581, .097], [.581, 0]], fine ? 10 : 6,
    basis, 0, tau, true)
  const wash = life ? metal.cord(0xc09b60) : metal.cord(0x9b4130)
  if (fine) {
    // Archimedean winding, 108 mm pitch. The feed runs tangent to the
    // drum into the retaining clip on its right cheek.
    const sides = 6, steps = 112
    const start = t.pos.length/3
    for (let i = 0; i <= steps; i++) {
      const phase = 4*tau*i/steps
      const radius = .172 + .432*i/steps
      const u = Math.cos(phase), v = Math.sin(phase)
      for (let j = 0; j < sides; j++) {
        const l = Math.cos(tau*j/sides), k = Math.sin(tau*j/sides)
        const q = radius + .052*l
        const point = at(r+q*u, 1.39+q*v, .428+.052*k)
        const id = t.vertex(point, [a[0]*l*u, l*v, n[2]*k], wash)
        if (!i) continue
        const next = start + sides*i + (j+1)%sides
        t.idx.push(id-sides, next-sides, next, id-sides, next, id)
      }
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const R = .267+.139*i
      t.turn(wash, c, [[.394, R+.065], [.453, R], [.394, R-.065]], count, basis)
    }
  }
  for (const s of sides) {
    t.beam(lip, at(r+s*.107, 1.39, .515), at(r+s*.692, 1.39, .478), .084, .074)
    block(spine, r+s*.673, 1.39, .471, .106, .137, .123, .018)
  }
  block(ink, r+.606, 1.697, .449, .197, .113, .138)
  t.pipe(wash, at(r+.604, 1.354, .428), at(r+.604, 1.924, .428), .052, fine ? 12 : 8)
  t.pipe(bronze, at(r+.604, 1.894, .428), at(r+.604, 2.06, .428), .082, 8)
  t.pipe(ink, at(r+.604, 2.051, .428), at(r+.604, 2.156, .428), .047, 8)
}

// The uphill station carries a retrieval winch and a stowed lifting arm.
// The other site has a plumbed extinguisher manifold and two hose loads.
function davit(f: Frame) {
  const { t, mid, fine, at, block, n, a, lip, spine } = f
  block(spine, .12, 1.961, -.412, .415, 3.277, .438, .055)
  block(ochre, -1.565, 3.566, -.412, 3.968, .313, .467, .063)
  block(rib, -1.61, 3.551, -.177, 3.247, .121, .072)
  t.beam(lip, at(.12, 2.626, -.42), at(-.84, 3.586, -.42), .178, .174, mid ? .024 : 0)
  block(spine, -3.272, 3.37, -.396, .498, .517, .399, .073)
  t.turn(zinc, at(-3.27, 3.29, -.415), [[-.272, 0], [-.272, .19], [.261, .19], [.261, 0]],
    fine ? 20 : 10, [n,a,Y])
  for (const x of [-1.292, -.72]) {
    t.turn(f.alum, at(x, 0, -.137), [[.394, .205], [.48, .28], [1.867, .28],
      [1.985, .169], [1.985, 0]], fine ? 18 : mid ? 10 : 8, [Y,n,a])
    if (mid) for (const y of [.635, 1.622]) block(rib, x, y, -.125, .543, .102, .643, .028)
    block(oxide, x, 2.057, -.137, .233, .196, .231, mid ? .03 : 0)
  }
  if (!mid) return
  for (const r of [-3.351, -3.161]) t.pipe(ink, at(r, 3.267, -.385), at(r, 2.721, -.385), .028, 6)
  block(oxide, -3.257, 2.819, -.385, .375, .238, .221, .036)
  block(ink, .117, 3.573, -.175, .394, .383, .135, .023)
  t.turn(bronze, at(.12, 3.575, -.126), [[0, .121], [.078, .121], [.106, .092], [.106, 0]],
    8, [n,a,Y], 0, tau, true)
  if (fine) formedTube(t, ink, [at(-1.292, 2.12, -.14), at(-1.292, 2.287, -.14),
    at(-.72, 2.287, -.14), at(-.72, 2.12, -.14)], .032, .092, 8)
}

function manifold(f: Frame) {
  const { t, at, block, mid, fine, n, a, ice, dry, lip, spine } = f
  const paint = dry ? ochre : oxide
  const radius = ice ? .213 : .148
  for (const r of [.235, 1.09]) {
    const c = at(r, 0, -.05)
    t.turn(ice ? f.alum : paint, c, [[.31, .242], [.519, .242], [.618, radius], [2.22, radius],
      [2.277, radius-.054], [2.277, 0]], fine ? 20 : mid ? 12 : 8, [Y,n,a])
    block(spine, r, 1.206, -.226, .439, .271, .706, mid ? .04 : 0)
    t.turn(lip, at(r, 1.214, -.036), [[0, .143], [.442, .143], [.442, .198], [.529, .198],
      [.529, 0]], fine ? 18 : 10, [n,a,Y])
    if (!mid) continue
    t.turn(bronze, at(r, 1.214, .474), [[0, .145], [.101, .145], [.156, .091], [.156, 0]],
      fine ? 10 : 6, [n,a,Y], 0, tau, true)
    for (const h of [.728, 1.83]) {
      t.turn(rib, c, [[h-.062, radius-.017], [h-.062, radius+.039], [h+.062, radius+.039],
        [h+.062, radius-.017]], fine ? 16 : 8, [Y,n,a])
    }
    const hand = at(r, 1.935, .393)
    t.pipe(zinc, at(r, 1.935, 0), hand, .043, 8)
    t.turn(paint, hand, [[-.037, .161], [-.037, .226], [.033, .226], [.033, .161],
      [-.037, .161]], fine ? 20 : 12, [n,a,Y])
    for (let i = 0; i < 3; i++) {
      const b = tau*i/3
      const spoke = (R: number) => at(r+R*Math.cos(b), 1.935+R*Math.sin(b), .39)
      t.beam(spine, spoke(.026), spoke(.19), .034, .039)
    }
  }
  t.pipe(zinc, at(.235, 2.17, -.05), at(1.09, 2.17, -.05), .092, fine ? 14 : 8)
  if (mid) block(spine, .66, 2.17, -.297, .236, .249, .514, .036)
}

function locker(f: Frame, fire: boolean) {
  const { g, t, block, at, mid, fine, lip, ice, dry, spine, alum, service } = f
  const color = fire ? oxide : service
  const x = 2.775
  block(ink, x, 1.392, -.121, 2.253, 2.092, .986, .084)
  block(color, x, 1.39, .347, 2.155, 1.933, .164, .029)
  block(spine, x, 1.387, .431, 1.171, 1.2, .108, .021)
  if (fire) {
    // Retained extinguisher and pressure gauge.
    const c = at(x, 0, .617)
    t.turn(oxide, c, [[.407, .172], [.504, .256], [1.47, .256], [1.596, .13], [1.596, 0]],
      fine ? 18 : 10, [Y,f.n,f.a])
    block(rib, x, .474, .601, .608, .128, .596, .048)
    block(zinc, x, 1.62, .627, .187, .179, .18)
    block(ink, x-.061, 1.727, .619, .439, .08, .12)
    if (mid) {
      block(white, x, 1.138, .793, .279, .294, .167, .026)
      block(lip, x, .729, .658, .583, .09, .467, .024)
      t.turn(white, at(x+.101, 1.638, .701), [[-.062, .074], [.068, .074], [.068, 0]],
        12, [f.n,f.a,Y])
      formedTube(t, ink, [at(x-.02, 1.617, .618), at(x-.378, 1.617, .618),
        at(x-.378, .866, .618)], .042, .124, 8)
      block(rib, x-.378, 1.117, .554, .165, .135, .264)
    }
  } else {
    block(white, x, 1.395, .5, .268, .907, .075)
    for (const s of sides) block(white, x+s*.295, 1.395, .5, .322, .268, .075)
  }
  // The emergency strobe has its own circuit and a metal light trap.
  block(spine, x+.451, 3.016, -.516, .276, 1.972, .323, .049)
  block(ink, x+.451, 3.832, -.509, .607, .223, .504, .062)
  block(lamp, x+.451, 4.017, -.509, .442, .223, .416, .037)
  g.lamp(at(x+.451, 4.034, -.292), lamp[0], 1.78, fire ? 1.21 : 1.03)
  if (!mid) return
  block(lip, x+.451, 4.144, -.509, .514, .066, .453, .014)
  for (const s of sides) {
    block(ink, x+s*.843, 1.396, .436, .233, .514, .105, .023)
    block(alum, x+s*.843, 1.389, .497, .117, .342, .067)
    block(zinc, x+s*.843, 1.42, .534, .171, .081, .069, .014)
    for (const y of [.679, 2.074]) block(lip, x+s*.971, y, .439, .221, .096, .079)
  }
  block(ink, x, 2.15, .428, 1.247, .226, .092)
  for (let i = 0; i < 4; i++) block(i === 0 ? f.light : lip, x-.419+i*.283, 2.15, .477, .184, .076, .037)
  if (!fine) return
  const clip = ice ? zinc : dry ? ochre : bronze
  t.pipe(ink, at(x+.45, 2.44, -.707), at(x+.45, 3.764, -.707), .056, 8)
  for (const y of [2.911, 3.412]) block(clip, x+.451, y, -.696, .213, .092, .216)
  for (let i = 0; i < 4; i++) block(rib, x, .588+i*.061, .434, .871, .032, .041)
}

function station(f: Frame, fire: boolean) {
  const { at, t, block, dry, ice, fine, mid, spine, lip, alum, service, hull } = f
  const coat = fire ? oxide : service
  // Separate crash posts take wheel strikes ahead of the plinth.
  for (const s of sides) {
    const r = s*4.713
    block(rib, r, .082, .555, .748, .164, .753)
    block(ochre, r, .733, .555, .378, 1.213, .407, .065)
    block(ink, r, .986, .555, .402, .273, .439, .036)
    block(white, r, 1.186, .555, .396, .111, .424, .021)
    if (mid) block(lip, r, 1.342, .555, .428, .091, .463, .03)
    if (fine) for (const q of sides) for (const j of sides)
      block(zinc, r+q*.286, .181, .555+j*.279, .076, .056, .074)
  }
  block(rib, 0, .114, -.154, 8.155, .228, 1.437)
  block(spine, 0, .311, -.124, 8.367, .225, 1.597, .069)
  block(spine, 0, 1.377, -.678, 8.078, 2.179, .33, .066)
  block(ink, -.986, 1.403, -.512, 5.536, 1.924, .078)
  for (const s of sides) block(coat, s*3.997, 1.371, -.143, .207, 2.199, 1.442, .142)
  block(lip, 0, 2.464, -.108, 8.352, .211, 1.667, .05)
  // Sand labyrinth, heated ice parapet, or valley rain collector.
  if (dry) {
    for (const r of [-2.501, 1.514]) block(ochre, r, 2.592, .593, 3.814, .134, .515, .039)
    if (mid) for (let i = 0; i < 4; i++)
      block(hull, -.467, 2.614, -.754+i*.258, 7.726, .134, .13, .021)
  } else if (ice) {
    block(alum, 0, 2.602, .492, 8.158, .214, .548, .036)
    block(ink, 0, 2.604, .765, 7.937, .093, .065)
    if (mid) for (const s of sides) {
      block(alum, s*3.917, 1.408, .524, .254, 2.163, .498, .088)
      block(ochre, s*3.917, 1.828, .723, .288, .147, .154)
    }
  } else {
    block(service, 0, 2.533, -.846, 8.158, .226, .271, .037)
    if (mid) t.pipe(zinc, at(3.832, .14, -.876), at(3.832, 2.531, -.876), .076, 12)
  }
  reel(f, -2.92, !fire)
  if (fire) {
    reel(f, -1.203, false)
    manifold(f)
  } else davit(f)
  locker(f, fire)
  // A raised identifier faces approaching crews; the working side has a
  // shielded inspection lamp and separate isolator paddles on the doors.
  block(coat, .031, 1.861, -.868, 5.022, .925, .174, .042)
  if (!mid) return
  inscription(f.g, fire ? 'FIRE' : 'RESCUE', at(.031, 1.854, -.984), 4.471, .72, white, true, true)
  block(ink, -1.187, 2.419, .714, 4.877, .157, .172, .031)
  block(f.fire, -1.187, 2.408, .789, 4.706, .071, .076)
  for (const s of sides) {
    const r = s*3.17
    block(lip, r, 1.396, -.841, .921, 1.792, .062)
    for (let k = 0; k < (fine ? 7 : 3); k++)
      block(rib, r, .739+.213*k, -.88, .712, .092, .084, .014)
    if (fine) for (let i = 0; i < 5; i++)
      block(zinc, s*(.432+i*.822), .309, .669, .077, .073, .044)
  }
}

// Rows 23–28 are the same rectangular prisms consumed by gateBoxes.
// Preserve the turn from the 191 m carrier road onto both wing links.
export function quayGuard(d: Yard) {
  for (const row of [23,24,25,26]) fence(frame(d, row))
  station(frame(d, 27), false)
  station(frame(d, 28), true)
}
