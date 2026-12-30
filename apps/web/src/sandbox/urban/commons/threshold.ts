import { finishedWorks } from '../../citykit/surface'
import { courtyardDining } from '../../citykit/merchants/diningSides'
import { outline, compensate } from '../../citykit/finishing/outline'
import { furniture } from '../../citykit/finishing/furniture'
import { markets } from '../../citykit/finishing/markets'
import { type V } from '../../vessel/geometry'
import { caseProfile, type Case } from '../promenade/cases'
import { type Wall, bronze, oak, warm, milk, zinc, seal, level, down, signs } from './district'
import { label, legend } from '../../port/legends'
import { tile } from '../../port/kit'

// Components are measured at their working height. Seats, card readers
// and the tables on the accessible side are independent of facade width.
const sizes = {
  bench: [2.148, 0.744, 0.724],
  shelf: [1.584, 1.513, 0.625],
  counter: [1.794, 1.474, 0.768],
  machine: [0.889, 1.857, 0.793],
  'first-aid': [0.688, 1.978, 0.688],
  'mail-slot': [0.847, 1.405, 0.64],
  queue: [0.744, 1.682, 0.66],
  railboard: [1.138, 1.771, 0.706],
  locator: [1.436, 1.026, 0.837],
} satisfies Partial<Record<Case | 'bench' | 'shelf' | 'counter' | 'machine', V>>
type Item = keyof typeof sizes
type Front = [service: Item, companion?: Item]

// Follow the lease first. The mill's workshop, restaurant and home all
// share a block, but visitors need different things outside each one.
function service(e: Wall): Front {
  const { name, shop, civic, long, sun } = e.b
  if (/CLINIC|TRAUMA|REHAB|PHARMACY|CARE/.test(name)) return ['first-aid', 'queue']
  if (/FERRIES|FERRY CLUB|DISPATCH/.test(name)) return ['railboard', 'locator']
  if (/THEATRE|RECITAL|MUSIC HALL|COUNCIL|REGISTRY|CADENZA/.test(name)) return ['queue', 'locator']
  if (/MARKET|PANTRY|BREAD|BAKEHOUSE/.test(name)) return ['shelf', 'counter']
  if (/KITCHEN|CAFE|COFFEE|CIDER|DINING|SUPPER|CANTEEN|MESS|TEA ROOM/.test(name))
    return ['counter', 'bench']
  if (/BOOK|LIBRARY|READING|EDITIONS|BINDERY|SCRIBE|PRESS|LINEN|CLOTH|SAMPLES/.test(name))
    return ['shelf', 'bench']
  if (/LAB|REPAIR|WORKS|WORKSHOP|PROPULSION|RIGGING|TEST HALL/.test(name)) return ['machine']
  if (/PARCELS|PORTER/.test(name)) return ['mail-slot', 'queue']
  if (/BATH|SCHOOL|CRECHE/.test(name)) return ['bench', 'first-aid']
  if (sun) return ['bench']
  if (civic) return ['locator', 'bench']
  if (shop) return ['counter']
  return long ? ['mail-slot', 'bench'] : ['mail-slot']
}

function fit(e: Wall, item: Item, x: number, sill: number, back: number) {
  const {
    d: { g, p, ice, dry, t, fine, box, flat, signal, iron },
  } = e
  const [w, h, depth] = sizes[item]
  const z = back + 0.652 + depth * 0.5
  if (!fine) {
    // At the approach distance, show the occupied side of the door
    // without assembling the detailed hardware.
    if (item === 'bench') {
      box(dry ? bronze : oak, x, sill + 0.386, z, w * 0.96, 0.19, depth * 0.818)
      flat(iron, x, sill + 0.154, z + 0.129, w * 0.734, 0.295)
      return
    }
    const front = z + depth * 0.418
    box(iron, x, sill + h * 0.457, z, w * 0.814, h * 0.92, depth * 0.82)
    flat(item === 'first-aid' ? milk : signal, x, sill + h * 0.69, front, w * 0.509, h * 0.089)
    return
  }
  const theme = ice ? 'ice' : dry ? 'badlands' : 'alpine'
  const a = outline(finishedWorks(g, theme, 'street-' + item), theme, p)
  const rounds = t.rounds.length,
    start = t.pos.length
  // Only normalize CityKit outline assets here. The exact shop wall and
  // all threshold hardware remain in the wall's metric coordinate frame.
  compensate(a, [0, 0, 0], [w, h, depth], () => {
    if (item === 'bench' || item === 'machine' || item === 'counter') furniture(a, item)
    else if (item === 'shelf') markets(a, item)
    else caseProfile(g, theme, item)
  })
  // The first-aid beacon has a circular column (equal X and Z).
  for (let i = rounds; i < t.rounds.length; i++) {
    const ring = t.rounds[i]
    ring.at = [x + ring.at[0] * w, sill + ring.at[1] * h, z + ring.at[2] * depth]
    ring.radius *= w
  }
  // Keep the adjacent elevation survey and its frames in their own
  // coordinates. Translate only the appended furniture vertices.
  for (let j = start; j < t.pos.length; j += 3) {
    t.pos[j] += x
    t.pos[j + 1] += sill
    t.pos[j + 2] += z
  }
}

// Resolve actual clear runs between the posts in each flank. A narrow
// bay can omit its companion rather than squeezing or clipping furniture.
export function frontage(
  e: Wall,
  back: number,
  sill: number,
  width: number,
  q: number,
  posts: number[],
) {
  if(courtyardDining(e,back,sill,width,q,posts))return
  const [main, other] = service(e)
  for (const side of signs) {
    const item = side === e.hand ? main : other
    if (!item) continue
    const need = sizes[item][0]
    const edges = posts
      .map((x) => side * (x - q))
      .filter((x) => x > 0)
      .sort((a, b) => a - b)
    let from = 3.267
    for (const u of [...edges, width * 0.5]) {
      const available = u - 0.274 - from
      if (available >= need + 0.14) {
        const centre = from + available * 0.5
        fit(e, item, q + side * centre, sill, back)
        break
      }
      from = u + 0.274
    }
  }
}

// An inset rain tray has a flush edge and a sloping nosing under the
// leaves. The lower sill doesn't itself become a step in front of the door.
export function threshold(e: Wall, sill: number, x: number, w: number, gate: number, h: number) {
  const {
    d: { g, t, ice, dry, p, box, signal },
  } = e
  const deep = gate + 0.184,
    front = -0.152
  const width = w * 0.814
  const metal = ice ? zinc : bronze
  const y = sill + 0.019
  const toe = sill + 0.035
  t.face(
    [
      [x - width, y, deep],
      [x + width, y, deep],
      [x + width, toe, gate + 0.077],
      [x - width, toe, gate + 0.077],
    ],
    metal,
    [0, 1, 1],
  )
  g.sheet(
    ice ? tile.grating : tile.checker,
    ice ? 0x90999a : dry ? 0x836f59 : 0x687573,
    level(x - width, x + width, y, deep, front),
    [0, 1, 0],
  )
  for (const side of signs) {
    const u = x + side * (width + 0.048)
    box(metal, u, sill + 0.017, (deep + front) * 0.5, 0.105, 0.042, front - deep + 0.01)
    box(ice ? warm : signal, u, sill + 0.037, front - 0.192, 0.061, 0.016, 0.267)
  }
  box(seal, x, sill + 0.012, front, width * 2 + 0.162, 0.031, 0.094)
  // Intake at the inner edge of the mat. Ice uses two close heating bars,
  // while the dry port catches grit in a wider lower grate.
  const z = deep + 0.13
  box(p.dark, x, sill + 0.013, z, width * 1.92, 0.026, 0.203)
  for (const s of signs) box(metal, x, sill + 0.026, z + s * 0.064, width * 1.92, 0.012, 0.027)
  if (dry) {
    for (let i = -5; i <= 5; i++)
      box(bronze, x + i * width * 0.167, sill + 0.027, z, 0.032, 0.013, 0.121)
  }
  // A weather hood contains the motion detector and the paired interlocks.
  const v = gate + 0.123
  box(p.dark, x, h - 0.143, v, 0.725, 0.183, 0.229, 0.017)
  box(p.glass, x, h - 0.148, v + 0.113, 0.351, 0.099, 0.027)
  for (const k of signs) box(signal, x + k * 0.254, h - 0.146, v + 0.114, 0.051, 0.038, 0.025)
  if (ice) legend(t, label.interlock, [x, h - 0.141, v + 0.131], 0.309, 0.075, 0.189)
}

// Recessed downlights with a folded edge and a coffer behind the fascia.
// The joints support the shade from the wall instead of hanging from glass.
export function shade(e: Wall, x: number, w: number, h: number, z: number) {
  const {
    d: { t, p, ice, dry, box, trellis, iron, accent },
  } = e
  const lip = -0.451
  const span = w - 0.384
  const start = z + 0.713
  const end = lip - 0.149
  const depth = end - start
  const finish = ice ? p.rib : dry ? bronze : oak
  const c = h - 0.017
  for (const side of signs) {
    const u = x + side * (span * 0.5 - 0.026)
    box(iron, u, c, (start + end) * 0.5, 0.133, 0.123, depth + 0.071)
    box(finish, u, c - 0.063, (start + end) * 0.5, 0.083, 0.031, depth + 0.033)
  }
  if (ice) {
    // Heated vestibule air curtain with two discharge slots.
    box(p.frame, x, c - 0.038, end - 0.187, span - 0.32, 0.152, 0.431)
    for (const k of signs)
      t.face(
        level(
          x - span * 0.435,
          x + span * 0.435,
          c - 0.119,
          end - 0.188 + k * 0.11 - 0.042,
          end - 0.188 + k * 0.11 + 0.042,
        ),
        seal,
        down,
      )
    return
  }
  const n = dry ? 5 : 3
  for (let i = 0; i < n; i++) {
    const v = start + ((i + 0.5) * depth) / n
    if (dry)
      t.beam(i === 0 ? accent : trellis, [x - span * 0.5, c, v], [x + span * 0.5, c, v], 0.157, 0.104)
    else box(finish, x, c - 0.029, v, span, 0.114, 0.188)
  }
}
