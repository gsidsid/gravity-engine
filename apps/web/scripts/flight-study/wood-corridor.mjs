// Offline request admission experiments only. Do not change the set of
// protected bodies, the range of a spray, direct promotions, or a display cut.
import assert from 'node:assert/strict'
import {misses} from '../../src/sandbox/genesis/order.ts'

export const policies=['wide','turn','ahead']
export const methods='Direct control and all trials use production promotions. Trials defer cold misses only in steady forward flight, after the normal selection and protection. Wide keeps every branch request. Turn tests branch misses too. Both keep a conservative swept guard. Ahead tests a tighter guard. Every policy keeps a 132 m turn radius. Cold and coldBody count posts, not completions. Stop counts additional work after the last pose, draining the same selection in full. Turn and reverse are synthetic, yawing 90 or 180 degrees at the midpoint and holding, using the original interval budgets. Late counts projected branch centres on a bough whose arrival clock has not completed outside 118 m. Intersections do not guarantee visibility or pixel equality.'

// Copy and rotate the world-space camera frame about its eye. Eye-local
// offsets and projection stay fixed. pose() derives all clip planes afresh.
export function routes(source){
  const forward=source.find(r=>['pictures','timed'].includes(r.mode))
  assert.ok(forward)
  const cut=Math.floor(forward.steps/2)+1, still=forward.frames[cut-1]
  return [...source,...['turn','reverse'].map(mode=>{
    const view=still.view.slice()
    for(let j=0;j<4;j++){
      const x=view[j],z=view[j+8]
      view[j]=mode==='turn'?z:-x
      view[j+8]=mode==='turn'?-x:-z
    }
    return {...forward,mode,source:forward.mode,cut,frames:forward.frames.map((f,i)=>
      i<cut?f:{...still,view,woods:f.woods})}
  })]
}

export function admit(policy,ctx,lead){
  assert.ok(policies.includes(policy))
  const {latest,eye,branching,read}=ctx
  if(!eye?.edges||!latest.edges)return
  const tight=policy==='ahead'
  return id=>{
    if(policy==='wide'&&branching.has(id))return true
    const {r,k}=read(id),h=r[k+3],x=r[k]-latest.x,y=r[k+1]-latest.y,z=r[k+2]-latest.z
    const d=Math.sqrt(x*x+y*y+z*z)
    if(d<=132)return true
    const pad=tight?h+24+.08*d:2.5*h+48+(eye.travel??24)+(eye.swing??.11)*(d+h)
    const middle=y+.5*h
    if(!misses(latest.edges,x,middle,z,pad))return true
    if(!lead)return false
    for(let j=0;j<12;j+=3){
      const a=latest.edges[j],b=latest.edges[j+1],c=latest.edges[j+2]
      if(x*a+middle*b+z*c+Math.max(0,-a*lead.x-b*lead.y-c*lead.z)<-pad)return false
    }
    return true
  }
}

export function late(ledger,eye,index,core){
  let total=0
  const {table,near,shaped,lastShape}=ledger
  for(const id of core){
    const slot=near.of.get(id)
    if(shaped[slot]!==lastShape)continue
    const k=4*slot
    if(index-table[8*near.id.length+k+2]>=6)continue
    const d2=(table[k]-eye.x)**2+(table[k+1]-eye.y)**2+(table[k+2]-eye.z)**2
    if(d2>118**2)total++
  }
  return total
}
