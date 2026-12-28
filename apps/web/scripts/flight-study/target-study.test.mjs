import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {destinations,targetPlan,validTarget,targetResults} from './target-study.mjs'
import {terrainTargets} from './terrain-targets.mjs'
import {targetStudy} from './target-study-page.mjs'

const modes=['timed','zoom'],arms=['invalidate','clear']
test('stock brackets every intervention and all proof work follows timed work',()=>{
  const plan=targetPlan({modes,arms,verify:true})
  assert.equal(plan.length,16)
  for(const [i,k] of plan.entries()){
    if(i>=14){assert.equal(k.name,'proof');continue}
    if(k.name!=='baseline'){
      for(const j of [i-1,i+1])assert.deepEqual(plan[j],{mode:k.mode,name:'baseline',action:'baseline'})
    }
  }
  assert.equal(plan[1].action,'baseline')
  assert.equal(targetPlan({modes,arms,flip:true})[1].action,'clear')
  assert.deepEqual(targetPlan({modes,arms,proof:true}),plan.slice(-2))
})

test('serialized probe changes only intended targets and restores baseline after the pass',async()=>{
  const plan=targetPlan({modes:['timed'],arms}),events=[],window={__afterFlightFrame(){}}
  const gl={COLOR_ATTACHMENT0:30,DRAW_FRAMEBUFFER:40,COLOR:50,NO_ERROR:0,
    invalidateFramebuffer(target,list){events.push(['invalidate',target,...list])},
    clearBufferfv(target,i,pixels){events.push(['clear',target,i,...pixels])},
    isContextLost:()=>false,getError:()=>0}
  const frame={render:[160,90],output:[320,180],phase:6,index:1,active:true,whole:true,
    lighting:true,low:true,tiles:{covered:true}}
  const draws=destinations(frame.render,frame.output)
  assert.equal(draws.length,20)
  assert.deepEqual(draws[0],['trace',80,45,3])
  assert.deepEqual(draws[7],['resolve',320,180,1])
  assert.deepEqual(draws[13],['shrink',5,2,1])
  assert.deepEqual(draws[14],['grow',10,5,1])
  const lumen={count:38,bind(name){events.push(name)},draw(){events.push('draw')}}
  runInNewContext('('+targetStudy+')('+JSON.stringify({plan,at:[],timers:false})+','+terrainTargets+')',
    {window,addEventListener:(_,fn)=>fn()})
  window.__afterFlightFrame({scene:{getEngine:()=>({_gl:gl})},lumen})
  function present(){
    for(const [name,width,height,count] of [...draws,['film',1,1,1]]){
      lumen.bind(name,name==='film'?null:{width,height,isMulti:count>1,textures:Array(count)})
      lumen.draw()
    }
  }
  present()
  for(const [sequence,arm] of plan.entries()){
    const log=window.__routeLog={mode:arm.mode,sequence,frames:[{}],intervention:arm.name}
    events.length=0
    present()
    const operations=events.filter(Array.isArray)
    if(arm.action==='invalidate'){
      assert.deepEqual(events.slice(0,3),['trace',['invalidate',40,30,31,32],'draw'])
      assert.equal(operations.length,20)
    }else if(arm.action==='clear')assert.equal(operations.length,28)
    else assert.equal(operations.length,0)
    const row=window.__targetStudy.frames[sequence]
    assert.ok(validTarget(frame,row,arm,false))
    assert.ok(!validTarget(frame,row,arm,true))
    assert.ok(!validTarget({...frame,phase:5},row,arm,false))
    log.done=true
    events.length=0
    present()
    assert.equal(events.filter(Array.isArray).length,0)
  }
  await window.__targetsPoll()
  assert.equal(window.__targetStudy.errors.length,0)
  assert.equal(window.__targetStudy.frames.length,plan.length)
})

test('proof rejects a missing witness, missing stage, mismatched phase, invalid device or changed component',()=>{
  const plan=targetPlan({modes:['timed'],arms,proof:true}),arm=plan[0]
  const options={plan,steps:1,at:[1],width:320,height:180}
  function fixture(){
    const frame={index:1,render:[320,180],output:[320,180],active:true,whole:true,lighting:true,phase:5,low:true,
      tiles:{covered:true}}
    const log={mode:arm.mode,intervention:arm.name,sequence:0,settle:true,done:true,gpu:'Apple',errors:[],frames:[{},frame]}
    const draws=destinations(frame.render,frame.output)
    const checks=draws.map(([name,w,h,c])=>({name,components:w*h*4*c,markers:c*2,
      differences:{poison:0,other:0,invalidate:0,clear:0}}))
    const row={sequence:0,mode:arm.mode,index:1,phase:5,arm:arm.name,action:'baseline',complete:true,draws,checks,
      bytes:checks.reduce((sum,c)=>sum+c.components*2,0)}
    const data={errors:[],frames:[row]}
    return {row,frame,log,data,measure:()=>targetResults([log],data,options)}
  }
  assert.deepEqual(fixture().measure().errors,[])
  for(const alter of [o=>o.row.checks[1].markers--,o=>o.row.draws.pop(),o=>o.frame.phase++,
    o=>o.log.gpu='SwiftShader',o=>o.row.checks[13].differences.invalidate++,o=>o.data.disjoint=true]){
    const f=fixture()
    alter(f)
    assert.ok(f.measure().errors.length)
  }
})
