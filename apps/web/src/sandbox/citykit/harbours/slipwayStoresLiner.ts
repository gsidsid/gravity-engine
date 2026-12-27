import { type Yard, sides } from '../../urban/admiralty/works'
import { type V, Z, add, cross, mul, tau } from '../../vessel/geometry'
import { pad, slab, beacon, screw } from '../fabric/armour'
import { web } from '../summits/section'
import { ash, bone, copper, forged, lamp, lining, mandrel, ochre, panel, patch, pump,
  raw, shell, stain, yardLight } from './hullStock'

// A fresh combustor liner for the large stern units. The bore remains
// open through the fixture. A pair of ground rollers runs on each bright
// 21.4 m race, clear of the segmented jacket and its expansion keyways.
export function rotator(d:Yard,x:number,y:number,z:number) {
  const {mid,fine,t,box}=d
  const h=y+32.25,n=fine?40:mid?28:20
  const roll=mandrel(d,x,h,n)
  const ring=(m:typeof ash,p:[number,number][])=>roll(m,p.map(([a,r])=>[z+a,r]))
  ring(raw,[[-20.56,19.37],[-19.43,20.5],[15.77,20.5],[18.43,23.16],[20.3,23.16]])
  ring(forged,[[20.3,23.16],[21.9,21.56],[21.9,20.56],[21.3,19.96]])
  ring(copper,[[21.3,19.96],[21.3,18.72],[21.9,18.12],[21.9,17.45],[19.32,14.87],[13.68,14.87]])
  ring(lining,[[13.68,14.87],[12.55,16],[5.44,16],[5.44,15.34],[-15.71,15.34]])
  ring(patch,[[-15.71,15.34],[-17.91,17.54],[-20.56,17.54],[-20.56,19.37]])
  for(const s of sides){
    const u=s*10.31
    ring(forged,[[u-3.61,20.12],[u-3.61,21.14],[u-3.35,21.4],[u+3.35,21.4],[u+3.69,21.06],[u+3.69,20.2]])
  }
  for(let i=0;i<12;i++){
    const a=i*tau/12,u:V=[Math.cos(a),Math.sin(a),0],v=cross(Z,u)
    const at=(r:number,q:number)=>add([x,h,z+q],mul(u,r))
    panel(d,i===1||i===6?stain:i%2?patch:ash,at(20.23,.14),v,u,9.49,11.73,1.28,1.6,.42)
    if(!mid)continue
    t.pipe(i%4===0?copper:ash,at(19.34,20.96),at(19.34,21.74),.42,8)
    t.box(i%2?raw:copper,at(15.22,-5.04),[17.6,.74,4.86],.16,[Z,u,v])
    if(fine)for(const k of sides){
      const q=mul(v,k*3.05)
      t.pipe(forged,add(at(21.57,.41),q),add(at(22.13,.41),q),.59,8)
    }
  }

  pad(d,x,z,65.12,67.23,y,y+2.48,5.19,ash,.36)
  pad(d,x,z+.81,62.34,63.82,y+2.14,y+3.42,4.11,patch,.31)
  for(const s of sides){
    const q=z+s*10.31
    pad(d,x,q,51.38,12.89,y+3.18,y+5.91,1.96,pump,.49)
    for(const k of sides){
      const a=x+k*14.44,b=y+12.25
      pad(d,a,q,12.91,12.13,y+5.3,y+9.34,2.3,ash,.47)
      for(const e of sides){
        const p=q+e*4.35
        slab(d,[a,y+10.54,9.44,9.2,[1,1,2.68,2.68]],p-1.38,p+1.38,stain,.51,patch)
      }
      t.pipe(forged,[a,b,q-6.39],[a,b,q+6.33],1.87,mid?14:8)
      t.pipe(lining,[a,b,q-2.92],[a,b,q+2.91],3.67,mid?16:10)
      if(mid){
        t.pipe(ochre,[a,b,q+6.17],[a,b,q+6.81],1.32,10)
        const g=x+k*22.63
        box(ash,g,y+6.48,q,4.11,1.46,8.74,.39)
        box(yardLight,g,y+6.91,q+4.26,2.74,.56,.53)
        if(fine)for(const j of sides)screw(d,a+j*3.74,y+8.92,q+5.69,.41)
      }
    }
  }
  // Inspection pins and drive stations are kept on opposite sides.
  // The rear scan head sees the bore through its centre, without
  // concealing the split copper return at the near end.
  scanner(d,x,y,z-26.33)
  lance(d,x,y,z+26.87)
  box(raw,x-7.26,y+4.07,z+28.76,29.6,2.12,6.74,.47)
  for(const k of sides) {
    const q=x-7.26+k*10.84
    box(ash,q,y+5.96,z+28.17,7.64,2.88,5.08,.61)
    box(k===1?lamp:yardLight,q,y+6.32,z+30.81,5.3,.84,.49)
  }
}

function scanner(d:Yard,x:number,y:number,z:number) {
  const {t,mid,fine,box}=d
  const p=x-26.18
  pad(d,p,z,11.36,11.15,y+2.96,y+11.22,2.75,pump,.71)
  slab(d,[p,y+30.66,8.91,40.23,1.67],z-4.29,z+4.29,ash,.86)
  slab(d,[p,y+45.17,10.75,19.11,2.14],z-5.39,z+5.38,stain,.84,shell)
  for(const s of sides) {
    const v=z+s*3.36
    web(d,ochre,[[p-1.48,y+48],[p+2.55,y+48],[p+16.14,y+61.59],
      [p+16.14,y+64.51],[p+10.71,y+64.51],[p-1.48,y+52.32]],v-1.46,v+1.46,raw)
    if(!mid)continue
    const q=p+s*3.41
    t.pipe(forged,[q,y+8.77,z+4.22],[q,y+43.62,z+4.22],.67,10)
    for(const a of [15,32])box(patch,q,y+a,z+4.31,2.22,1.48,2.37,.31)
  }
  t.pipe(forged,[p,y+50.19,z-5.77],[p,y+50.19,z+5.91],3.11,mid?14:10)
  slab(d,[x-4.8,y+62.37,16.51,5.67,1.84],z-3.7,z+3.7,pump,.74)
  const q=x+.87
  t.pipe(raw,[q,y+52.47,z],[q,y+61.17,z],2.21,fine?16:10)
  slab(d,[q,y+52.4,8.11,5.1,1.28],z-3.14,z+4.16,ash,.29)
  box(lamp,q,y+51.91,z+4.23,6.11,1.09,.66)
  if(mid)box(bone,q,y+53.17,z+4.06,5.73,.85,.77)
}

function lance(d:Yard,x:number,y:number,z:number) {
  const {mid,t,box}=d,p=x+24.52
  pad(d,p,z,13.7,11.35,y+2.34,y+9.64,2.31,raw,.72)
  slab(d,[p,y+17.17,9.21,19.56,2.34],z-4.16,z+4.2,pump,.77)
  const a=x+19.41
  t.pipe(forged,[p,y+24.51,z],[p,y+36.31,z],3.14,mid?14:8)
  slab(d,[p,y+37.83,10.91,11.17,2.42],z-4.18,z+4.16,ash,.47,patch)
  slab(d,[x+13.13,y+38.12,20.52,6.17,2.13],z-2.71,z+2.81,stain,.26)
  t.pipe(ochre,[a+3.77,y+38.23,z-3.64],[a+3.77,y+38.23,z+4.9],2.18,mid?12:8)
  const p1=x+4.76
  box(raw,p1,y+37.21,z-1.21,5.36,6.3,5.43,.71)
  t.pipe(forged,[p1,y+36.12,z-3],[p1,y+36.12,z-5.65],1.47,10)
  box(lamp,p1,y+36.12,z-5.61,1.64,.58,.43)
  if(mid){
    beacon(d,p,y+43.31,z,.41)
    box(ochre,p,y+17.48,z+4.14,4.61,10.56,1.22,.31)
    box(ash,p,y+17.62,z+4.7,2.11,6.27,.43)
  }
}
