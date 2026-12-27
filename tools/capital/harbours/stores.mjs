// Remote-only drydock clearance supplement to smith and junctions.
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
const {harbours}=await library('harbours/index.ts')
const {commandYard}=await library('fabric/command.ts')
const {interval}=await library('harbours/plan.ts')
const dock=harbours('badlands')
const item=dock.find(r=>r.name==='engine stores')
const road=interval(-1299,-1228,-479,395,-342,12)
const cuts=[
  ['north/south carriageway + hatch zone',[road]],
  ['cross haul and lift sweep',[-352,112].map(z=>interval(-1371,-1158,z-69.5,z+69.5,-342,-20))],
  ...dock.filter(r=>['hull section','plate crane','outlet wall','stop gate'].includes(r.name)).map(r=>[r.name,r.solid])
]
function distance([x,z,u,v,a,b],[p,q,w,h,m,n]){
  const i=Math.abs(x-p)-u-w,j=Math.abs(z-q)-v-h,k=Math.max(m-b,a-n)
  return Math.max(i,j,k)<=0?Math.max(i,j,k):Math.hypot(Math.max(0,i),Math.max(0,j),Math.max(0,k))
}
function check(records,label){
  const gaps={}
  for(const [key,boxes] of cuts) {
    let gap=Infinity
    for(const row of records)for(const b of boxes)gap=Math.min(gap,distance(row,b))
    assert.ok(gap>0,label+' / '+key+' gap '+gap)
    gaps[key]=+gap.toFixed(3)
  }
  console.log(label,gaps)
}
check(item.solid,'reserved')
for(const lod of [0,1,2]) {
  const w=new Works(),done=capture(w)
  item.draw(commandYard(w,'badlands',lod))
  const parts=done()
  const feet=parts.filter(r=>Math.abs(r.low[1]+342)<1e-6)
  // One real spreader foot per module, within the flat uninterrupted
  // receiving floor between its two edges.
  assert.equal(feet.length,item.solid.filter(v=>v[4]===-342).length,'slab feet')
  for(const p of feet) {
    assert.ok(p.low[0]>=-1370&&p.high[0]<=-1184&&p.low[2]>-280&&p.high[2]<360)
  }
  const stock=parts.map(({low:a,high:b})=>interval(a[0],b[0],a[2],b[2],a[1],b[1]))
  check(stock,'stock '+lod+' feet '+feet.length)
}
