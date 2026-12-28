import assert from 'node:assert/strict'
import {test} from 'node:test'
import {screenBucket,classifyScreen} from './screen-page.mjs'
import {geometryFrame,geometryReport} from './geometry-budget.mjs'

const counts=(calls,triangles,asked=0,empty=0,rejected=0)=>({calls,triangles,instances:calls,asked,empty,rejected})
const house='main / Urban • profile 31/0 • launch facilities / Terminal • shell and glazing'
const ground='main / Ground 4:-3:0 / Mountain ecology'
const other='main / New model / Test material'

function frame(){
  const view={width:4,height:4,base:0,vertices:3,first:0,count:3,copies:1,cull:1029,clockwise:false}
  function classify(points){
    const target=screenBucket()
    classifyScreen(new Float32Array(points.flatMap(([x,y])=>[x,y,0,1])),{...view,target})
    return target
  }
  const meshes={
    [house]:{...counts(1,1,1,1,1),screen:classify([[0,0],[.2,0],[0,.2]])},
    [ground]:{...counts(1,1,1),screen:classify([[-1,-1],[1,-1],[-1,1]])},
    [other]:{...counts(1,2,1),screen:{...screenBucket(),unknown:2}},
    'main / Lawn plot / Lawn 0':counts(1,0),
    'aux / (no mesh) / ':counts(1,12),
    'cube / Ground 4:-3:0 / Mountain ecology':counts(2,40),
    'display / (no mesh) / ':counts(1,2),
  }
  const passes={main:counts(4,4,3,1,1),aux:counts(1,12),cube:counts(2,40),display:counts(1,2)}
  return {index:0,requested:{key:0,shot:true},output:[8,4],render:[4,4],
    draw:{meshes,passes,total:counts(8,58,3,1,1)}}
}

test('post-vertex measurements, projected area, query counts and pass density have separate denominators',()=>{
  const f=frame()
  const r=geometryFrame(f,{queries:true,screen:true}),m=r.passes.main
  assert.equal(r.total.triangles,58)
  assert.equal(r.total.screen,null)
  assert.equal(r.passes.cube.perPixel,1.25)
  assert.equal(r.classes.terrain.triangles,1)
  assert.equal(m.perPixel,.125)
  assert.equal(m.screen.known,2)
  assert.equal(m.screen.unknown,2)
  assert.equal(m.screen.subpixel,1)
  assert.equal(m.screen.front,2)
  assert.equal(m.screen.areaOverViewport,.505)
  assert.equal(m.rejected,1)
  assert.equal(m.asked,3)
  assert.equal(r.classes.profile.empty,1)
  assert.equal(r.classes.profile.screen.short,1)
  assert.equal(r.classes.profile.screen.central,1)
  assert.equal(r.classes.profile.screen.quarter,1)
  assert.equal(r.classes.unknown.triangles,2)
  assert.deepEqual(r.unknownLabels,[other])
  assert.deepEqual(r.flags.map(x=>x.name),['cube'])
  f.output=[2,2]
  assert.deepEqual(geometryFrame(f).flags.map(x=>x.name),['main','aux','cube','profile','terrain','unknown'])
  assert.equal(geometryFrame(f).passes.main.screen.areaOverViewport,.505)
})

test('submission-only frames are valid with absent instrumented quantities kept explicit',()=>{
  const f=frame()
  for(const r of [f.draw.total,...Object.values(f.draw.passes),...Object.values(f.draw.meshes)]){
    delete r.screen
    r.asked=r.empty=r.rejected=0
  }
  const g=geometryFrame(f)
  assert.equal(g.passes.main.screen,null)
  assert.equal(g.classes.profile.screen,null)
  assert.equal(g.passes.main.asked,0)
  assert.throws(()=>geometryFrame(f,{queries:true}),/missing samples/)
  assert.throws(()=>geometryFrame(f,{screen:true}),/missing screen/)
})

test('missing or contradictory evidence cannot become a false saving',()=>{
  for(const edit of [
    f=>delete f.draw,
    f=>delete f.output,
    f=>delete f.render,
    f=>delete f.draw.meshes[ground].screen,
    f=>delete f.draw.meshes[house].screen.central,
    f=>f.draw.meshes[house].screen.outside++,
    f=>f.draw.meshes[house].screen.short++,
    f=>f.draw.meshes[other].screen.unknown--,
    f=>f.draw.meshes[ground].empty++,
    f=>f.draw.meshes[house].rejected++,
    f=>f.draw.passes.main.calls++,
    f=>delete f.draw.passes.aux,
    f=>f.draw.total.triangles--,
  ]){
    const f=frame()
    edit(f)
    assert.throws(()=>geometryFrame(f),/Frame 0/)
  }
})

test('mixed Vista captures enforce the requested histogram subset and retain poses without feedback',()=>{
  const f=frame(), second=frame()
  second.index=2
  second.requested.key=1
  for(const r of Object.values(second.draw.meshes))delete r.screen
  const log={done:true,errors:[],frames:[f,{index:1,requested:{moving:true}},second]}
  const opts={plan:log.frames.map(r=>r.requested),queries:true,screen:[0]}
  const report=geometryReport(log,opts)
  assert.deepEqual(report.frames.map(f=>f.key),[0,1])
  assert.equal(report.frames[1].passes.main.screen,null)
  assert.throws(()=>geometryReport(log,{...opts,screen:[1]}),/missing screen/)
  assert.throws(()=>geometryReport(log,{...opts,screen:[5]}),/Missing requested/)
  assert.throws(()=>geometryReport({...log,frames:[second]},opts),/Missing matched/)
  assert.throws(()=>geometryReport({...log,errors:['context loss']},opts),/Incomplete/)
})
