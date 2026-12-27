import type { V } from '../../vessel/geometry'
import type { Drawing, Point } from '../../urban/estates/drawing'
import { outline } from '../../urban/estates/drawing'
import type { Wing } from '../../urban/estates/sections'

export type Course = {
  point: Point
  normal: V
  // The run from this node to the next is part of the bend.
  rolled: boolean
}
const tangent = ([a,b]: Point, [c,d]: Point): Point => {
  const r = 1/Math.hypot(c-a,d-b)
  return [(c-a)*r,(d-b)*r]
}

/**
 * Cut a flat 45° land on exposed square corners. Long diagonals are
 * doors or stair galleries, so only their ends are dressed. The contact
 * line of every straight wall and the outside cadastral limits are fixed.
 * Inset and outer rows share a station count, even at very tight returns.
 */
export function course(wing: Wing, cut: number, lod: number, inset = 0): Course[] {
  const [l,r,b,f,,,use] = wing
  const size = Math.min(r-l,f-b)
  const bevel = cut || Math.min(size*.079,
    use==='lift' ? .83 : use==='pier' ? .52 : use==='lab' ? 1.38 : 1.18)
  const raw = outline(wing,bevel,inset)
  // The narrow edge break is for a grazing highlight on the metal lip.
  // Never interpolate the normal across the flat 45-degree land itself.
  const roll = use==='pier' ? .035 : .059
  const steps = lod===2 ? 1 : 0
  const path: Course[] = []
  for (let j=0; j<raw.length; j++) {
    const p = raw[j], start = raw[(j+raw.length-1)%raw.length], end = raw[(j+1)%raw.length]
    const [a,b] = tangent(start,p), [c,d] = tangent(p,end)
    if (!steps) {
      path.push({point:p,normal:[-d,0,c],rolled:false})
      continue
    }
    const angle = Math.acos(Math.max(-1,Math.min(1,a*c+b*d)))
    const q = Math.tan(angle*.5)
    const run = Math.min(Math.hypot(start[0]-p[0],start[1]-p[1]),Math.hypot(end[0]-p[0],end[1]-p[1]))
    const radius = Math.min(Math.max(.027,roll-.034*inset),.4*run/q)
    const x = p[0]-a*q*radius+b*radius
    const z = p[1]-b*q*radius-a*radius
    for (let k=0; k<=steps; ++k) {
      const h = angle*k/steps, cs = Math.cos(h), sn = Math.sin(h)
      const u = k===steps ? -d : -b*cs+a*sn, v = k===steps ? c : a*cs+b*sn
      // Straight axis-aligned runs use exact coordinates. Even a 1 ulp
      // offset would make elevation() treat a long wall as a corner.
      const px = (a===0 && !k || c===0 && k===steps) ? p[0] : x+radius*u
      const pz = (b===0 && !k || d===0 && k===steps) ? p[1] : z+radius*v
      path.push({point:[px,pz],normal:[u,0,v],rolled:k<steps})
    }
  }
  return path
}

export function returnWall(site: Drawing, wing: Wing, a: Course, b: Course, top: number) {
  const {g,p,concrete,hot,cold} = site
  const [x,z] = a.point, [u,v] = b.point
  const [, , , , lo, , type] = wing
  const metal = type==='plant'||type==='lift'
  const skin = metal ? p.frame : type==='pier'||cold ? concrete : hot ? p.flank : p.shell
  if (a.rolled) {
    g.g.face([[x,top,z],[u,top,v],[u,lo,v],[x,lo,z]],skin,
      [z-v,0,u-x],[a.normal,b.normal,b.normal,a.normal])
    return
  }
  const span = Math.hypot(u-x,v-z)
  const ax = (u-x)/span, az = (v-z)/span
  const at = (t:number,y:number,d:number):V => [x+ax*t+az*d,y,z+az*t-ax*d]
  const throat = Math.min(.156,span*.104)
  const l = span*(hot ? .26 : cold ? .17 : .34)
  const r = span*(hot ? .81 : cold ? .63 : .72)
  const cap = Math.min((top-lo)*.24,1.23)
  const side:V = [-az,0,ax]
  const band = (s:number,end:number,left:number,right:number,m:typeof skin,bottom=lo,high=top) => {
    g.g.face([at(s,high,left),at(end,high,right),at(end,bottom,right),at(s,bottom,left)],m,side)
  }
  if (!site.lod || span<.512 || top-lo < 4.2) {
    band(0,span,0,0,metal ? p.frame : skin)
    return
  }
  // Folded rainscreen at the arris. All horizontal offsets are real
  // inward cuts, so even a raised flashing cannot grow outside the lot.
  const foot=lo+cap,head=top-cap*.67
  band(0,span,0,0,skin,lo,foot)
  band(0,span,0,0,skin,head,top)
  band(0,l,0,0,skin,foot,head)
  band(l,l+throat,0,throat,p.frame,foot,head)
  band(l+throat,r-throat,throat,throat,site.core,foot,head)
  band(r-throat,r,throat,0,p.flank,foot,head)
  band(r,span,0,0,skin,foot,head)
  for(const y of [foot,head]) {
    g.g.face([at(l,y,0),at(l+throat,y,throat),at(r-throat,y,throat),at(r,y,0)],
      p.frame,[0,y===foot?1:-1,0])
  }
  if(!site.near) return
  const width = r-l-2*throat
  const x0 = l+throat+.33*width
  // Recessed rain leader, composite cable tray or heat-shield support.
  const size = Math.min(width*.38,throat*.68)
  const rail = (a:number,b:number,z:number,d:number,m:typeof skin) =>
    g.g.beam(m,at(x0,a,z),at(x0,b,z),d,d,d*.12)
  rail(foot-.012,head+.012,throat-size*.316,size,cold ? p.rib : hot ? p.flank : p.frame)
  for(let i=foot+.42; i<head-.17; i+=hot?5.4:3.8) {
    rail(i,i+.137,throat-size*.372,size*1.34,p.frame)
    g.g.beam(i===foot+.42 ? site.lining : p.flank,
      at(l+.63*throat,i+.058,throat*.514),at(r-.63*throat,i+.058,throat*.514),
      .057,.067,.006)
  }
}
