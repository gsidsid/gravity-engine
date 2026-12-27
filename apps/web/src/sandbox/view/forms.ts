import { chain, fading } from './detail.ts'

// Actual draw thresholds shared by the scheduler, geometry and shaders.
// Each last description names what still carries the feature at a distance.
const end = fading.to
const cover = (name: string, near: string, until: number, far: string, after: string) =>
  chain(name, [{ name: near, until }, { name: far, until: end }], after)
const single = (name: string, after: string) => chain(name, [{ name: 'shape', until: end }], after)

export const forms = {
  tender: chain('Service vehicles', [
    { name: 'mechanisms and trim', until: 16 },
    { name: 'bodywork', until: 6 },
    { name: 'boxes', until: end },
  ], 'the painted apron and contact shade'),
  entrance: cover('Entrances and cargo', 'frame', 6, 'boxes', 'doors and wear in the facade'),
  fitting: single('Small fittings', 'the underlying painted surface'),
  furniture: chain('Street furniture', [
    { name: 'everything', until: 24 },
    { name: 'tables, rails and plants as lumps', until: 6 },
    { name: 'roof, deck and planters', until: end },
  ], 'paving with planted beds'),
  pavement: single('Promenade', 'street and district surface'),
  ward: cover('City blocks', 'street walls', 5, 'surveyed roofs and walls', 'district skyline and pavement'),
  rail: chain('Rail yards', [
    { name: 'fasteners', until: 54 },
    { name: 'track and wagons', until: 10 },
    { name: 'rails and platforms', until: end },
  ], 'the yard surface'),
  stone: cover('Loose stones', 'weathered mesh', 18, 'far stone', 'mineral cover'),
  grass: cover('Grass', 'blades', 18, 'tufts', 'lit raised turf'),
  herb: cover('Small plants', 'leaves', 14, 'tufts', 'mixed vegetation on the ground'),
  shrub: cover('Undergrowth', 'branches', 14, 'crown', 'vegetation colour and shelter'),
  wood: cover('Dead wood', 'log and branches', 56, 'trunk', 'litter and contact colour'),
  crack: single('Fissures', 'filtered relief and mineral shade'),
  frost: single('Wind drifts', 'snow relief and shelter'),
  leaves: single('Forest litter', 'mean leaf colour and roughness'),
  foot: single('Trunk contact', 'filtered crown and floor shade'),
  rock: single('Rock relief', 'slope and mineral occlusion'),
  ripple: single('Rain impacts', 'the unresolved slope variance of the water film'),
  vents: single('Steam and dust', 'diffuse colour of the air'),
} as const
