// Hosted Node 24. Draw the real portals and isolate both of their bus
// house reservations. The permanent approach optics must stay unchanged.
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands, tri } from '../infrastructure/contact.mjs'
const { commandYard } = await library('fabric/command.ts')
const { fieldPlant } = await library('harbours/fieldPlant.ts')
const { portals } = await library('../urban/admiralty/apron/portals.ts')
const { default: boxes } = await library('../urban/admiralty/apron/clearance.json')
const { tile } = await library('../port/kit.ts')
const near=(a,b)=>Math.abs(a-b)<1e-6
const xyz=p=>p.low.map((a,k)=>(a+p.high[k])/2)
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0)
const reg=new Map()
let count=0, errors=0, lights=0
function bad(tag,...issue){
  if(++errors<30)console.log(tag,...issue)
  process.exitCode=1
}
for(const theme of ['alpine','ice','badlands'])for(const lod of [0,1,2]){
  const all=new Works()
  portals(commandYard(all,theme,lod))
  assert.equal(all.lamps.length,32)
  if(!lod)reg.set(theme,all.lamps)
  else assert.deepEqual(all.lamps,reg.get(theme))
  for(const row of [3,4]){
    const [x,z,u,v,h]=boxes[row],s=Math.sign(x),tag=[theme,lod,row].join('/')
    const w=new Works(),done=capture(w),d=commandYard(w,theme,lod)
    fieldPlant(d,x,z,u,v)
    const parts=done(),g=w.g
    assert.equal(w.lamps.length,0)
    const integrated=[]
    for(let i=0;i<all.g.pos.length;i+=3) {
      const a=all.g.pos[i],b=all.g.pos[i+2]
      if(Math.abs(a-x)<=u && Math.abs(b-z)<=v)integrated.push(a,all.g.pos[i+1],b)
    }
    assert.equal(integrated.length,g.pos.length,tag+' integration')
    assert.deepEqual(integrated,g.pos)
    const hits=skins(g,parts),loose=islands(g,parts)
    if(hits.length)bad(tag,'overlap',hits)
    if(loose.length)bad(tag,'loose',loose.map(p=>[p.length,p[0].method,xyz(p[0])]))
    const high=Math.max(...parts.map(p=>p.high[1]))
    const base=Math.min(...parts.map(p=>p.low[1]))
    const gap=Math.min(...parts.map(p=>Math.min(...[0,2].map(k=>{
      const m=k===0?x:z,half=k===0?u:v
      return Math.min(p.low[k]-m+half,m+half-p.high[k])
    }))))
    if(!near(base,0)||high>h||high<13.8||gap<0)bad(tag,'fit',base,high,gap)
    assert.equal(w.faces.filter(a=>a.id===tile.vent||a.id===tile.door).length,lod?7:0)
    for(let i=0;i<7;i++) {
      const b=[x-8.457*s,5.973,z+(i-3)*16.881]
      const marks=parts.filter(p=>xyz(p).every((a,j)=>near(a,b[j])))
      assert.equal(marks.length,1,tag+' guidance lamp '+i)
      const p=marks[0],rgb=((i+1)%3?d.dim:d.light)[0]
      assert.ok([.243,.463,13.277].every((l,k)=>near(l,p.high[k]-p.low[k])))
      const tint=g.tint.slice(p.start*4,p.start*4+3)
      assert.equal(tint.reduce((n,c)=>n*256+Math.round(c*255),0),rgb)
      lights++
    }
    const at=k=>g.pos.slice(3*k,3*k+3)
    let worst=1
    for(let i=0;i<g.idx.length;i+=3) {
      const indices=g.idx.slice(i,i+3),p=indices.map(at),t=tri(...p)
      const area=Math.hypot(...t.n)
      const wind=Math.min(...indices.map(k=>-dot(t.n,g.norm.slice(3*k,3*k+3))/area))
      if(!(area>1e-9&&wind>.90))bad(tag,'winding',i/3,area,wind,p)
      worst=Math.min(worst,wind)
    }
    count++
    console.log(tag,{tris:g.idx.length/3,base,high:+high.toFixed(4),gap:+gap.toFixed(5),
      wind:+worst.toFixed(4),loose:loose.length,hits:hits.length})
  }
}
assert.equal(count,18)
console.log({count,lights,errors})
