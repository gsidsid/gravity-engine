import { tile } from '../../port/kit'
import { down, up, ink } from '../../urban/admiralty/works'
import { hatch, rib, type Bay } from './bays'

/** A pressure-relief opening between solid machine floors. Keep the
 * bearing plate intact above and below, and set the dark intake grille
 * behind the sloping throat. The angled blades cannot cross the skin
 * even at the short side of a pinched tower. */
export function intake(f: Bay) {
  const {d,at,n,h,left,right,outer,key,edge,coat}=f
  const {t,mid,fine,ice,dry}=d
  const width=right-left
  const l=left+width*(key%2===0?.228:.119)
  const r=right-width*(key%2===0?.156:.234)
  const height=Math.min(h*.651,dry?58:ice?41:49)
  const base=(h-height)*(key%2===0?.314:.706)
  const head=base+height
  const cut=Math.min((r-l)*.112,height*.111,3.18)
  const a=l+cut,b=r-cut,y=base+cut,top=head-cut
  const z=cut
  outer(coat,0,base)
  outer(key%3===1?d.lip:coat,head,h)
  // The two side strips follow the taper and absorb its drift. Only the
  // back of the pocket is rectangular enough to accept a grille sheet.
  d.quad(coat,at(edge(0,base),base),at(l,base),at(l,head),at(edge(0,head),head),n)
  d.quad(coat,at(r,base),at(edge(1,base),base),at(edge(1,head),head),at(r,head),n)
  d.quad(d.spine,at(l,base),at(r,base),at(b,y,z),at(a,y,z),up)
  d.quad(d.p.dark,at(l,head),at(r,head),at(b,top,z),at(a,top,z),down)
  d.quad(d.lip,at(l,base),at(l,head),at(a,top,z),at(a,y,z),n)
  d.quad(d.p.frame,at(r,base),at(r,head),at(b,top,z),at(b,y,z),n)
  f.sheet(tile.vent,dry?0x52413b:ice?0x475360:0x354749,a,b,y,top,z)
  const count=Math.min(fine?13:mid?8:3,Math.max(2,Math.floor((top-y)/(ice?3.04:4.716))))
  const pitch=(top-y)/count
  const reach=Math.min(pitch*.542,z*.876)
  const mask=ice?d.spine:dry?d.lip:d.p.frame
  for(let i=0;i<count;i++) {
    const u=y+pitch*(i+.831),v=u-reach
    d.quad(i%4===1?d.p.frame:mask,at(a,u,z),at(b,u,z),at(b,v,z-reach),at(a,v,z-reach),n)
    if (!mid)continue
    const foot=v-Math.min(.413,pitch*.144)
    f.wall(ink,a,b,foot,v,z-reach)
    d.quad(d.p.dark,at(a,foot,z-reach),at(b,foot,z-reach),at(b,foot,z),at(a,foot,z),down)
    for(const x of [a,b])d.quad(d.p.frame,at(x,foot,z),at(x,foot,z-reach),
      at(x,v,z-reach),at(x,u,z),x===a?f.opposite:f.tangent)
  }
  if (!mid)return
  const braces=Math.min(fine?4:2,Math.floor((b-a)/(ice?8:12)))
  for(let i=0;i<braces;i++) {
    const x=a+(b-a)*(i+1)/(braces+1)
    rib(f,[[x,y+.061],[x,top-.061]],z,z*.907,Math.min(.961,(b-a)*.071),d.spine)
  }
  if (!fine || h-head<4.57)return
  // Recess the lock and service way below the next slab by mounting
  // on the grille floor. They remain within the outer plane in flight.
  const wide=Math.min(3.64,(b-a)*.139)
  const x=a+(b-a)*(key%2===1?.117:.863)
  const level=y+Math.min((top-y)*.149,4.02)
  const size=Math.min(level-y,2.049)
  const centre=hatch(f,x,level,wide,size,z,z*.642,d.service)
  const pad=Math.min(wide*.217,.727)
  const pos=(sign: number): [number,number,number]=>[
    centre[0]+f.tangent[0]*pad*sign,centre[1],centre[2]+f.tangent[2]*pad*sign,
  ]
  t.beam(d.lip,pos(-1),pos(1),.131,.163)
}
