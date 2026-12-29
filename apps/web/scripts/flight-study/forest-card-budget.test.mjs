import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Script} from 'node:vm'
import {cardClass,cardSource} from './forest-card-budget.mjs'

function quad(x0,y0,x1,y1,z=0){
  return new Float32Array([x0,y0,z,1,x1,y0,z,1,x1,y1,z,1,x0,y1,z,1])
}
const sky=new Float32Array(16).fill(1),front=new Float32Array(16).fill(.45)
const kind=(q,pre=sky,post=sky)=>cardClass(q,0,4,4,pre,post)
test('one common separating plane, with uncertainty around the eye',()=>{
  assert.equal(kind(quad(1.01,-2,1.1,2)),1)
  assert.equal(kind(quad(-2,-2,2,2,1.1)),1)
  assert.equal(kind(quad(-2,-2,2,2)),0)
  assert.equal(kind(quad(-1,-1,1,1)),0)
  const crossing=quad(-.1,-.1,.1,.1)
  crossing[3]=-.1
  assert.equal(kind(crossing,front,front),0)
  crossing[3]=Infinity
  assert.throws(()=>kind(crossing))
})
test('never omit an ambiguous centre, depth tie or one visible corner',()=>{
  assert.equal(kind(quad(-.1,-.1,.1,.1)),2)
  assert.equal(kind(quad(-.19,-.19,.19,.19)),0)
  const q=quad(-1,-1,1,1)
  assert.equal(kind(q,front,front),3)
  assert.equal(kind(q,sky,front),4)
  for(const z of [.5,.5-2**-24,1]){
    const pixel=front.slice()
    pixel[15]=z
    assert.equal(kind(q,pixel,pixel),0)
  }
  q[6]=-.2
  assert.equal(kind(q,front,front),0)
})
test('held clear and treatment both pay release contact, with feedback outside their clocks',async()=>{
  const {source}=await import('./hidden-cost.mjs')
  const text=source({site:'forest'},60,3)
  new Script(text)
  assert.match(text,/function setup\(gl,p,entry\)/)
  assert.match(text,/function replay\(gl,/)
  assert.match(text,/cards\.finish\(original\[4\]\)/)
  assert.match(text,/if\(limit===0\)check\(trace.rows.every\(r=>r.retained===r.stock\)/)
  assert.match(text,process.env.CARD_CUT==='same'?/kind:'same-cards'/:/kind:'compacted-cards'/)
  assert.match(text,/clear\(false\)\s+cards\.begin\(arm\)/)
  const sample=text.slice(text.indexOf('function sample(arm'))
  assert.match(sample,/const start=performance.now\(\)[^]*lumen\.contactDepth\.seed\([^]*const sent=performance.now\(\)/)
  assert.doesNotMatch(sample,/capture\(|cards\.finish\(/)
  assert.match(sample,/cards\.end\(\)[^]*compareSurfaces\(original,next\)/)
  assert.throws(()=>cardSource('hidden-page.mjs','', 'invalid'))
})
