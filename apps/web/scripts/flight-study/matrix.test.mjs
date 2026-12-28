import {test} from 'node:test'
import assert from 'node:assert/strict'
import {arm,contrasts,design,exposeProbe} from './matrix.mjs'
test('the cube scheduler can retain its last published target while detaching the write target',()=>{
  const example='if(a.metadata.gravityRadianceTarget=e?"vessel":"none",!e){b(),c="",f=-1/0;return}'
  assert.match(exposeProbe(example),/if\(globalThis\.__matrix\.front\(a\)\)\{b\(\);c="";f=-1\/0;return\}/)
  assert.throws(()=>exposeProbe(example+example),/single/)
  assert.throws(()=>exposeProbe(example.replace('!e','!r')),/single/)
})
test('both traversal orders cover the full cube, supply and pixel experiment with a no-op and controls',()=>{
  const first=design('timed',false)
  assert.deepEqual(first,design('timed',true).reverse())
  const inputs=new Set(first.filter(a=>!a.lock).map(a=>[a.scale,a.cube,a.supply].join(',')))
  assert.equal(inputs.size,8)
  assert.equal(first[0].key,'full')
  assert.equal(first.at(-1).key,'full')
  assert.deepEqual({...arm('full'),key:'sham'},arm('sham'))
  assert.throws(()=>arm('wrong'))
})
test('the smaller bracket decides minimum benefit and failures are kept out',()=>{
  const rows=['full','w','p','full','c','full'].map((key,i)=>({key,mode:'zoom',misses:[],ms:[80,61,50,48,43,67][i],p95:100,faces:0,queued:0}))
  const parts=contrasts(rows)
  assert.equal(parts[0].low,-13)
  assert.equal(parts[1].high,30)
  assert.deepEqual(parts[0].flags,['no work held'])
  assert.deepEqual(parts[2].flags,['one control never captured'])
  rows[3].misses=['launch failed']
  assert.deepEqual(contrasts(rows),[])
})
