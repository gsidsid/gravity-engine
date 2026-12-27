import { type Yard, ink, rib, sides, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { beacon, cast, intake, jamb, legend, pad, screw, slab, weld } from '../../fabric/armour'
import { stationNumber } from '../rangespan/joinery'
import { returnWall } from '../reveal'
import { paint } from '../sill'
import { inlay } from './inlay'
import type { LocalPad } from './locations'

const oxide=metal.enamel(0x7c4232)
const hot=metal.optic(0xffb755)
const white=metal.stripe(0xd9d5c4)
const guide=metal.optic(0x9dd9df)
const black=metal.elastic(0x22292c)
const grate=metal.grate(0x525551)
const ceramic=metal.ceramic(0x898e88)

// Recessed apron ID survives the head-on approach. Ground power,
// inert gas and the two foam manifolds are behind the red cover.
function nose(d:Yard,p:LocalPad,index:number){
  const {box,mid,fine}=d
  const {x,y,z}=p, front=z+66
  slab(d,[x,y-9.3,80,14.14,3.2],front-3.2,front+2.6,d.spine,.86,d.lip)
  slab(d,[x,y-8.31,32,10.61,1.34],front+2.38,front+3.52,ink,.42)
  stationNumber(d,index+1,x+6.43,y-8.27,front+3.52,7.52)
  legend(d,p.id.slice(0,2),x-6.51,y-8.22,front+3.536,10.7,6.83,d.alum)
  const light=p.occupied ? hot : guide
  for(const s of sides){
    const a=x+s*26.91
    box(light,a,y-5.27,front+2.66,16.13,1.22,.52)
    slab(d,[a,y-10.24,14.9,6.95,.81],front+2.22,front+3.71,s<0?oxide:cast,.24)
    if(!mid)continue
    if(s<0){
      jamb(d,[a,y-10.27,13.71,5.87,.77],front+3.52,.63,.48,ink)
      for(let i=-1;i<=1;i++){
        const q=a+i*3.92
        box(d.lip,q,y-10.39,front+3.78,3.65,4.39,.476)
        box(i ? d.fire : d.feature,q,y-9.48,front+4.044,2.57,.542,.17)
        if(fine)for(const qx of sides)screw(d,q+qx*1.14,y-11.63,front+4.018,.178)
      }
    } else intake(d,a,y-10.24,front+3.59,12.48,5.64,7)
    box(weld,a,y-13.93,front+3.088,16.41,.49,3.15)
    if(fine)for(let j=-2;j<=2;j++){
      box(zinc,a+j*3.14,y-4.12,front+2.936,.35,1.34,1.17)
    }
  }
  d.g.lamp([x,y-5,front+4],light[0],3.7,p.occupied ? 0 : 4.2)
}

// Outboard shoulder. The snow fence has high paired spillways. The
// desert stand has open duct guards, the valley one a flush rain gutter.
function shoulder(d:Yard,p:LocalPad,s:number) {
  const {x,y,z}=p
  const {box,t,mid,fine,dry,ice}=d
  const q=x+s*60.9
  pad(d,q,z,11.73,95.16,y-3.19,y+.51,2.6,d.lip,.27)
  box(grate,q,y+.511,z,8.13,.29,88.92)
  for(const i of sides) {
    const b=z+i*41.5
    pad(d,q,b,8.12,10.6,y+.34,y+2.29,1.88,black,.16)
    box(p.occupied ? hot : guide,q,y+2.31,b,5.36,.347,4.72)
    beacon(d,q+s*2.68,y+2.27,b-i*3.62,.43,3.8)
  }
  if(ice) {
    const wall=returnWall(d,q,z,s<0?-1:1)
    // A split parapet catches ice blown off the pad. Its lower
    // deflectors are independent of the glazed departure bridge.
    for(const i of sides){
      const a=i*18.5, h=(s<0 ? 15 : 9)+(i<0?3:0)
      slab(wall,[a,y+h*.5,33.94,h,3.24],-2.98,2.6,d.hull,.77,d.alum)
      intake(wall,a,y+h*.59,2.47,24.29,h*.47,9)
      wall.box(d.feature,a,y+h-1.81,2.62,25.73,.79,.52)
      if(mid)for(let j=-1;j<=1;j++)wall.box(rib,a+j*7.22,y+h*.481,-3.1,1.63,h*.88,1.28)
    }
  } else if(dry){
    for(let i=-2;i<=2;i++){
      const a=z+i*14.54
      box(rib,q,y+1.217,a,7.07,1.33,13.73,.31)
      box(i===-1 ? oxide : d.spine,q,y+1.904,a,5.71,.72,11.41,.24)
      if(mid)for(let j=-2;j<=2;j++) box(ink,q,y+2.237,a+j*1.74,4.18,.287,.87)
    }
    for(const i of sides) {
      t.pipe(zinc,[q+i*3.94,y+1.14,z-37.2],[q+i*3.94,y+1.14,z+37.2],.717,fine ? 14 : 7)
      if(mid)for(let j=-3;j<=3;j++){
        const b=z+11.98*j
        t.pipe(d.feature,[q+i*3.94,y+1.14,b-.54],[q+i*3.94,y+1.14,b+.54],.89,10)
      }
    }
  } else {
    for(let i=-3;i<=3;i++){
      const a=z+i*10
      box(d.service,q,y+.832,a,7.62,.72,9.24,.31)
      box(i===2 ? d.light : d.lip,q,y+1.239,a,5.38,.46,7.11)
      if(mid) {
        box(ink,q,y+1.462,a,4.29,.173,4.32)
        for(const h of sides)box(guide,q+s*1.74,y+1.6,a+h*1.34,.68,.19,1.17)
      }
    }
  }
  if (!mid) return
  const b=x+s*53.84
  for(let i=-5;i<=5;i++){
    const a=z+i*8.49
    pad(d,b,a,2.68,7.99,y-.36,y+.298,.5,i===3 ? d.feature : d.service,.14)
    if(!fine)continue
    for(const j of sides)
      t.pipe(zinc,[b,y+.265,a+j*2.82],[b,y+.44,a+j*2.82],.249,6)
  }
}

function arrester(d:Yard,p:LocalPad) {
  const {x,y,z}=p
  const {box,mid,fine}=d
  // Low net and uprights stay outside the entire registered cylinder.
  const a=z+61
  box(black,x,y-.026,a,89,.451,6.78)
  for(let i=-5;i<=5;i++){
    const q=x+i*8.12
    box(i%3 ? d.lip : d.feature,q,y+.267,a,7.79,.476,5.87,.16)
    if(mid)box(i%3 ? grate : guide,q,y+.523,a,6.7,.123,3.29)
  }
  for(const i of sides){
    const q=x+i*38
    box(rib,q,y+1.081,a+1.42,10.26,1.74,1.36,.33)
    if (fine)for(const s of sides)screw(d,q+s*3.51,y+1.19,a+2.1,.214)
  }
}

// The coating at local y is the surveyed landing surface. Everything
// taller than a drainage grate stays well outside the touchdown zone.
export function apron(d:Yard,p:LocalPad,index:number) {
  const {x,y,z}=p
  const {box,mid,fine}=d
  const cut=d.ice ? 9.5 : d.dry ? 13 : 19
  pad(d,x,z-1.5,109,122,y-26,y-15.31,cut,d.service,1.44)
  pad(d,x,z,129.64,129.08,y-18.74,y-10.22,cut+1.78,cast,.89)
  pad(d,x,z,139,132,y-12.43,y-2.56,cut,d.hull,1.13)
  pad(d,x,z,136.74,130.21,y-4.34,y-.16,cut+.23,d.lip,.71)
  const wear=d.dry ? metal.asphalt(0x584f44) : d.ice ? ceramic : metal.grit(0x5c6261)
  d.g.heatedFloor(()=>pad(d,x,z,108,108,y-1.47,y,11,wear,.183))
  inlay(d,p,index)
  nose(d,p,index)
  arrester(d,p)
  for(const s of sides) {
    shoulder(d,p,s)
    const q=x+s*56.97
    const out=returnWall(d,x+s*69.5,z,s<0?-1:1)
    out.box(black,0,y-7,0,83,5.78,1.64)
    for(let i=-2;i<=2;i++){
      out.box(i===index-1 ? d.feature : d.spine,i*15.22,y-7.03,1.068,14.48,4.67,1.43,.49)
      if(mid)out.box(i===0 ? d.light : zinc,i*15.22,y-6.42,1.83,10.44,.75,.41)
    }
    if(!mid) continue
    for(const i of sides){
      const a=z+50.71*i
      paint(d,white,x+s*17.3,y+.067,a,29,1.03)
      box(cast,q,y-8.11,z+41*i,16.72,12.75,8.71,.77)
      if(fine)for(let j=0;j<4;j++)
        paint(d,grate,x+s*(4.6+j*6.11),y+.049,a-2.6*i,3.04,.83)
    }
  }
}
