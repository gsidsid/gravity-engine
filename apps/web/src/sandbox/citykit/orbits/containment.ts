import { incident, roll, routeKey } from '../mobility/abrasion/places'
import { rollGuard } from '../mobility/abrasion/pressing'
import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, type Coating, add, mul, sub, Y } from '../../vessel/geometry'
import { stock } from '../../urban/terminal/profiles'
import { radialCut } from '../mobility/interlock.ts'
import { exchange, type Mark } from './alignment.ts'
import { fairing, type Fairing } from './fairing'
import { grade } from './grade'

const galv=metal.satin(0x889397),oxide=metal.enamel(0x86442c)
const dark=metal.carbon(0x323b40),shoulder=metal.grit(0x5b6465)
const gasket=metal.elastic(0x1d2426)
const white=metal.ceramic(0xd5d9d3),honey=metal.amber(0xd6ad42)
const amber=metal.optic(0xe89c41),milk=metal.optic(0xcde3d7)
type Rib=[offset:number,y:number,metal:Coating]

// Section offsets are measured from the surveyed axis. The first
// material is on the upper return. All other faces follow in order.
const rolled:Rib[]=[
  [6.146,2.108,galv],[6.293,2.108,shoulder],[6.308,2.102,galv],
  [6.337,2.073,shoulder],[6.343,2.058,dark],[6.343,1.952,dark],
  [6.318,1.927,dark],[6.13,1.927,galv],[6.104,1.953,galv],
  [6.104,2.055,white],[6.114,2.076,galv],
]
// Insulated box with the traffic-side return rolled back over a
// protected heating strip. The narrow outside lip intercepts shed ice.
const snow:Rib[]=[
  [6.09,2.194,white],[6.343,2.194,galv],[6.371,2.166,shoulder],
  [6.371,1.882,dark],[6.337,1.848,dark],[6.173,1.848,galv],
  [6.173,1.961,white],[6.064,2.07,galv],[6.064,2.168,white],
]
// Abrasion-resistant W section. Recess the seam between the two
// strike faces. Avoid razor edges on the two outermost folds.
const press:Rib[]=[
  [6.147,2.121,galv],[6.291,2.121,oxide],[6.317,2.095,shoulder],
  [6.317,1.609,oxide],[6.29,1.582,dark],[6.144,1.582,oxide],
  [6.058,1.668,galv],[6.058,1.692,galv],[6.193,1.827,dark],
  [6.193,1.873,oxide],[6.058,2.008,galv],[6.058,2.032,oxide],
]
const cable:Rib[]=[
  [6.178,1.681,shoulder],[6.264,1.681,galv],[6.264,1.602,dark],
  [6.178,1.602,galv],[6.158,1.622,galv],[6.158,1.661,galv],
]
const frostLip:Rib[]=[
  [6.291,1.749,galv],[6.366,1.749,dark],[6.366,1.428,galv],[6.291,1.503,white],
]

// Keep the distant silhouette at the same elevation, breadth and
// bearing. Its simplified closed crown is supported by every fourth shoe.
const crown=(w:number,z:number,y:number,h:number,m:Coating):Rib[]=>[
  [w,y,m],[z,y,shoulder],[z,h,dark],[w,h,galv],
]
const lowRolled=crown(6.104,6.343,2.108,1.927,galv)
const lowSnow=crown(6.064,6.371,2.194,1.848,white)
const lowPress=crown(6.058,6.317,2.121,1.582,oxide)

type Cut=(mark:Mark,w:number,h:number)=>V
export function containment(g:Works,theme:PortTheme,lod:number,a:Mark,b:Mark,s:number,source:Fairing|Cut){
  if(s<0&&a.opening)return
  // A stand-alone fence can still supply the original surveyed centre
  // cut, while the installed deck shares one full set of fairing stations.
  const work=typeof source==='function'?
    fairing(g,a,b,sub([a.x,a.y,a.z],source(a,0,0)),grade(a,b),lod,true):source
  const t=stock[theme],fine=lod===2,ice=theme==='ice',dry=theme==='badlands'
  const gap=radialCut(a,s),n:V=[-a.dz,0,a.dx]
  const at=(f:number,w:number,y:number)=>work.position(f,s*w,y)
  // The punched rail follows both grade and mitre. End the profile
  // and the post pattern separately on either side of an open merge.
  const run=(l:number,r:number,head:boolean,tail:boolean)=>{
    const length=(r-l)*a.length
    if(length<.04)return
    const count=Math.max(1,Math.round(length/(ice?4.9:dry?5.7:6.8)))
    // Strike only a complete rolled panel. The trolley merges, open
    // returns, cold-weather heating strips and beacon seats are fixed.
    const event=lod&&!gap&&!ice&&!head&&!tail&&!a.opening&&count>=3?
      incident(theme,routeKey(Math.floor(a.x/631),Math.floor(a.z/631)),
        a.station+.5*a.length,a.length,4,0):undefined
    const strip=(profile:Rib[])=>{
      const worn=event&&s===event.hand&&event.damage!=='none'&&
        (profile===press||profile===rolled)?event:undefined
      const pitch=length/count,atBay=worn?(1+Math.floor(roll(worn.seed,60)*(count-1)))*pitch:0
      const left=(atBay-.458*pitch)/a.length,right=(atBay+.458*pitch)/a.length
      if(worn)rollGuard(g.g,worn,fine,profile,
        {x:atBay,pitch,depth:dry?.122:.066,drop:dry?.048:.031},{
          begin:left*a.length,end:right*a.length,
          at:(x,w,y)=>at(x/a.length,w,y),tangent:x=>work.basis(x/a.length),
          each:(u,v,draw)=>work.intervals(u/a.length,v/a.length,(x,y)=>draw(x*a.length,y*a.length)),
        })
      for(let i=0;i<profile.length;i++){
        const k=(i+1)%profile.length,[w,h,m]=profile[i]
        const dw=profile[k][0]-w,dy=profile[k][1]-h
        const out:V=[-n[0]*s*dy,dw,-n[2]*s*dy]
        work.face(m,s*w,h,s*profile[k][0],profile[k][1],out,l,worn?left:r)
        if(worn)work.face(m,s*w,h,s*profile[k][0],profile[k][1],out,right,r)
      }
      // The folded W and the heated return are concave. Fan from a
      // point in the continuous back web, never across the open groove.
      if(!head&&!tail)return
      const centre=profile===press?[6.264,1.86]:profile===snow?[6.26,2.075]:
        profile.reduce(([x,y],[w,h])=>[x+w/profile.length,y+h/profile.length],[0,0])
      const close=(f:number,d:number)=>{
        const c=at(f,centre[0],centre[1]),u=work.basis(f)
        const row=profile.map(([w,h])=>at(f,w,h))
        for(let i=0;i<row.length;i++)g.g.face([row[i],row[(i+1)%row.length],c],t.frame,mul(u,d))
      }
      if(head)close(l,-1)
      if(tail)close(r,1)
    }
    if(!lod)strip(ice?lowSnow:dry?lowPress:lowRolled)
    else{
      strip(ice?snow:dry?press:rolled)
      if(!dry)strip(ice?frostLip:cable)
    }
    if(length<.41)return
    for(let i=0;i<count;i++){
      if(!lod&&i%4!==Math.min(1,count-1))continue
      const f=l+(i+.5)*(r-l)/count,u=work.basis(f),n:V=[-u[2],0,u[0]]
      const block=(m:Coating,w:number,y:number,xSize:number,height:number,depth:number)=>{
        const fold=fine&&xSize>.18?Math.min(.018,.2*xSize,.2*height,.2*depth):0
        if(fold&&(height>.7||height<.15&&xSize>.31)){
          g.g.loft(m,[[-height/2,xSize/2,depth/2,fold],[height/2,xSize/2,depth/2,fold]],at(f,w,y),[Y,u,n])
        }else g.g.box(m,at(f,w,y),[xSize,height,depth],fold,[u,Y,n])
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

// Pressed side markers sit in the sacrificial strip with the lens below
// the lip of the die. Keep a similar luminous aperture at medium range.
export function markers(g:Works,theme:PortTheme,lod:number,a:Mark,s:number,work:Fairing){
  if(!lod||s<0&&a.opening)return
  const b=g.g,ice=theme==='ice',dry=theme==='badlands'
  const gap=radialCut(a,s),count=Math.max(1,Math.round(a.length/7))
  const rim=ice?white:dry?oxide:galv,eye=s>0?amber:milk
  for(let i=0;i<count;i++){
    const f=(i+.5)/count
    if(gap&&f>=gap.from-.51/a.length&&f<=gap.to+.51/a.length)continue
    if((a.length/count)<.93)continue
    const u=work.basis(f),n:V=[s*u[2],0,-s*u[0]]
    const p=work.position(f,s*6.043,.669)
    const at=(x:number,y:number,d:number):V=>[
      p[0]+x*u[0]+d*n[0],p[1]+y,p[2]+x*u[2]+d*n[2],
    ]
    const ring=(x:number,y:number,k:number,d:number,top=0):V[]=>k?[
      at(-x+k,y,d+top),at(x-k,y,d+top),at(x,y-k,d+top),
      at(x,-y+k,d),at(x-k,-y,d),at(-x+k,-y,d),at(-x,-y+k,d),at(-x,y-k,d+top),
    ]:[at(-x,y,d),at(x,y,d),at(x,-y,d),at(-x,-y,d)]
    const connect=(l:V[],r:V[],m:Coating)=>{
      // The outline shrinks at every station, including the lens
      // recess. Each face therefore has a positive roadward component.
      for(let k=0;k<l.length;k++){
        const j=(k+1)%l.length
        b.face([l[k],l[j],r[j],r[k]],m,n)
      }
    }
    if(lod===1){
      const lens=ring(.155,.04,0,.081)
      connect(ring(.313,.122,0,-.036),lens,rim)
      b.face(lens,eye,n)
      continue
    }
    const peak=ice?.014:dry?.028:.007
    const back=ring(.313,.122,.058,-.036)
    const shell=ring(.292,.101,.047,.068,peak)
    const face=ring(.271,.08,.031,.089,peak)
    const lip=ring(.173,.052,.019,.089,peak)
    const lens=ring(.16,.039,.011,.076)
    connect(back,shell,dark)
    connect(shell,face,galv)
    connect(face,lip,rim)
    connect(lip,lens,gasket)
    b.face(lens,eye,n)
    for(const x of [-.224,.224])b.pipe(shoulder,at(x,0,.078),at(x,0,.119),.023,6)
    if(ice)for(const x of [-.052,.052])b.box(galv,at(x,0,.083),[.011,.093,.025],0,[u,Y,n])
    if(dry)b.box(oxide,at(0,0,.084),[.34,.014,.024],0,[u,Y,n])

    const station=a.station+a.length*f
    if(Math.floor(station/7)%2||a.length/count<1.25)continue
    // Alpine rain catch, heated frost slot, or replaceable sand vanes.
    // Keep their lowest corner above the steepest cross-joint grade.
    const base=work.position(f,s*5.96,.171)
    const toe=(x:number,y:number,d:number)=>add(base,add(mul(u,x),add(mul(Y,y),mul(n,d))))
    b.loft(shoulder,[[-.026,.087,.406,.039],[.022,.072,.391,.034]],base,[n,Y,u])
    b.box(gasket,toe(0,0,.024),[.676,.104,.028],0,[u,Y,n])
    if(ice){
      for(const y of [-.031,.031])b.box(galv,toe(0,y,.047),[.69,.018,.035],0,[u,Y,n])
    }else if(dry){
      for(const x of [-.234,-.078,.078,.234])
        b.beam(oxide,toe(x-.052,-.052,.042),toe(x+.052,.052,.042),.03,.032)
    }else for(const x of [-.25,-.125,0,.125,.25])
      b.box(dark,toe(x,0,.044),[.032,.119,.038],0,[u,Y,n])
  }
}
