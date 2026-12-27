// Mechanical escrow register for small repair concessions. Lock train
// and thumb lever are on the operator side, stamp and receipt on the walk.
import { type V, Z } from '../../vessel/geometry'
import { type Bench, coal, sides } from './craft.ts'
import { aged, ash, bolt, boltSet, brass, iron, label, nickel } from './fabrication.ts'
import { linen, mill, oxide, runoff, tar } from './salvage.ts'
import { flaps, push } from './machinery.ts'
import { slip } from './cabinet.ts'

export function cashbox(b:Bench,[x,y,z]:V,price:string){
  const {g,m,fine}=b
  g.box(aged(iron,.692),[x,y+.043,z],[.473,.089,.378],.019)
  g.box(aged(m.frame,.715),[x,y+.137,z-.014],[.428,.201,.313],.023)
  g.box(aged(m.panel,.713),[x,y+.217,z-.032],[.433,.201,.233],.034)
  g.box(aged(m.trim,.726),[x,y+.228,z+.079],[.378,.147,.063],.015)
  flaps(b,[x-.034,y+.231,z+.111],.086,price)
  push(b,[x+.127,y+.234,z+.111],.022,m.accent)
  slip(b,[x-.057,y+.13,z+.138],.242)
  g.box(ash,[x+.123,y+.128,z+.149],[.113,.063,.029],.008)
  g.box(coal,[x+.122,y+.129,z+.164],[.081,.019,.011])
  g.pipe(iron,[x+.191,y+.147,z-.086],[x+.249,y+.147,z-.086],.041,9)
  g.beam(nickel,[x+.241,y+.149,z-.089],[x+.273,y+.327,z-.129],.029,.037,.005)
  g.pipe(aged(oxide,1.109),[x+.224,y+.33,z-.131],[x+.333,y+.331,z-.129],.029,11)
  if(!fine)return
  g.box(ash,[x,y+.313,z-.029],[.331,.043,.179],.009)
  for(let j=-3;j<=3;j++)for(const s of sides){
    const u=x+j*.043,d=z-.029+s*.033
    g.pipe(j===3?brass:mill,[u,y+.331,d],[u,y+.348,d],.018,9)
    g.box(j===3?tar:linen,[u,y+.348,d],[.016,.003,.005])
  }
  boltSet(b,[x,y+.041,z+.189],.399,.033,.013)
  bolt(b,[x+.249,y+.147,z-.086],.021,[1,0,0])
  label(b,[x-.039,y+.041,z+.189],.164,.043,'TILL',linen,tar,true)
  runoff(b,[x+.139,y+.069,z+.189],Z,.071,.042,tar,26,4)
}
