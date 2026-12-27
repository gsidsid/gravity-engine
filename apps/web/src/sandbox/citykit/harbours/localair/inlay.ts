import { type Yard, sides, up } from '../../../urban/admiralty/works'
import type { Coating, V } from '../../../vessel/geometry'
import { metal } from '../../../port/metalwork'
import { stationNumber } from '../rangespan/joinery'
import { paint } from '../sill'
import type { LocalPad } from './locations'

const chalk=metal.stripe(0xd7d3bb)
const ochre=metal.stripe(0xbc8546)
const score=metal.asphalt(0x292f32)
const vent=metal.grate(0x414443)
const worn=metal.wheelpath(0x494b4a)
const holding=metal.optic(0xffae52)
const clear=metal.optic(0x91e9d1)

// All inlays are horizontal and biased above the same replaceable plate.
// The worn central marks indicate the four shoes on the visiting tender.
export function inlay(d:Yard,p:LocalPad,index:number) {
  const {x,y,z}=p
  const status=p.occupied ? holding : clear
  const stripe=d.dry ? ochre : d.ice ? chalk : metal.stripe(0x90aaa0)
  const plan=(m:Coating,h:number,a:number,b:number,w:number,l:number)=>
    paint(d,m,x+a,y+h,z+b,w,l)
  const facet=(m:Coating,h:number,path:[number,number][])=>{
    const points=path.map(([u,v]):V=>[x+u,y+h,z+v])
    d.t.face(points,m,up)
  }
  for (const s of sides) {
    plan(vent,.047,s*44,0,5.72,68)
    plan(stripe,.081,s*39,0,1.47,59)
    plan(chalk,.095,s*36.8,0,.42,59)
    plan(ochre,.091,0,s*39,58.94,.83)
    plan(worn,.052,s*4.65,0,4.42,25.14)
    plan(chalk,.102,s*17.5,0,.87,16.73)
    for(const q of sides){
      // Honed landing square with real 45° mitres. The inner bars are
      // the operator's orientation marks, interrupted for the walkway.
      facet(stripe,.087,[
        [s*39.73,q*29.5],[s*29.5,q*39.73],
        [s*28.41,q*38.64],[s*38.64,q*28.41],
      ])
      plan(chalk,.099,s*18.16,q*25.42,15.1,1.28)
      plan(chalk,.101,s*25.11,q*17.43,1.23,14.56)
      plan(score,.088,s*4.65,q*8.56,2.87,4.21)
      plan(stripe,.119,s*10.54,q*8.6,3.51,.61)
      plan(status,.123,s*31.2,q*28.62,4.7,.51)
      if(d.mid)for(let j=0;j<6;j++){
        const a=q*(1.17+5.5*j)
        plan(j===1 ? status : chalk,.137,s*43.86,a,3.07,j===1 ? 1.16 : .46)
      }
    }
    for(let i=0;i<3;i++){
      const a=14.1+i*3.29
      facet(i ? stripe : chalk,.105,[
        [s*.32,a],[s*7,a-6.68],[s*7,a-5.05],[s*.32,a+1.63],
      ])
    }
  }
  stationNumber(d,index+1,x,y+.148,z-19.14,11,true)
  if(!d.mid)return
  // Butt joints stop short of the optical drains. At pilot height each
  // lock block has a pair of narrow tie-down slots and a captive lid.
  for(let i=-4;i<=4;i++){
    plan(score,.029,i*8.2,0,.129,71.93)
    plan(score,.035,0,i*8.53,76,.148)
  }
  for(const s of sides)for(const q of sides){
    for(let i=0;i<3;i++){
      const a=s*(12.2+7.16*i), b=q*31.74
      plan(vent,.054,a,b,3.94,2.34)
      plan(ochre,.072,a,b,.53,1.81)
      if(d.fine)for(const hand of sides)plan(score,.084,a+hand*.933,b,.41,1.69)
    }
    if(!d.fine)continue
    for(let i=0;i<12;i++){
      const a=q*(1.72+2.72*i)
      plan(score,.068,s*43.8,a,4.06,.31)
    }
    for(let i=0;i<5;i++)for(let j=0;j<5;j++){
      const a=s*(.49+8.2*i),b=q*(.46+j*8.53)
      plan(vent,.059,a,b,.21,.23)
    }
  }
}
