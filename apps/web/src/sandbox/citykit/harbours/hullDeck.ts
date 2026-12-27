import type { Yard } from '../../urban/admiralty/works'
import { type V, X, Y, Z, add, mul } from '../../vessel/geometry'
import { coat, seat } from '../summits/section'
import { axis as a, waist as y, flank, shell, bone, patch, ash, pump, raw, lining, forged, copper, stain,
  ochre, lamp, yardLight, hoop, panel, mandrel } from './hullStock'

function skin(d:Yard,s:number) {
  const l=Math.SQRT1_2
  const n:V=[s*l,l,0],t:V=[s*l,-l,0]
  // The armour follows both real 45-degree chines. Section breaks line
  // up with the internal load doors, including the exposed transfer bay.
  for(const [i,[z,v]] of [[-128,75],[-56,66],[18,79],[80,42]].entries()){
    const shoulder:V=[a+s*96.5,y+58.5,z],bilge:V=[a+s*96.5,y-58.5,z]
    const m=i===3?pump:i===1&&s<0?patch:i===0?shell:bone
    panel(d,m,shoulder,t,n,54,v,10,5.46,2.2)
    panel(d,i===0?stain:ash,bilge,n,t,49.8,v-.8,6,3.2,1.21)
    const at=(x:number,b:number,height:number):V=>add(add(shoulder,mul(t,x)),add(mul(Z,b),mul(n,height)))
    if(i===1){
      panel(d,lining,at(0,0,5.46),t,n,43,52.5,5.1,1.74,.83)
      for(let j=-2;j<=2;j++){
        const p=at(0,j*9.1,7.2)
        panel(d,j===2?forged:raw,p,t,n,37.4,5.6,1.8,3.12,.89)
      }
    }else{
      // A replacement spar amid the original, scuffed ceramic shoes.
      panel(d,i===0?pump:i===2?patch:stain,at(-11.4,0,5.46),t,n,12.8,v-11,4.4,1.59,.71)
      if(d.mid){
        for(const b of flank){
          const p=at(11.7,b*(v*.5-12),5.46)
          panel(d,ash,p,t,n,12.93,6.5,2.61,1.42,.46)
          const socket=add(p,mul(n,1.42))
          panel(d,b===1?forged:ochre,socket,t,n,7.6,2.49,.81,.48,.25)
        }
      }
    }
    if(!d.fine)continue
    for(const b of flank)for(const j of flank){
      const p=at(j*14.1,b*(v*.5-5.44),5.32)
      d.t.pipe(forged,p,add(p,mul(n,.68)),1.34,10)
    }
  }
  // Outboard radiator and shuttered service lock. Wide removable units
  // step back to the full-width thrust blocks instead of a slab wing.
  const q=a+s*124
  coat(d,pump,[q-14,q+14,y-30,y+30,-143,116],11)
  const out:V=[s,0,0]
  for(const [i,[z,v]] of [[-96,82],[-14,76],[66,81]].entries()){
    const p:V=[q+s*14,y,z]
    panel(d,i===0?patch:ash,p,Y,out,46.1,v,10.9,10.4,3.23)
    const b=add(p,mul(out,10.4))
    panel(d,i===2?pump:lining,b,Y,out,36.5,v-13,6.81,2.1,.72)
    const e=add(b,mul(out,2.1))
    if(i===2){
      panel(d,patch,e,Y,out,29.1,54.2,6.1,3.4,1.7)
      panel(d,ash,add(e,mul(out,3.4)),Y,out,19.2,43.3,4.17,1.27,.54)
    }else{
      for(let j=0;j<7;j++){
        const r=add(e,mul(Z,(j-3)*7.7))
        panel(d,j===0?stain:raw,r,Y,out,30.64,4.73,1.71,7.56,1.38)
        if(d.mid&&j%2===0)panel(d,forged,add(r,mul(out,7.56)),Y,out,24,2.1,.76,.93,.21)
      }
    }
  }
  // Dorsal hinge pads for the two lifting lugs.
  for(const z of [-116,-58,36,92]){
    seat(d,shell,[q-7,q+7,-196,-189,z-18.3,z+18.3],4)
    seat(d,ash,[q-5.61,q+5.61,-189.27,-187.1,z-11.3,z+11.3],2.4)
    if(d.mid)for(const k of flank){
      const p=q+k*3
      seat(d,forged,[p-1.2,p+1.2,-187.45,-184.76,z-7.22,z+7.22],.83)
    }
  }
}

function boundary(d:Yard) {
  // The sealed slip-end door is recessed *behind* the open rings. Twin
  // lock halves, centre dog and inspection lights face the stop gate.
  const cut={x:a,y,u:73,h:47,k:21}
  hoop(d,cut,[[-179.3,2.2,forged],[-177.1,0,raw],[-171,0,ash],[-171,7,lining],
    [-177.8,7,patch],[-179.3,5.5,pump]])
  coat(d,lining,[a-66.8,a+66.8,y-40.8,y+40.8,-175,-171.42],17)
  for(const s of flank){
    const x=a+s*32
    coat(d,s<0?pump:patch,[x-31.17,x+31.17,y-36.7,y+36.7,-176.21,-174.7],13)
    coat(d,raw,[x-26,x+26,y-11,y+11,-178.61,-175.94],4)
    coat(d,ochre,[x-18,x+18,y-2,y+2,-179.1,-178.31],1.51)
    if(d.mid)for(const k of flank)
      coat(d,lamp,[x-13,x+13,y+k*29-1.19,y+k*29+1.19,-176.66,-175.96],.82)
  }
  coat(d,ash,[a-15,a+15,y-19,y+19,-180.13,-175.93],7)
  const turn=mandrel(d,a,y,d.fine?24:16)
  turn(forged,[[-181.8,0],[-181.8,10.1],[-179.53,12.37],[-179.53,0]])
  turn(stain,[[-182.6,0],[-182.6,7.4],[-181.33,7.4],[-181.33,0]])
}

function coupler(d:Yard,x:number,z:number) {
  // Orbital hard-dock hatch, in transport lock with shutters closed.
  const r=d.fine?40:d.mid?32:20
  const ring=mandrelY(d,x,z,r)
  ring(pump,[[-131.7,0],[-131.7,29],[-128,29],[-124,25],[-124,22]])
  ring(forged,[[-124,22],[-122.4,20.4],[-122.4,17.3],[-126.8,17.3]])
  ring(lining,[[-126.8,17.3],[-126.8,0]])
  seat(d,patch,[x-11.7,x+11.7,-127.1,-125.4,z-11.7,z+11.7],6.9)
  for(const s of flank){
    seat(d,raw,[x-12.2,x+12.2,-125.7,-123.6,z+s*5-1.1,z+s*5+1.1],.74)
    for(const i of flank){
      const p=x+s*16.72,q=z+i*16.72
      seat(d,i<0?stain:patch,[p-4.21,p+4.21,-126.69,-121.64,q-4.21,q+4.21],2.1)
      if(d.mid)seat(d,forged,[p-2.8,p+2.8,-121.93,-120.35,q-2.8,q+2.8],1.52)
    }
  }
}
function mandrelY(d:Yard,x:number,z:number,sides:number) {
  return (m:typeof pump,p:[number,number][])=>d.t.turn(m,[x,0,z],p,sides,[Y,Z,X])
}

function spine(d:Yard) {
  // Pressure spine is a box keel on the dorsal side. Leave the last
  // two service lids off to reveal the twin pump shafts and wiring.
  seat(d,ash,[a-71,a+71,-150,-142.7,-155.8,119.6],23.42)
  seat(d,pump,[a-66,a+66,-143.24,-138.21,-152,113.4],19)
  seat(d,patch,[a-42,a+42,-139.3,-131.2,-141,-44],13.52)
  panel(d,shell,[a,-131.2,-93],X,Y,80.4,87.5,14,2.11,1.21)
  coupler(d,a,-94)
  seat(d,lining,[a-35,a+35,-138.74,-136.99,-37,84],9)
  for(const s of flank){
    const p=a+s*17
    const turn=mandrel(d,p,-135.34,d.fine?24:d.mid?16:12)
    turn(raw,[[-39,0],[-39,9.5],[-18,9.5],[-18,6.5],[34,6.5],[34,10.4],[73,10.4],[73,0]])
    turn(s<0?copper:stain,[[-9,6.3],[-9,8.22],[23,8.22],[23,6.3]])
    for(const z of [44,61]){
      turn(forged,[[z-1.92,10.03],[z-1.92,11.63],[z+1.92,11.63],[z+1.92,10.03]])
      if(d.mid)seat(d,ash,[p-4.28,p+4.28,-125.17,-122.7,z-3.56,z+3.56],1.61)
    }
    const q=a+s*48
    seat(d,raw,[q-11,q+11,-139.51,-129.34,-37.21,108],13)
    panel(d,shell,[q,-129.34,29],X,Y,21.69,125,6.8,3.82,1.77)
    const h=a+s*53.72
    seat(d,bone,[h-8.2,h+8.2,-139.32,-130.9,-137.1,-44.39],5.71)
    seat(d,stain,[h-7,h+7,-131.26,-129.8,-84.44,-51.2],3.1)
    seat(d,ash,[q-6.21,q+6.21,-126.01,-124.3,16.6,77.31],4)
    seat(d,forged,[q-3.11,q+3.11,-124.62,-122.6,22.2,72],2.14)
    if(d.mid){
      seat(d,lining,[q-3.5,q+3.5,-125.96,-124.95,-23.87,4.7],2.23)
      seat(d,lamp,[q-1.24,q+1.24,-125.17,-124.46,-20.51,1.23],.67)
      for(let i=0;i<4;i++){
        const z=-128+i*9.6
        seat(d,raw,[h-5.1,h+5.1,-131.28,-129.41,z-1.5,z+1.5],.81)
      }
    }
  }
  for(const z of [-30,80]){
    seat(d,raw,[a-42,a+42,-137.3,-123.4,z-5.8,z+5.8],3.65)
    seat(d,z<0?patch:bone,[a-38,a+38,-124,-119.71,z-4.2,z+4.2],2.7)
    seat(d,ash,[a-9,a+9,-120.33,-117.4,z-3.3,z+3.3],2.11)
    seat(d,yardLight,[a-6.44,a+6.44,-117.62,-116.87,z-.92,z+.92],.45)
    d.g.lamp([a,-116.84,z],yardLight[0],3.48)
  }
  if(d.mid){
    d.t.pipe(copper,[a,-134,-29.2],[a,-134,78.8],3.48,d.fine?14:10)
    for(const z of [-11,21,55])seat(d,patch,[a-4.74,a+4.74,-137.2,-129.7,z-2,z+2],.95)
  }
}

export function deck(d:Yard) {
  d.t.loft(ash,[[-173,73,111,36.07],[-168,78,116,39],
    [101.4,78,116,39],[107,72.4,110.4,35.72]],[a,y,0],[Z,Y,X])
  boundary(d)
  for(const s of flank)skin(d,s)
  spine(d)
}
