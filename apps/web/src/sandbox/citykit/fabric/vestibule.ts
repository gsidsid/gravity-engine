import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Yard, front, sides, ink, rib, zinc } from '../../urban/admiralty/works'
import { cast, weld, pad, lamp, slab, identity } from './armour'
import { portal, laneGuide } from './vestibuleFrame'

const felt = metal.elastic(0x302e30)
const terrazzo = metal.grit(0x868680)
const shell = metal.ceramic(0xc5bcab)
const caseRed = metal.enamel(0x81463e)
const task = metal.optic(0xffe4bd)

// The face of the lettering stays 33 mm proud of its existing mount.
export function signTray(d: Yard, x: number, z: number, width: number) {
  const cut = d.ice ? .545 : d.dry ? .319 : .174
  slab(d, [x, 7.337, width - .661, 3.321, cut + .043], z + .282, z + .574, d.lip, .073, d.service)
  slab(d, [x, 7.337, width - .866, 3.112, cut], z + .519, z + .777, ink, .048, weld)
  d.box(d.light, x, 5.722, z + .662, width - 1.37, .211, .446)
}

// Inboard sliding leaves behind the weather doors. The surveyed room
// sheet is at the far end of a real, lit recess. The rear of the housing
// stays in front of the last ground-level return of the main curtain wall.
function innerWall(d: Yard, x: number, rear: number, pitch: number, mode: number) {
  const { box, g, mid, fine } = d
  const half = 1.5 * pitch - .044
  const w = 2 * half
  const tint = d.ice ? 0x7d746e : d.dry ? 0x64777b : 0x6b8584
  const q = rear + .093
  g.sheet(tile.glazing, tint, [
    [x - half, 4.181, q], [x + half, 4.181, q],
    [x + half, .152, q], [x - half, .152, q],
  ], front)
  box(d.lip, x, .143, rear + .082, w + .169, .221, .254)
  box(d.service, x, 4.368, rear + .089, w + .112, .516, .311)
  box(d.alum, x, 3.732, rear + .117, w + .137, .389, .274)
  box(lamp, x, 3.597, rear + .253, w - .291, .079, .048)
  if (!mid) return
  for (const i of [-1, 0, 1]) {
    const a = x + i * pitch
    // The permanent centre seal and crash rails give the inner set of
    // doors a readable thickness in parallax, even in an unlit bay.
    box(d.lip, a, 1.891, rear + .129, .096, 3.358, .096)
    for (const s of sides) {
      const u = a + s * 1.721
      box(weld, u, 1.93, rear + .106, .139, 3.414, .219)
      box(identity, a + s * .847, 1.257, rear + .116, 1.527, .072, .079)
      if (fine) {
        box(d.service, u, 1.172, rear + .219, .176, .374, .057)
        box(d.light, u, 1.218, rear + .246, .082, .085, .029)
        box(rib, a + s * .838, .301, rear + .097, 1.603, .156, .058)
      }
    }
    if (mode === 2 || i === 0) {
      box(cast, a, 3.714, rear + .26, 1.918, .277, .071)
      box(d.light, a, 3.73, rear + .294, 1.517, .068, .042)
    }
  }
}

// Between the lanes: a return belt, a document desk or an illuminated
// interchange map. These fixed services stand well clear of the opening
// and stop short of the pocket into which each outer leaf retracts.
function island(d: Yard, x: number, z: number, mode: number, s: number) {
  const { box, fine, service, alum, lip, feature, light } = d
  if (mode === 0) {
    // Luggage collected from a short, low transfer belt.
    box(cast, x, .346, z, 1.122, .638, 2.281)
    box(felt, x, .698, z, 1.221, .142, 2.404)
    for (const hand of sides)
      box(lip, x + hand * .584, .731, z, .114, .187, 2.497)
    for (let i = 0; i < (s < 0 ? 2 : 1); i++) {
      const b = z + .49 - i * .941
      const h = i === 1 ? .484 : s < 0 ? .843 : .646
      pad(d, x, b, .747, .612, .764, .764 + h, i ? .112 : .077,
        i ? service : s < 0 ? caseRed : d.spine, fine ? .031 : 0)
      if (!fine) continue
      box(identity, x + .153, .721 + h * .762, b + .307, .153, .248, .022)
      for (const hand of sides) {
        box(ink, x + hand * .268, .768 + h / 2, b, .042, h + .013, .629)
        box(zinc, x + hand * .119, .778 + h, b, .042, .121, .049)
      }
      box(felt, x, .842 + h, b, .283, .055, .063)
    }
    return
  }
  if (mode === 1) {
    box(rib, x, .52, z, 1.212, .984, 1.911)
    box(alum, x, 1.031, z, 1.357, .153, 2.046)
    box(feature, x, .914, z + .951, 1.142, .078, .066)
    box(lip, x, 1.301, z + .353, .194, .438, .213)
    slab(d, [x, 1.583, .91, .53, .048], z + .258, z + .458, ink, .026, lip)
    box(d.sheen, x, 1.589, z + .462, .813, .428, .021)
    if (!fine) return
    box(light, x, 1.707, z + .476, .518, .044, .018)
    for (let i = 0; i < 3; i++)
      box(i === 1 ? lamp : d.dim, x - .109 + .033 * i, 1.601 - .068 * i,
        z + .477, .384 + .066 * i, .021, .016)
    box(service, x, 1.203, z - .372, .685, .209, .428, .048)
    return
  }
  // A tall double-sided concourse diagram behind the transfer screens.
  box(lip, x, 1.294, z, .41, 2.527, .507)
  box(cast, x, 1.929, z + .163, 1.128, 1.922, .473)
  box(service, x, 1.924, z + .386, 1.018, 1.793, .108)
  box(light, x, 2.653, z + .445, .767, .113, .047)
  for (const hand of sides) {
    const a = x + hand * .24
    box(hand > 0 ? d.fire : d.dim, a, 1.775, z + .449, .036, 1.181, .039)
    if (fine) for (let i = 0; i < 4; i++) {
      const y = 1.342 + i * .29
      box(identity, a, y, z + .466, .091, .092, .022)
      box(i === 2 ? light : d.alum, a - hand * .144, y, z + .438, .163, .043, .031)
    }
  }
}

function floor(d: Yard, x: number, z: number, rear: number, pitch: number) {
  const { box, mid, fine } = d
  // The sill rises only 38 mm above the apron. The two rails are out
  // of the wheel paths and nowhere taller than the floor of the old lock.
  box(terrazzo, x, .017, (z + rear + .422) / 2, 3 * pitch - .072, .034, z - rear + .568)
  for (const i of [-1, 0, 1]) {
    const a = x + i * pitch
    box(weld, a, .019, z + 1.062, 3.512, .038, 1.552)
    if (!mid) continue
    box(ink, a, .038, z + 1.149, 3.287, .021, .845)
    for (const hand of sides) {
      const u = a + hand * 1.422
      box(d.service, u, .036, (z + rear + .597) / 2, .147, .018, z - rear - .089)
      box(d.dim, u, .048, z - .708, .066, .012, .81)
      if (fine) box(d.lip, u, .04, z + .55, .071, .017, .132)
    }
    if (fine) for (let k = -4; k <= 4; k++)
      box(k === 2 ? zinc : d.lip, a, .049, z + 1.148 + .091 * k, 3.201, .012, .041)
  }
}

export function vestibule(d: Yard, x: number, z: number, width: number, mode: number) {
  const { g, box, mid, fine, lip } = d
  const pitch = 5.566 * (mode === 1 ? 1.17 : 1)
  const rear = z - (mode === 1 ? 5.96 : 4.38)
  // Retain the bearing at z=129. Two side walls and an overhead member
  // replace the front of the old solid, leaving a shared passenger hall.
  box(lip, x, 5.41, (rear + 129) / 2, width, 10.82, rear - 129)
  box(d.p.frame, x, 8.012, (z + rear + .361) / 2, width - .37, 5.836, z - rear + .514)
  const rim = width * .5 - pitch * 1.5 + .078
  for (const s of sides) {
    const u = x + s * (width - rim) / 2
    box(lip, u, 5.41, (rear + z) * .5, rim, 10.82, z - rear)
    box(d.p.frame, u, 2.956, z + .174, rim - .083, 5.912, .507)
    if (mid) {
      const q = x + s * (1.5 * pitch - .091)
      box(d.service, q, 2.38, (z + rear) * .5, .131, 4.681, z - rear + .511)
      box(d.fire, q - s * .061, 3.757, (z + rear) * .5, .044, .082, z - rear - .471)
      island(d, x + s * pitch / 2, z - (mode === 1 ? 2.961 : 2.053), mode, s)
    }
  }
  innerWall(d, x, rear, pitch, mode)
  g.heatedFloor(() => floor(d, x, z, rear, pitch))
  box(shell, x, 4.837, (rear + z - .199) / 2, 3 * pitch - .101, .747, z - rear + .027)
  for (const i of [-1, 0, 1]) {
    const a = x + pitch * i
    const depth = z - rear
    const v = rear + depth * .47
    const warm = d.ice || (i === 0 && !d.dry) || mode === 0
    const lit = warm ? task : d.light
    box(lit, a, 4.424, v, 3.651, .144, depth * .552)
    if (mid) {
      box(weld, a, 4.467, v, 3.849, .102, depth * .612)
      g.lamp([a, 4.294, v], lit[0], 2.11, -.62)
      if (fine) for (const q of sides)
        box(rib, a, 4.361, v + q * depth * .122, 3.737, .066, .089)
    }
    portal(d, a, z, pitch, mode, i)
    if (fine) laneGuide(d, a, z, mode)
  }
}
