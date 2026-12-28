import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {costScript,summarize} from './canopy-cost.mjs'
import {entrySource,replayOrder} from './canopy-cost-page.mjs'

test('entry specialization follows the production sampling expression and fails on a threshold change',()=>{
  const code=readFileSync(new URL('../../src/sandbox/genesis/farview.ts',import.meta.url),'utf8')
  const fragment=code.slice(code.indexOf('const crown ='),code.indexOf('export const crowns ='))+
    'if(crownTree>.5){pose();\ngrow();}'
  const trial=entrySource(fragment)
  assert.match(trial,/crownFoot>=\.05&&crownBare==0\.&&crownOwn\.x<\.5/)
  assert.match(trial,/found\.y=\(textureLod\(habits,.*p\.y\/crownSpan\.x\),0\.\)\.rgb\)\.z;/)
  assert.doesNotMatch(trial,/probeEntered/)
  assert.match(entrySource(fragment,true),/probeEntered\)discard/)
  assert.throws(()=>entrySource(fragment.replace('crownFoot>.03','crownFoot>.06')))
  assert.throws(()=>entrySource(fragment.replace('+.8-.5*sparse','+.3-.5*sparse')))
})

test('rotated forward and reverse orders balance each arm across every ordinal',()=>{
  const keys=['stock','onePixel','root','entry','both','control']
  const orders=Array.from({length:12},(_,i)=>replayOrder(keys,i))
  for(let i=0;i<orders.length;i+=2)assert.deepEqual(orders[i].slice().reverse(),orders[i+1])
  for(const name of keys)for(let i=0;i<6;i++)assert.equal(orders.filter(r=>r[i]===name).length,2)
})

test('serialized hooks install without rewriting production shaders',()=>{
  class WebGL2RenderingContext{
    shaderSource(_shader,text){this.actual=text}
    useProgram(program){this.active=program}
    drawElementsInstanced(...args){return this.values=args}
  }
  const window={}
  runInNewContext(costScript({proof:true,sample:2}),{WebGL2RenderingContext,window})
  const gl=new WebGL2RenderingContext(),text='crownTree=crownBare'
  gl.shaderSource({},text)
  assert.equal(gl.actual,text)
  assert.deepEqual([...gl.drawElementsInstanced(4,6,5123,0,10)],[4,6,5123,0,10])
  assert.equal(window.__canopyCost.frames.length,0)
})

function fixture(proof){
  const options={proof,sample:2,steps:24}
  const names=['stock','onePixel','root','entry','both','control']
  const route={mode:'timed',gpu:'Apple',errors:[],sequence:0,
    frames:Array.from({length:25},()=>({woods:{drawn:15000},render:[640,360]}))}
  const frames=Array.from({length:12},(_,i)=>({mode:'timed',w:640,h:360,index:(i+1)*2,sequence:0,
    cards:15000,writes:99999,order:replayOrder(names,i),
    ms:proof?{}:Object.fromEntries(names.map((key,k)=>[key,13+k*.1])),
    changed:proof?Object.fromEntries([...names.slice(2),'marker'].map(k=>[k,[+(k==='marker'),0,0,0,0]])):{} }))
  const trace={errors:[],frames,warm:1,programs:[{}],pending:0}
  return {frames,run:()=>summarize([route],trace,options)}
}

test('proof requires the positive marker and counts one differing depth word as a failure',()=>{
  const {frames,run}=fixture(true)
  assert.deepEqual(run().errors,[])
  frames[2].changed.root[4]=1
  assert.match(run().errors.join(' '),/root/)
  for(const f of frames)f.changed.marker.fill(0)
  assert.match(run().errors.join(' '),/no visible/)
})

test('timers reject sample mismatch, missing query and a zero result',()=>{
  const {frames,run}=fixture(false)
  assert.deepEqual(run().errors,[])
  frames[2].ms.entry=0
  assert.match(run().errors.join(' '),/timer/)
  delete frames[2].ms.entry
  frames[3].cards++
  assert.match(run().errors.join(' '),/unmatched/)
})
