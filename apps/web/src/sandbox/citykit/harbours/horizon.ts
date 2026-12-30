import { type Yard, ink, rib, zinc, sides } from '../../urban/admiralty/works'
import { metal } from '../../port/metalwork'
import { cast, intake, jamb, lamp, legend, rooms, screw, slab, weld } from '../fabric/armour'
import { inland } from './reveal'

const pale = metal.grit(0x9d9c90)
const deep = metal.carbon(0x233031)
const verdigris = metal.enamel(0x276459)
const nav = metal.optic(0xbce9db)
const brass = metal.satin(0x99734f)

// The rear approach has its own flight desk. Both window lines look out
// under the same sunshade. A narrow exposed gallery crosses the gap between
// the two concrete stair cores, with a recessed course pointer below it.
export function horizon(t:Yard) {
  const d=inland(t,0,0)
  const {box,mid,fine}=d
  // The piers finish 3 m behind the main face of the lintel here.
  slab(d,[0,702,249,91,[18,18,8,8]],66.12,72.88,deep,1.09,weld)
  jamb(d,[0,702,245,88,[17,17,7,7]],72.28,7.01,6.48,pale)
  for(const s of sides){
    const x=139.64*s
    // Air shafts at the base of the three weather receivers. Each outer
    // shoulder keeps a vertical joint between the weather face and stair.
    slab(d,[x,703,26.6,91,[7,7,3,3]],65.43,74.21,d.spine,1.2,d.lip)
    slab(d,[x,704,18.78,80,3],73.93,74.82,ink)
    box(d.hull,x+5.41*s,705,76.17,5.22,76.36,4.54,.66)
    box(verdigris,x-4.37*s,706.96,75.57,7.14,71.16,3.17,.47)
    box(nav,x-4.37*s,721.22,77.23,1.48,29.23,.62)
    if(mid){
      for(let i=0;i<5;i++){
        const y=671+i*15.98
        box(d.lip,x-4.67*s,y,77.01,9.9,1.21,2.86)
        if(fine)for(const k of sides)screw(d,x-4.67*s+3.44*k,y,78.47,.37)
      }
    }
    for(const y of [685.59,705.83]){
      const u=s*54.53
      const w=y>700?107.86:96.29
      rooms(d,u,y,74.43,w,12.09,s*31+Math.floor(y))
      box(d.lip,u,y+6.98,75.67,w+.18,1.96,5.9)
      box(cast,u,y-6.68,75.52,w+.72,1.51,5.11)
      box(y>700?nav:lamp,u,y+5.83,76.59,w-1.24,.42,1.22)
      if(mid)for(let k=-3;k<=3;k++){
        const q=u+k*w/7
        box(rib,q,y,75.74,1.31,13.75,4.31)
        box(d.lip,q,y+.32,77.89,.79,9.93,.39)
        if(fine)for(const v of sides)screw(d,q,y+v*5.94,77.9,.27)
      }
    }
    // Broadcast receiver behind alternating ceramic baffles, set back
    // from both the illuminated letters and the apron-facing glazing.
    slab(d,[s*82.31,727.12,54.3,20.57,4],72.66,74.12,ink,.78)
    for(let i=-3;i<=3;i++){
      const u=s*(82.31+i*6.55)
      slab(d,[u,727.02,4.73,17.33,1.1],73.78,77.19,i===-3?brass:d.lip,.52)
      if(mid)box(i===3?lamp:pale,u,727.53,77.21,3.28,12.7,.27)
    }
  }
  slab(d,[0,727.16,105.34,21.58,3.9],72.65,76.43,verdigris,.91,weld)
  legend(d,'RANGE',0,727.19,76.454,79.21,13.57,nav)
  // Lower traffic desk. A concrete landing divides the two stacks of
  // wind vanes and takes the service gallery from the western stair.
  slab(d,[0,678.74,215.17,4.14,1.3],72.57,79.45,d.hull,.7)
  box(rib,0,692.15,75.41,6.24,32.07,6.62)
  for(let k=-5;k<=5;k++){
    const x=k*11.13
    box(k?brass:nav,x,669.48,73.34,k?6.21:9.12,k?1.74:5.43,1.71)
  }
  for(const s of sides)intake(d,s*80.13,670.55,72.79,22.49,8.92,5)
  if(mid){
    for(let i=-12;i<=12;i++){
      const x=i*7.82
      box(weld,x,681.84,78.78,.22,2.21,.23)
      if(i%3===0)box(brass,x,680.99,78.74,.57,.68,.68)
    }
    for(const y of [681.61,682.75])box(d.lip,0,y,78.76,188.19,.24,.39)
  }
  // Duct stack on the first roof step, then two recessed azimuth
  // receivers on the solid weather wall below the beacon.
  slab(d,[26,815.61,155.12,28,3],58.49,59.42,ink,.31)
  for(let j=-1;j<=1;j++){
    const x=26+j*49.77
    box(j===0?d.feature:d.hull,x,815.62,59.44,46.43,24.11,.91)
    if(mid)for(let i=-3;i<=3;i++)
      box(i===-2?nav:rib,x,815.63+i*2.88,59.86,41.33,1.1,.23)
  }
  slab(d,[62,856.42,102,27.72,3],54.61,56.12,deep,.43)
  for(const s of sides){
    const x=62+s*23.6
    rooms(d,x,856.42,57.79,43,16,112+s)
    jamb(d,[x,856.42,46,21,3],55.88,3.4,2.61,d.lip)
    box(lamp,x,865.23,59.24,25.43,.83,.48)
    if(fine)for(let i=-3;i<=3;i++)box(zinc,x+i*5.3,856.51,58.21,.57,16.96,.79)
  }
}
