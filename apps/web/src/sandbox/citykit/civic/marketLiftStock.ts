// The car, its headframe and the public gallery use the same weathered stock.
// Station dimensions are measured at the *finished* tread of each stop.
import { metal } from '../../port/metalwork'
import { type Axes, type Coating, type V, mul } from '../../vessel/geometry'
import { yard } from '../mobility/coachwork.ts'
import { at, cast, dark, gun, nickel, rivet } from '../mobility/machining.ts'
import { stamp } from '../mobility/waybill.ts'
import { type Job, forward, signs } from './fabrication.ts'
import { chalk, tint } from './joinery.ts'
import { noise } from './wear.ts'

export const ground=.048, gallery=5.248
export const spruce=metal.grit(0x745742), tar=metal.grit(0x493a32), brass=metal.satin(0x88745c)
export const ochre=metal.enamel(0xba8746), red=metal.enamel(0x843e2f), soot=metal.carbon(0x262827)
export const strand=metal.cord(0x282824), lead=metal.satin(0x5b6361)
export const porcelain=metal.ceramic(0xacb5b4), frost=metal.enamel(0x6b828a)
export const spoil=metal.grit(0x84705e), scale=metal.grit(0x634335)
export const amber=metal.optic(0xed9850)

export function foundry(job:Job) {
  const {w,theme,ice,dry,fine}=job
  return {
    ...job,
    frame:ice?metal.satin(0x576770):dry?metal.satin(0x684b3c):metal.enamel(0x314240),
    skin:ice?porcelain:dry?metal.enamel(0x835a45):metal.enamel(0x4e645d),
    edge:ice?frost:dry?red:metal.satin(0x77634c),
    walk:ice?metal.grit(0x657377):dry?metal.grit(0x796455):metal.grit(0x676359),
    light:ice?metal.optic(0xa4d4dc):dry?amber:metal.optic(0xb9dfc1),
    shop:yard(w,theme,fine),
  }
}
export type Lift=ReturnType<typeof foundry>

export function label(a:Lift,p:V,text:string,h:number,ink:Coating=chalk,b:Axes=forward) {
  stamp(a.shop,p,b,text,h,ink)
}

// Diagonal enamel repairs are pressed through the front skin of a bumper.
// Long edges stop within the field, leaving room for the rivet heads.
export function bumper(a:Lift,p:V,b:Axes,w:number,h:number) {
  const {g,fine}=a
  g.box(soot,at(p,b,0,0,-.029),[.058,w,h],fine?.006:0,b)
  const n=Math.floor((w-.9*h)/(1.24*h)),step=(w-.9*h)/n
  for(let i=0;i<n;i++){
    const u=(i+.5-n/2)*step
    const q=(x:number,y:number,d:number)=>at(p,b,u+step*x+.71*h*y,h*y,d)
    const panel=[q(-.24,-.403,.002),q(.24,-.403,.002),q(.24,.403,.002),q(-.24,.403,.002)]
    g.face(panel,tint(ochre,.79+.28*noise(i+3*w)),b[0])
    for(const s of signs) {
      const top=q(.24*s,.403,.002),base=q(.24*s,-.403,.002)
      g.face([top,base,q(.24*s,-.403,-.003),q(.24*s,.403,-.003)],brass,mul(b[1],s))
    }
  }
  if(fine)for(const s of signs)rivet(a,at(p,b,s*(w*.5-h*.172),0),b,h*.078,nickel)
}

export function lamp(a:Lift,p:V,b:Axes,length:number) {
  const {g,fine,m}=a
  g.box(gun,at(p,b,0,0,-.039),[.078,length,.157],fine?.013:0,b)
  g.box(dark,p,[.024,length-.063,.119],0,b)
  g.box(m.glow,at(p,b,0,0,.016),[.023,length-.125,.086],fine?.008:0,b)
  if(fine){
    const count=Math.ceil(length/.166)
    for(let j=1;j<count;j++)g.box(cast,at(p,b,length*(j/count-.5),0,.018),[.043,.013,.142],0,b)
    for(const s of signs)g.box(nickel,at(p,b,0,s*.061,.027),[.012,length-.079,.009],0,b)
  }
}
