import {strict as assert} from 'node:assert'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {join} from 'node:path'
import test from 'node:test'
import {lensWatch,tracePage,traceSource} from './lens-trace.mjs'

const parent={name:'2:-3:0',size:2048,x:-3,z:0}
const child={name:'1:-5:0',size:1024,x:-5,z:0}
const eye={x:-4672,z:576}
const stages=[[parent],[child],[parent],new Set([parent])]
const marker=(step,run=0)=>({step,run})

test('records pre-dispatch state, eventual admissions and later replies without retaining the queue',()=>{
  const w=lensWatch()
  const resident={name:'1:-6:0',mesh:{}},waiting={name:'1:-6:1',asked:true}
  const wanted=[{n:parent,rank:-.5},{n:child,rank:-.125}],later=[{name:'1:-5:1'}]
  w.mark(parent,'split')
  w.capture(marker(11),eye,stages,[resident,waiting],wanted,later,8,8,false,true)
  wanted.shift()
  later.pop()
  resident.mesh=undefined
  waiting.asked=false
  w.event('s',child.name)
  w.event('x',waiting.name)
  w.event('p',parent.name)
  w.capture(marker(12),eye,stages,[{...child,asked:true}],[],[],7,7,false,true)
  const r=w.report(marker(12))
  assert.deepEqual(r.path,[parent.name,child.name,parent.name,parent.name])
  assert.deepEqual(r.children,['1:-6:0','1:-5:0','1:-6:1','1:-5:1'])
  assert.deepEqual(r.history[0].pending,['M','Q1@-0.125','I','L0'])
  assert.deepEqual(r.history[0].events.map(e=>e.slice(0,2)),[[1,'s'],[2,'x']])
  assert.equal(r.history[0].choice,'split')
  assert.deepEqual(r.history[1].pending,['-','I','-','-'])
  w.event('r',child.name)
  w.capture(marker(13),eye,stages,[],[],[],0,0,false,true)
  w.event('e',child.name)
  w.capture(marker(15),eye,stages,[],[],[],0,0,false,true)
  w.event('s',child.name)
  assert.deepEqual(r.tail.map(e=>e.slice(0,3)),[[12,1,'r'],[13,1,'e']])
})

test('limits per-miss evidence, separates cases and does not present a stale pose as a selection',()=>{
  const w=lensWatch()
  for(let i=0;i<11;i++)w.capture(marker(i),eye,stages,[],[],[],0,0,false,false)
  assert.deepEqual(w.report(marker(10)).history.map(s=>s.step),[4,5,6,7,8,9,10])
  assert.equal(w.report(marker(11)).reason,'no fresh selection')
  w.capture(marker(0,1),eye,stages,[],[],[],0,0,false,false)
  assert.equal(w.report(marker(0,1)).history.length,1)
  assert.equal(w.report(marker(10)).reason,'no fresh selection')
})

test('applies once to the actual baseline scheduler and suite page, refusing a treatment',()=>{
  const file=process.env.BASE_WEB?join(process.env.BASE_WEB,'src/sandbox/land/tiles.ts'):
    new URL('../../src/sandbox/land/tiles.ts',import.meta.url)
  const src=readFileSync(file,'utf8')
  const page=readFileSync(new URL('suite-page.mjs',import.meta.url),'utf8')
  assert.match(tracePage(page),/row\.lensTrace=tiles\.readLensTrace/)
  assert.throws(()=>tracePage(page+page),/ambiguous/)
  assert.throws(()=>traceSource('dolly.prioritize('),/baseline/)
  if(src.includes('dolly.prioritize(')){
    assert.throws(()=>traceSource(src),/baseline/)
    return
  }
  const code=traceSource(src)
  assert.doesNotThrow(()=>stripTypeScriptTypes(code,{mode:'transform'}))
  assert.equal(code.match(/\brefine\(found, eye/g).length,1)
  assert.equal(code.match(/\bstepped\(lensRefined/g).length,1)
  assert.equal(code.match(/\blensProbe\.capture\(/g).length,1)
  assert.throws(()=>traceSource(src+src),/ambiguous/)
})
