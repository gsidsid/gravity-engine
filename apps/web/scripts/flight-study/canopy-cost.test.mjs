import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {costScript,summarize} from './canopy-cost.mjs'
import {crownControl,entrySource,replayOrder} from './canopy-cost-page.mjs'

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

test('the previous path has both original radius queries and no early rejection',()=>{
  const source=readFileSync(new URL('../../src/sandbox/genesis/farview.ts',import.meta.url),'utf8')
  const f=source.slice(source.indexOf('const crown ='),source.indexOf('export const crowns ='))
  const old=crownControl(f)
  assert.doesNotMatch(old,/crownProfile|profile\.z|least>reach_/)
  assert.match(old,/vec3 mean=textureLod\(habits,/)
  assert.match(old,/found=crownAtSide\(side_,here\.y\)/)
  assert.match(old,/vec2 k=crownAtSide\(turnOf\(p\),p\.y\)/)
  assert.match(crownControl(f,'marker'),/gTone=vec3\(\.92,\.12,\.51\);return;/)
  const bound=crownControl(f,'bound')
  assert.match(bound,/least>reach_/)
  assert.doesNotMatch(bound,/found\.y=profile\.z/)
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

function fixture(proof,hull=false){
  const options={proof,hull,sample:2,steps:24}
  const names=hull?['stock','repeat','prior','entry','bound','control']:['stock','onePixel','root','entry','both','control']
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

test('bound comparison rejects any surface difference and measures both reference draws',()=>{
  const proof=fixture(true,true)
  assert.deepEqual(proof.run().errors,[])
  proof.frames[1].changed.prior[4]=7
  assert.match(proof.run().errors.join(' '),/prior/)
  const timed=fixture(false,true),{rows,errors}=timed.run()
  assert.deepEqual(errors,[])
  assert.ok(Math.abs(rows.timed.stock.savedMs.mean-.2)<1e-10)
  assert.ok(Math.abs(rows.timed.stock.controlSavedMs.mean-.1)<1e-10)
  timed.frames[1].ms.repeat=0
  assert.match(timed.run().errors.join(' '),/timer/)
})
