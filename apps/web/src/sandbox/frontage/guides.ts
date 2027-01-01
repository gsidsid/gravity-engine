import type { Plan } from './inlay'
export type Optic = 'edge' | 'caution' | 'clear'

// One drawing controls which holes are machined in the deck, which
// hardware is installed and where it illuminates the surrounding surface.
// Pitch is in metres and the chase controller is measured in cycles / 3.
type Row = {
  first: Plan
  pitch: Plan
  count: number
  optic: Optic
  drive: number
  phase?: number
  perStand?: boolean
}
export type Socket = { x: number; z: number; optic: Optic; mode: number }
export const centres = [-38, 0, 38]
export const leadEnd = (id: number) => (id === 3 ? 81 : 69)
const short: Row[] = [
  { first: [16.39, -3.6], pitch: [0, -7.3], count: 2, optic: 'caution', drive: 2, perStand: true },
  {
    first: [16.39, 3.6],
    pitch: [0, 7.3],
    count: 2,
    optic: 'edge',
    drive: 3,
    phase: 0.135,
    perStand: true,
  },
  { first: [9.73, -29.58], pitch: [13.68, 0], count: 4, optic: 'caution', drive: 0 },
]
const lead = (id: number): Row => ({
  first: [13.75, 27],
  pitch: [0, (leadEnd(id) - 28) / 3],
  count: 4,
  optic: 'edge',
  drive: 3,
  phase: 0.059,
  perStand: true,
})
const lift: Row[] = [
  { first: [74, -8], pitch: [0, -14], count: 4, optic: 'caution', drive: 0 },
  { first: [74, 8], pitch: [0, 14], count: 4, optic: 'clear', drive: 0 },
  { first: [8, -73], pitch: [14, 0], count: 4, optic: 'caution', drive: 0 },
  { first: [8, 73], pitch: [14, 0], count: 4, optic: 'edge', drive: 0 },
  { first: [21, 82], pitch: [0, 10], count: 6, optic: 'edge', drive: 3, phase: 0.045 },
]

export function guidance(id: number) {
  const sockets: Socket[] = []
  const rows = id === 2 ? lift : [...short, lead(id)]
  for (const { first, pitch, count, optic, drive, phase = 0, perStand } of rows) {
    for (const centre of perStand ? centres : [0]) {
      for (let j = 0; j < count; j++)
        for (const side of [-1, 1]) {
          sockets.push({
            x: centre + side * (first[0] + pitch[0] * j),
            z: first[1] + pitch[1] * j,
            optic,
            mode: drive + j * phase,
          })
        }
    }
  }
  return sockets
}

// The white atlas cell can carry the fixture photometry index in its
// horizontal coordinate. Survey plates and the cove use separate codes.
export const opticUV: Record<Optic, number> = { edge: 0.117, caution: 0.13, clear: 0.143 }
export const coveUV = 0.105
