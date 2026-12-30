import { metal } from '../../../port/metalwork'
import { type Coating, type V, Z, sub, cross } from '../../../vessel/geometry'
import { signature } from '../lettering'
import type { Shop } from './plan'
import type { Rig } from './kit'

type XY=[number,number]
const {max,cos,sin,hypot,PI}=Math
const ink=metal.grit
const gold=ink(0xe4aa5e),silver=ink(0xd6e0da),bisque=ink(0xf2d4a1),rose=ink(0xcf7464)
const clay=ink(0x98442b),lake=ink(0x335062),tide=ink(0x529193),fir=ink(0x274742)
const plum=ink(0x6a3340),indigo=ink(0x2a2f46),slate=ink(0x333741),carbon=ink(0x171d27)
const pearl=ink(0xefe4c9),frost=ink(0x8da9ab),taupe=ink(0xaf815e),green=ink(0x7c927b)

// The eight bookings follow their actual leases on both sides of the
// street. Two repertory houses, a guild house, a mixing stage and four
// public screening rooms share masters, never the same whole picture.
export type Programme='crossing'|'drift'|'ore'|'freighter'|'relay'|'rim'|'recital'|'gallery'|'eclipse'|'transfer'
export function programme(p:Shop):Programme{
  if(p.word==='MIX')return 'transfer'
  if(p.word==='GUILD')return 'eclipse'
  if(p.word==='STAGE')return p.index%3===0?'recital':'gallery'
  switch(Math.floor(p.index/6)%4){
    case 1:return 'freighter'
    case 2:return 'relay'
    case 3:return 'rim'
    default:return p.theme==='ice'?'drift':p.theme==='badlands'?'ore':'crossing'
  }
}

// Y scales with picture height. X occupies the mounted screen, with
// physical circles remaining circular. Put the credit in negative space
// over the quieter seating bay so that the live projector never covers it.
export function picture(p:Shop){
  const w=Math.min(4.378,p.right-p.left-1.839)-.226
  const dir=-p.hand,mid=(p.right+p.left)*.5,show=programme(p)
  const width=Math.min(1.084,w*.298),height=.227
  const title=mid-dir*w*(p.bays.length===3?.179:.259)
  return {w,dir,mid,show,title,width,height,y:2.343,z:.254}
}

// Screen-printed layers stand a fraction of a millimetre apart, keyed
// into a common diffuser. Physical silhouette edges carry the ink to
// its support so that the picture stays put from either pavement angle.
export function printFilm(b:Rig){
  const {t,at,box,p,fine,ice,dry}=b
  const poster=picture(p)
  const {w,mid,dir,show}=poster
  const night=show==='drift'||show==='eclipse'||show==='transfer'||show==='gallery'
  const source=night?(ice?indigo:dry?plum:carbon):show==='recital'?bisque:ice?frost:dry?gold:green
  const begin=t.pos.length/3
  box(source,mid,1.984,.234,w,1.242,.029)
  const {pos,tint}=t.content()
  for(let j=begin;j<pos.length/3;j++){
    const h=max(0,(pos[j*3+1]-1.362)/1.243)
    const v=(1-h)*(night?.415:.676)
    for(let k=0;k<3;k++)tint[4*j+k]+=(1-tint[4*j+k])*v*(ice||k!==2?1:.56)
  }

  let step=0
  function point(u:number,v:number,z:number){return at(mid+dir*(u-.5)*w,1.363+1.242*v,z)}
  function cut(paint:Coating,...dots:XY[]){
    const z=.25+(step++)*.00073
    const face=dots.map(([x,y])=>point(x,y,z))
    t.face(face,paint,Z,face.map(()=>Z))
    const [a,c]=face
    const key=(v:V):V=>[v[0]+(face[2][0]-v[0])*.056,v[1]+(face[2][1]-v[1])*.056,p.front+.245]
    t.face([a,c,key(c),key(a)],paint,cross(sub(c,a),Z))
  }
  function block(m:Coating,x:number,y:number,l:number,h:number){
    cut(m,[x,y],[x+l,y],[x+l,y+h],[x,y+h])
  }
  function line(m:Coating,x:number,y:number,u:number,v:number,weight:number){
    const a=(u-x)*w,b=(v-y)*1.242
    const radius=weight*.5/hypot(a,b),dx=-b*radius/w,dy=a*radius/1.242
    cut(m,[x+dx,y+dy],[u+dx,v+dy],[u-dx,v-dy],[x-dx,y-dy])
  }
  function disc(m:Coating,x:number,y:number,r:number,squeeze=1){
    const n=fine?26:15
    cut(m,...Array.from({length:n},(_,i):XY=>{
      const a=2*PI*i/n
      return [x+r*cos(a)/w,y+squeeze*r*sin(a)/1.242]
    }))
  }
  function range(m:Coating,offset:number,...heights:number[]){
    const pitch=(1-2*offset)/(heights.length-1)
    for(let i=1;i<heights.length;i++){
      const a=offset+pitch*(i-1)
      cut(m,[a,heights[i-1]],[a+pitch,heights[i]],[a+pitch,.013],[a,.013])
    }
  }
  const c=dry?clay:ice?lake:fir,d=dry?taupe:ice?frost:green
  const light=ice?silver:bisque
  return {poster,cut,block,line,disc,range,fine,ice,dry,night,w,c,d,light,
    gold,silver,bisque,rose,clay,lake,tide,fir,plum,indigo,slate,carbon,pearl,frost,taupe,green}
}
export type Film=ReturnType<typeof printFilm>

export function credit(b:Rig,f:Film){
  const {title,width,height,y,z}=f.poster
  // A flat emulsion outline at both distances. One key per contour.
  signature(b.g,b.p.m,b.at(title,y,z),width,height,.009,0,'name',Z,f.night?pearl:carbon)
}
