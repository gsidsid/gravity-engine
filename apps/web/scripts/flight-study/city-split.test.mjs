import assert from 'node:assert/strict'
import test from 'node:test'
import {runInNewContext} from 'node:vm'
import {installCitySplit} from './city-split.mjs'

function setup(){
  let frame=0,before,after
  const calls=[],camera={},main={},canvas={dataset:{state:'loading'}}
  const engine={_gl:{flush(){calls.push('flush')}},_currentRenderTarget:main,
    enableEffect(input){
      assert.equal(this,engine)
      this._currentEffect=input.effect??input
      calls.push(this._currentEffect.name)
      return input
    }}
  const lumen={drawing:true,targets:{main}}
  const scene={activeCamera:camera,renderingManager:{},getFrameId:()=>frame,getEngine:()=>engine,
    onBeforeRenderingGroupObservable:{add(fn,mask){assert.equal(mask,1);before=fn}},
    onAfterRenderingGroupObservable:{add(fn,mask){assert.equal(mask,1);after=fn}}}
  const info={renderingManager:scene.renderingManager,camera}
  const window={__afterFlightFrame:f=>f.scene}
  runInNewContext('('+installCitySplit.toString()+')()',{
    window,addEventListener(name,cb){assert.equal(name,'DOMContentLoaded');cb()},
  })
  const attach=()=>assert.equal(window.__afterFlightFrame({canvas,camera,scene,lumen}),scene)
  const arm=split=>window.__flightTest={split,stats:{splits:0}}
  const begin=(more={})=>before?.({...info,...more})
  const end=()=>after?.(info)
  const pass=(...items)=>{
    frame++
    begin()
    for(const item of items)assert.equal(engine.enableEffect(item),item)
    end()
  }
  return {engine,lumen,scene,canvas,main,window,arm,attach,calls,begin,end,pass}
}
const city={name:'city',defines:'#define CITY_COVER\n#define CITY_OPAQUE\n#define THIN_INSTANCES'}
const wall={effect:{name:'wall',defines:'#define WALL_PANES\n#define CITY_OPAQUE 1\n#define CITY_COVER'}}
const plant={name:'plant',defines:'#define THIN_INSTANCES'}
const preview={name:'preview',defines:'#define CITY_COVER\n#define CITY_OPAQUE_OTHER'}

test('one split after the leading city batch, none at launch or in control arms',()=>{
  const f=setup()
  f.attach()
  f.pass(city,plant)
  f.canvas.dataset.state='ready'
  f.attach()
  f.pass(city,plant)
  const stock=f.arm(false)
  f.pass(city,plant)
  assert.equal(stock.stats.splits,0)
  assert.ok(!f.calls.includes('flush'))
  f.calls.length=0
  const trial=f.arm(true)
  f.pass(preview,plant,wall,city,plant,city,plant)
  f.begin()
  f.engine.enableEffect(city)
  f.engine.enableEffect(plant)
  f.end()
  assert.deepEqual(f.calls,['preview','plant','wall','city','plant','flush','city','plant','city','plant'])
  assert.equal(trial.stats.splits,1)
  f.pass(city,wall)
  f.pass(plant,preview)
  f.pass(preview,plant)
  assert.equal(trial.stats.splits,1)
  f.pass(city,plant)
  assert.equal(trial.stats.splits,2)
  const after=f.arm(false)
  f.pass(city,plant)
  assert.equal(after.stats.splits,0)
  assert.equal(trial.stats.splits,2)
})

test('no stale split on auxiliary targets, camera changes or a treatment swap',()=>{
  const f=setup()
  f.canvas.dataset.state='ready'
  f.attach()
  const first=f.arm(true)
  f.engine._currentRenderTarget={}
  f.pass(city,plant)
  f.engine._currentRenderTarget=f.main
  f.scene.metadata={portCapture:true}
  f.pass(city,plant)
  f.scene.metadata.portCapture=false
  f.lumen.drawing=false
  f.pass(city,plant)
  f.lumen.drawing=true
  f.begin({renderingManager:{}})
  f.engine.enableEffect(city)
  f.engine.enableEffect(plant)
  f.end()
  f.begin()
  f.engine.enableEffect(city)
  const second=f.arm(true)
  f.engine.enableEffect(plant)
  f.end()
  assert.equal(first.stats.splits,0)
  assert.equal(second.stats.splits,0)
  assert.ok(!f.calls.includes('flush'))
  f.pass(city,plant)
  assert.equal(second.stats.splits,1)
})
