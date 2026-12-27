import type { Bank } from './survey'

// A walk around each excavation from its north-west corner. The paired
// passenger stops are kept on the straight runs. A chimney needs much
// less frontage than a bridge crane, so the street modules vary in pitch.
// Q ferry headhouse, H hillside homes, C suspended concourse, F furnace,
// G gantry, P pressure station, R relay. Capitals are not reflected copies.
export const streets = [
  ['CHQRCHQG', 'RC', 'GQCHRQCH', 'PH'],
  ['FPQGQF', 'GF', 'RQFGQP', 'FC'],
  ['HCQHQP', 'CHR', 'CQPHQH', 'RCH'],
  ['GPQFGQCR', 'G', 'FQGHCPQG', 'R'],
  ['RCQHQR', 'RH', 'RQCGQR', 'PC'],
  ['PQHCQ', 'FP', 'GQCPQ', 'PR'],
] as const
const volume = { Q: 1.04, H: 1, C: 1.1, F: 0.91, G: 1.23, P: 0.99, R: 0.85 }
type Use = keyof typeof volume

export type Plot = {
  l: number
  r: number
  lift: number
  centre: number
  index: number
  use: Use
  east: boolean
  main: boolean
}

export function plot(b: Bank, index: number): Plot {
  const plan = streets[b.site.id][b.index]
  const use = plan[index] as Use
  let total = 0,
    before = 0
  for (let i = 0; i < plan.length; i++) {
    if (i === index) before = total
    total += volume[plan[i] as Use]
  }
  const free = 2 * b.stop - 16.28 * b.count
  const left = b.index < 2
  const x = index * 16.28 + (free * before) / total - b.stop
  const l = x + (left ? 15.43 : 0.85)
  const r = l + (free * volume[use]) / total
  const east = (index + b.index + b.site.id) % 2 === 0
  return {
    l,
    r,
    centre: (l + r) / 2,
    lift: left ? x + 7.6 : r + 7.83,
    index,
    use,
    east,
    main: index === Math.floor(b.count * 0.5),
  }
}
