import type { PortTheme } from '../../berths/reserve'
import { tenants, type Business } from '../estates/tenants'
import { plans } from '../stacks/plans'

// Shared by the façade meshes and the furnishing solver. Both use the
// same quarter-turn convention and the same handed receiving entrances.
export function flankBays(name: string, side: number, span: number) {
  const [role, words, other, inner] = tenants[name][side > 0 ? 1 : 0]
  const third = span > 37.6
  const stone = role === 'gallery' || role === 'steps' || role === 'hall'
  const pier = stone ? 1.352 : role === 'dock' ? 1.241 : 0.948
  const end = stone ? 1.826 : 1.386
  const length = span - 2 * end - (third ? 2 : 1) * pier
  const first = length * (third ? (stone ? 0.437 : 0.411) : stone ? 0.588 : 0.562)
  const small = third ? length * (role === 'market' ? 0.287 : 0.266) : 0
  const runs: [Business, number, string][] = [[role, first, words]]
  if (third) runs.push([inner, small, ''])
  runs.push([other, length - first - small, ''])
  if (side > 0) runs.reverse()
  return { pier, end, runs, words }
}

export function stackBays(index: number, edge: number, theme: PortTheme) {
  const { hand, masses } = plans[index]
  const span = 9.734 + (index % 3) * 1.357
  const pitch = theme === 'badlands' ? 16.647 : theme === 'ice' ? 14.416 : 18.373
  const bays = Math.min(5, Math.max(2, Math.round((edge - span) / pitch)))
  const width = (edge - span) / bays
  const shutter = (s: number, k: number) =>
    (k === bays - 1 && s === hand) ||
    (k === 0 && s !== hand && masses[0][0] === 'mill') ||
    (bays === 5 && k === 3 && s !== hand) ||
    (bays === 5 && k === 1 && s === hand && theme === 'badlands')
  return { span, bays, width, shutter }
}

export function concourseBays(edge: number) {
  const gate = 21
  const bays = Math.round((edge - gate) / 18.658)
  return { gate, bays, width: (edge - gate) / bays }
}
export const freight = (id: number, s: number, k: number) =>
  id === 1 || id === 5 ? k !== 1 : (k === 1 && s > 0) || k === 3
export const jambOffset = 1.73
