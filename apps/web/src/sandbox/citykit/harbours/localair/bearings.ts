import type { PortTheme } from '../../../berths/reserve'
import { type Yard, ink, rib, sides, strut, zinc } from '../../../urban/admiralty/works'
import { metal } from '../../../port/metalwork'
import { cast, pad, slab, weld } from '../../fabric/armour'
import { interval, type Volume } from '../plan'
import { returnWall } from '../reveal'
import type { LocalPad } from './locations'

export const threshold={alpine:-1034,ice:-1366,badlands:-639}
const gum=metal.elastic(0x171d21)
const oxide=metal.enamel(0x723f32)
const beam=metal.carbon(0x363e41)

// On Range the feet key below the lower city train, at Copper they
// bite into the underside of the plate yard. The frost transfer takes
// its weight in the heavy back end of the insulated machine casing.
function load(p:LocalPad,theme:PortTheme) {
  const {z,y}=p
  const dry=theme==='badlands',ice=theme==='ice'
  const z0=dry ? -813 : ice ? -1471 : -1062
  const z1=dry ? -626 : ice ? -1372 : z+17
  const y0=dry ? -151 : ice ? 99 : 269
  const y1=y0+z1-z0
  const back=dry ? -851 : ice ? -1592 : -1105
  const front=z+41.5
  return {z0,z1,y0,y1,back,front,shoe:y-52}
}

export function bearingSurvey(p:LocalPad,theme:PortTheme):Volume[] {
  const {x,y}=p
  const {z0,z1,y0,y1,back,front}=load(p,theme)
  const bounds=[interval(x-50,x+50,back,front,y-64,y-14)]
  // The gap between paired knees is open to service traffic. Follow
  // each sloping tension web in short bays, never with a full wall.
  for(const s of sides) {
    const a=x+30*s
    bounds.push(interval(a-20,a+20,back,z0+16,y0-30,y0+28))
    if(theme==='ice')bounds.push(interval(a-18,a+18,z0-53,z0+12,y0+2,y-27))
    if(y1<y-48)bounds.push(interval(a-18,a+18,z1-20,z1+20,y1-21,y-27))
    const count=Math.ceil((z1-z0)/45)
    for(let i=0;i<count;i++){
      const from=(z1-z0)*i/count,to=(z1-z0)*(i+1)/count
      bounds.push(interval(a-18,a+18,z0+from-16,z0+to+16,y0+from-16,y0+to+16))
    }
  }
  return bounds
}

function pin(d:Yard,x:number,y:number,z:number,s:number) {
  const {box,t,mid,fine}=d
  const a=x+s*10.73
  box(cast,x,y,z,24.74,23.17,28.32,2.46)
  const face=returnWall(d,a,z,s===1?1:-1)
  slab(face,[0,y,19.37,18.91,4.57],.11,2.79,d.lip,.59)
  t.pipe(ink,[a,y,z],[a+s*3.74,y,z],6.87,mid?16:8)
  t.pipe(d.feature,[a+s*3.58,y,z],[a+s*4.76,y,z],4.96,mid?16:8)
  if(!mid)return
  t.pipe(zinc,[a+s*4.58,y,z],[a+s*5.24,y,z],3.31,fine?24:12)
  for(let j=0;j<8;j++){
    const k=j*Math.PI/4, u=y+5.93*Math.cos(k), v=z+5.93*Math.sin(k)
    face.t.pipe(weld,[v-z,u,3.61],[v-z,u,4.16],.5,6)
  }
}

function spine(d:Yard,p:LocalPad){
  const {x,y,z}=p
  const {back,front}=load(p,d.theme)
  const centre=(back+front)/2,length=front-back
  const {t,box,mid,fine}=d
  // Two longitudinal members are tied with spaced diaphragms. The
  // lower trusses stop at the last diaphragm under the front edge.
  for(const s of sides){
    const u=x+30*s
    box(d.service,u,y-38.7,centre,20.87,27.95,length-2,1.78)
    box(gum,u,y-53.37,centre,22.12,4.14,length-1,.74)
    box(d.hull,u,y-57.4,centre,18.43,5.32,length-3,1.07)
    box(d.dry ? oxide : d.alum,u,y-23.71,centre,23.76,7.63,length-7,1.14)
    const q=u+s*10.52
    box(d.lip,q,y-38.14,centre,2.04,15.13,length-10,.78)
    if(mid){
      for(const v of sides) t.pipe(v>0?zinc:rib,[q+s*1.38,y-38.21+v*3.96,back+11],
        [q+s*1.38,y-38.21+v*3.96,front-12],1.23,fine?14:8)
    }
  }
  const n=Math.max(4,Math.ceil(length/37))
  for(let i=0;i<n;i++){
    const b=back+(i+.5)*length/n
    box(i===0 ? d.feature : beam,x,y-36.12,b,63.41,18.91,9.16,1.42)
    box(ink,x,y-44.3,b,43.26,6.48,11.36,.91)
    box(i%3===1 ? d.lip : d.hull,x,y-48.18,b,36.12,3.12,7.72,.82)
    if(!mid)continue
    for(const s of sides) {
      box(d.dry ? oxide : cast,x+42.81*s,y-38.77,b,4.72,22.83,4.94,.66)
      if(fine)for(const h of sides)box(zinc,x+45.17*s,y-38.06+h*5.71,b,.77,2.66,3.16)
    }
  }
  // The undercarriage has a continuous inspection service. Its red
  // lamps stay below and well clear of the pilot's approach fittings.
  box(rib,x,y-40.13,centre,9.47,15.42,length-12,1.41)
  const q=z+32.8
  box(ink,x,y-48.42,q,11.91,3.11,9.82)
  box(d.fire,x,y-50.14,q,7.92,1.37,5.31)
}

export function bearings(d:Yard,p:LocalPad) {
  const {x}=p
  const {z0,z1,y0,y1,back,shoe}=load(p,d.theme)
  const {t,box,mid,fine}=d
  spine(d,p)
  for(const s of sides){
    const a=x+s*30
    const start=z0+9
    box(d.spine,a,y0-1.36,(back+start)/2,35.64,47.7,start-back,2.73)
    if (d.ice) {
      pad(d,a,z0-20,28.12,54.33,y0+11,shoe+19,4.17,d.spine,1.12)
      box(weld,a,y0+52.13,z0+7.42,18.93,65.31,5.24,1.41)
    }
    pin(d,a,y0,z0,s)
    pin(d,a,y1,z1,s)
    if(y1<shoe)pad(d,a,z1,26.31,31.42,y1-5.44,shoe+12,4.43,d.hull,1.21)
    // Every diagonal is a true 45 degree force path. The passenger
    // floor and every moving joint are square to the terminal.
    strut(d,[a,y0,z0],[a,y1,z1],8.2,8.6,d.dry ? oxide : d.spine)
    if (d.dry) {
      for(const h of sides){
        const u=a+9.66*h
        t.pipe(d.lip,[u,y0+1.53,z0+1.53],[u,y0+103,z0+103],2.43,mid?14:8)
        t.pipe(zinc,[u,y0+101,z0+101],[u,y1-1.73,z1-1.73],1.68,fine?18:8)
        if(mid)t.pipe(ink,[u,y0+96,z0+96],[u,y0+102,z0+102],2.93,12)
      }
    } else if(mid) {
      const n=d.ice ? 3 : 6
      for(let i=0;i<n;i++){
        const b=(i+.5)*(z1-z0)/n
        box(d.ice ? d.lip : d.feature,a+s*8.46,y0+b,z0+b,1.92,5.38,5.28,.72)
      }
    }
  }
}
