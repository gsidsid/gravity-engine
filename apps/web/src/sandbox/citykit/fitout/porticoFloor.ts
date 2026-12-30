import type { Site } from '../../urban/fronts/site'
import type { V } from '../../vessel/geometry'
import { hands,iron,seal,green } from './supportsKit'
import { bedding,bronze,cold,cut,finish,level,rose,sill,tar,wet,type Bed } from './porticoKit'
import { strainer } from './porticoStrainer'

// The feet bear directly on the old flat. Leave the low paper and the
// mineral crust sitting on that same plane. A darker raking cove drains
// toward each sleeve, with a deeper pocket for the freeze/thaw jacket.
function apron(p:Bed,x:number,z:number,a:number,d:number){
  const {ice,dry,fine,quad}=p
  const width=1.136
  const inner=ice?.845:dry?.746:.773
  const extra=ice?.0121:0
  const ring=(w:number,l:number,r:number,y:number):V[]=>[
    [x-w,y,l],[x+w,y,l],[x+w,y,r],[x-w,y,r],
  ]
  const near=z-(ice?.843:.79),far=z+(ice?.803:.836)
  const m=ice?cold:dry?rose:bronze
  const inset=ring(inner,near,far,extra)
  const edge=ring(width,a,d,level)
  // Frost has no loose packings at grade. Its insulated bed goes
  // through to the face of the plinth and seals against all four sides.
  if(ice)quad(tar,inset)
  const margin=ring(width-.063,a+.058,d-.046,level)
  const sealant=ring(inner+.029,near-.026,far+.023,extra+(ice?.0008:.0018))
  for(let j=0;j<4;j++){
    const i=(j+1)%4
    // Two triangles allow the water to travel into the shallow
    // sump without twisting either land on the end approaches.
    if(fine){
      quad(j===2?m:cut,[edge[j],edge[i],margin[i],margin[j]])
      quad(seal,[inset[i],inset[j],sealant[j],sealant[i]])
    }
    const outer=fine?margin:edge,wash=fine?sealant:inset
    quad(j===0?iron:wet,[outer[j],outer[i],wash[j]])
    quad(j===0?cut:tar,[outer[i],wash[i],wash[j]])
  }
}

// The sheltered runway changes bond at the door and at the inside
// of each shoe. An uninterrupted crossing runs between the two hold
// rails. Storefront dimensions come directly from the two jambs.
function crossing(p:Bed,l:number,r:number,a:number,d:number){
  const {ice,dry,tile,row,stone}=p
  const edge=ice?cold:dry?rose:green
  const rim=ice?sill:dry?iron:bronze
  const mid=(l+r)*.5,q=ice?.889:dry?.685:1.329
  const width=ice?.118:dry?.208:.063
  const n=ice?3:dry?2:4
  for(const s of hands){
    const x=mid+s*q
    const left=x-width*.5,right=x+width*.5
    tile(edge,left,right,a,d)
    tile(rim,right,right+.033,a,d)
    const u=s<0?l:right+.033,v=s<0?left:r
    for(let j=0;j<n;j++){
      const z=a+(d-a)*j/n,k=a+(d-a)*(j+1)/n
      row(u,v,z,k-.014,1.37,j+7)
      tile(cut,u,v,k-.014,k)
    }
  }
  const u=mid-q+width*.5+.033,v=mid+q-width*.5
  const k=a+(d-a)*(ice?.614:.335)
  tile(stone(4),u,v,a,k)
  tile(seal,u,v,k,k+.016)
  tile(stone(2),u,v,k+.016,d)
}

function runway(p:Bed,a:number,d:number,half:number){
  const {ice,dry,fine,aisle,end,row,tile}=p
  const n=!fine?1:ice?3:dry?2:4
  const width=1.136
  let cursor=-half
  let line=1
  for(const {x,z} of [end,aisle,{x:-aisle.x,z:aisle.z},{x:-end.x,z:end.z}].reverse()){
    const l=cursor,r=x-width
    if(l<0&&r>0)crossing(p,l,r,a,d)
    else for(let i=0;i<n;i++){
      const z0=a+(d-a)*i/n,z1=a+(d-a)*(i+1)/n
      row(l,r,z0,z1-.018,dry?2.68:ice?2.161:1.666,line++)
      tile(i===0&&dry?iron:cut,l,r,z1-.018,z1)
    }
    apron(p,x,z,a,d)
    cursor=x+width
  }
  row(cursor,half,a,d,1.211,13)
}

// Cast-in mat frames at the two actual ticket doors. The scraper is
// inset, with broad lands for wheeled access and a replaceable end key.
function threshold(p:Bed,x:number,a:number,d:number){
  const {ice,dry,fine,tile}=p
  const l=x-1.798,r=x+1.798
  const m=ice?cold:dry?rose:bronze
  tile(m,l,l+.106,a,d)
  tile(m,r-.106,r,a,d)
  const h=l+.106,k=r-.106
  if(!fine){
    tile(wet,h,k,a,d)
    return
  }
  const n=ice?7:dry?4:3
  const step=(d-a)/n
  for(let i=0;i<n;i++){
    const z=a+i*step
    tile(i===0?sill:seal,h,k,z,z+.022)
    tile(i===n-1?cut:wet,h,k,z+.022,z+step)
  }
}

function frontage(p:Bed,a:number,d:number,half:number){
  const {ice,dry,fine,tile,row,door}=p
  const lip=ice?cold:dry?iron:bronze
  const q=a+(d-a)*(ice?.411:dry?.574:.364)
  for(const s of hands)threshold(p,s*door,a,q)
  row(-half,-door-1.798,a,q,1.37,6)
  row(-door+1.798,door-1.798,a,q,ice?2.467:dry?2.758:1.367,13)
  row(door+1.798,half,a,q,1.499,4)
  const b=q+.047
  tile(lip,-half,half,q,b)
  const n=!fine||dry?1:2
  for(let j=0;j<n;j++){
    const z=b+(d-b)*j/n,k=b+(d-b)*(j+1)/n
    row(-half,half,z,k-.014,dry?2.44:ice?2.083:1.536,j+7)
    tile(seal,-half,half,k-.014,k)
  }
}

export function porticoFloor(b:Site){
  const first=b.t.flats.length
  const set=()=>{
    const p=bedding(b)
    const {quad,tile}=p
    const half=b.u-.548
    const l=b.front+.013,h=l+.249,d=b.v-.014
    const k=d-.262,entry=b.v-3.169,slot=b.v-.653
    // Flush to the street, the shop jambs and both adjacent side lanes.
    // All four ramps meet at mitres; the old walk is continuous below.
    for(const s of hands){
      const x=half*s,v=x+.241*s
      quad(wet,[[v,0,l],[x,level,h],[x,level,k],[v,0,d]])
    }
    const y=level
    quad(cut,[[-half-.241,0,l],[half+.241,0,l],[half,y,h],[-half,y,h]])
    quad(iron,[[-half,y,k],[half,y,k],[half+.241,0,d],[-half-.241,0,d]])
    frontage(p,h,entry,half)
    runway(p,entry,slot,half)
    strainer(p,slot,slot+.288,half)
    tile(p.ice?cold:p.dry?cut:bronze,-half,half,slot+.288,k)
  }
  if(b.ice)b.g.heatedFloor(set)
  else set()
  finish(b,first,true)
}
