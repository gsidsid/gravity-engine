import { address, building, type Capital } from '../urban/chart.ts'
import type { Block } from '../port/skyline'
import type { Theme } from '../simulation/worlds.ts'
import { Shell } from '../vessel/geometry.ts'

/** The city is not part of the older terminal survey. Keep the actual
 * footprint, floor, orientation and roof height of every nearby address.
 * Work in small groups so even the first survey leaves time for a frame. */
export function* cityOutline(city: Capital, level: number, theme: Theme): Generator<Block | undefined> {
  const wall = theme === 'ice' ? 0x889995 : theme === 'badlands' ? 0x926d59 : 0x889995
  const top = theme === 'ice' ? 0xbac6cd : theme === 'badlands' ? 0xb48d70 : 0xa5b1ae
  const slab = new Shell(), tower = new Shell()
  slab.box([0x424043,.62,0], [0,.5,0], [2,1,2])
  tower.box([wall,.62,0], [0,.42,0], [2,.84,2])
  tower.box([top,.62,0], [0,.92,0], [1.63,.16,1.75])
  const mesh = (g: Shell) => ({
    position: Float32Array.from(g.pos), normal: Float32Array.from(g.norm),
    color: Float32Array.from(g.shades), index: Uint32Array.from(g.idx),
  })
  const bases = mesh(slab), roofs = mesh(tower)
  const streets: number[] = [], houses: number[] = []
  const at = (rows: number[], x: number, z: number, u: number, v: number, y: number, h: number, c: number, s: number) => {
    rows.push(c*u,0,-s*u,0, 0,h,0,0, s*v,0,c*v,0, x,y-level,z,1)
  }
  let n = 0
  for (const ward of city.wards) {
    if (++n % 256 === 0) yield
    const [x,z,u,v,y,d,c,s,start,count] = ward
    if (x*x+z*z > 8000**2) continue
    if (d > 0) at(streets,x,z,u,v,y-d,d,c,s)
    for (let j = start; j < start + count; j++) {
      const [a,b,w,l,floor,h,cos,sin] = building(ward,address(city,j))
      if (h > 0) at(houses,a,b,w,l,floor,h,cos,sin)
    }
    if (houses.length >= 512*16) {
      yield { ...roofs, matrix: Float32Array.from(houses) }
      houses.length = 0
    }
  }
  if (houses.length) yield { ...roofs, matrix: Float32Array.from(houses) }
  if (streets.length) yield { ...bases, matrix: Float32Array.from(streets) }
}
