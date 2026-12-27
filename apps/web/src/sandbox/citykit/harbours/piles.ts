import { type Yard, sides, ink, rib } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { pad, weld, cast, lamp, intake } from '../fabric/armour'
import { type Book, type Volume } from './plan'
import { pilaster, lining } from './tracery'

// Feet are sized from the measured vacancies between the existing city
// blocks, interchanges and rail cladding. They key below grade. The shoes
// are independent of their crowns, so changing a mast never moves a road.
type Seat = [east:number,forward:number,r:number,underside:number]
const gneiss=metal.grit(0x50595f)
const coping=metal.grit(0x777f87)
const cement=metal.grit(0x6a716c)
const oxide=metal.enamel(0x6e3727)
const shale=metal.grit(0x474340)

export function supports(book:Book,grade:number,series:string,seats:Seat[]){
  seats.forEach(([x,z,r,y],i)=>{
    const b=grade-13
    const v:Volume=[x,z,r,r,b,y+1]
    book(series+' '+(i+1),[v],d=>{
      if(d.ice)anchor(d,x,z,r,b,y)
      else if(d.dry)jack(d,x,z,r,b,y)
      else bent(d,x,z,r,b,y)
    })
  })
}

// Tied concrete piers. A deep gap between each pair exposes the rear city
// between them and the transfer beams above. Cut-corners are 1:1 in plan.
function bent(d:Yard,x:number,z:number,r:number,b:number,y:number){
  const {box,mid,spine,lip}=d
  pad(d,x,z,1.986*r,1.974*r,b,b+62,11,cement,2.4)
  pad(d,x,z,1.881*r,1.856*r,y-34,y+.88,12,spine,1.3)
  for(const s of sides){
    const u=x+s*.525*r,w=r*.697
    pad(d,u,z,w,1.23*r,b+60.23,y-31.77,.108*r,cement,1.1)
    const f=z+.614*r
    pilaster(d,u,f,b+71,y-33,w*.62,r*.263,d.spine,1,s>0)
    box(ink,u,(b+y+27)/2,z-r*.638,w*.47,y-b-110,.081*r)
    box(lip,u,(b+y+32)/2,z-.67*r,w*.183,y-b-119,.12*r)
    const n=Math.floor((y-b)/92)
    for(let j=1;j<n;j++){
      const h=b+60+(y-b-92)*j/n
      box(weld,u+s*w*.5,h,z,.10*r,4.72,r)
      if(mid){
        for(let k=-2;k<=2;k++)
          box(k===0?d.dim:rib,u+s*w*.567,h,z+k*.167*r,.05*r,3.6,.114*r)
      }
    }
  }
  for(const h of [b+99,y-108]){
    box(d.spine,x,h,z,r*.81,21.37,r*.938,1.42)
    box(d.glass,x,h,z+.47*r,.397*r,11,.89)
    box(d.fire,x,h+3.74,z+.475*r,.33*r,.91,1.74)
  }
  lining(d,x,y-17,z+.926*r,1.39*r,19.9,3,d.lip,2)
  box(d.light,x,y-30,z+.928*r,1.43*r,1.62,.57)
}

// A caisson below a quarry. Butt joints and the vents between adjacent
// concrete blocks channel melt water into a protected centre chase.
function anchor(d:Yard,x:number,z:number,r:number,b:number,y:number){
  const {box,mid,fine}=d
  const h=y-b,courses=Math.max(3,Math.round(h/107))
  pad(d,x,z,r*1.974,r*1.991,b,b+77.4,r*.25,gneiss,1.29)
  pad(d,x,z,r*1.657,r*1.773,b+75,y-32,r*.272,gneiss)
  pad(d,x,z,r*1.948,r*1.971,y-33,y+.99,r*.198,coping,1.82)
  const k=(h-105)/courses
  for(let i=0;i<courses;i++){
    const a=b+75+i*k
    const w=i%3===1?1.884:1.811
    pad(d,x,z,r*w,r*1.88,a+.282,a+k-.43,r*.28,i%3===0?coping:d.spine,.85)
    const v=z+.94*r
    box(gneiss,x,a+k*.5,v+.43,r*.59,k-.99,2.18)
    if(mid)for(const s of sides){
      const m=x+s*.428*r
      box(d.service,m,a+.28*k,v-.021,r*.172,k*.49,1.3)
      box(weld,m,a+.28*k,v+.75,r*.093,k*.46,1.08)
      if(i%3===2)box(d.feature,m,a+k*.298,v+1.37,.084*r,k*.25,.78)
    }
  }
  box(ink,x,(b+y+44.8)*.5,z+.964*r,r*.354,h-106,.048*r)
  for(const sign of sides){
    const t=x+sign*r*.116
    d.t.pipe(sign===1?d.lip:d.service,[t,b+76,z+.96*r],[t,y-31,z+.96*r],r*.035,fine?14:9)
    if(mid)for(let i=0;i<courses;i++){
      const q=b+83+i*k
      box(weld,t,q,z+r*.977,r*.137,1.26,.042*r)
      if(i%3===2)box(d.light,t,q,z+r*.996,r*.081,.85,.24)
    }
  }
  if(mid)intake(d,x,y-17,z+.985*r-.94,.819*r,19,10)
}

// The smelter stands on narrow concrete liners. Four hydraulic rams
// bear on the step beneath the transfer bowl. Their travel stays visible
// between the liner and the copper-jacketed cross-head.
function jack(d:Yard,x:number,z:number,r:number,b:number,y:number){
  const {box,t,mid,fine}=d
  pad(d,x,z,1.98*r,1.97*r,b,b+92,r*.24,shale,3.14)
  pad(d,x,z,1.578*r,1.497*r,b+90,y-95,r*.21,d.spine,1.67)
  pad(d,x,z,1.884*r,1.891*r,y-112,y-91,r*.29,oxide,2)
  pad(d,x,z,1.597*r,1.634*r,y-26,y+.94,r*.19,shale,.9)
  for(const s of sides){
    const u=x+s*r*.49
    for(const q of sides){
      const w=z+q*r*.491
      t.pipe(weld,[u,y-96,w],[u,y-23,w],r*.193,fine?18:10)
      t.pipe(rib,[u,y-92,w],[u,y-54,w],r*.261,fine?18:10)
      t.pipe(d.feature,[u,y-62,w],[u,y-58,w],r*.266,fine?18:10)
    }
    box(shale,u,(b+y-13)/2,z+.76*r,.21*r,y-b-182,.195*r)
    box(cast,u,(b+y-14)/2,z+.849*r,.107*r,y-b-195,.081*r)
    if(mid)for(let i=0;i<6;i++)box(i===4?lamp:d.lip,u,b+111+i*(y-b-248)/5,z+.886*r,.122*r,2.42,.031*r)
  }
  const center=(b+y-10)*.5
  box(rib,x,center,z+.75*r,.48*r,y-b-207,.12*r)
  box(d.feature,x,center,z+.806*r,.127*r,y-b-215,.03*r)
  if(mid)intake(d,x,b+52,z+.984*r-.91,r*1.073,28,10)
}
