import { add, mul, cross, unit, type V, type Shell, X,Y } from '../vessel/geometry'

// Units for the line shop are 512 x 128. One cell has a four-texel quiet
// margin in the sampling transform. The same graphics go on cast plates,
// under glass and on illuminated overhead directional signs.
export const label={
  interlock:0, release:1, isolation:2, lift:3, regulator:4,
  warning:5, identity:6, pressure:7, stairs:8, baggage:9, transit:10,
  wayOut:11, door:12, pull:13, return:14, cargo:15,
} as const

/** Markings are printed on a surveyed front face. No z-offset material or
 * stencil that floats clear of its host when viewed along the wall. */
export function legend(g:Shell,id:number,c:V,w:number,h:number,glow=0,x:V=X,y:V=Y) {
  const out=unit(cross(x,y))
  const at=g.pos.length/3
  for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
    const p=add(c,add(mul(x,(u-.5)*w),mul(y,(.5-v)*h)))
    g.vertex(p,out,[0xffffff,glow,80+id],(.12+.76*u)*.25,(.12+.76*v)*.125)
  }
  g.idx.push(at,at+1,at+2,at,at+2,at+3)
}
