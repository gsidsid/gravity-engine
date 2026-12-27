import { address, building, type Capital, type Ward } from '../urban/chart.ts'
import type { Block } from '../port/skyline'
import type { Theme } from '../simulation/worlds.ts'
import { Shell } from '../vessel/geometry.ts'

// Index the ward outlines, not the hundreds of thousands of individual
// addresses. Only a cell that can come into view needs instance matrices.
export type CityCell = {
  x: number, z: number, y: number, radius: number,
  wards: Ward[], low: number, high: number, reach: number,
}
export function* cityCells(city: Capital): Generator<void, CityCell[]> {
  const cells = new Map<number, CityCell>()
  const size = 4096
  let n = 0
  for (const ward of city.wards) {
    if (++n % 512 === 0) yield
    const [x, z, u, v, y, d] = ward
    const a = Math.floor(x / size), b = Math.floor(z / size)
    const key = 65536*a + b
    let cell = cells.get(key)
    if (!cell) {
      cell = {
        x: (a+.5)*size, z: (b+.5)*size, y: 0, radius: 0,
        wards: [], low: Infinity, high: -Infinity, reach: 0,
      }
      cells.set(key, cell)
    }
    cell.wards.push(ward)
    cell.low = Math.min(cell.low, y-d)
    // Above the highest surveyed commission (746 m plus its 22 m deck).
    cell.high = Math.max(cell.high, y+1024)
    const dx = x-cell.x, dz = z-cell.z
    cell.reach = Math.max(cell.reach, Math.sqrt(dx*dx+dz*dz)+Math.sqrt(u*u+v*v))
  }
  const result = Array.from(cells.values())
  for (const cell of result) {
    cell.y = (cell.high+cell.low)*.5
    cell.radius = Math.hypot(cell.reach, cell.high-cell.y)
  }
  return result
}

function palette(theme: Theme) {
  const wall = theme === 'badlands' ? 0x926d59 : 0x889995
  const top = theme === 'ice' ? 0xbac6cd : theme === 'badlands' ? 0xb48d70 : 0xa5b1ae
  const slab = new Shell(), tower = new Shell()
  slab.box([0x424043,.62,0], [0,.5,0], [2,1,2])
  tower.box([wall,.62,0], [0,.42,0], [2,.84,2])
  tower.box([top,.62,0], [0,.92,0], [1.63,.16,1.75])
  const mesh = (g: Shell) => ({
    position: Float32Array.from(g.pos), normal: Float32Array.from(g.norm),
    color: Float32Array.from(g.shades), index: Uint32Array.from(g.idx),
  })
  return { bases: mesh(slab), roofs: mesh(tower) }
}
const models = new Map<Theme, ReturnType<typeof palette>>()

export type CityBounds = { west: number, east: number, north: number, south: number, low: number, high: number }
const empty = (): CityBounds => ({
  west: Infinity, east: -Infinity, north: Infinity, south: -Infinity, low: Infinity, high: -Infinity,
})
function place(bounds: CityBounds, rows: Float32Array, i: number, x: number, z: number, u: number, v: number,
               y: number, h: number, c: number, s: number) {
  rows[i] = c*u
  rows[i+2] = -s*u
  rows[i+5] = h
  rows[i+8] = s*v
  rows[i+10] = c*v
  rows[i+12] = x
  rows[i+13] = y
  rows[i+14] = z
  rows[i+15] = 1
  const dx = Math.abs(rows[i])+Math.abs(rows[i+8]), dz = Math.abs(rows[i+2])+Math.abs(rows[i+10])
  bounds.west = Math.min(bounds.west, rows[i+12]-dx)
  bounds.east = Math.max(bounds.east, rows[i+12]+dx)
  bounds.north = Math.min(bounds.north, rows[i+14]-dz)
  bounds.south = Math.max(bounds.south, rows[i+14]+dz)
  bounds.low = Math.min(bounds.low, rows[i+13])
  bounds.high = Math.max(bounds.high, rows[i+13]+rows[i+5])
}

/** Keep the actual footprint, floor, orientation and roof height of each
 * surveyed address. The closest cell can arrive without the rest of town. */
export function* cityOutline(city: Capital, level: number, theme: Theme, wards: Ward[] = city.wards): Generator<(Block & { bounds: CityBounds }) | undefined> {
  if (!models.has(theme)) models.set(theme, palette(theme))
  const { bases, roofs } = models.get(theme)!
  let count = 0
  for (const ward of wards) count += ward[9]
  const streets = new Float32Array(wards.length*16)
  const houses = new Float32Array(count*16)
  const deck = empty(), skyline = empty()
  let ns = 0, nh = 0, next = 512*16
  for (const ward of wards) {
    const [x,z,u,v,y,d,c,s,start,n] = ward
    if (d > 0) {
      place(deck,streets,ns,x,z,u,v,y-level-d,d,c,s)
      ns += 16
    }
    for (let j = start; j < start + n; j++) {
      const [a,b,w,l,floor,h,cos,sin] = building(ward,address(city,j))
      if (h <= 0) continue
      place(skyline,houses,nh,a,b,w,l,floor-level,h,cos,sin)
      nh += 16
    }
    if (nh >= next) {
      next += 512*16
      yield
    }
  }
  if (nh) yield { ...roofs, bounds: skyline, matrix: houses.subarray(0,nh) }
  if (ns) yield { ...bases, bounds: deck, matrix: streets.subarray(0,ns) }
}
