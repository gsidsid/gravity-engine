import { type Yard, sides, ink, rib, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, pad, weld } from '../../fabric/armour'
import { interval, type Volume } from '../plan'
import { paint } from '../sill'
import { gates, gateRooms } from './ticketing'
import type { LocalPad } from './locations'

const ground=metal.footway(0x707677)
const black=metal.elastic(0x202529)
const ash=metal.grit(0x929088)
const slat=metal.grate(0x464c50)
const work=metal.stripe(0xccac69)
const stripe=metal.stripe(0xc7d0c6)
const light=metal.optic(0xf1e8cc)
const blue=metal.optic(0x80d2e0)
const bars=metal.tactile(0xcbad74)

/** Open the occupied storey through the collision envelope. The route
 * loops behind the pressure doors. The three branches and the transverse
 * concourse are independent of detail. Gate-local metres, +Z towards air. */
export function publicSurfaces(pads:LocalPad[],edge:number,n:number):Volume[]{
  const {x,y}=pads[1]
  const l=x-n,r=x+n
  const rows=[
    interval(l,r,edge-85,edge,y-35,y+.18),
    interval(l,r,edge-85,edge,y+4.93,y+50),
    interval(l,r,edge-85,edge-42.68,y,y+6),
    interval(l,l+21,edge-44,edge-10,y,y+6),
    interval(r-21,r,edge-44,edge-10,y,y+6),
  ]
  // Reserve all furnishing bays, leaving the continuous middle aisle
  // and the public side of each door exposed to the contact sampler.
  let left=l
  for(const p of pads){
    rows.push(interval(left,p.x-6.84,edge-25.7,edge,y,y+6))
    left=p.x+6.84
  }
  rows.push(interval(left,r,edge-25.7,edge,y,y+6))
  for(const p of pads)for(const s of sides){
    const q=p.x+s*46.38
    rows.push(interval(q-10.4,q+10.4,edge-43.87,edge-36.52,y,y+6))
  }
  return rows
}

function groundFloor(d:Yard,x:number,y:number,edge:number,width:number,pads:LocalPad[]){
  const z=edge-31
  const count=Math.round(width/(d.ice?5.12:d.dry?8.25:6.33)),pitch=width/count
  d.box(black,x,y+.003,z,width+.32,.038,40.12)
  // Individual ashlar runs. The thermal joint moves with the floor,
  // and never crosses the yellow threshold at the slide mechanism.
  for(let i=0;i<count;i++){
    const a=x+(i+.5-count*.5)*pitch
    if(!d.mid)d.box(ground,a,y+.027,z,pitch-.073,.032,39.97)
    else for(let k=-2;k<=2;k++){
      const m=(i*73+k*17+340)%13
      const mat=m===4?ash:d.dry&&m===7?d.lip:k===0?d.spine:ground
      d.box(mat,a,y+.027,z+k*8,pitch-.049,.032,7.967)
    }
    if(d.fine&&i%4===2)for(const s of sides){
      const b=z+s*14.185
      d.box(slat,a,y+.041,b,pitch*.87,.039,.576)
      for(let j=-3;j<=3;j++)d.box(weld,a+j*pitch*.109,y+.061,b,.068,.027,.435)
    }
  }
  for(const s of sides){
    paint(d,s===1?stripe:work,x,y+.079,z+s*4.27,width-.54,.214)
    paint(d,bars,x,y+.081,z+s*4.68,width-.64,.359)
    if(d.mid)for(let i=0;i<count;i++){
      const a=x+(i+.24-count*.5)*pitch
      paint(d,d.light,a,y+.084,z+s*4.25,.574,.172)
      if(i%3===2)paint(d,stripe,a,y+.085,z+s*3.78,2.315,.152)
    }
  }
  for(const p of pads){
    for(const s of sides){
      const a=p.x+s*2.296
      paint(d,bars,a,y+.087,edge-18.154,.31,15.69)
      paint(d,d.dry?work:stripe,a+s*.376,y+.082,edge-18.153,.19,15.68)
      if(d.mid)for(let i=0;i<6;i++)
        paint(d,light,p.x+s*1.71,y+.09,edge-11.51-i*.243,.652,.091)
    }
  }
}

/** A pair of shoulder columns carries the main roof reactions. The
 * upper web steps back in 45 degree cuts above the baggage limit. */
function portal(d:Yard,x:number,y:number,edge:number,i:number){
  const {box,mid,fine}=d
  const a=edge-31.12,top=y+17.52
  for(const s of sides){
    const z=a+s*9.74
    const t=d.ice?1.829:d.dry?1.516:1.253
    pad(d,x,z,4.83,4.71,y-.28,y+.66,.58,ink,.182)
    pad(d,x,z,t*2+.24,t*2+.27,y+.514,top+1.2,.321,d.dry?rib:d.alum)
    const inside=z-s*(t+.14)
    box(ink,x,y+6.716,inside,.876,11.42,.221)
    box(i%2?d.light:d.fire,x,y+5.111,inside-s*.131,.234,6.84,.151)
    if(mid){
      box(d.spine,x,y+1.97,inside-s*.16,.856,2.73,.347,.091)
      for(const k of sides){
        box(weld,x+k*(t-.166),y+7.39,z,t*.551,13.64,t*1.287,.123)
        if(d.dry)d.t.pipe(k>0?d.feature:zinc,[x+k*(t+.39),y+.54,z],
          [x+k*(t+.39),top,z],.199,fine?12:7)
      }
      for(const k of [1.04,9.916,13.712])
        pad(d,x,z,t*2+.686,t*2+.796,y+k,y+k+.411,.416,k>5?cast:d.service,.071)
      if(fine)for(let j=0;j<5;j++)
        box(j===i%5?blue:zinc,x,y+1.416+.264*j,inside-s*.348,.438,.089,.084)
    }
  }
  for(const s of sides){
    // Truncated triangular brackets, plumb and square at both ends.
    const p=[a+s*9.74,y+9.41,a+s*3.27,top-1.64]
    d.t.beam(d.ice?d.spine:d.service,[x,p[1],p[0]],[x,p[3],p[2]],2.267,1.23)
    if(fine)for(const k of sides)
      d.t.beam(weld,[x+k*.991,p[1]-.357,p[0]],[x+k*.991,p[3]-.357,p[2]],.273,.394)
  }
  box(d.spine,x,top-1.14,a,3.735,3.24,35.52,.47)
  box(d.lip,x,top-2.611,a,3.936,.566,36.13,.16)
  box(ink,x,top-2.924,a,2.623,.327,27.94)
  for(const s of sides)box(d.ice?blue:light,x+s*.892,top-3.06,a,.491,.235,21.06)
}

function roof(d:Yard,pads:LocalPad[],edge:number,width:number){
  const {box,t,mid,fine}=d
  const {x,y}=pads[1],z=edge-31.12
  const count=Math.round(width/(d.ice?12:d.dry?16:18)),pitch=width/count
  for(const s of sides){
    box(d.hull,x,y+15.86,z+s*13.982,width+1.18,3.979,7.608)
    box(ink,x,y+13.815,z+s*11.486,width,.473,1.556)
    box(d.ice?blue:d.dry?d.light:light,x,y+13.612,z+s*11.487,width-.27,.188,.58)
    if(mid){
      t.pipe(d.dry?d.feature:weld,[x-width*.501,y+15.991,z+s*6.427],
        [x+width*.501,y+15.991,z+s*6.427],d.dry?.733:.418,fine?16:8)
      for(let j=0;j<count;j++){
        const u=x+pitch*(.5+j-count*.5)
        box(d.lip,u,y+15.15,z+s*6.49,.531,2.71,2.89,.247)
        box(d.service,u,y+15.953,z+s*3.23,pitch-.16,2.918,4.821,.292)
        box(d.ice?d.fire:light,u,y+14.471,z+s*2.13,pitch*.69,.149,.969)
        if(!fine)continue
        for(const h of sides){
          box(black,u+h*pitch*.414,y+14.452,z+s*3.833,pitch*.137,.201,2.959)
          for(let k=-2;k<=2;k++)
            box(weld,u+h*pitch*.414,y+14.352,z+s*(3.83+k*.476),pitch*.128,.097,.163)
        }
      }
    }
  }
}

export function concourse(d:Yard,pads:LocalPad[],edge:number,span:number){
  const {x,y}=pads[1],width=span-12
  const end=width*.5
  // An actual service mezzanine above a two-storey public room.
  pad(d,x,edge-44.503,width,68.52,y+17.44,y+28,8.53,d.spine,1.26)
  pad(d,x,edge-63.91,width-.84,29.18,y-.94,y+18.71,5.62,d.service)
  for(const s of sides)d.box(d.spine,x+s*(end-5.092),y+8.41,edge-35.53,9.62,19.14,43.38,.88)
  let a=x-end+8.95
  for(const p of pads){
    const w=p.x-6.84-a
    d.box(d.spine,a+w*.5,y+8.771,edge-12.442,w,18.43,4.884)
    d.box(d.spine,p.x,y+12.87,edge-12.492,13.779,11.1,4.98)
    a=p.x+6.84
  }
  const w=x+end-8.95-a
  d.box(d.spine,a+w*.5,y+8.771,edge-12.55,w,18.51,5.1)
  d.g.heatedFloor(()=>{
    groundFloor(d,x,y,edge,width-12,pads)
    roof(d,pads,edge,width-12)
    for(const [i,p] of pads.entries()){
      for(const s of sides)portal(d,p.x+s*46.38,y,edge,i+(s>0?3:0))
      gates(d,p,i,edge)
    }
    gateRooms(d,pads,edge)
  })
}
