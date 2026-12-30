import { library, Works } from '../terrace/load.mjs'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {examine,capture,separated} from '../terrace/check.mjs'
const {inventory,furnish}=await library('../urban/fittings.ts')
const {decodeSite}=await library('../simulation/sites.ts')
const {footprints}=await library('../urban/pavement/survey.ts')
const {circulation}=await library('access/routes.ts')
const c=decodeSite(readFileSync(process.argv[2],'utf8')).capital, theme=['alpine','badlands','ice'][c.gate[6]]
const kit=inventory(theme)
const hours=Date.now(), matches=[], fail=[]
const corners=new Set(({alpine:[10088,3717],ice:[6196,6857],badlands:[13155,5512]})[theme])
function yard(i){
 const w=c.wards[i]
 const parts=furnish(w,c,kit)
 const q=parts.filter(x=>kit.landscape.includes(x.piece))
 const bc=furnish(w,c,{...kit,landscape:[]})
 assert.deepEqual(parts.slice(0,bc.length),bc)
 if(!q.length&&!corners.has(i))return
 const boxes=[...footprints(c,w),...circulation(c,w).clear]
 let area=0
 for(const seat of q){
    const {x,z,piece:p,turn}=seat
    const u=(turn%2?p.depth:p.width)/2+2.2,v=(turn%2?p.width:p.depth)/2+2.2
    const bad=boxes.filter(b=>Math.abs(b.x-x)<b.u+u+.01&&Math.abs(b.z-z)<b.v+v+.01)
    if(bad.length||Math.abs(x)-u<14.999||Math.abs(z)-v<16.999||Math.abs(x)+u>w[2]-5.999||Math.abs(z)+v>w[3]-5.999)fail.push([i,p.id,bad[0]])
    boxes.push({x,z,u,v})
    area+=p.width*p.depth
 }
 const item={i,home:w[9],use:w[10],u:w[2],v:w[3],n:q.length,percent:Math.round(area*25/(w[2]*w[3])*10)/10}
 matches.push(item)
 if(corners.has(i)){
   const fixed=q.map(({x,z,piece:p,turn})=>[+x.toFixed(1),+z.toFixed(1),p.width,p.depth,turn])
   console.log(item, fixed)
   writeFileSync('lea-'+theme+'-'+i+'.json',JSON.stringify({w,fixed,leases:footprints(c,w),walks:circulation(c,w).clear}))
 }
}
const sample=c.wards.length
for(let j of new Set([...corners,...Array.from({length:sample},(_,j)=>Math.floor(j*c.wards.length/sample))]))yard(j)
const med=k=>matches.map(x=>x[k]).sort((a,b)=>a-b)[matches.length>>1]
console.log('Survey',theme,matches.length,matches.reduce((a,b)=>a+b.n,0),med('n'),med('percent'),Date.now()-hours,'ms both versions',fail.slice(0,4))
assert.equal(fail.length,0)
assert.ok(matches.length>10)
const flags=[]
for(const p of kit.landscape){
  for(const n of [0,1,2]){
    const q=examine({...p,placement:{mount:'ground'},draw:g=>n===0?p.far(g):p.build(g,n===2)},theme,0,true)
    console.log(p.id,n,q.triangles,q.materials,q.colors,Math.round(q.high[1]*100)/100,q.issues,q.notes.length)
    const work=new Works()
    const parts=capture(work)
    if(n===0)p.far(work)
    else p.build(work,n===2)
    const painted=work.g.pos
    const ranges=parts()
    for(const row of ranges){
      row.low.fill(Infinity);row.high.fill(-Infinity)
      for(let i=3*row.start;i<3*row.end;i++){
        row.low[i%3]=Math.min(row.low[i%3],painted[i])
        row.high[i%3]=Math.max(row.high[i%3],painted[i])
      }
    }
    const missed=separated(ranges)
    if(missed.length){
       for(const [k] of missed.slice(0,4))console.log('Unseated',p.id,n,k.method,k.low.concat(k.high).map(x=>x.toFixed(3)).join(' '))
       flags.push([p.id,n,'detached',missed.length])
    }
    if(q.issues.length)flags.push([p.id,n,q.issues])
  }
}
assert.equal(flags.length,0)
