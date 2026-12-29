// Hosted test of the installed material attributes in the worker buffer.
import { Works, library } from '../terrace/load.mjs'
import assert from 'node:assert/strict'
const { prepareWorks }=await library('../port/prepared.ts')
const { roofStudy,mapRoofs }=await library('../urban/daylight/relief.ts')
const { metal }=await library('../port/metalwork.ts')
const { salesGarage }=await library('garages/salesGarage.ts')
const { restaurant }=await library('merchants/diningStreet.ts')
const { diningRoom }=await library('merchants/diningPlan.ts')
const { businesses }=await library('merchants/diningLeases.ts')
const { indoors }=await library('merchants/shelter.ts')
let rooms=0,total=0,coverage=0,roofs=0,heated=0
function survey(w){
  const bed=metal.grit(0x8b7268)
  const data=w.g
  const knots=[data.pos.length/3]
  for(const section of [f=>f(),f=>w.heatedFloor(f),f=>indoors(w,f)]){
    section(()=>w.g.box(bed,[.1,12+knots.length,.2],[5,.08,6]))
    knots.push(w.g.pos.length/3)
  }
  mapRoofs(w,roofStudy(16,1,100,100,66),2)
  let p=prepareWorks(w,false,true),s=p.next()
  while(!s.done)s=p.next()
  const face=s.value.panel
  assert.ok(face)
  for(let i=0;i<3;i++)for(let j=knots[i];j<knots[i+1];j++){
    if(data.norm[3*j+1]<.75)continue
    if(i===0)assert.ok(face[4*j]>0,'roof chart')
    if(i===1)assert.equal(face[4*j],-1,'heated')
    if(i===2)assert.equal(face[4*j],-2,'sheltered')
  }
  assert.equal(w.chartStock,undefined)
}
function check(w,label,expectInside){
  const N=w.g.norm,P=w.g.pos
  const faces=new Float32Array(P.length/3*4)
  for(let i=0;i*3<P.length;i++)faces[i*4+2]=w.g.finish[2*i+1]
  if(w.heated)for(const [lo,hi] of w.heated)
    for(let i=lo;i<hi;i++)if(N[3*i+1]>.7)faces[4*i]=-1
  mapRoofs(w,roofStudy(23,0,100,100,75),2)
  w.chartStock(P,faces)
  let wet=0,work=0,cover=0
  for(let i=0;i*3<P.length;i++){
    if(N[3*i+1]>.7){
      const x=P[i*3],y=P[i*3+1],z=P[i*3+2],a=faces[4*i]
      if(y>6.15) {assert.notEqual(a,-2,'exposed roof');roofs++}
      if(a===-1)heated++
      if(a===-2)cover++
      if(expectInside(x,y,z)){
        work++
        if(a!==-2)wet++
      }
    }
  }
  assert.ok(work>12,label+' insufficient work '+work)
  assert.equal(wet,0,label+' unprotected of '+work+' indoor stock')
  total+=work;rooms++;coverage+=cover
}
for(const theme of (process.env.THEMES??'alpine,ice,badlands').split(',')){
  let actual=false
  for(let j=0;j<businesses.length;j++)for(const sign of [-1,1]){
    const p=diningRoom(theme,j,sign)
    if(!p)continue
    for(const lod of [1,2]){
      const w=new Works()
      assert.ok(restaurant(w,theme,j,sign,lod))
      check(w,[theme,j,sign,lod].join(' '),(x,y,z)=>x*sign>p.start+.178&&x*sign<p.end-.189&&
        z>p.front+.18&&z<p.front+p.depth-.29&&y<2.62&&y>.011)
      if(!actual&&lod===2){
        const fresh=new Works()
        restaurant(fresh,theme,j,sign,lod)
        survey(fresh);actual=true
      }
    }
  }
  assert.ok(actual)
  if(process.env.RETAIL){
    const {retail}=await library('merchants/trades/street.ts')
    const {tenancy}=await library('merchants/trades/plan.ts')
    for(let j=0;j<businesses.length;j++)for(const sign of [-1,1]){
      const p=tenancy(theme,j,sign)
      if(!p)continue
      for(const lod of [1,2]){
        const w=new Works()
        assert.ok(retail(w,theme,j,sign,lod))
        check(w,[theme,j,sign,lod,p.use].join(' '),(x,y,z)=>x*sign>p.start+p.left+.198&&
          x*sign<p.start+p.right-.198&&z>p.front+.126&&z<p.front+p.depth-.257&&y<2.61&&y>.012)
      }
    }
  }
  const {salesLayout}=await library('garages/salesPlan.ts')
  for(let j=99;j<=101;j++)for(const lod of [1,2]){
    const w=new Works()
    salesGarage(w,theme,j,lod)
    const set=salesLayout(j)
    check(w,'sales '+[theme,j,lod].join(' '),(x,y,z)=>y>.017&&y<2.33&&
      set.cars.some(a=>Math.abs(x-a.x)<a.u*.93&&Math.abs(z-a.z)<a.v*.89))
  }
}
assert.ok(roofs>50)
console.log({rooms,total,coverage,roofs,heated})
