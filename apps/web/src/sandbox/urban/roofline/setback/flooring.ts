import { type Shell, type Coating, Y } from '../../../vessel/geometry'
import type { Terrace } from './lot'

// Surface drawings share the walls' UV channel but carry distances in metres
// along the room's two axes. The same date and wear field crosses the facets
// of the landing, without registering a separate texture per building.
export const stone = 0, timber = 1, service = 2, mineral = 3
export const floorUv = (style: number, z: number) => -49.5 - style - z / 256

type Surface = [paint: Coating, finish: number]
function finish({ d, use }: Terrace, code: number): Surface {
  const { ice, dry } = d
  if (code >= 10 && code < 20) {
    // Trolley traffic, oil-tolerant with a keyed aggregate surface.
    return [[ice ? 0x50646b : dry ? 0x64544a : 0x475451, .63, 74], service]
  }
  if (code === 2 || code === 20 || code === 21 || (ice && code === 5)) {
    // Pale, slip-resistant finish round the pool and on the exercise run.
    return [[ice ? 0xaabdc1 : dry ? 0xc8ad88 : 0xb5b395, .486, 74], mineral]
  }
  if (code === 23 || (code === 4 && dry)) {
    return [[dry ? 0x786345 : 0x415458, .338, 74], stone]
  }
  const tone = ice ? (use === 4 ? 0x876147 : 0x735546) :
    dry ? (code === 25 ? 0x865340 : 0x9f714b) :
      code === 3 || code === 22 ? 0xaf8054 : code === 0 ? 0x976747 : 0x8e6e50
  return [[tone, .493, 74], timber]
}

// Diffuse occlusion at the feet of the real fixtures. The shop calls this
// after fitting its equipment, while both are in shop coordinates. A lamp
// can still illuminate this floor, and the sun can still travel across it.
// A low flange shades a narrow strip and a distant canopy a broad, pale
// patch. Use the darkest contact, independent of tessellation and overlap.
function ambient(g: Shell, begin: number, a: number, r: number, nx: number, nz: number) {
  const shade = new Float32Array((nx + 1) * (nz + 1))
  const { pos, idx } = g
  const sx = .5*nx/a, sz = .5*nz/r
  const spread = .59 / Math.min(sx,sz)
  function deposit(x: number, z: number, y: number) {
    const radius = spread + .186 + .641 * y
    const k = 1 / (radius * radius)
    const strength = .92 / (1 + 1.7 * y)
    const left = Math.max(0, Math.ceil((x + a - radius) * sx))
    const right = Math.min(nx, Math.floor((x + a + radius) * sx))
    const top = Math.max(0, Math.ceil((z + r - radius) * sz))
    const end = Math.min(nz, Math.floor((z + r + radius) * sz))
    for (let j = top; j <= end; j++) {
      const v = j/sz - r - z
      for (let i = left; i <= right; i++) {
        const u = i/sx - a - x
        const w = 1-(u*u+v*v)*k
        const p = j*(nx+1) + i
        if(w>0)shade[p]=Math.max(shade[p],strength*w*w)
      }
    }
  }
  // Sample exposed runs and the inside of a wide base. Tiny contact points
  // at the ends of legs would disappear if only pixel centres were tested.
  for (let k=begin; k<idx.length; k+=3) {
    const i=idx[k]*3, j=idx[k+1]*3, l=idx[k+2]*3
    const y=Math.max(0,Math.min(pos[i+1],pos[j+1],pos[l+1]))
    if (y>3.81) continue
    const x=pos[i], z=pos[i+2], dx=pos[j]-x, dz=pos[j+2]-z
    const bx=pos[l]-x, bz=pos[l+2]-z
    const run=Math.max(Math.abs(dx),Math.abs(dz),Math.abs(bx),Math.abs(bz))
    const step=.25+.38*y
    if (run<=step) {
      // Fine fittings generally share all but one corner with a neighbour.
      if(y<.42||run>.22)deposit(x+(dx+bx)/3,z+(dz+bz)/3,(pos[i+1]+pos[j+1]+pos[l+1])/3)
      continue
    }
    const count=Math.ceil(run/step)
    const deep= Math.abs(dx*bz-dz*bx) > .32*run
    for (let m=0; m<=count; m++) {
      const u=m/count
      const last=count-m
      for(let n=0;n<=last;n+=deep?1:Math.max(1,last)){
        const v=n/count
        deposit(x+u*dx+v*bx,z+u*dz+v*bz,
          Math.max(0,(1-u-v)*pos[i+1]+u*pos[j+1]+v*pos[l+1]))
      }
    }
  }
  return shade
}

// Shared, indexed grid under the occupied zone only. The surface is level
// with the route and the outside roof. Its perimeter replaces a matching
// opening in the membrane rather than drawing on top of a slab.
export function flooring(s: Terrace, code: number, first: number) {
  const { d, a, r, width, depth } = s
  if (!d.mid) return
  const g = d.t
  const [m,kind] = finish(s,code)
  const step = d.fine ? Math.max(.298,Math.sqrt(width*depth/1150)) :
                        Math.max(1.19,Math.sqrt(width*depth/112))
  const nx = Math.ceil(width/step), nz = Math.ceil(depth/step)
  const shade = ambient(g,first,a,r,nx,nz)
  const base = g.pos.length/3
  const { tint } = g.content()
  for (let j=0; j<=nz; j++) {
    const z = -r + depth*j/nz
    for (let i=0; i<=nx; i++) {
      const x = -a + width*i/nx
      const id = g.vertex([x,0,z],Y,m,-1-x/256,floorUv(kind,z))
      tint[4*id+3] = 1-shade[id-base]
      if (i && j) {
        const p = id-nx-2
        // Babylon front faces are wound opposite the outward normal.
        g.idx.push(p,p+1,id, p,id,id-1)
      }
    }
  }
  g.flats.push([base,(nx+1)*(nz+1)])
}
