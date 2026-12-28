import test from 'node:test'
import assert from 'node:assert/strict'
import {judge} from './budget-results.mjs'
import {design,analyzeBracket,work} from './pass-search.mjs'

const release=ms=>ms.map((v,i)=>({
  ms:v,p95:v*1.7,side:['1-staged','1-trial','2-trial','2-staged'][i],fps:1000/v,
  within30:1,within60:0,issueFrames:0
}))
test('require both orders, reject overlap, warnings and slower tails',()=>{
  let q=release([150,75,80,160])
  const s=judge(q)
  assert.equal(s.decision,'faster')
  assert.equal(s.targets[0].left,44.17)
  assert.equal(s.targets[0].after,2)
  assert.throws(()=>judge(q.slice(0,3)))
  assert.throws(()=>judge(q.toReversed()))
  assert.throws(()=>judge([{...q[0],fps:99},...q.slice(1)]))
  assert.equal(judge(release([200,100,185,165])).decision,'unresolved')
  assert.equal(judge(release([140,120,140,120])).decision,'unresolved')
  assert.equal(judge(release([80,151,144,72])).decision,'slower')
  q[2].p95=q[3].p95+5
  assert.equal(judge(q).decision,'slower tail')
  q[0].issueFrames++
  assert.equal(judge(q).decision,'scenery warning')
})
test('hot switches include sham and same-site flanking controls',()=>{
  const plan=design(['direct','storage'],['timed','zoom'])
  const keys=plan.slice(0,7).map(k=>k.name)
  assert.deepEqual(keys,['stock','sham','stock','direct','stock','storage','stock'])
  assert.deepEqual(plan.slice(7).map(r=>r.name),keys)
  assert.deepEqual(design(['direct','storage'],['zoom'],true).map(r=>r.name),keys.toReversed())
  assert.throws(()=>design(['stock'],['timed']))
  assert.throws(()=>design(['fake'],['zoom']))
  const counter={...plan[0].stats,walls:10,contact:2}
  assert.equal(work([{intervention:counter},{intervention:{...counter,walls:12}}]).walls,2)
  assert.throws(()=>work([{intervention:counter},{intervention:{...counter,walls:5}}]))
  assert.throws(()=>work([{intervention:{}}]))
})
test('an inactive feature cannot yield an optimization or slowdown',()=>{
  const [l,r,h]=[110,90,116].map((ms,i)=>({mode:'timed',i,arm:i===1?'direct':'stock',ms,
    cpu:1,outside:ms-1,p95:ms+40,p99:ms+60,work:{transfers:i===0?20:0}}))
  assert.deepEqual(analyzeBracket(l,r,h).missing,['no activation'])
  h.work.transfers=10
  const result=analyzeBracket(l,r,h)
  assert.deepEqual(result.exposure,['direct'])
  assert.deepEqual(result.delta.ms,{before:20,after:26,mean:23,drift:6})
  assert.throws(()=>analyzeBracket(l,r,{...h,mode:'zoom'}))
  assert.throws(()=>analyzeBracket(l,r,{...h,arm:'sham'}))
  assert.deepEqual(analyzeBracket(l,{...r,arm:'storage',work:{bufferSwaps:3}},h).missing,['images'])
})
