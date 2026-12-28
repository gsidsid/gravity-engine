import test from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { recordReflection } from './reflection-page.mjs'
import { audit } from './reflection-compare.mjs'

// Model the flight observer, the change of front on unbind and the face
// list adapter. This verifies the harness. Real draws still need a GPU run.
function rehearsal(treatment,mode='zoom'){
  const event=()=>({add(fn){this.emit=fn}})
  const scene={metadata:{},customRenderTargets:[],
    onBeforeRenderObservable:event(),onAfterRenderObservable:event()}
  const route={mode,frames:[],startup:{}}
  const page={__routeLog:route}
  runInNewContext('('+recordReflection.toString()+')(treatment)',{
    window:page,addEventListener(){},performance,treatment})
  page.__beforeFlightFrame=sample=>sample
  assert.equal(page.__beforeFlightFrame(16,{camera:{getScene:()=>scene}}),16)
  let turns=0
  function cube(){
    let mask,step=0
    const field={pending:false,instant:true,origin:{asArray:()=>[0,0,0]}}
    return {isCube:true,name:'Forward observation',getSize:()=>({width:128}),
      renderList:Array(42),metadata:{observation:field},
      getCustomRenderList(i){
        this.skipInitialClear=!(mask&(1<<i))
        return this.skipInitialClear?[]:[1,2,3]
      },
      render(){
        turns++
        if(field.instant)step=0
        mask=field.instant?63:[3,48,12][step++%3]
        for(let i=0;i<6;i++)this.getCustomRenderList(i)
        field.pending=mask===3||mask===48
        if(!field.pending)scene.metadata.gravityRadiance=this
      }}
  }
  const a=cube(),b=cube()
  function draw(range,request=false){
    const next=scene.metadata.gravityRadiance===a?b:a
    const field=next.metadata.observation,active=range<600
    if(request){
      field.instant=request==='full'
      field.origin.asArray=()=>[range>94?range:0,0,0]
    }
    scene.metadata.gravityRadianceTarget=active?'vessel':'none'
    scene.customRenderTargets=active?[next]:[]
    scene.onBeforeRenderObservable.emit()
    if(active&&(request||field.pending))next.render()
    scene.onAfterRenderObservable.emit()
    if(route.startup.warm)route.frames.push({range,eye:[range,0,0],t:0})
  }
  draw(60,'full')
  assert.equal(turns,1)
  route.startup.warm={}
  draw(60)
  const rows=page.__reflectionStudy.frames
  return {draw,rows,result:()=>audit(route,rows,treatment)}
}

test('stock leaves every request intact and freeze only suppresses captures after warmup',()=>{
  for(const treatment of ['stock','freeze','split']){
    const {draw,result}=rehearsal(treatment)
    draw(100,'full');draw(120);draw(132)
    draw(90,'full');draw(83);draw(74)
    draw(620);draw(550,'full');draw(520);draw(490)
    const study=result()
    if(treatment==='stock')assert.deepEqual(study.full,[1,4,8])
    if(treatment==='freeze')assert.equal(study.frozen,3)
    if(treatment==='split'){
      assert.deepEqual(study.completed,[1,4,8])
      assert.deepEqual(study.published,[3,6,10])
      assert.deepEqual(study.crossings,[[1,'out'],[4,'in'],[8,'resume']])
      assert.equal(study.pairs,9)
    }
  }
})

test('an interrupted pair resets immediately and a timed flight is never split by the trial',()=>{
  const {draw,result}=rehearsal('split')
  draw(100,'full');draw(80,'full')
  draw(110,'full');draw(111);draw(112)
  assert.deepEqual(result().interrupted,[1])
  assert.deepEqual(result().full,[2])
  const timed=rehearsal('split','timed')
  timed.draw(100,'full')
  assert.deepEqual(timed.result().full,[1])
})

test('early publication, changed origin, missing faces and missing records fail closed',()=>{
  for(const error of ['front','anchor','mask','missing']){
    const {draw,result,rows}=rehearsal('split')
    draw(100,'full');draw(112);draw(134)
    if(error==='front')rows[1].after=rows[1].capture.target
    if(error==='anchor')rows[2].capture.anchor[0]++
    if(error==='mask')rows[1].capture.mask=63
    if(error==='missing')rows.shift()
    assert.throws(result)
  }
})
