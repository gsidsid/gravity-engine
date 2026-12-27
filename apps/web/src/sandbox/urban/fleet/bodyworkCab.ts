import type { Cab } from './cabin'
import type { Car } from './schedule'

// Glazing, roof shoulders and pillar hard points belong to each body,
// independently of its chassis family. The long-roof courier and the
// reefer share wheelbases with other cars, but not their glasshouses.
const frames: (Omit<Cab, 'base'> & { drop: number })[] = [
  {
    drop: 0.03,
    half: 0.845,
    rail: 0.688,
    offset: 0,
    top: 1.414,
    posts: [
      [-2.112, -1.15],
      [-0.67, -0.631],
      [0.062, 0.011],
      [1.454, 0.535],
    ],
  },
  {
    drop: 0.05,
    half: 0.894,
    rail: 0.792,
    offset: 0,
    top: 2.239,
    posts: [
      [0.053, 0.172],
      [0.542, 0.551],
      [1.928, 1.61],
    ],
  },
  {
    drop: 0.031,
    half: 0.731,
    rail: 0.606,
    offset: -0.284,
    top: 2.12,
    posts: [
      [0.373, 0.535],
      [1.627, 1.503],
      [2.975, 2.331],
    ],
  },
  {
    drop: 0.031,
    half: 1.019,
    rail: 0.936,
    offset: 0,
    top: 2.397,
    posts: [
      [-2.748, -2.394],
      [-1.544, -1.532],
      [-0.741, -0.741],
      [0, 0],
      [0.741, 0.741],
      [1.544, 1.532],
      [2.748, 2.394],
    ],
  },
  {
    drop: 0.027,
    half: 0.868,
    rail: 0.733,
    offset: 0,
    top: 1.724,
    posts: [
      [-2.225, -1.942],
      [-1.247, -1.191],
      [-0.146, -0.161],
      [1.638, 0.672],
    ],
  },
  {
    drop: 0.034,
    half: 0.988,
    rail: 0.807,
    offset: 0,
    top: 2.255,
    posts: [
      [0.349, 0.462],
      [1.534, 1.368],
      [2.986, 2.352],
    ],
  },
]

export function hardpoints(b: Car): Cab {
  const { drop, ...cab } = frames[b.model]
  return { ...cab, base: b.belt - drop }
}
