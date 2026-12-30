// Check the installed trade floor, independent of the existing bay-only probe.
// Only upward geometry in the actual passage and recessed heated jamb is covered.
import { Works,library } from '../terrace/load.mjs'
import { strict as assert } from 'node:assert'
const {retail}=await library('merchants/trades/street.ts')
const {tenancy}=await library('merchants/trades/plan.ts')
const {businesses}=await library('merchants/diningLeases.ts')
const {roofStudy,mapRoofs}=await library('../urban/daylight/relief.ts')
const {prepareWorks}=await library('../port/prepared.ts')
const {metal}=await library('../port/metalwork.ts')
let entries=0,inside=0,outside=0,wet=0,over=0,miss=0
const kinds=new Set()
const faults=[]
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
 for(let j=0;j<businesses.length;j++)for(let side of [-1,1]){
 const p=tenancy(theme,j,side)
 if(!p)continue
 const u=p.start+p.door,z0=p.front+p.depth
 for(let level of [1,2]){
  const w=new Works(),g=w.g
  assert.ok(retail(w,theme,j,side,level))
  // A piece of street, well outside the covered walkway.
  let edge=g.pos.length/3
  g.box(metal.grit(0x815337),[u*side,.009,z0+1.8],[2.1,.068,1.05])
  const actual=g.pos.slice()
  mapRoofs(w,roofStudy(23,0,100,100,75),2)
  let work=prepareWorks(w,false,true),next=work.next()
  while(!next.done)next=work.next()
  const panel=next.value.panel
  assert.ok(panel)
  entries++;kinds.add(p.use)
  let a=0,b=0,missed=0
  for(let i=0;i<g.pos.length/3;i++){
    const x=actual[i*3]*side-u,y=actual[i*3+1],z=actual[i*3+2]-z0
    if(g.norm[3*i+1]<.76)continue
    if(i>=edge){outside++;if(panel[4*i]===-2||panel[4*i]===-1)over++;continue}
    if(Math.abs(x)>=p.entry*.5-.031||z<-.925||z>.16||y<.021||y>.061)continue
    if(z<-.21)a++;else b++
    if(panel[4*i]!==-2){wet++;missed++}
  }
  inside+=a+b
  if(!a||!b||missed){
    if(!a||!b)miss++
    if(faults.length<8)faults.push({j,level,side,a,b,missed,use:p.use})
  }
 }
 }
}
console.log({entries,kinds:kinds.size,inside,wet,miss,outside,over,faults})
assert.ok(kinds.size===8&&entries>=150&&outside>=entries*4&&!wet&&!over&&!miss)
