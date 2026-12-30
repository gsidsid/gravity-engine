import type { Yard } from './works'
import { pressure, marshalling } from '../../citykit/fabric/bastion'
import type { Tier } from '../../citykit/fabric/mast'
import { copper } from '../../citykit/summits/copper'

// Nominal working envelopes in gate metres. The two ground bearings
// remain unchanged. The exposed tiers are split around open tracks.
export const eastTiers: Tier[] = [
  [0, 206.793, 111, 103],
  [206.793, 614, 103, 91],
  [614, 812, 91, 78],
  [812, 862, 72, 58],
]
export const westTiers: Tier[] = [
  [0, 131.779, 122, 108],
  [131.779, 346, 114, 99],
  [346, 514, 104, 88],
]

export function gantry(d:Yard) {
  copper(d,eastTiers[0],westTiers[0])
  marshalling(d)
  pressure(d)
}
