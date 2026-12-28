import {library} from '../terrace/load.mjs'
import {strict as assert} from 'node:assert'
const {IdleDrawings,bufferBytes}=await library('layers/residency.ts')
const {lowerSeat,lowerServices}=await library('layers/lower.ts')
const idle=new IdleDrawings(),models=new Map(),disposed=[]
function part(key,used,mib,options={}){
 const p={key,used,transient:true,count:0,data:new Float32Array(0),bytes:mib*1048576,
   mesh:{dispose:(children,material)=>{assert.ok(!children&&!material);disposed.push(key)}},...options}
 models.set(key,p)
 return p
}
part('moving',0,480,{count:16})
part('stable',0,128,{transient:false})
part('placements',0,37,{placements:{}})
part('fresh',193,150)
const loading=part('pending',50,100)
part('small',24,4)
part('old',16,73)
part('large',24,88)
part('recent',188,112)
for(const p of models.values())idle.consider(p,200,loading)
idle.release(models)
assert.deepEqual(disposed,['old','large'])
const g=new Float32Array(4)
assert.equal(bufferBytes({data:{position:g,uv:g,normal:g,uv2:g,color:g,indices:new Uint16Array(9)},panel:g}),114)
let seats=0
for(const theme of ['ice','badlands','alpine']){
 const streets={part:(key,make,transient)=>models.get(key)??part(key,0,1,{transient}),visible:()=>true,
   request:p=>{assert.equal(models.get(p.key),p);assert.equal(p.transient,true);return true},
   stand:p=>p.count+=16}
 const draw=lowerServices(streets,theme)
 const kinds=new Set()
 for(let j=0;j<80;j+=2){
   const r=lowerSeat('conduit',0,j,0,1,.712,theme)
   if(!r||kinds.has(r.bench))continue
   kinds.add(r.bench)
   const args=['conduit',0,j,0,0,0,0,1,0,1,.712,{x:0,y:0,z:0}]
   const key=(r.bench?'outlet ':'fixture ')+r.asset.id
   draw(...args)
   const original=models.get(key)
   assert.equal(original.count,16)
   models.delete(key)
   draw(...args)
   const second=models.get(key)
   assert.notEqual(second,original)
   assert.equal(second.count,16)
   assert.equal(original.count,16)
   models.delete(key)
   seats++
 }
 assert.equal(kinds.size,2)
}
console.log('Active, pending, shared and fresh bodies retained. Old inactive models released in order.',disposed,'Lower seats reacquired after loss',seats)
