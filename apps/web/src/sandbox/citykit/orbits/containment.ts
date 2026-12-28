import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, add, sub, mul, Y } from '../../vessel/geometry'
import { stock, surface } from '../../urban/terminal/profiles'
import { radialCut } from '../mobility/interlock.ts'
import { exchange, type Mark } from './alignment.ts'

const galv=metal.satin(0x889397),oxide=metal.enamel(0x86442c)
const dark=metal.carbon(0x323b40),shoulder=metal.grit(0x5b6465)
const gasket=metal.elastic(0x1d2426)
const white=metal.ceramic(0xd5d9d3),honey=metal.amber(0xd6ad42)
const amber=metal.optic(0xe89c41),milk=metal.optic(0xcde3d7)
type Rib=[offset:number,y:number,metal:Coating]

// Section offsets are measured from the surveyed axis. The first
// material is on the upper return. All other faces follow in order.
const rolled:Rib[]=[
  [6.157,2.108,galv],[6.293,2.108,shoulder],[6.343,2.058,dark],
  [6.343,1.927,dark],[6.104,1.927,galv],[6.104,2.055,galv],
]
const snow:Rib[]=[
  [6.064,2.194,white],[6.371,2.194,galv],[6.371,1.848,dark],
  [6.173,1.848,galv],[6.173,1.961,white],[6.064,2.07,white],
]
const press:Rib[]=[
  [6.113,2.121,galv],[6.317,2.121,oxide],[6.317,1.582,dark],
  [6.168,1.582,oxide],[6.058,1.692,galv],[6.193,1.827,dark],
  [6.193,1.873,oxide],[6.058,2.008,galv],
]
const cable:Rib[]=[
  [6.158,1.681,shoulder],[6.264,1.681,galv],[6.264,1.602,dark],[6.158,1.602,galv],
]
const frostLip:Rib[]=[
  [6.291,1.749,galv],[6.366,1.749,dark],[6.366,1.428,galv],[6.291,1.503,white],
]

export function containment(g:Works,theme:PortTheme,lod:number,a:Mark,b:Mark,s:number,
  cut:(m:Mark,offset:number,y:number)=>V){
  if(!lod||s<0&&a.opening)return
  const t=stock[theme],fine=lod===2,ice=theme==='ice',dry=theme==='badlands'
  const gap=radialCut(a,s),n:V=[-a.dz,0,a.dx],u:V=[a.dx,0,a.dz]
  const at=(f:number,w:number,y:number)=>{
    const p=cut(a,s*w,y)
    return add(p,mul(sub(cut(b,s*w,y),p),f))
  }
  // The punched rail follows both grade and mitre. End the profile
  // and the post pattern separately on either side of an open merge.
  const run=(l:number,r:number,head:boolean,tail:boolean)=>{
    const length=(r-l)*a.length
    if(length<.04)return
    const strip=(profile:Rib[])=>{
      const left=profile.map(([w,h])=>at(l,w,h)),right=profile.map(([w,h])=>at(r,w,h))
      for(let i=0;i<profile.length;i++){
        const k=(i+1)%profile.length,[w,h,m]=profile[i]
        const dw=profile[k][0]-w,dy=profile[k][1]-h
        surface(g,m,left[i],right[i],right[k],left[k],[-n[0]*s*dy,dw,-n[2]*s*dy])
      }
      // The folded W and the heated return are concave. Fan from a
      // point in the continuous back web, never across the open groove.
      if(!head&&!tail)return
      const centre=profile===press?[6.264,1.86]:profile===snow?[6.26,2.075]:
        profile.reduce(([x,y],[w,h])=>[x+w/profile.length,y+h/profile.length],[0,0])
      const close=(row:V[],f:number,d:number)=>{
        const c=at(f,centre[0],centre[1])
        for(let i=0;i<row.length;i++)g.g.face([row[i],row[(i+1)%row.length],c],t.frame,mul(u,d))
      }
      if(head)close(left,l,-1)
      if(tail)close(right,r,1)
    }
    strip(ice?snow:dry?press:rolled)
    if(!dry)strip(ice?frostLip:cable)
    if(length<.41)return
    const count=Math.max(1,Math.round(length/(ice?4.9:dry?5.7:6.8)))
    for(let i=0;i<count;i++){
      const f=l+(i+.5)*(r-l)/count
      const block=(m:Coating,w:number,y:number,xSize:number,height:number,depth:number)=>{
        g.g.box(m,at(f,w,y),[xSize,height,depth],0,[u,Y,n])
      }
      block(ice?t.rib:dry?dark:t.frame,6.247,ice?1.559:1.612,.186,ice?.818:.782,ice?.121:.146)
      if(!fine)continue
      block(t.flank,6.214,1.316,Math.min(.392,length*.803),.143,.316)
      block(gasket,6.144,1.502,.129,.287,.116)
      block(galv,6.054,1.498,.101,.197,.094)
      block(s>0?honey:white,6.002,1.5,.079,.116,.027)
      // Every fourth bay has a splice cover, paired nuts
      // and a flush, two-sided reflector on the upper flange.
      const station=a.station+a.length*f
      if(length<.82||Math.floor(station/6)%4!==0)continue
      const h=ice?2.194:dry?2.121:2.108
      block(t.flank,6.212,h-.081,.462,.24,.375)
      block(dry?oxide:galv,6.22,h+.038,.33,.104,.292)
      block(s>0?amber:milk,6.03,h-.062,.232,.069,.04)
      for(const q of [-1,1]){
        const centre=add(at(f,6.222,h+.089),mul(u,.112*q))
        g.g.pipe(dark,add(centre,[0,-.029,0]),add(centre,[0,.024,0]),.037,6)
      }
    }
  }
  if(!gap)run(0,1,!!(s<0&&a.t===exchange*.5),!!(s<0&&b.t===-exchange*.5))
  else{
    run(0,gap.from,false,gap.first)
    run(gap.to,1,gap.last,false)
  }
}
