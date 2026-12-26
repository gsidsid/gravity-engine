import { stands } from '../berths/operations.ts'
import { field, type PortTheme } from '../berths/reserve.ts'

// The same rows feed the renderer and footprints.json in the contact
// solver. Regenerate with "node apps/web/src/sandbox/servicing/survey.mjs".
// All dimensions in metres. Centre x,z are surveyed east/south positions,
// half-extents are local to the part before rotation. A positive quarter
// turn maps (x,z) to (z,-x). Deck is relative to the 180 m apron datum,
// measured at the bottom stop on moving platforms. Height is above deck.
export type Footprint = [
  x: number,
  z: number,
  halfX: number,
  halfZ: number,
  deck: number,
  height: number,
  id: string,
  part: Part,
  turn: number,
]
const stock = {
  tender: [4.45, 1.6, 3.62],
  skid: [2.12, 1.69, 2.35],
  can: [2.08, 1.2, 2.79],
  pallet: [1.8, 1.01, 1.69],
  flood: [0.82, 0.67, 4.23],
  operator: [0.45, 0.45, 1.88],
  marshal: [0.68, 0.4, 2.04],
}
export type Part = keyof typeof stock
type Kit = [Part, x: number, z: number, turn?: number][]
// A mechanic faces the valve panel on the service side. The marshal
// stands clear of the line to the aircraft. Leave access to the drawbar.
const fuel: Kit = [
  ['tender', 2.28, 0],
  ['operator', 3.41, 2.34, 2],
  ['skid', -5.22, 0],
]
const cargo: Kit = [
  ['can', -3.52, 0],
  ['flood', 0, 1.61],
  ['pallet', 3.03, 0.07],
  ['operator', -3.28, 1.98, 2.12],
]
const tow: Kit = [
  ['can', -2.11, 0],
  ['pallet', 2.62, 0.11],
  ['marshal', 0.74, 1.85, -0.2],
]
const service: Kit = [
  ['skid', 0, 0],
  ['operator', -1.33, 2.34, 1.98],
]
const ramp: Kit = [
  ['pallet', -2.22, 0],
  ['pallet', 2.38, 0.11, 2],
  ['flood', 0.094, 1.98],
]
const dispatch: Kit = [
  ['tender', -0.75, 0],
  ['marshal', 4.84, 1.71, 0.224],
]
const stores: Kit = [
  ['can', -4.17, 0.077],
  ['can', 0.57, 0, 2],
  ['pallet', 4.97, 0.01],
  ['flood', 2.891, 1.974],
]
const shifts = [fuel, cargo, dispatch, service, tow, ramp, stores]

// Build complete work parties before rotating them into the available
// strip. The survey is seed independent so replays and contact agree.
export function servicePlan(theme: PortTheme) {
  const plan: Footprint[] = []
  const { terraces, carrier } = field(theme)
  const base = { alpine: 0, ice: 2, badlands: 1 }[theme]
  const mm = (n: number) => Math.round(n * 1000) / 1000 || 0
  function station(id: string, east: number, south: number, deck: number) {
    return (kit: Kit, turn: number, along: number, depth: number) => {
      const c = Math.cos((turn * Math.PI) / 2),
        s = Math.sin((turn * Math.PI) / 2)
      for (const [part, u, v, yaw = 0] of kit) {
        const [a, b, h] = stock[part]
        const x = along + u,
          z = v - depth
        plan.push([
          mm(east + c * x + s * z),
          mm(south - s * x + c * z),
          a,
          b,
          mm(deck),
          h,
          id,
          part,
          mm((turn + yaw + 4) % 4),
        ])
      }
    }
  }
  for (const stand of stands(theme)) {
    const { id, ordinal, x, z, deck, capital, type } = stand
    const offset = base + ordinal
    if (type === 'pad') {
      // Outside the recessed 58 m collar even with the hose paid out.
      // The three work areas leave one complete quadrant free for egress.
      const put = station(id, x, z, 0.06)
      put(fuel, offset + 0.5, 0, 61.035)
      put(cargo, offset + 1.5, -0.24, 61.035)
      put(ordinal % 2 ? tow : ramp, offset + 2.5, 0.31, 61.035)
    } else if (type === 'terrace') {
      // On the flat belt outside the one-way service road, inboard of
      // the drainage wall. Leave the southern truck handoff clear.
      const [, , u, v] = terraces[ordinal - 1]
      const put = station(id, x, z, deck)
      for (let i = 0; i < 4; i++) {
        const side = (i + offset) % 4
        const a = side % 2 ? v : u,
          b = side % 2 ? u : v
        const along = a * 0.382
        put(shifts[i], side, -along, b - 9.55)
        put(shifts[4 + ((i + ordinal) % 3)], side, along, b - 9.55)
      }
    } else if (capital) {
      const put = station(id, x, z, deck + 0.022)
      const a = capital.u - 48,
        b = capital.v - 66
      // Multiple service stations along a dry dock. The centre cross
      // and the inner perimeter lanes remain uninterrupted.
      for (let side = 0; side < 4; side++) {
        const d = (side % 2 ? a : b) - 5.95
        const span = (side % 2 ? b : a) - 105
        const pairs = side % 2 ? 4 : 2
        for (let i = 0; i < pairs; i++) {
          const along = span * (1 - i / pairs)
          const shift = side * 2 + i * 3 + base
          put(shifts[shift % shifts.length], side, along, d)
          put(shifts[(shift + 1) % shifts.length], side, -along, d)
        }
      }
    } else {
      // Beyond the extractor ring, within the straight portions of the
      // bevelled lift. Clear both axes of the road across the middle.
      const put = station(id, x, z, deck + 0.08)
      for (let i = 0; i < 4; i++) {
        const side = (i + offset) % 4
        put(shifts[i], side, 31 + ((i + ordinal) % 3) * 3, 55.34)
        if (i !== 3) put(shifts[4 + ((i + ordinal) % 3)], side, -32 - i * 2.1, 55.34)
      }
    }
  }
  // Between the threshold beacons and the first vehicle circuit.
  const origin = station('origin', 0, 0, theme === 'badlands' ? 0.029 : 0.012)
  if (theme === 'ice') {
    // There are only four metres between the hangar doors and the
    // protected convoy lane. Work at the ends of each parked unit.
    origin(
      [
        ['tender', 2.28, 0],
        ['operator', -3, 0.04, 1],
        ['skid', -6.12, 0],
      ],
      1,
      -19,
      153,
    )
    origin(
      [
        ['can', -4.14, 0],
        ['flood', -0.73, 0.82],
        ['pallet', 3.51, 0.09],
        ['operator', 0.852, 0.27, 1],
      ],
      3,
      16,
      153,
    )
    origin(
      [
        ['can', -3.14, 0],
        ['marshal', 0, 0.83],
        ['pallet', 3.05, 0],
      ],
      1,
      41,
      153,
    )
    origin(
      [
        ['skid', 0, 0],
        ['operator', -3, 0.13, 1],
      ],
      3,
      -37,
      153,
    )
  } else {
    origin(fuel, 1, -19, 83.073)
    origin(cargo, 3, 16, 83.073)
    origin(tow, 1, 41, 83.073)
    origin(service, 3, -37, 83.073)
  }
  if (carrier) {
    const launch = station('launch', carrier[0], carrier[1], 0.118)
    if (theme === 'ice') {
      launch(fuel, 0, -108, 138.3)
      launch(cargo, 0, 107, 138.3)
      launch(tow, 2, 109, 137.9)
      launch(service, 2, -96, 138.1)
    } else {
      launch(fuel, 0, -77, 150.1)
      launch(cargo, 0, 77, 150.1)
      launch(tow, 2, 72, 159.1)
      launch(service, 2, -74, 159.1)
    }
  }
  return plan
}
