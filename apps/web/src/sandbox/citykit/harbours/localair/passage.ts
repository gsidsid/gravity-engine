import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, jamb, legend, slab, weld } from '../../fabric/armour'
import { interval } from '../plan'
import { returnWall } from '../reveal'
import { stationNumber } from '../rangespan/joinery'
import { paint } from '../sill'
import type { LocalPad } from './locations'

const white=metal.stripe(0xd6d5c2)
const brass=metal.tactile(0xb08c48)
const threshold=metal.footway(0x84837d)
const closed=metal.optic(0xeaa352)
const open=metal.optic(0x8fd4c7)

export function passageSurvey({x,y,z}:LocalPad,start:number) {
  return [
    interval(x-13,x+13,start-10,z-53,y-9,y+.19),
    interval(x-12,x+12,start-10,z-55,y+7.4,y+11.2),
    ...sides.map(s=>interval(x+s*9.42-2.52,x+s*9.42+2.52,start-10,z-55,y-.3,y+9.2)),
    interval(x-14,x+14,start-10,start-3,y-1,y+18),
  ]
}

// Public-side pressure doors. Stop strips and glazing sit inside a
// polished reveal, with a non-lit centre gasket under the opening.
function door(d:Yard,p:LocalPad,start:number,i:number) {
  const {x,y}=p,z=start-7.3
  const {box,mid,fine}=d
  const status=p.occupied ? closed : open
  slab(d,[x,y+8.31,26.1,16.59,1.97],z-2.41,z+1.42,rib,.58,d.lip)
  slab(d,[x,y+4.19,13.75,8.69,.78],z+.91,z+1.87,ink,.34)
  jamb(d,[x,y+4.26,13.24,8.74,.87],z+1.53,1.27,.53,d.alum)
  for(const s of sides){
    const q=x+s*2.981
    slab(d,[q,y+3.87,5.81,7.27,.47],z+1.62,z+2.12,d.service,.14)
    slab(d,[q,y+4.447,5.29,3.82,.37],z+2.034,z+2.31,d.glass,.11)
    box(status,q,y+2.03,z+2.14,4.92,.229,.18)
    if(!mid)continue
    for(const h of sides) {
      box(d.lip,q+1.63*h,y+4.41,z+2.34,.245,3.91,.154)
      if(fine)box(zinc,q+h*1.942,y+1.123,z+2.16,1.41,.31,.28)
    }
    box(weld,x+s*7.68,y+4.292,z+1.63,1.33,7.48,1.62,.18)
    box(ink,x+s*7.68,y+2.19,z+2.42,.87,1.31,.481)
    box(status,x+s*7.68,y+2.39,z+2.669,.612,.537,.177)
  }
  stationNumber(d,i+1,x+4.15,y+12.66,z+1.42,4.83)
  legend(d,p.id.slice(0,2),x-4.17,y+12.55,z+1.439,7.15,4.45,d.alum)
  box(rib,x,y+7.49,z+2.291,10.93,.81,.951,.081)
  box(status,x,y+7.43,z+2.784,9.62,.35,.57)
}

export function passage(d:Yard,p:LocalPad,start:number,index:number) {
  const {x,y,z}=p, back=start-7.5, front=z-54
  const {box,mid,fine}=d
  const length=front-back, centre=(front+back)/2
  door(d,p,start,index)
  box(cast,x,y-5.82,centre,23.8,5.66,length,.59)
  box(d.spine,x,y-1.99,centre,21.86,3.74,length-.22,.37)
  // This flush strip starts at the edge of the departure floor and
  // ends at the edge of the wear plate. None of the three overlap.
  box(threshold,x,y-.32,(front+start)/2,18.92,.64,front-start)
  const b=front-2.14, span=b-back, a=(back+b)/2
  box(d.service,x,y+8.51,a,21.27,1.69,span,.58)
  box(d.hull,x,y+9.48,a,22.96,.97,span-.17,.33)
  box(ink,x,y+9.95,a,17.3,.47,span-2.14)
  const count=Math.max(2,Math.round(span/(d.dry?8.17:6.2)))
  for(const s of sides){
    paint(d,brass,x+s*6.73,y+.043,a,1.078,span-.71)
    paint(d,white,x+s*5.69,y+.061,a,.346,span-.58)
    const q=x+s*9.34
    box(rib,q,y+.791,a,2.21,2.1,span-.81,.28)
    box(zinc,q,y+1.901,a,1.68,.48,span-.63)
    if(!d.dry){
      box(d.glass,q,y+4.97,a,.29,6.27,span-1.19)
      box(weld,q,y+6.82,a,.531,.25,span-1.08)
    } else {
      box(zinc,q,y+2.63,a,.6,.31,span-.45)
      box(ink,q,y+3.487,a,.472,.22,span-.48)
    }
    box(d.light,x+s*7.37,y+7.621,a,.41,.35,span-.82)
    for(let i=0;i<=count;i++){
      const u=back+.88+i*(span-1.76)/count
      box(i===0||i===count?d.feature:d.lip,q,y+4.74,u,1.45,6.92,1.43,mid?.194:0)
      if(fine){
        box(ink,q+s*.719,y+4.52,u,.308,4.76,.49)
        box(d.fire,q+s*.86,y+5.69,u,.25,1.043,.31)
      }
    }
    if(mid){
      const side=returnWall(d,q,a,s>0?1:-1)
      side.box(ink,0,y+1.04,1.16,span-1.91,.63,.35)
      for(let j=0;j<count;j++){
        const k=(j+.5-count*.5)*span/count
        side.box(j===index ? d.light : zinc,k,y+1.041,1.33,span/count*.58,.24,.19)
      }
    }
  }
  if(mid)for(let i=0;i<count;i++) {
    const q=back+(i+.5)*span/count
    box(i%4===0?d.alum:d.lip,x,y+10.299,q,14.61,.684,span/count*.8,.28)
    if(fine)for(const s of sides)
      box(zinc,x+s*5.71,y+10.651,q,1.16,.176,span/count*.61)
  }
}
