import { type Yard, front, sides, ink, rib, zinc } from '../../urban/admiralty/works'
import type { Coating } from '../../vessel/geometry'
import { tile } from '../../port/kit'
import { cast, lamp, pad } from '../fabric/armour'
import { inland, returnWall } from '../harbours/reveal'
import { frost, jade, ribbon, routes, shade, slip } from './finishes'
import { cargo, vestibule } from './vestibule'

export const deck=10.1

// These five walls leave separate passenger and cargo volumes under one
// continuous tie. The passenger lift bank closes off only the back 13.7 m.
// The sidewalk supplies the public floor at zero, including the threshold.
export function terminal(d:Yard,purpose:number) {
  const {box,mid,fine}=d
  const {paint}=routes[purpose]
  pad(d,-26.29,-.44,30.18,43.74,0,8.71,3.61,d.spine,.34)
  pad(d,17.31,-.46,12.22,43.78,0,8.78,1.34,d.alum,.21)
  pad(d,36.19,-.54,10.38,43.8,0,8.93,1.42,d.spine,.28)
  pad(d,0,-16.15,22.4,13.7,0,8.87,1.4,d.service,.316)
  pad(d,0,-.315,84,44.79,8.37,9.43,4.16,shade,.143)
  pad(d,.07,-.26,82.91,44.81,9.26,deck,4.48,d.hull,.18)
  ribbon(d,-26.29,4.73,21.43,21.73,3.45)
  ribbon(d,17.31,4.71,21.43,7.39,3.36)
  ribbon(d,36.19,4.63,21.36,6.61,3.51)
  for(const s of [-1,1] as const){
    const side=returnWall(d,s*41.38,-.17,s)
    ribbon(side,0,4.31,0,31.37,3.09)
    side.box(paint,0,1.932,.076,32.12,.762,.389)
    if(!mid)continue
    for(const j of sides)side.box(frost,15.97*j,4.611,.192,.446,6.811,.73)
    for(let j=-5;j<=5;j++){
      side.box(rib,j*2.93,1.865,.243,2.673,.448,.166)
      if(fine)side.box(d.lip,j*2.93,1.866,.333,1.877,.157,.131)
    }
  }
  ribbon(inland(d,-26.29,-22.31),0,4.331,0,20.8,3.79)
  ribbon(inland(d,17.31,-22.35),0,4.555,0,8.58,4.24)
  ribbon(inland(d,36.19,-22.44),0,4.717,0,6.224,3.243)
  for(const [x,w,z] of [[-26.29,21.11,21.43],[17.31,8.19,21.43],[36.19,6.62,21.36]]){
    box(paint,x,1.821,z+.137,w,.681,.548)
    box(cast,x,7.414,z+.31,w-.4,.465,.992)
    box(jade,x,7.239,z+.682,w-1.214,.281,.453)
    if(mid)for(const s of sides){
      const p=x+s*(w*.5+.34)
      box(d.lip,p,4.305,z+.264,.472,6.218,.751)
      if(fine)for(const k of sides)d.t.pipe(zinc,[p,4.18+k*2.694,z+.577],[p,4.18+k*2.694,z+.697],.153,6)
    }
  }
  vestibule(d,purpose)
  cargo(d)
}

// Small, individually framed openings keep a solid web between office
// bays. The glass and its four metal returns remain at all distances.
function offices(d:Yard,x:number,y:number,z:number,w:number,h:number) {
  const n=Math.max(1,Math.ceil(w/7.7)),pitch=w/n
  const height=Math.min(2.32,h*.762)
  const b=y-height*.5,t=y+height*.5,face=z+.107,back=z-.046
  for(let j=0;j<n;j++){
    const p=x+pitch*((j+.5)-n*.5),width=pitch-.981
    const l=p-width*.5,r=p+width*.5
    d.g.sheet(tile.offices,d.dry?0x6d6052:0x53696b,
      [[l,t,face],[r,t,face],[r,b,face],[l,b,face]],front)
    for(const s of sides){
      const a=s<0?l:r,k=a+s*.094
      d.t.face([[a,b,face],[a,t,face],[k,t+.094,back],[k,b-.094,back]],shade,[s,0,0])
      const u=s<0?b:t,v=u+s*.094
      d.t.face([[l,u,face],[r,u,face],[r+.094,v,back],[l-.094,v,back]],ink,[0,s,0])
    }
    if(!d.mid)continue
    d.box(d.lip,p,t+.038,z+.19,width+.348,.133,.478)
    d.box(d.service,p,b-.067,z+.142,width+.208,.185,.387)
    if(d.fine)for(const s of sides)d.box(zinc,p+s*(width*.5+.049),y,z+.103,.089,height+.063,.262)
  }
}

// Occupied storeys share a structural bay pitch. The top overhang and
// bottom shadow line always return around the four clipped shoulders.
// Pass a single wall for wings looking into another part of the building.
export function suite(d:Yard,x:number,z:number,w:number,v:number,lo:number,hi:number,
  finish:Coating,elevations:'all'|'street'|'through'='all') {
  const cut=Math.min(3.36,w*.128,v*.129)
  pad(d,x,z,w-.39,v-.34,lo,lo+.964,cut*.89,shade,.128)
  pad(d,x,z,w,v,lo+.69,hi-.677,cut,finish,.217)
  pad(d,x,z,w+.682,v+.653,hi-.83,hi,cut+.237,d.alum,.146)
  const n=Math.max(1,Math.floor((hi-lo-1.6)/3.68))
  const pitch=(hi-lo-1.681)/n
  const rear=inland(d,x,z-v*.5)
  for(let j=0;j<n;j++){
    const y=lo+.901+(j+.5)*pitch,h=Math.min(3.193,pitch*.62)
    const length=w-2*cut-1.14
    offices(d,x,y,z+v*.5,length,h)
    if(elevations!=='street')offices(rear,0,y,0,length-.503,h-.073)
    if(elevations==='all')for(const s of [-1,1] as const){
      const end=returnWall(d,x+s*w*.5,z,s)
      offices(end,0,y-.083,0,v-2*cut-1.417,h-.231)
    }
  }
}

// A level bank of heat exchangers. Pale service strips over the fan
// louvres and removable bolts only resolve near the roof.
export function plant(d:Yard,x:number,z:number,w:number,v:number,y:number,n:number) {
  const {box,mid,fine}=d
  pad(d,x,z,w,v,y-.114,y+.67,.631,d.service,.112)
  for(let i=0;i<n;i++){
    const a=x+w*((i+.5)/n-.5)
    box(i%2?d.lip:slip,a,y+.89,z,w/n-.362,.873,v-.728,mid?.117:0)
    if(!mid)continue
    box(ink,a,y+1.321,z,w/n-.638,.103,v-1.177)
    for(let j=-3;j<=3;j++){
      box(j===-3?lamp:d.lip,a,y+1.381,z+j*(v-1.672)*.15,w/n-.767,.129,.194)
      if(fine)for(const s of sides)box(zinc,a+s*(w/n-.912)*.5,y+1.451,z+j*(v-1.672)*.15,.081,.043,.086)
    }
  }
}
