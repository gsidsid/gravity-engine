import type { Block } from '../../urban/bazaars/section'
import { Z } from '../../vessel/geometry'
import { castText } from '../letterpress/cast'
import { stall, pair, forward, nickel, char, lead, cream, cold, glass } from './arcadeKit'
import { fascia } from './arcadeFascia'
import { planting } from './arcadeGoods'
import { landed } from './arcadeCatch'
import { pressing } from './arcadePress'
import { indoors } from './shelter'
import { taskLighting } from './arcadeBounce'
import { thrower } from './arcadeKiln'
import { chartHouse, porters } from './arcadeTravel'

const leases=['GROWERS','JUICE','RIVER MAPS','TRAVEL','FISH MARKET','CLAY']
const trade=(b:Block,s:number)=>b.role===0?(s<0?0:1):b.role===3?(s<0?4:5):b.role+1

// The small inner blade repeats the device on the matching shop. On
// a transfer or hotel stair, this position belongs to the public path.
export function arcadeMarker(b:Block,s:number,z:number,steps:boolean){
  // Hang the public legend above the foot of the stair. Further along
  // the beam the rising outer handrail cuts through the text on approach.
  // The hotel porch ends at |X|=11.401. Its sign steps out on the
  // outer edge of the saddle to clear the porch and the lower rail.
  const porch=steps&&b.role===2
  const shop=stall(b,s*(porch?12.396:steps?11.812:14.87),z,leases[trade(b,s)])
  const {box,t,at,rod,stamp,detail,bead,field,wall}=shop
  const metal=steps?nickel:bead,paint=steps?lead:field
  const h=porch?5.183:steps?4.977:4.238
  const out=porch?.258:0
  if(!detail){
    box(lead,0,5.649,1.578,.977,.287,1.587)
    box(metal,0,5.724,1.916,1.609,.134,.873)
    for(const k of pair)box(lead,k*.441,5.177,1.888+out,.103,.746,.173)
    if(steps)box(paint,0,h,1.888+out,1.971,.927,.267)
    else t.band(paint,at(0,h,1.856),-.137,.131,.877,0,0,14,forward)
    return
  }
  if(steps){
    box(char,0,h,2.013+out,1.879,.831,.083)
    castText(t,b.theme,'STAIRS',1.434,.338,cold,Z,(a,y,q)=>at(a,h+.072+y,2.079+out+q),.048)
    box(cream,0,h-.241,2.053+out,1.457,.039,.038)
  }else{
    t.band(metal,at(0,h,1.958),-.039,.079,.84,.744,0,23,forward)
    t.band(wall,at(0,h,1.953),-.036,.058,.719,0,0,23,forward)
    stamp(0,h,2.043,1.086,1.096,'seal')
  }
  for(const k of pair){
    rod(nickel,[k*.43,5.627,1.731],[k*.43,5.966,1.249],.058,9)
    box(lead,k*.43,5.972,.683,.187,.211,1.303)
    box(cream,k*.59,5.667,2.304,.217,.129,.089)
  }
}

export function arcadeCounter(b:Block,s:number,z:number){
  const k=trade(b,s)
  const shop=stall(b,s*36.39,z+3.556,leases[k])
  fascia(shop,k)
  const build=[planting,pressing,chartHouse,porters,landed,thrower][k]
  const first=shop.t.pos.length/3
  indoors(b.g,()=>build(shop))
  taskLighting(shop,k,first)
  // A sheltered handover point faces the street. Each building already
  // carries a fixture at the entrance; this fitting serves only the work.
  if(b.detail){
    const a=shop.at(0,3.891,.203)
    shop.box(char,0,3.942,.209,2.492,.21,.362,.017)
    shop.box(glass,0,3.853,.211,2.278,.057,.271)
    const light=shop.ice||k===4?cold:cream
    shop.box(light,0,3.824,.213,2.131,.022,.207)
    b.g.lamp([a[0],3.767,a[2]],light[0],1.544,-1)
  }
}
