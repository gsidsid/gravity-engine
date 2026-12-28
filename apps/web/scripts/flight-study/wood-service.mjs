// Helpers for wood-demand.mjs --service. Never included in production.
// Changes service order once the real allocator has protected its slots.
import assert from 'node:assert/strict'
import {pack} from '../../src/sandbox/genesis/far.ts'
import {misses} from '../../src/sandbox/genesis/order.ts'
import {branchEnd,handover} from '../../src/sandbox/genesis/branchSurvey.ts'
import {grain} from '../../src/sandbox/view/detail.ts'
import {natives} from '../../src/sandbox/genesis/natives.ts'
import {forwardFlight,branchPriority} from '../../src/sandbox/genesis/woodPriority.ts'

export const policies=['current','forward','cache24','current24','forward24','forward48']
export const backlog=['busy','busy8','busy24','busy48']
export const express=['express48','express96','express192','prefix96']
export const methods= `Actual camera, branch selection, allocator, show(), and immutable pack buffers. The first pose is fully populated. Sort replies are immediate after each pose. No close-grown suppression, terrain occlusion, pixel readback, worker latency or GPU simulation. Each subsequent inter-frame interval serves up to the observed number of 24-tree replies (rounded up when only grown totals exist). Cached fast service is additional to this fixed reply budget. Full stop must fill the original selected goals. Stock intersections, losses and gains compare matching tree identities per pose. Core requires the crown centre between all four clip edges. Close core additionally requires a foot within 118 m. Neither count is visible pixels. `

const resident=new Map()
export function packet({tree,id,cached}){
  if(cached)return null
  if(!resident.has(id)){
    const v=pack(tree,4101)
    resident.set(id,{...v,table:v.table.slice(0,v.count*4)})
  }
  return resident.get(id)
}

export function coverage(patches,ids,eye){
  const core=[],close=[]
  for(const id of ids){
    const a=patches[Math.floor(id/65536)].trees,k=(id%65536)*8
    const x=a[k]-eye.x,y=a[k+1]-eye.y,z=a[k+2]-eye.z
    if(misses(eye.edges,x,y+.5*a[k+3],z,0))continue
    core.push(id)
    if(x*x+y*y+z*z<handover.far[1]**2)close.push(id)
  }
  return {core,close}
}

export function experiment(policy){
  const fast=Number(policy.match(/\d+$/)?.[0]??0)
  const busy=policy.startsWith('busy'),flight=forwardFlight(),rank=branchPriority(1536)
  const metrics={direct:0,eligible:0,unchanged:0,promoted:0,farCalls:0,activeTurns:0}
  // Run after the regular priority pass without moving any request. A
  // selected tree with a resident body and a matching immutable packet
  // only needs a branch upload. Do not wait for an empty worker reply.
  function immediate(ctx,projected){
    const {wanted,latest,branching,asked,near,all,packets,treeOf,read,keep,strips}=ctx
    const pixel=grain(),ready=[]
    let seen=0
    metrics.activeTurns++
    for(let i=0;i<wanted.length&&seen<branching.size&&ready.length<fast;i++){
      const id=wanted[i]
      if(!branching.has(id))continue
      seen++
      if(near.of.has(id)||asked.has(id)||!all.of.has(id))continue
      if(!policy.startsWith('prefix')){
        const {r,k}=read(id),h=r[k+3]
        const x=r[k]-projected.x,y=r[k+1]-projected.y,z=r[k+2]-projected.z
        const end=natives[r[k+7]].form==='boughs'?branchEnd(h,pixel):handover.open[1]
        if(x*x+y*y+z*z>=(end+14)**2||misses(latest.edges,x,y+.5*h,z,.75*h))continue
      }
      metrics.eligible++
      const tree=treeOf(id),p=packets.get(id,tree)
      if(p)ready.push({id,tree,p})
    }
    for(let start=0;start<ready.length;start+=24){
      const batch=ready.slice(start,start+24)
      strips.begin()
      batch.forEach(({id,p,tree},j)=>{
        packets.put(id,tree,p)
        keep(id,p,true,j)
        assert.ok(near.of.has(id)&&all.of.has(id))
      })
      strips.write(batch.map(v=>v.p))
    }
    metrics.direct+=ready.length
    return wanted
  }
  function admit(ctx,steady){
    const {wanted,latest,eye,branching,asked,near,packets,treeOf,read,keep,strips}=ctx
    if(steady||policy==='stock'||policy==='live'||!latest.edges)return wanted
    const projected=flight.at(latest)
    if(express.includes(policy))return projected&&eye?immediate(ctx,projected):wanted
    if(busy&&(!projected||asked.size<24))return wanted
    metrics.activeTurns++
    const forward=policy.startsWith('forward')&&eye?.edges
    const x=busy?projected.x:forward?2*eye.x-latest.x:latest.x,y=busy?projected.y:forward?2*eye.y-latest.y:latest.y,
      z=busy?projected.z:forward?2*eye.z-latest.z:latest.z
    const active=[],rest=[]
    const visible=id=>{
      const {r,k}=read(id),h=r[k+3],a=r[k]-x,b=r[k+1]-y,c=r[k+2]-z
      const end=busy&&natives[r[k+7]].form!=='boughs'?handover.open[1]:branchEnd(h,grain())
      return a*a+b*b+c*c<(end+14)**2&&!misses(latest.edges,a,b+.5*h,c,.75*h)
    }
    let sorted
    if(busy)sorted=rank(wanted,branching,near.of,asked,id=>{
      if(!visible(id))return false
      active.push(id)
      return true
    })
    else for(const id of wanted){
      if(!branching.has(id)||near.of.has(id)||asked.has(id))continue
      if(visible(id))active.push(id)
      else rest.push(id)
    }
    metrics.eligible+=active.length
    const ready=[]
    if(fast)for(const id of active){
      const tree=treeOf(id),p=packets.get(id,tree)
      if(p)ready.push({id,tree,p})
      if(ready.length===fast)break
    }
    for(let j=0;j<ready.length;j+=24){
      strips.begin()
      const batch=ready.slice(j,j+24)
      batch.forEach(({id,p,tree},i)=>{
        assert.ok(!asked.has(id)&&branching.has(id)&&!near.of.has(id))
        packets.put(id,tree,p)
        keep(id,p,true,i)
        assert.ok(near.of.has(id))
        metrics.direct++
      })
      strips.write(batch.map(x=>x.p))
    }
    if(busy){
      if(sorted!==wanted){
        const a=Array.from(wanted).sort((x,y)=>x-y),b=Array.from(sorted).sort((x,y)=>x-y)
        assert.deepEqual(a,b)
        for(let i=0;i<sorted.length;i++)if(sorted[i]!==wanted[i])metrics.promoted++
      }
      return sorted
    }
    if(policy.startsWith('cache')||!rest.length||!active.length)return wanted
    // Reorder only unserved branch candidates. Leave all body-only
    // requests in place. Never mutate the original deferred selection.
    const list=wanted.slice(),order=active.concat(rest)
    let n=0
    const selected=new Set(order)
    for(let i=0;i<list.length;i++)if(selected.has(list[i])){
      if(list[i]===order[n])metrics.unchanged++
      else if(n<active.length)metrics.promoted++
      list[i]=order[n++]
    }
    assert.equal(n,order.length)
    return list
  }
  return {metrics,admit,flight}
}
