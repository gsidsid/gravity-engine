// Run in the private manual build beside walkroof.mjs. Respect the
// approach concourse, conveyor width, clear height and reserved queue.
import assert from 'node:assert/strict'
import { Works, library } from '../terrace/load.mjs'
import { capture } from '../terrace/check.mjs'
import { skins } from '../terrace/skins.mjs'
import { islands } from '../infrastructure/contact.mjs'
import { createHash } from 'node:crypto'
const { commandYard }=await library('fabric/command.ts')
const { dispatchBooth }=await library('fabric/dispatchBooth.ts')
const eps=1e-5
const themes=['alpine','ice','badlands']
const row=a=>[a.method,...a.low.map((v,i)=>+((v+a.high[i])*.5).toFixed(4))]
let failures=0
const issues=new Set()
function issue(reason,rows){
  const sig=JSON.stringify(rows)
  if(issues.has(sig))return
  issues.add(sig)
  console.log(reason,rows.slice(0,18))
}
function inspect(theme,lod,s,z) {
  const w=new Works(),g=w.g,done=capture(w)
  dispatchBooth(commandYard(w,theme,lod),s,z)
  const parts=done()
  const low=[0,1,2].map(j=>Math.min(...parts.map(p=>p.low[j])))
  const high=[0,1,2].map(j=>Math.max(...parts.map(p=>p.high[j])))
  assert.ok(low[1]>=-eps&&low[1]<=eps&&high[1]>4.2&&high[1]<=6.8,'height '+[low,high])
  assert.ok(low[2]>=z-5&&high[2]<=z+6&&high[2]>=z+5.4,'bay '+[low,high])
  assert.ok(low[0]>=s*24.815-4.785&&high[0]<=s*24.815+4.785,'aisle '+[low,high])
  assert.equal(w.lamps.length,0)
  const overlap=skins(g,parts)
  islands(g,parts)
  const root=p=>{while(p!==parts[p.root])p=parts[p.root];return p}
  const feet=new Set(parts.filter(p=>p.low[1]<eps).map(root))
  const loose=[...new Set(parts.map(root).filter(r=>!feet.has(r)))]
  let bad=0,i=0
  for(const a of parts)for(const t of a.tris){
    const area=Math.hypot(...t.n)
    if(!(area>1e-10&&Number.isFinite(area)))bad++
    for(let j=0;j<3;j++){
      const q=g.idx[i++]*3,n=g.norm.slice(q,q+3)
      if(!(Math.abs(Math.hypot(...n)-1)<eps&&n[0]*t.n[0]+n[1]*t.n[1]+n[2]*t.n[2]<-area*eps))bad++
    }
  }
  assert.equal(i,g.idx.length)
  if(overlap.length)issue('overlap',overlap)
  if(loose.length)issue('loose',loose.map(row))
  const pos=g.pos.map((v,i)=>+(i%3===0?v*s-24.815:i%3===2?v-z:v).toFixed(3))
  const hash=createHash('sha256').update(pos.join(',')).digest('hex').slice(0,10)
  console.log([theme,lod,s,z,parts.length,i/3,feet.size,overlap.length,loose.length,bad,hash].join(' '))
  if(overlap.length+loose.length+bad)failures++
  return hash
}
console.log('theme lod sign station parts triangles feet overlaps loose winding shape')
for(const lod of [0,1,2]){
  const hashes=new Set()
  for(const theme of themes)for(const s of [-1,1])for(const z of [202,270])try{
    hashes.add(inspect(theme,lod,s,z))
  }catch(e){console.log(theme,lod,s,z,e);failures++}
  console.log('distinct local geometry',lod,hashes.size)
}
console.log({failures})
if(failures)process.exitCode=1
