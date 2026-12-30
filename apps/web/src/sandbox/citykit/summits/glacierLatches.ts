import { type Yard, sides } from '../../urban/admiralty/works'
import { flightLabel as inscription } from '../letterpress/cast'
import type { Lane } from './glacierPlan'
import { type Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { basalt, chalk, coat, cold, marine, nickel, rescue, seal, sodium, trench, web } from './section'
import { hood, screen } from './duct'

const ochre = metal.enamel(0xa15a2c)
const zinc = metal.satin(0xb0b4ae)
const jacket = metal.enamel(0x446268)

type Leaf = { x:number, s:number, z:number, b:number, h:number, c:number, a:number }

// I. The lower locks sit below the sightline of the crane operator.
// The middle pair of dogs move independently to equalise the load on
// a long leaf. The sides of the steel housing stop short of the joint.
function freight(d:Yard, { x, s, z, b, h, c, a }:Leaf) {
  const { t, mid, fine } = d
  const n = fine ? 22 : mid ? 16 : 12
  const w = a*.382
  const head = b+125
  coat(d,trench,[c-w,c+w,b+39,h-12,z-.41,z+1.32],7.64)
  coat(d,d.lip,[c-w+3.26,c+w-3.26,b+41.1,h-16,z+1.07,z+2.16],6.23)
  // Stacked corrugated cassettes separated by broad reeving channels.
  for(const [i,y] of [b+61,head,h-16.16].entries()){
    const u = x+s*(a*.472)
    const q = x+s*31.68
    coat(d,marine,[u-63,u+63,y-10.68,y+10.68,z-.19,z+6.88],4.84)
    coat(d,ochre,[u-62.4,u+62.4,y-6.46,y+6.46,z+6.37,z+9.51],2.07)
    coat(d,seal,[u-57,u+57,y-3.76,y+3.76,z+9.24,z+10.72],1.28)
    const first=x+s*19.14,last=x+s*124.76
    t.pipe(nickel,[first,y,z+11.4],[last,y,z+11.4],2.11,n)
    t.pipe(basalt,[c,y,z+11.4],[last-s*5.5,y,z+11.4],3.92,n)
    for(const p of [q,c+s*42.7]){
      coat(d,trench,[p-6.76,p+6.76,y-11.42,y+11.42,z+6.32,z+15.93],2.65)
      coat(d,d.hull,[p-5.32,p+5.32,y-7.53,y+7.53,z+15.67,z+17.32],1.87)
      if(mid)coat(d,i===1?rescue:zinc,[p-3.01,p+3.01,y-1.36,y+1.36,z+17.09,z+17.86])
    }
  }
  for(const i of [0,1]){
    const y=b+(i?148.76:93)
    coat(d,d.service,[c-50.14,c+50.14,y-11.65,y+11.65,z+1.97,z+4.72],3.26)
    if(i===0) {
      inscription(d.g,s>0?'BULK':'PALLET',[c,y,z+4.745],84,16.24,chalk,true,true,.54)
      hood(d,c,y+10.39,z+4.72,64,true)
    }else if(mid){
      for(let k=-4;k<=4;k++)
        coat(d,d.spine,[c+k*10.63-2.1,c+k*10.63+2.1,y-9.62,y+9.12,z+4.47,z+6.13],1.42)
    }
  }
  if(fine)for(const k of sides){
    const q=c+k*50.15
    for(const u of [b+76.35,b+108.77]) {
      coat(d,basalt,[q-3.21,q+3.21,u-3.08,u+3.08,z+1.89,z+4.61],1.36)
      t.pipe(nickel,[q,u,z+4.36],[q,u,z+5.69],1.61,12)
    }
  }
}

// II. The hinge cheeks are built up from pressings on either side
// of a deep actuator well. Interleaved inspection decks sit forward
// of the piston, with their lift chain buried in the main slider.
function flight(d:Yard,{x,s,z,b,h,c}:Leaf) {
  const { t, mid, fine }=d
  const n=fine?20:mid?16:12
  const a=x+s*36, u=x+s*88.2
  const shape=(m:Coating,p:[number,number][],lo:number,hi:number)=>{
    const q=p.map(([v,y]):[number,number]=>[x+s*v,y])
    web(d,m,s>0?q:q.reverse(),z+lo,z+hi)
  }
  // True 45 degree scarf joints, staggered across the two pressings.
  shape(d.lip,[[18.7,b+29],[36.8,b+29],[54,b+46.2],[54,h-31.7],[32.8,h-10.5],[18.7,h-10.5]],-.31,7.15)
  shape(chalk,[[21,b+33],[35,b+33],[48,b+46],[48,h-35],[29,h-16],[21,h-16]],6.87,9.47)
  coat(d,jacket,[a-6.87,a+6.87,b+57,h-43,z+9.11,z+11.17],4.83)
  coat(d,cold,[a-1.17,a+1.17,b+64,h-49,z+10.69,z+11.51])
  coat(d,trench,[u-24.4,u+24.4,b+46.1,h-11,z-.36,z+5.87],8.73)
  coat(d,seal,[u-18.1,u+18.1,b+51.68,h-21,z+5.54,z+6.9],5.2)
  for(const k of sides) {
    const q=u+k*9.41
    t.pipe(k===s?nickel:d.lip,[q,b+57,z+9.61],[q,h-28,z+9.61],4.33,n)
    t.pipe(k===s?marine:basalt,[q,b+55.83,z+9.61],[q,b+(k===s?116:139),z+9.61],6.51,n)
  }
  for(const [i,y] of [b+60.14,b+157.63,h-35.87].entries()) {
    const v=c+s*14.6
    coat(d,marine,[v-32.38,v+32.38,y-8.18,y+8.18,z+3.71,z+17.08],4.6)
    coat(d,i===1?nickel:d.service,[v-27.14,v+27.14,y-5.66,y+5.66,z+16.67,z+18.32],1.81)
    for(const k of sides){
      const j=u+k*9.41
      coat(d,i===1?rescue:d.hull,[j-5.28,j+5.28,y-2.37,y+2.37,z+17.97,z+19.12],.89)
    }
    if(!mid)continue
    // The low rail and kickboard meet the raised hatch, outside the motion
    // envelope. Keep the walkway narrow relative to a full-size hangar.
    coat(d,zinc,[v-26.71,v+26.71,y-4.83,y-4.09,z+17.41,z+23.96])
    coat(d,seal,[v-25.73,v+25.73,y-3.24,y-2.9,z+23.45,z+23.76])
    for(let j=-4;j<=4;j++){
      const p=v+6.38*j
      coat(d,nickel,[p-.121,p+.121,y-4.16,y-2.86,z+23.42,z+23.79])
    }
    if(fine)hood(d,v,y+4.37,z+18.32,19.47,false)
  }
  for(let i=0;i<5;i++){
    const y=b+37.58+i*50.06
    const q=x+s*9.71
    coat(d,basalt,[q-7.66,q+7.66,y-7.13,y+7.13,z+2.23,z+12.14],2.74)
    coat(d,i===1||i===3?rescue:iceLead,[q-6.04,q+6.04,y-2.71,y+2.71,z+11.81,z+13.28],1.17)
    if(mid)coat(d,sodium,[q-1.26,q+1.26,y-1.76,y+1.76,z+13.11,z+13.47])
  }
}
const iceLead=metal.turned(0x737c85)

// III. Two isolated service circuits. The side with amber collars is
// the warm return. White ceramic shields mark the incoming cold line.
function cryo(d:Yard,{c,z,h,b,s}:Leaf) {
  const n=d.fine?24:d.mid?16:12
  const m=s<0?chalk:rescue
  const lo=b+48.7,hi=h-52.1
  coat(d,d.lip,[c-40,c+40,lo-7.48,hi+7.52,z-.43,z+4.31],6.83)
  coat(d,seal,[c-37,c+37,lo-4.29,hi+3.41,z+3.93,z+5.46],4.12)
  for(let j=-2;j<=2;j++){
    const a=c+j*14.21
    d.t.pipe(j%2===0?jacket:nickel,[a,lo-2,z+7.4],[a,hi+1.77,z+7.4],4.21,n)
    if(d.mid)for(const q of [lo+11,hi-12.34])
      d.t.pipe(m,[a,q-1.24,z+7.4],[a,q+1.27,z+7.4],4.84,n)
  }
  for(const y of [lo,hi]){
    d.t.pipe(d.spine,[c-37.4,y,z+11.92],[c+37.4,y,z+11.92],6.68,n)
    for(const k of sides){
      const a=c+k*30.8
      coat(d,marine,[a-5.63,a+5.63,y-7.18,y+7.18,z+4.12,z+20.39],2.2)
      coat(d,m,[a-3.22,a+3.22,y-.98,y+.98,z+20.21,z+20.87])
    }
  }
  screen(d,c,h-24,87.19,31.56,z-.32,z+9.78,d.service)
  hood(d,c,h-41.58,z,74.88,s>0)
}

export function workingLeaf(d:Yard,l:Lane,s:number,z:number,b:number,h:number,c:number,a:number) {
  const p={x:l.x,s,z,b,h,c,a}
  if(l.id===1)freight(d,p)
  else if(l.id===2)flight(d,p)
  else cryo(d,p)
}
