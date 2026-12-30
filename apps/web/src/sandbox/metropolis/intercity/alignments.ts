import type { Point } from './survey'

// Reserve the platform tangents before the city lays its roads and lots.
// Each world has its own passes. Only the horizontal alignment is fixed.
// Platform levels and pier footings follow the current terrain on every load.
export type Alignment = { points: readonly Point[]; stops: readonly number[] }
type Chart = { seed: number; globe: Alignment[]; legacy: Alignment[] }
const iceLocal: Alignment = {
  points: [
    // Follow the shelf along the feeder. A forecourt on the north
    // side of the ravine has no road exit within the driveway grade.
    [4547.984, 4091.394],
    [4343.861, 3901.164],
    [4183.438, 3680.197],
    [4066, 3428],
  ],
  stops: [0, 3],
}
const routes: Partial<Record<string, Chart>> = {
  alpine: {
    seed: 7,
    legacy: [
      {
        points: [
          [-2040, -4120],
          [-1789.12, -4429.12],
          [-1480, -4680],
        ],
        stops: [0, 2],
      },
      {
        points: [
          [-7972.65, -7777.35],
          [-8322.834, -7087.099],
          [-8792.784, -6472.1],
          [-9366.804, -5952.892],
          [-10025.724, -5546.813],
          [-10684.645, -5140.735],
          [-11343.565, -4734.657],
          [-12065.382, -4455.269],
        ],
        stops: [0, 3, 5, 7],
      },
    ],
    globe: [
      {
        points: [
          [-1820, 4300],
          [-2318.72, 4430.08],
          [-2780, 4660],
        ],
        stops: [0, 2],
      },
      {
        points: [
          [-5320.35, -2554.65],
          [-5801.894, -2282.76],
          [-6349.561, -2206.14],
          [-6897.227, -2129.521],
          [-7449.023, -2165.993],
          [-7949.115, -2402.038],
          [-8327.997, -2804.849],
          [-8706.879, -3207.661],
          [-9206.971, -3443.706],
          [-9707.063, -3679.751],
        ],
        stops: [0, 4, 7, 9],
      },
    ],
  },
  badlands: {
    seed: 39,
    legacy: [
      {
        points: [
          [1860, 2040],
          [2173, 1929],
          [2450, 1740],
        ],
        stops: [0, 2],
      },
      {
        points: [
          [-7437.15, 3972.15],
          [-7868.845, 4614.58],
          [-8410.241, 5167.722],
          [-9043.257, 5613.105],
          [-9746.755, 5935.854],
          [-10450.253, 6258.603],
          [-11153.75, 6581.352],
          [-11857.248, 6904.102],
          [-12607.733, 7093.439],
        ],
        stops: [0, 4, 6, 8],
      },
    ],
    globe: [
      {
        // Keep the port platform east of the spoke to the new plant.
        points: [
          [2000, 2040],
          [2340, 1896],
          [2740, 1660],
        ],
        stops: [0, 2],
      },
      {
        // Round the south side of the industrial parcel at (5920, 2800)
        // before joining the original valley alignment.
        points: [
          [5110, 3030],
          [5710, 3330],
          [6380, 3490],
          [7100, 3680],
          [7860, 3800],
          [8620, 4040],
          [9430, 4330],
          [10270, 4630],
          [11110, 4690],
        ],
        stops: [0, 3, 5, 8],
      },
    ],
  },
  ice: {
    seed: 50,
    legacy: [
      iceLocal,
      {
        points: [
          [5792.85, 5862.15],
          [6133.363, 6557.223],
          [6341.7, 7302.657],
          [6682.213, 7997.73],
          [6890.551, 8743.164],
          [7098.888, 9488.598],
          [7307.226, 10234.032],
          [7515.563, 10979.466],
          [7723.9, 11724.899],
        ],
        stops: [0, 2, 4, 6, 8],
      },
    ],
    globe: [
      // On the globe the upper platform follows the ridge far enough
      // east that both courts can reach the road on the same grade.
      {
        points: [
          [3520, 2890],
          [3724.41, 3133.6],
          [3964.6, 3342.01],
          [4106.48, 3438.41],
        ],
        stops: [0, 3],
      },
      // Skirt the ridge to keep the station foundations on the saddle.
      {
        points: [
          [10580, -825],
          [10430, -100],
          [10590, 650],
          [11040, 1430],
          [11624.22, 2075.246],
          [12212.278, 2760.718],
          [12814.735, 3366.991],
          [13538.557, 3573.708],
          [14291.178, 3622.025],
        ],
        stops: [0, 2, 4, 6, 8],
      },
    ],
  },
}

export function rightsOfWay(theme: string, seed: number, globe = false) {
  const row = routes[theme]
  return row?.seed === seed ? (globe ? row.globe : row.legacy) : undefined
}
