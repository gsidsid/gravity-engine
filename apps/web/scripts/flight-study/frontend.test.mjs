import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { recordFrontend,samples } from './frontend.mjs'

function trace(early,extra=false){
  let t=10,observer
  const root={computeWorldMatrix(){return this}}
  const radar={getContext(){return 7}}
  const camera={update(){t+=3},getTransformationMatrix(){return 42}}
  const scene={
    getTransformNodeByName:()=>root,
    onBeforeRenderObservable:{add:fn=>{observer=fn}},
    render(update){if(update)camera.update();observer();t+=5;return 6},
  }
  const surface={update(){
    t+=2
    for(let i=0;i<(extra?3:2);i++){
      assert.equal(root.computeWorldMatrix(true),root)
      assert.equal(camera.getTransformationMatrix(),42)
      t+=4
    }
    return 13
  }}
  const log={mode:'zoom',ready:true,site:'city',route:{},steps:1,frames:[{ms:8}],errors:[]}
  const window={__routeLog:log}
  vm.runInNewContext('('+recordFrontend.toString()+')()',{
    window,performance:{now:()=>t},document:{getElementById:()=>radar},
  })
  window.__beforeFlightFrame=x=>x
  window.__probeLand=()=>{t++}
  window.__afterFlightFrame=f=>{if(f.frame)log.frames.push(f.frame)}
  window.__afterFlightFrame({scene,surface,camera})
  const began=t
  assert.equal(window.__beforeFlightFrame(4,{}),4)
  if(early)camera.update()
  assert.equal(surface.update(),13)
  assert.equal(radar.getContext(),7)
  t+=4
  window.__probeLand({})
  assert.equal(scene.render(!early),6)
  const frame={index:1,ms:t,began,dt:t-8,calls:2,render:[1280,720]}
  window.__afterFlightFrame({scene,surface,camera,frame})
  log.done=true
  const front=window.__flightFrontend
  return {front,log,sample:samples(log,null,front)[0]}
}

test('moving one camera update earlier shifts the boundary but preserves total and combined wall time',()=>{
  const a=trace(false).sample,b=trace(true).sample
  assert.equal(a.total,b.total)
  assert.equal(b.before-a.before,3)
  assert.equal(a.throughCamera,b.throughCamera)
  assert.equal(a.lateCamera,b.earlyCamera)
  assert.equal(a.camera,3)
  assert.equal(b.surface,10)
  assert.equal(b.capital,4)
  assert.equal(b.probe,1)
  assert.equal(b.radarRefresh,1)
  assert.equal(trace(false,true).sample.capital,undefined)
})

test('legacy traces use existing probe timestamps, reject a shifted probe or stale snapshot',()=>{
  const {log,front}=trace(false)
  const f=front.frames[0]
  const p={mode:'zoom',index:1,began:10,start:f.afterCamera,captures:[]}
  const data={frames:front.frames,probe:{frames:[p]}}
  assert.equal(samples(log,data)[0].prelude,3)
  p.index=2
  assert.throws(()=>samples(log,data),/Unpaired/)
  f.ms++
  assert.throws(()=>samples(log,null,front),/Unpaired/)
})
