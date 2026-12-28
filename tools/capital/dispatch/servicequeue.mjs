import assert from 'node:assert/strict'
import {registerHooks,stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
import {root,Works,library} from '../terrace/load.mjs'
const url=new URL('urban/fittings.ts',root)
const h=registerHooks({load(s,c,n){
 if(s!==url.href)return n(s,c)
 const src=readFileSync(url,'utf8').replace('    visit,\n    draw,','    visit,\n    draw, kit, available,')
 return {shortCircuit:true,format:'module',source:stripTypeScriptTypes(src)}
}})
const {furnishings}=await import(url)
h.deregister()
const {duty}=await library('streetside/register.ts')
const {vergeDuty}=await library('streetside/verge.ts')
for(const theme of ['alpine','ice','badlands']){
 const store=new Map(),queue=new Map(),selected=new Map()
 function wake(p){
   if(!p.mesh){
    const w=new Works()
    p.make(w)
    p.mesh={getTotalIndices:()=>w.g.idx.length}
   }
 }
 const f=furnishings({
  part(key,make,close){if(!store.has(key)){const p={key,make,count:0};store.set(key,p)}return store.get(key)},
  request(p,distance){if(p.mesh)return true;queue.set(p.key,distance);return false},
  stand(p,x,y,z){selected.set(x,p.key);p.count+=16},
 },{},theme)
 const models=[...f.kit.entries.values()].filter(p=>duty.has(p.id))
 assert.equal(models.length,3)
 for(const p of models)wake(store.get('civic silhouette '+p.id))
 const litter=[...f.kit.entries.values()].filter(p=>vergeDuty.has(p.id))
 const candidates=models.concat(litter)
 function step(d){
   selected.clear();queue.clear()
   f.begin()
   for(const [i,p] of candidates.entries())f.available.push({x:i,y:0,z:0,c:1,s:0,d:d+i,p})
   f.draw()
   assert(![...store.keys()].some(k=>k.startsWith('fixture street-furniture-service-')),'duplicate nominal body')
   assert([...queue.keys()].filter(k=>k.startsWith('hardware ')).length<=4)
 }
 step(1.34)
 assert.equal([...queue.values()].filter(v=>v< -380).length,2)
 for(const [i,p] of models.entries())assert.equal(selected.get(i),'civic silhouette '+p.id)
 for(const [key,dist] of queue)if(dist< -380)wake(store.get(key))
 step(1.34)
 assert.equal([...queue.values()].filter(v=>v< -380).length,0)
 for(const [i,p] of models.slice(0,2).entries())assert.equal(selected.get(i),'hardware '+p.id)
 step(90)
 for(const [i,p] of models.entries())assert.equal(selected.get(i),'civic silhouette '+p.id)
 console.log(theme,'one shared fitted body per service, two near requests first')
}
