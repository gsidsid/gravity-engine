import type { Inlay } from './inlay'
import { coat, type Works } from '../port/kit'
import { type V, add, mul, unit, cross } from '../vessel/geometry'
import { finish, clad } from './stock'

// Flightline wayfinding. Each profile is a solid ribbon with its own
// outside and inside corners, including the counters in R, A and B.
// Coordinates are in cap-height units. No seven-segment approximation
// or raster scaling at the large, overhead angle.
type Point = [number, number]
type Station = [number, number, number, number]
type Ribbon = Station[]
type Glyph = { width: number; strokes: Ribbon[] }

const wall: Ribbon = [
  [0, 0, 0.163, 0],
  [0, 1, 0.163, 1],
]
const upper: Ribbon = [
  [0.163, 0, 0.163, 0.145],
  [0.568, 0, 0.496, 0.145],
  [0.73, 0.158, 0.568, 0.214],
  [0.73, 0.413, 0.568, 0.362],
  [0.569, 0.565, 0.499, 0.422],
  [0.163, 0.565, 0.163, 0.422],
]
const dome: Ribbon = [...upper.slice(0, 4), [0.625, 0.493, 0.499, 0.422], [0.163, 0.493, 0.163, 0.422]]
const bottom: Ribbon = [
  [0.163, 0.493, 0.163, 0.565],
  [0.625, 0.493, 0.499, 0.565],
  [0.745, 0.578, 0.575, 0.639],
  [0.745, 0.843, 0.575, 0.784],
  [0.578, 1, 0.494, 0.855],
  [0.163, 1, 0.163, 0.855],
]
const loop: Ribbon = [
  [0.735, 0.276, 0.563, 0.276],
  [0.735, 0.163, 0.563, 0.218],
  [0.561, 0, 0.489, 0.15],
  [0.17, 0, 0.24, 0.15],
  [0, 0.163, 0.162, 0.218],
  [0, 0.834, 0.162, 0.785],
  [0.168, 1, 0.237, 0.851],
  [0.568, 1, 0.491, 0.851],
  [0.735, 0.84, 0.563, 0.785],
  [0.735, 0.717, 0.563, 0.717],
]
const atlas: Record<string, Glyph> = {
  R: {
    width: 0.774,
    strokes: [
      wall,
      upper,
      [
        [0.288, 0.565, 0.484, 0.565],
        [0.581, 1, 0.779, 1],
      ],
    ],
  },
  A: {
    width: 0.771,
    strokes: [
      [
        [0, 1, 0.16, 1],
        [0, 0.165, 0.16, 0.223],
        [0.177, 0, 0.245, 0.15],
        [0.602, 0, 0.528, 0.15],
        [0.771, 0.165, 0.608, 0.223],
        [0.771, 1, 0.608, 1],
      ],
      [
        [0.16, 0.529, 0.16, 0.676],
        [0.608, 0.529, 0.608, 0.676],
      ],
    ],
  },
  B: { width: 0.745, strokes: [wall, dome, bottom] },
  C: { width: 0.735, strokes: [loop] },
  '0': {
    width: 0.735,
    strokes: [
      loop,
      [
        [0.735, 0.276, 0.563, 0.276],
        [0.735, 0.717, 0.563, 0.717],
      ],
    ],
  },
  '1': {
    width: 0.521,
    strokes: [
      [
        [0, 0.196, 0, 0.39],
        [0.308, 0, 0.308, 0.193],
      ],
      [
        [0.308, 0, 0.486, 0],
        [0.308, 1, 0.486, 1],
      ],
    ],
  },
  '2': {
    width: 0.745,
    strokes: [
      [
        [0, 0.301, 0.164, 0.301],
        [0, 0.167, 0.164, 0.217],
        [0.168, 0, 0.233, 0.15],
        [0.581, 0, 0.508, 0.15],
        [0.745, 0.158, 0.58, 0.218],
        [0.745, 0.404, 0.58, 0.343],
        [0.604, 0.535, 0.523, 0.404],
        [0.221, 0.657, 0.146, 0.519],
        [0.164, 0.708, 0, 0.656],
        [0.164, 0.851, 0, 1],
        [0.745, 0.851, 0.745, 1],
      ],
    ],
  },
  '3': {
    width: 0.746,
    strokes: [
      [
        [0, 0.266, 0.167, 0.266],
        [0, 0.149, 0.167, 0.212],
        [0.163, 0, 0.231, 0.15],
        ...dome.slice(1, -1),
        [0.274, 0.493, 0.274, 0.422],
      ],
      [
        [0.274, 0.493, 0.274, 0.565],
        ...bottom.slice(1, -1),
        [0.145, 1, 0.211, 0.855],
        [0, 0.86, 0.167, 0.791],
        [0, 0.72, 0.167, 0.72],
      ],
    ],
  },
  L: {
    width: 0.623,
    strokes: [
      wall,
      [
        [0.163, 0.851, 0.163, 1],
        [0.623, 0.851, 0.623, 1],
      ],
    ],
  },
  I: { width: 0.163, strokes: [wall] },
  F: {
    width: 0.635,
    strokes: [
      wall,
      [
        [0.163, 0, 0.163, 0.15],
        [0.635, 0, 0.635, 0.15],
      ],
      [
        [0.163, 0.426, 0.163, 0.574],
        [0.556, 0.426, 0.556, 0.574],
      ],
    ],
  },
  T: {
    width: 0.71,
    strokes: [
      [
        [0, 0, 0, 0.152],
        [0.71, 0, 0.71, 0.152],
      ],
      [
        [0.268, 0.152, 0.443, 0.152],
        [0.268, 1, 0.443, 1],
      ],
    ],
  },
}

export function outlines(text: string) {
  const run = [...text].map((c) => atlas[c])
  const width = run.reduce((w, ch) => w + ch.width + 0.153, -0.153)
  let x = -0.5 * width
  const paths: Point[][] = []
  for (const glyph of run) {
    for (const line of glyph.strokes) {
      for (let j = 0; j + 1 < line.length; j++) {
        const [a, b, c, d] = line[j],
          [e, f, h, k] = line[j + 1]
        paths.push([
          [a + x, b - 0.5],
          [e + x, f - 0.5],
          [h + x, k - 0.5],
          [c + x, d - 0.5],
        ])
      }
    }
    x += glyph.width + 0.153
  }
  return { width, paths }
}

export function letters(
  g: Works,
  text: string,
  center: V,
  side: V,
  down: V,
  height: number,
  color: number,
  illuminated = false,
) {
  const n = unit(cross(down, side))
  const { paths, width } = outlines(text)
  const v = ([a, b]: Point) => add(center, add(mul(side, a * height), mul(down, b * height)))
  clad(g, illuminated ? finish.guide : finish.paint, () => {
    for (const path of paths) g.g.face(path.map(v), coat(color), n)
  })
  return width * height
}

export function write(
  d: Inlay,
  text: string,
  x: number,
  z: number,
  h: number,
  color: number,
  treatment = finish.paint,
) {
  for (const stroke of outlines(text).paths) {
    d.cut(
      stroke.map(([u, v]) => [x + h * u, z + h * v]),
      color,
      treatment,
    )
  }
}
