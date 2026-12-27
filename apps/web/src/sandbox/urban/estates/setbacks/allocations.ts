import type { Wing } from '../sections'
import type { Drawing } from '../drawing'

// The section number is the index in the architect's schedule (including
// the unoccupied setbacks). A use belongs to a particular wing and stays
// there in every view. Minor risers and party walls have no public access.
export type TerraceUse =
  | 'orchard'
  | 'pool'
  | 'dining'
  | 'grow'
  | 'walk'
  | 'dry'
  | 'coil'
  | 'kiln'
  | 'drain'
  | 'air'
  | 'daylight'
  | 'stack'
  | 'solar'
type Register = Partial<Record<number, TerraceUse>>
const leases: Record<string, Register> = {
  Dovecote: { 0: 'walk', 1: 'orchard', 2: 'dining' },
  'The Fold': { 0: 'dry', 1: 'grow', 4: 'daylight' },
  Sundial: { 0: 'pool' },
  Juniper: { 1: 'orchard', 2: 'solar' },
  Courriers: { 0: 'pool', 1: 'walk', 3: 'dry', 4: 'stack' },
  Rivage: { 0: 'dining', 1: 'dry', 2: 'grow', 4: 'air' },
  Heath: { 0: 'dining', 1: 'orchard', 2: 'walk' },
  Lockside: { 1: 'pool' },
  Pavilion: { 1: 'dining', 3: 'walk' },
  Lyric: { 2: 'daylight', 3: 'dining' },
  Assembly: { 3: 'solar' },
  Orchard: { 0: 'solar', 1: 'drain', 2: 'dining', 3: 'orchard' },
  Beacon: { 1: 'walk' },
  'Radio House': { 0: 'coil', 1: 'air' },
  Mariners: { 0: 'air', 1: 'dry', 2: 'daylight', 3: 'solar' },
  Trefoil: { 0: 'solar', 2: 'coil', 3: 'dining' },
  Cumberland: { 0: 'walk', 1: 'solar', 2: 'air', 4: 'stack' },
  Conservatory: { 0: 'dining', 2: 'grow', 3: 'orchard', 4: 'drain' },
  Telegraph: { 2: 'dry' },
  Fairbank: { 0: 'drain', 2: 'grow' },
  Union: { 2: 'orchard' },
  Concord: { 1: 'grow', 3: 'dining' },
  Indigo: { 1: 'daylight', 3: 'air' },
  'The Exchange': { 3: 'walk', 4: 'pool' },
  'Weld Works': { 0: 'kiln', 1: 'coil', 3: 'drain' },
  'Timber mill': { 0: 'dry', 1: 'daylight', 2: 'drain' },
  'Power unit': { 0: 'coil', 1: 'stack' },
  Despatch: { 0: 'air', 2: 'drain' },
  Junction: { 0: 'kiln', 1: 'coil' },
  'Rocket School': { 0: 'daylight', 1: 'walk', 2: 'solar' },
  'Orchard Steps': { 0: 'walk', 3: 'drain' },
  Sandpiper: { 0: 'dry', 1: 'walk', 3: 'orchard' },
  'Bridge Keep': { 0: 'grow', 1: 'dining', 2: 'daylight' },
  'Cole House': { 1: 'orchard' },
  Havel: { 0: 'walk' },
  Lamplighters: { 1: 'grow', 2: 'dry' },
  Vireo: { 1: 'dining', 2: 'drain' },
  'Spring Court': { 1: 'daylight', 3: 'grow' },
  Siskin: { 1: 'dining', 2: 'drain' },
  Groundswell: { 0: 'solar', 1: 'grow', 2: 'orchard', 4: 'walk' },
  Aviary: { 0: 'stack', 2: 'walk' },
  'Tide House': { 0: 'drain' },
  'Shuttle Club': { 1: 'dining' },
  'Night School': { 1: 'daylight' },
  Deacon: { 1: 'drain', 2: 'air' },
  Hourglass: { 0: 'dry' },
  'Forum West': { 0: 'daylight', 1: 'orchard' },
  'Little Copper': { 1: 'dry' },
  'Leather Market': { 0: 'daylight' },
  'Compass Hall': { 2: 'stack' },
  'Green Bank': { 0: 'grow' },
  Porters: { 1: 'air' },
  Crosswinds: { 0: 'walk', 1: 'dry', 2: 'pool' },
  Pollen: { 0: 'drain', 2: 'grow' },
  'Comet Office': { 1: 'solar', 3: 'walk' },
  Verdict: { 1: 'air', 2: 'daylight' },
  'The Prism': { 0: 'stack', 1: 'dining', 2: 'drain' },
  'Mach House': { 0: 'walk', 2: 'air' },
  'Echo Bank': { 1: 'drain', 2: 'orchard' },
  Cinder: { 1: 'solar', 2: 'coil' },
  Millwright: { 1: 'dry' },
  'Dawn Chorus': { 0: 'walk', 1: 'daylight', 3: 'grow' },
  'Chart Room': { 0: 'daylight', 2: 'solar' },
  Boilermakers: { 2: 'stack' },
  'Canal Lock': { 1: 'coil' },
  Helium: { 1: 'drain', 2: 'air' },
  Toolsmith: { 0: 'kiln' },
  Fairing: { 1: 'air', 2: 'daylight' },
  'Salt Lodge': { 0: 'solar', 2: 'stack' },
  Kilowatt: { 0: 'drain' },
  'Hammer Yard': { 0: 'kiln', 2: 'air' },
  Twill: { 1: 'daylight', 2: 'coil' },
  'Light Works': { 1: 'solar' },
}

export function leaseOf(site: Drawing, wing: Wing): TerraceUse {
  const use = leases[site.lease.name]?.[site.wings.indexOf(wing)]
  if (use) return use
  if (wing[6] === 'home' || wing[6] === 'garden') return 'walk'
  if (wing[6] === 'lab' || wing[6] === 'hall') return 'daylight'
  return 'drain'
}

// A market kitchen or enclosed growing house has a staffed service
// level. Smaller residential wings keep their own open-air amenities.
// Mixed buildings have both, on different floors of the same lease.
const serviceFloors: Record<string, readonly number[]> = {
  'The Fold': [1],
  Rivage: [0],
  Heath: [1],
  Pavilion: [1],
  Lyric: [3],
  Orchard: [3],
  Conservatory: [2],
  Union: [2],
  Concord: [3],
  'Bridge Keep': [0],
  'Shuttle Club': [1],
  'Forum West': [1],
  'Green Bank': [0],
  'Dawn Chorus': [3],
}

export function staffed(site: Drawing, wing: Wing) {
  switch (leaseOf(site, wing)) {
    case 'dining':
    case 'grow':
    case 'orchard':
      return serviceFloors[site.lease.name]?.includes(site.wings.indexOf(wing)) ?? false
    default:
      return true
  }
}
