import type { Piece } from '../fittings'

export type Run = {
  id: string
  u: number
  v: number
  height: number
  // Seat offsets are measured in the equipment frame. Only the joined
  // pipe face shares clearance with another appliance.
  seats: { piece: Piece; x: number; z: number }[]
}

const circuits: Record<string, string> = {
  'rooftop-plant-pressure-booster': 'rooftop-plant-expansion-vessel',
  'rooftop-plant-catchment-tray': 'rooftop-plant-debris-screen',
}

// A booster and pressure vessel share both headers. A rain basin drains
// into the screen on its right. Both pairs have zero side clearance at
// the matched fitting in the catalogue. Never strand just the inlet.
export function equipment(roofs: Piece[]) {
  const pieces = new Map(roofs.map((p) => [p.id, p]))
  const ends = new Set(Object.values(circuits))
  const plant: Run[] = []
  for (const a of roofs) {
    if (ends.has(a.id)) continue
    const end = circuits[a.id]
    const b = end ? pieces.get(end) : undefined
    if (end && (!b || a.clear[0] || b.clear[0])) continue
    const pair = b ? [a, b] : [a]
    const back = Math.max(...pair.map((q) => q.depth / 2 + q.clear[1]))
    const front = Math.max(...pair.map((q) => q.depth / 2 + q.clear[2]))
    const z = (back - front) * 0.5
    const seats = [{ piece: a, x: b ? -b.width * 0.5 : 0, z }]
    if (b) seats.push({ piece: b, x: a.width * 0.5, z })
    plant.push({
      id: a.id,
      u: (a.width + (b?.width ?? 0)) * 0.5 + a.clear[0],
      v: (back + front) * 0.5,
      height: Math.max(a.height, b?.height ?? 0),
      seats,
    })
  }
  return plant
}
