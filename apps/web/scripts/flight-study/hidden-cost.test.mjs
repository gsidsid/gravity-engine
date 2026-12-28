import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { estimate,source } from './hidden-cost.mjs'
import { compareSurfaces } from './hidden-page.mjs'

const surface=()=>[new Float32Array(12),...Array.from({length:4},()=>new Uint8Array(12))]
test('all four attachments and packed depth are bitwise gates, counting whole pixels',()=>{
  const a=surface(),b=surface()
  assert.deepEqual(compareSurfaces(a,b),[0,0,0,0,0])
  b[0][4]=-0
  b[0][7]=.000244140625
  b[0][8]=1
  b[1][0]=1
  b[2][5]=1
  b[3][11]=1
  b[4][10]=1
  assert.deepEqual(compareSurfaces(a,b),[2,1,1,1,1])
  assert.throws(()=>compareSurfaces(a,b.slice(0,4)),/attachment/)
  b[4]=new Uint8Array(8)
  assert.throws(()=>compareSurfaces(a,b),/dimensions/)
})
function verified(){
  return {rounds:2,calls:14,covered:250,exact:true,errors:[],
    samples:[800,990,100,70,80,110,95,110,110,105].map((elapsedMs,i)=>({
      arm:i<2?['clear','primed'][i]:['clear','primed','primed','clear'][(i-2)%4],
      warm:i<2,calls:14,mismatch:-1,differing:[0,0,0,0,0],elapsedMs,submitMs:5,
    }))}
}
test('ABBA contrasts exclude warmup, preserve negative results and expose dispersion',()=>{
  assert.deepEqual(estimate(verified()),{
    pairs:[{clearMs:105,primedMs:75,savedMs:30,submitDifferenceMs:0},
      {clearMs:100,primedMs:110,savedMs:-10,submitDifferenceMs:0}],
    meanClearMs:102.5,meanPrimedMs:92.5,meanSavedMs:10,minSavedMs:-10,maxSavedMs:30})
})
test('no estimate after a single mismatch, missing sample or empty control',()=>{
  for(const tamper of [
    r=>r.samples[0].differing[4]++,r=>r.samples[5].differing[0]++,r=>r.samples[1].calls++,
    r=>r.samples[2].mismatch=0,r=>r.samples[4].elapsedMs=NaN,r=>r.samples[3].arm='clear',
    r=>r.samples[7].warm=true,r=>r.samples.pop(),r=>r.exact=false,r=>r.covered=0,r=>r.errors.push('lost'),
  ]){
    const r=verified()
    tamper(r)
    assert.throws(()=>estimate(r))
  }
})
test('serialized routes intercept only the selected main pose and fail closed on unexpected queue types',()=>{
  for(const [site,lowStreet] of [['city',false],['city',true],['forest',false],['dune',false]]){
    const window={addEventListener(){}}
    runInNewContext(source({site,lowStreet,mode:'timed',warm:1,steps:8},2,1),{window,performance,addEventListener(){}})
    let rendered=0,continued=0,stopped=0
    const group={render(){rendered++}}
    const main={},camera={}
    const engine={_gl:{isContextLost:()=>false},_currentRenderTarget:main,stopRenderLoop(){stopped++}}
    const scene={activeCamera:camera,renderingManager:{getRenderingGroup:()=>group},getEngine:()=>engine,
      render(){group.render(()=>{});continued++}}
    const lumen={drawing:true,targets:{main}}
    // Avoid the route's independent one-time startup telemetry.
    window.__routeLog.ready=1
    window.__afterFlightFrame({canvas:{dataset:{state:'ready'}},scene,lumen,camera})
    scene.render()
    window.__routeLog.frames.push({}, {})
    engine._currentRenderTarget={}
    scene.render()
    engine._currentRenderTarget=main
    scene.activeCamera={}
    scene.render()
    assert.equal(rendered,3)
    assert.equal(continued,3)
    assert.equal(stopped,0)
    scene.activeCamera=camera
    scene.render()
    scene.render()
    assert.equal(stopped,1)
    assert.equal(rendered,3)
    assert.equal(continued,3)
    assert.equal(window.__holdFlight,true)
    assert.equal(window.__hidden.done,true)
    assert.match(window.__hidden.errors[0],/Unexpected custom/)
    assert.equal(window.__hidden.exact,undefined)
  }
})
