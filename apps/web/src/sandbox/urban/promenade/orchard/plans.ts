// All contours run left to right in metres. Back, lip and seat lines
// are one survey, including the narrow returns outside the last bench.
type Knot = [x: number, back: number, lip: number]
export type Root = [x: number, z: number, habit: 'pleach' | 'parasol' | 'fork' | 'sail' | 'fan']
export type Bench = [from: number, to: number, style: 'perch' | 'lounge' | 'gallery']
export type Plan = {
  id: 'hedge' | 'grove' | 'glade'
  width: number
  depth: number
  height: number
  edge: Knot[]
  seats: Bench[]
  trees: Root[]
  lamps: number[]
  shelter: [number, number][]
  drifts: [x: number, fraction: number, length: number, spread: number][]
}

const hedge: Plan = {
  id: 'hedge',
  width: 14,
  depth: 3.8,
  height: 3.5,
  edge: [
    [-6.71, -0.86, 0.47],
    [-5.61, -1.57, 1.22],
    [-4.24, -1.69, 0.93],
    [-2.55, -1.41, 0.14],
    [-0.45, -1.17, 0.09],
    [1.97, -1.63, 0.79],
    [3.57, -1.65, 0.35],
    [5.27, -1.33, 0.026],
    [6.73, -0.93, 0.54],
  ],
  trees: [[-5.006, -0.19, 'pleach']],
  seats: [
    [-3.42, 0.415, 'lounge'],
    [3.264, 5.93, 'perch'],
  ],
  lamps: [-3.718, 2.916],
  shelter: [
    [-3.69, 1.924],
    [2.89, 6.364],
  ],
  drifts: [
    [-5.11, 0.24, 1.84, 0.31],
    [-2.63, 0.57, 2.9, 0.12],
    [0.82, 0.53, 3.15, 0.196],
    [2.565, 0.31, 2.18, 0.188],
    [4.872, 0.55, 2.42, 0.148],
  ],
}

// A pair of unequal buttresses hold the wind. The wing on the right
// returns into the walk to lend a separately lit leaning place.
const grove: Plan = {
  id: 'grove',
  width: 23,
  depth: 6.9,
  height: 5.2,
  edge: [
    [-11.27, -1.79, 0.354],
    [-10.02, -2.39, 1.935],
    [-7.73, -2.921, 2.246],
    [-6.024, -2.746, 1.362],
    [-3.463, -2.645, -0.304],
    [-0.715, -3.134, -1.021],
    [1.334, -3.286, -0.866],
    [4.33, -2.926, 0.484],
    [6.27, -2.724, 1.423],
    [8.27, -1.97, 2.271],
    [9.65, -1.22, 2.164],
    [11.294, -0.122, 1.487],
  ],
  trees: [
    [-7.947, -0.279, 'parasol'],
    [7.29, -0.195, 'fork'],
  ],
  seats: [
    [-5.67, -1.017, 'lounge'],
    [0.715, 4.57, 'lounge'],
    [8.016, 10.448, 'perch'],
  ],
  lamps: [-6.018, 0.261, 7.67],
  shelter: [
    [-5.384, 1.046],
    [1.692, 4.558],
  ],
  drifts: [
    [-9.62, 0.47, 1.681, 0.38],
    [-7.83, 0.202, 3.27, 0.37],
    [-6.12, 0.698, 2.42, 0.21],
    [-3.21, 0.56, 3.85, 0.157],
    [0.325, 0.371, 2.78, 0.21],
    [3.604, 0.526, 3.48, 0.28],
    [5.61, 0.236, 2.61, 0.216],
    [7.6, 0.754, 2.65, 0.321],
    [9.51, 0.431, 2.24, 0.41],
  ],
}

// A raised gallery at the wide end has its own low approach step.
// Two bays at promenade level keep the same view and clear access.
const glade: Plan = {
  id: 'glade',
  width: 32,
  depth: 10,
  height: 6.8,
  edge: [
    [-15.73, -2.182, 0.82],
    [-14.51, -3.23, 2.79],
    [-11.612, -4.271, 3.652],
    [-9.313, -4.423, 2.702],
    [-6.571, -3.767, 0.195],
    [-3.64, -3.14, -0.828],
    [-0.17, -3.423, -1.038],
    [3.421, -4.605, -0.636],
    [5.795, -4.584, 0.914],
    [8.875, -4.14, 2.442],
    [11.132, -3.862, 2.211],
    [13.493, -2.51, 0.361],
    [15.721, -1.948, -0.148],
  ],
  trees: [
    [-11.34, -0.36, 'sail'],
    [9.74, -0.756, 'fan'],
  ],
  seats: [
    [-8.218, -5.572, 'perch'],
    [-4.37, 2.732, 'gallery'],
    [6.341, 9.909, 'lounge'],
    [12.202, 15.093, 'perch'],
  ],
  lamps: [-8.531, -5.064, 3.411, 11.722],
  shelter: [
    [-7.105, -1.881],
    [-1.031, 5.401],
    [12.671, 15.344],
  ],
  drifts: [
    [-14.049, 0.461, 1.84, 0.74],
    [-12.91, 0.731, 2.87, 0.91],
    [-11.18, 0.233, 3.821, 0.811],
    [-9.671, 0.63, 2.34, 0.74],
    [-7.112, 0.333, 2.68, 0.427],
    [-3.29, 0.53, 4.691, 0.279],
    [0.84, 0.517, 2.68, 0.366],
    [3.799, 0.414, 2.647, 0.484],
    [5.861, 0.632, 3.267, 0.542],
    [7.851, 0.262, 3.47, 0.415],
    [9.571, 0.761, 3.97, 0.691],
    [10.514, 0.161, 2.651, 0.443],
    [12.517, 0.398, 1.865, 0.344],
    [13.197, 0.716, 1.81, 0.218],
    [14.432, 0.417, 1.474, 0.223],
  ],
}

export const plans = [hedge, grove, glade]
