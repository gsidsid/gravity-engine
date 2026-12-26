import type { Capital, Stand } from '../berths/operations.ts'

// Coordinates relative to the moving table. The short-haul manifold
// follows the contact disk. In dry dock the ducts follow the structural
// webs, with the outermost runs under the heavy lift's wheel tracks.
export const radius = 53.7
export const count = 24
export const inner = 58
export const pitch = 54
export type Mouth = { x: number; z: number; turn: number }
export function manifold(capital: Capital) {
  // Keep the terminal run 4.5 m inboard of the nearest station number.
  const span = capital.u - 98 - inner
  const last = Math.round(span / 112)
  return { step: span / last, last, outer: capital.u - 112, end: Math.floor((capital.v - 136) / pitch) }
}
export function layout({ capital }: Stand) {
  const mouths: Mouth[] = []
  if (!capital) {
    for (let i = 0; i < count; i++) {
      const turn = (4 * i) / count,
        a = (turn * Math.PI) / 2
      mouths.push({ x: Math.sin(a) * radius, z: Math.cos(a) * radius, turn })
    }
    return { mouths, floor: 0.08 }
  }
  const { step, last, outer, end } = manifold(capital)
  for (const sign of [-1, 1]) {
    for (let j = 0; j <= last; j++) {
      const x = sign * (j === last ? outer : Math.round(inner + step * j))
      for (let k = -end; k <= end; k++) {
        mouths.push({ x, z: k * pitch, turn: sign })
      }
    }
  }
  return { mouths, floor: 0.022 }
}
