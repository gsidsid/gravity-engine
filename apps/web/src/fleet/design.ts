/** What a design looks like. The parts count from zero, by ascending number, like the parts
 * in the messages about damage. */
export interface Design {
  name: string
  /** Center of mass of the whole ship. */
  center: number[]
  parts: { at: number[]; turn: number[]; half: number[]; kg: number }[]
  skin: {
    positions: number[]
    normals: number[]
    uvs: number[]
    indices: number[]
    panels: { part: number; material: number; from: number; to: number }[]
  }
}
export type Triple = [number, number, number]

export function turned([x, y, z, w]: number[], [a, b, c]: number[]): Triple {
  const [i, j, k] = [2 * (y * c - z * b), 2 * (z * a - x * c), 2 * (x * b - y * a)]
  return [a + w * i + y * k - z * j, b + w * j + z * i - x * k, c + w * k + x * j - y * i]
}
/** From the design to a part. */
export function within(part: Design['parts'][number], p: number[]): Triple {
  const [x, y, z, w] = part.turn
  return turned([-x, -y, -z, w], [p[0] - part.at[0], p[1] - part.at[1], p[2] - part.at[2]])
}
export function placed(part: Design['parts'][number], p: number[]): Triple {
  const [x, y, z] = turned(part.turn, p)
  return [x + part.at[0], y + part.at[1], z + part.at[2]]
}

/** The part in front of and behind each one, if the two touch end to end. */
export function neighbours(design: Design): [number, number][] {
  const ends = design.parts.map((p) => [placed(p, [p.half[0], 0, 0]), placed(p, [-p.half[0], 0, 0])])
  const near = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  return design.parts.map((p, i) => {
    const slack = Math.max(0.05, p.half[0] * 0.3)
    const find = (end: number) =>
      design.parts.findIndex((_, j) => j !== i && near(ends[i][end], ends[j][1 - end]) < slack)
    return [find(0), find(1)]
  })
}

const FRAME = 9,
  WALL = 5
/** One mesh for every ship and piece of the design. `wearPart` holds the part, the material plus
 * the way around the hull from 0 to 1, the place along the part from -1 to 1, and how deep a
 * dent can get. */
export function geometry(design: Design) {
  const positions: number[] = [],
    normals: number[] = [],
    wearPart: number[] = [],
    indices: number[] = []
  const { skin, parts } = design
  const next = neighbours(design)
  for (const panel of skin.panels) {
    const part = parts[panel.part]
    const known = new Map<number, number>()
    for (let i = panel.from; i < panel.to; i++) {
      const old = skin.indices[i]
      let id = known.get(old)
      if (id === undefined) {
        id = positions.length / 3
        known.set(old, id)
        const at = skin.positions.slice(old * 3, old * 3 + 3)
        positions.push(...at)
        normals.push(...skin.normals.slice(old * 3, old * 3 + 3))
        const around = Math.min(0.999, Math.max(0, skin.uvs[old * 2 + 1]))
        const along = within(part, at)[0] / part.half[0]
        wearPart.push(panel.part, panel.material + around, along, Math.min(...part.half))
      }
      indices.push(id)
    }
    // A wall closes each end of a part. It shows once the neighbour is gone.
    for (const sign of [1, -1]) {
      const ring = [...known.values()]
        .filter((id) => wearPart[4 * id + 2] * sign > 0.999)
        .map((id) => positions.slice(3 * id, 3 * id + 3))
        .map((at) => ({ at, p: within(part, at) }))
      if (ring.length < 3) continue
      const mid = [1, 2].map((k) => ring.reduce((sum, r) => sum + r.p[k], 0) / ring.length)
      const angle = (p: number[]) => Math.atan2(p[2] - mid[1], p[1] - mid[0])
      ring.sort((a, b) => angle(a.p) - angle(b.p))
      const joined = next[panel.part][sign > 0 ? 0 : 1] >= 0
      const kind = (joined ? WALL : panel.material) + 0.5
      const normal = turned(part.turn, [sign, 0, 0])
      const first = positions.length / 3
      const add = (at: number[]) => {
        positions.push(...at)
        normals.push(...normal)
        wearPart.push(panel.part, kind, sign, Math.min(...part.half))
      }
      add(placed(part, [ring[0].p[0], mid[0], mid[1]]))
      ring.forEach((r) => add(r.at))
      ring.forEach((_, i) => {
        const [a, b] = [first + 1 + i, first + 1 + ((i + 1) % ring.length)]
        indices.push(first, ...(sign > 0 ? [a, b] : [b, a]))
      })
    }
  }
  // Under the skin each part has a frame, which shows through the holes.
  const sides = [
    [0, 1, 2],
    [1, 2, 0],
    [2, 0, 1],
  ]
  parts.forEach((part, number) => {
    const half = part.half.map((h, i) => h * (i ? 0.6 : 0.9))
    for (const [a, b, c] of sides)
      for (const sign of [1, -1]) {
        const first = positions.length / 3
        for (const [u, v] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ]) {
          const p = [0, 0, 0],
            n = [0, 0, 0]
          p[a] = sign * half[a]
          p[b] = u * half[b]
          p[c] = v * half[c]
          n[a] = sign
          positions.push(...placed(part, p))
          normals.push(...turned(part.turn, n))
          wearPart.push(number, FRAME, p[0] / part.half[0], 0)
        }
        const [i, j] = sign > 0 ? [1, 2] : [2, 1]
        indices.push(first, first + i, first + j)
        indices.push(first, first + (sign > 0 ? 2 : 3), first + (sign > 0 ? 3 : 2))
      }
  })
  return { positions, normals, wearPart, indices }
}
