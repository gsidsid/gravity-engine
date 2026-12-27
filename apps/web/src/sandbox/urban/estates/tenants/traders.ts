import { bench, flask, parcel, web, upright } from '../../../citykit/market/craft'
import { terminal } from '../../../citykit/market/signs'
import { metal } from '../../../port/metalwork'
import { type V, Z } from '../../../vessel/geometry'
import { sweep } from '../../terminal/profiles'
import { inscription } from '../front'
import {
  type Room,
  sides,
  level,
  down,
  oxide,
  ivory,
  indigo,
  brass,
  wood,
  pewter,
  warm,
  green,
  seal,
} from '../returns'

// A counter inside a larger lease gets its business from that address.
// The pump room supplies drinking water, the post office packs parcels,
// and the map room shares its bindery with the bookseller next door.
const concessions: Record<string, string> = {
  'PUMP ROOM': 'FILTER BAR',
  'THE NEST': 'HERBS',
  'THE CLOCK': 'WATCHES',
  RAMPART: 'STRAPS',
  GLASSHOUSE: 'SEEDS',
  'AIR POST': 'PACKING',
  RESIDENTS: 'COFFEE',
  'THE RIVER': 'RIVER MAPS',
  RIVAGE: 'LINEN',
  'LOCK HOUSE': 'CHARTS',
  PAVILION: 'TEA',
  LYRIC: 'SCORES',
  'CIVIC HALL': 'BOOKS',
  'APPLE YARD': 'CIDER',
  LANTERN: 'WICKS',
  STUDIO: 'SLEEVES',
  MARINERS: 'CORDAGE',
  CROSSING: 'FOLIOS',
  NURSERY: 'HERBS',
  TELEGRAPH: 'CABLE',
  FAIRBANK: 'PRINTS',
  'TRADE HALL': 'BOOKS',
  INDIGO: 'LINEN',
  'COUNTING HOUSE': 'RECORDS',
  'WELD WORKS': 'FITTINGS',
  DESPATCH: 'PACKING',
  TRANSFER: 'COFFEE',
  'FLIGHT TEST': 'PARTS',
  SPRINGS: 'FLOWERS',
  REGISTRY: 'BINDERY',
  'THE LOOM': 'STRAPS',
  GANTRY: 'FITTINGS',
  'HEAVY LIFT': 'CHAIN',
  BERYL: 'METALS',
  'THE PALMS': 'FRUIT',
  FERRY: 'DECK MAPS',
  'MAP ROOM': 'BINDERY',
  TURBINE: 'PARTS',
  ASSEMBLY: 'COFFEE',
  'RIVER HOUSE': 'TACKLE',
  'BASIN HOUSE': 'CHARTS',
  'UPPER BASIN': 'COFFEE',
  'NORTH STAND': 'JUICE',
  'PORT MUSEUM': 'POSTERS',
  FORUM: 'PRINTS',
  AUDITORIUM: 'SCORES',
}
type Stock = 'textile' | 'paper' | 'produce' | 'repair' | 'coffee'
const blade: Record<Stock, string> = {
  textile: 'LOOM',
  paper: 'INK',
  produce: 'FARM',
  repair: 'DESK',
  coffee: 'BREW',
}
// Match the tenants exactly. A service descriptor like "HOUSE" or "POST"
// can be in a shop name without identifying its trade.
const merchandise: Record<string, Stock> = {}
function supply(stock: Stock, names: string[]) {
  for (const name of names) merchandise[name] = stock
}
supply('textile', [
  'CLOTH',
  'CLOTHING',
  'LINEN',
  'DYE HOUSE',
  'STRAPS',
  'THREAD WORKS',
  'LEATHER MARKET',
  'VIREO',
  'CORDAGE',
  'CABLE',
  'SLEEVES',
  'HAVEL',
  'BLUE SLIP',
])
supply('paper', [
  'SHEET PRESS',
  'PRINTS',
  'PRINT SHOP',
  'SCORES',
  'CHARTS',
  'BOOKS',
  'RIVER MAPS',
  'DECK MAPS',
  'FOLIOS',
  'POSTERS',
  'RECORDS',
  'BINDERY',
  'ATLAS MARKET',
  'ECHO BANK',
])
supply('produce', [
  'SEEDS',
  'HERBS',
  'FRUIT',
  'FLOWERS',
  'SILVER LEAF',
  'GRAIN',
  'HARVEST',
  'BRIDGE KEEP',
  'GROUNDSWELL',
  'RIVER TRADE',
])
supply('repair', [
  'WICKS',
  'WATCHES',
  'FITTINGS',
  'METALS',
  'PACKING',
  'TIMBER',
  'GEM HOUSE',
  'THE STORE',
  'SUPPLY',
  'PARTS',
  'CHAIN',
  'TACKLE',
  'TOOLSMITH',
  'HOURGLASS',
  'LITTLE COPPER',
  'PORTERS',
  'SHUTTLE CLUB',
])
export function trade(b: Room) {
  const name = b.words || concessions[b.host] || (b.d.ice ? 'TEA' : b.d.dry ? 'WATER' : 'COFFEE')
  const stock = merchandise[name] ?? 'coffee'
  return { name, stock, blade: blade[stock] }
}

const clay = metal.grit(0xbd7134)
const moss = metal.grit(0x728252)
const flax = metal.grit(0xc2a274)
const plum = metal.enamel(0x724355)

// Everything fits the same measured opening. Work behind the lip of
// the old sill so the slip door, door guide and common aisle stay clear.
export function stockroom(b: Room, x: number, w: number) {
  if (w < 2.253) return false
  const { name, stock } = trade(b)
  const { d, z, band, sill } = b
  const { p, g, t, box, flat, fine, ice, dry } = d
  const kit = bench(g, d.theme, fine)
  const v = z + 0.759,
    width = Math.min(6.654, w - 0.192)
  const top = sill + (stock === 'produce' ? 0.726 : stock === 'textile' ? 0.884 : 1.028)
  const tint =
    stock === 'produce'
      ? wood
      : stock === 'textile'
        ? plum
        : stock === 'paper'
          ? green
          : stock === 'coffee'
            ? brass
            : band
  const left = x - width * 0.5,
    right = x + width * 0.5
  // The display face and the shop window have independent depth. Make
  // a return over the task light instead of a free-floating decal.
  box(d.deep, x, (2.593 + sill) * 0.5, z + 0.107, width, 2.593 - sill, 0.219)
  flat(tint, x, 1.941, z + 0.225, width - 0.122, 1.168)
  box(p.frame, x, 2.737, v - 0.042, width + 0.118, 0.309, 1.277, fine ? 0.042 : 0)
  t.face(level(left + 0.187, right - 0.187, 2.574, v + 0.19, v + 0.461), ice ? warm : b.ink, down)
  flat(b.ink, x, 2.811, v + 0.607, width * 0.794, 0.073)
  g.lamp([x, 2.523, v + 0.209], warm[0], 1.433, -1)
  for (const s of sides) {
    const a = x + s * (width * 0.5 - 0.063)
    box(p.flank, a, 1.392, v - 0.296, 0.127, 2.749, 0.396)
    if (fine) box(pewter, a, 1.403, v - 0.094, 0.054, 2.427, 0.068)
  }
  box(band, x, (top + sill) * 0.5, v - 0.091, width - 0.094, top - sill - 0.029, 1.051)
  box(dry ? ivory : wood, x, top - 0.064, v - 0.026, width, 0.128, 1.181, fine ? 0.036 : 0)
  flat(p.frame, x, sill + 0.124, v + 0.441, width - 0.099, 0.168)
  // The long plate on the street names the business. The shorter one
  // over the counter identifies a practical service offered inside.
  if (fine) {
    const service = {
      textile: 'CUT TO LENGTH',
      paper: 'BOUND HERE',
      produce: 'TODAY',
      repair: 'COLLECT',
      coffee: 'ORDER',
    }
    inscription(g, service[stock], [x, 2.686, v + 0.607], width - 0.524, 0.145, ivory)
    const count = Math.max(2, Math.round(width / 1.117))
    for (let j = 0; j < count; j++) {
      const u = x - width * 0.5 + (width * (j + 0.5)) / count
      box(
        j === 0 ? b.d.cladding : p.rib,
        u,
        (sill + top) * 0.5 + 0.047,
        v + 0.46,
        width / count - 0.047,
        top - sill - 0.352,
        0.081,
        0.021,
      )
      box(pewter, u, top - 0.242, v + 0.519, 0.193, 0.039, 0.051)
    }
  }
  const reach = width - 0.503
  if (stock === 'textile') {
    // The fabric folds over the rod, returns at the hem, and sits
    // clear of the display counter. Each length has a selvage stripe.
    const count = Math.max(2, Math.floor(reach / 0.891))
    const bolt = reach / count
    t.pipe(
      pewter,
      [left + 0.052, 2.337, v - 0.285],
      [right - 0.052, 2.337, v - 0.285],
      0.047,
      fine ? 10 : 6,
    )
    for (let j = 0; j < count; j++) {
      const u = x - reach * 0.5 + bolt * (j + 0.5)
      const h = 1.107 + [0.218, 0.414, 0.037][j % 3]
      const m = [flax, indigo, plum, moss][j % 4]
      if (!fine) {
        flat(m, u, (2.391 + h) * 0.5, v - 0.228, bolt - 0.041, 2.391 - h)
        continue
      }
      web(kit, m, u, bolt - 0.047, 0.011, [
        [1.982, v - 0.354],
        [2.344, v - 0.354],
        [2.406, v - 0.306],
        [2.386, v - 0.237],
        [2.327, v - 0.217],
        [h + 0.057, v - 0.15],
        [h, v - 0.107],
      ])
      box(brass, u, h + 0.022, v - 0.119, bolt - 0.039, 0.034, 0.033)
      const q = v + 0.203
      t.pipe(m, [u - 0.311, top + 0.112, q], [u + 0.311, top + 0.112, q], 0.114, 10)
    }
  } else if (stock === 'paper') {
    const n = Math.min(6, Math.floor(reach / 0.576))
    for (let i = 0; i < n; i++) {
      const a = x - reach * 0.5 + (reach * (i + 0.5)) / n
      const w = (reach / n) * 0.786
      flat(i % 2 ? flax : ivory, a, 1.917, z + 0.239, w, 0.916)
      const u = a - w * 0.405,
        v = a + w * 0.405
      const ridge: V[] = [
        [u, 1.97, z + 0.247],
        [a - 0.042, 2.223, z + 0.247],
        [v, 1.921, z + 0.247],
        [v, 1.69, z + 0.247],
        [u, 1.69, z + 0.247],
      ]
      t.face(ridge, i % 2 ? indigo : oxide, Z)
      flat(seal, a, 1.575, z + 0.251, w * 0.619, 0.049)
      if (fine) {
        const m = i % 2 ? plum : green
        box(m, a, top + 0.083, z + 0.777, w * 0.729, 0.168, 0.612, 0.014)
        box(ivory, a, top + 0.083, z + 1.079, w * 0.593, 0.115, 0.021)
      }
    }
    t.beam(brass, [left + 0.051, 1.434, z + 0.283], [right - 0.051, 1.434, z + 0.283], 0.063)
  } else if (stock === 'produce') {
    const n = Math.max(2, Math.floor(reach / 1.039))
    for (let j = 0; j < n; j++) {
      const a = x - reach * 0.5 + (reach * (j + 0.5)) / n,
        w = reach / n - 0.042
      const m = [moss, clay, oxide][j % 3]
      box(wood, a, top + 0.087, v + 0.052, w, 0.174, 0.791)
      const tray = sides.map((s): V[] => {
        const u = a + s * w * 0.468
        return [
          [u, top + 0.161, v - 0.335],
          [u, top + 0.338, v - 0.335],
          [u, top + 0.196, v + 0.445],
          [u, top + 0.161, v + 0.445],
        ]
      })
      sweep(g, tray, [wood, m, wood, wood], wood)
      if (!fine) continue
      for (const k of sides) {
        t.beam(
          wood,
          [a + k * (w * 0.5 - 0.031), top + 0.274, v - 0.341],
          [a + k * (w * 0.5 - 0.031), top + 0.154, v + 0.457],
          0.149,
          0.075,
        )
      }
      for (let i = 0; i < 3; i++) {
        const r = Math.min(0.112, w * 0.132)
        const q = a + (i - 1) * w * 0.287
        const offset = i % 2 ? 0.191 : 0.275
        t.turn(
          m,
          [q, top + 0.317 - ((offset + 0.335) * 0.142) / 0.78, v + offset],
          [
            [0, r * 0.555],
            [r * 0.484, r],
            [r * 1.308, r * 0.88],
            [r * 1.644, 0],
          ],
          7,
          upright,
        )
      }
      flat(ivory, a, top + 0.094, v + 0.457, 0.204, 0.105)
    }
    box(p.rib, x, 1.756, z + 0.369, reach, 0.096, 0.413)
    for (const s of sides)
      box(wood, x + s * reach * 0.368, 1.988, z + 0.37, reach * 0.211, 0.367, 0.343)
  } else if (stock === 'repair') {
    const run = reach * 0.49,
      a = x - run * 0.41
    box(p.frame, a, 1.851, v - 0.197, run, 0.091, 0.531)
    t.beam(pewter, [a - run * 0.452, top, v - 0.259], [a - run * 0.452, 2.443, v - 0.259], 0.091)
    t.beam(pewter, [a + run * 0.452, top, v - 0.259], [a + run * 0.452, 2.443, v - 0.259], 0.091)
    for (const j of [0, 1]) {
      const h = j ? 1.897 : top
      const v0 = j ? v - 0.211 : v + 0.059
      const width = Math.min(run * 0.744, j ? 0.818 : 1.18)
      if (fine) parcel(kit, [a, h, v0], width, j ? 0.367 : 0.479, j ? 0.399 : 0.623)
      else box(j ? brass : indigo, a, h + 0.198, v0, width, 0.399, j ? 0.399 : 0.623)
    }
    if (fine) terminal(kit, [x + reach * 0.307, 1.695, z + 0.227], 0.397, 'TAG')
  } else {
    const h = top + 0.116
    const a = x - reach * 0.214
    box(p.frame, a, h - 0.058, v - 0.004, 0.633, 0.118, 0.533)
    t.turn(
      dry ? brass : pewter,
      [a, h, v],
      [
        [0, 0.219],
        [0.163, 0.26],
        [0.776, 0.239],
        [0.901, 0.149],
        [0.906, 0],
      ],
      fine ? 14 : 7,
      upright,
    )
    box(seal, a, h + 0.128, v + 0.277, 0.082, 0.124, 0.194)
    if (fine) {
      const q = x + reach * 0.241
      flask(kit, [q, top, v + 0.115], 0.101, 0.434, ice ? oxide : indigo)
      box(p.frame, q, 1.974, z + 0.264, 0.579, 0.726, 0.184, 0.027)
      terminal(kit, [q, 1.984, z + 0.355], 0.391, name === 'COFFEE' ? 'CAFE' : 'PAY')
    }
  }
  return true
}
