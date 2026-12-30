import type { PortTheme } from '../../berths/reserve'
import type { Plan } from '../../frontage/inlay'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { Y, type Coating } from '../../vessel/geometry'

export const across = 5.22,
  way = 6.07,
  stop = 12.36
export const hands = [-1, 1] as const

// A small family of paving stones is quarried in each region. The
// occupied side of the walk is always darker than its open kerb.
const surfaces = {
  alpine: {
    paver: 0x777670,
    walk: 0x979285,
    asphalt: 0x353c40,
    track: 0x444d51,
    seam: 0x242d32,
    shade: 0x404b4c,
    paint: 0xd0ccba,
    trim: 0xa49978,
    dye: [0x556661, 0x736954, 0x505d67, 0x70584b],
    lamp: 0xbfe0c9,
    caution: 0xffa850,
  },
  badlands: {
    paver: 0x866c5b,
    walk: 0xa58b72,
    asphalt: 0x423c38,
    track: 0x524841,
    seam: 0x302725,
    shade: 0x53413a,
    paint: 0xd9c8b2,
    trim: 0xcc9145,
    dye: [0x845c4a, 0x7a6242, 0x5f605c, 0x7d4932],
    lamp: 0x88d8ce,
    caution: 0xff9e41,
  },
  ice: {
    paver: 0x707b82,
    walk: 0x929fa7,
    asphalt: 0x303a43,
    track: 0x414e58,
    seam: 0x1d292e,
    shade: 0x3e4c55,
    paint: 0xc7d3d9,
    trim: 0xcd783c,
    dye: [0x476370, 0x636677, 0x445963, 0x815441],
    lamp: 0x8bdbf3,
    caution: 0xff922f,
  },
}
export const palette = (theme: PortTheme) => surfaces[theme]
export type Paint = ReturnType<typeof palette>

export function mix(a: number, b: number, t: number) {
  const channel = (k: number) => Math.round(((a >> k) & 255) * (1 - t) + ((b >> k) & 255) * t)
  return channel(16) * 65536 + channel(8) * 256 + channel(0)
}
type Stock = (color: number) => Coating
// These roughness tags select the measured quarry pitches in streetWear.
// Reuse them across the worker inlay, the shared walking sheets and the
// plain middle distance of a bridge. Individually laid stones keep their
// own geometry and do not need a second layer of relief.
const quarried = (roughness: number): Stock => (rgb) => [rgb, roughness, 78]
const slate = quarried(.753), screed = quarried(.778), heated = quarried(.793)
export const streetStone = (p: Paint) => p === surfaces.ice ? heated : p === surfaces.badlands ? screed : slate
type Shade = (x: number, z: number) => number

// Draw the cut face itself, once. Vertex tint carries sky visibility
// through each return to the wall, leaving material and roughness intact.
export function fill(g: Works, outline: Plan[], tint: number | Shade, coat: Stock = metal.grit) {
  let area = 0
  const first = g.g.pos.length / 3
  for (let k = 0; k < outline.length; k++) {
    const [x, z] = outline[k],
      [u, v] = outline[(k + 1) % outline.length]
    area += x * v - u * z
    g.g.vertex([x, 0, z], Y, coat(typeof tint === 'number' ? tint : tint(x, z)))
  }
  for (let k = 2; k < outline.length; k++)
    g.g.idx.push(first, first + (area < 0 ? k : k - 1), first + (area < 0 ? k - 1 : k))
}

export function strip(
  g: Works,
  l: number,
  r: number,
  a: number,
  b: number,
  tint: number,
  coat: Stock = metal.grit,
) {
  fill(
    g,
    [
      [l, a],
      [r, a],
      [r, b],
      [l, b],
    ],
    tint,
    coat,
  )
}

export function boundary(u: number, v: number): Plan[] {
  const e = u - u / 28,
    n = v - v / 17
  return [
    [-e, -v],
    [e, -v],
    [u, -n],
    [u, n],
    [e, v],
    [-e, v],
    [-u, n],
    [-u, -n],
  ]
}
