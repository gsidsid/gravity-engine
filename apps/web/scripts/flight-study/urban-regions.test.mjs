import {test} from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {recordRegions} from './regions-page.mjs'
import {recordUrban} from './urban-regions-page.mjs'
import {variant,summarize,frameGroups} from './urban-regions-report.mjs'
import {capitalHooks,chartHooks} from './urban-regions-source.mjs'

const chart='if(a){T?.update(i,s),B?.update(i,s,l,w.wind_m_s)}U?.update(i,Math.max(0,j.altitude_m-180),u),F?.update(i,l,w.colours);'+
 'if(a){D?.update(i,c),K?.update(i,c,l,w.wind_m_s)}if(wet)W.update({tick:r,time:i,offset:[x,y],clearance:Math.max(0,z)})'
const city='function h(){return{update(e,t,n,r){g?.update(e,t,n,r),_.update(e,!0),v.update(e)},dispose(){g?.dispose()}}}'+
 'function z(){return{update(r,i,o,s){let c=o.y;p.update(i),f?.update(i);let u=e.getScene(),d=a&&!a.isDisposed()&&a.isEnabled()&&!u.activeCameras?.length&&!u.activeCamera?.cameraRigMode;'+
 'm.begin(i,d)&&(Ke.begin(i),work(),Ke.publish(),m.end()),Ke.update(r,o,s),m.stream(),m.light(c),oee?.update(r,i,c),Ge.update(r,i),see.update(r,i,Xe.update(r,i)),Je.update(r,i),Ze.update(r,i),$e.update(r,i,c),Qe.update(r,i,c)},dispose(){}}}'
test('release anchors preserve this, optional calls and dollar-sign identifiers',()=>{
  const {source,hooks}=chartHooks(chart)
  const target={update(){assert.equal(this,target)}}
  const __regions={owner:(label,obj)=>obj}
  assert.deepEqual(hooks,['transit','boroughs','port','flights','districts','streetscape','ocean'])
  runInNewContext(source,{__regions,T:null,B:target,U:target,F:target,D:target,K:target,W:target,
    j:{altitude_m:105},c:0,w:{},a:true,i:1,wet:false,s:0,l:0,u:0})
  const inner=capitalHooks(city)
  assert.equal(inner.hooks.length,15)
  assert.ok(inner.source.includes('owner("media",$e).update'))
  assert.equal(typeof runInNewContext(inner.source+'; z().update',{__regions}),'function')
  assert.throws(()=>capitalHooks(city+city),/found 2/)
  assert.throws(()=>chartHooks(''),/found 0/)
  assert.throws(()=>variant('unsafe-blank'),/Unsupported/)
})

function fixture(keys){
  const variants=keys.map(variant),trace={arms:variants.map(v=>v.draw),errors:[]}
  let now=0
  const window={Worker:class{}}
  runInNewContext('('+recordUrban.toString()+')(variants,'+recordRegions.toString()+')',
    {variants,window,performance:{now:()=>now}})
  const h=window.__regions
  const gl={bufferSubData(){now+=7}}
  const streets=h.owner('street',{models:new Map(),parked:new Map(),backlog:[],terminal:{active:true},
    loading:{key:'wall-17',used:0},tick:1,begin(){now++;return true},
    end(){gl.bufferSubData();now++},light(){now+=1},load(){},cancel(){now++},promote(){},install(){},
    stream(){this.cancel();this.load(this.loading);now++}})
  const capital=h.owner('capital',{update(){
    if(streets.begin()){now+=25;streets.end()}
    streets.stream();streets.light()
  }})
  const boroughs=h.owner('boroughs',{update(){now++;capital.update()}})
  const land={follow(){now++},update(){now+=6}}
  const surface={update(){land.follow();land.update();boroughs.update()}}
  const f={surface,planetScene:{auditRegionLand:land},scene:{getEngine:()=>({_gl:gl})}}
  h.observe(f,trace)
  h.observe(f,trace)
  const logs=variants.map(({draw:arm},sequence)=>{
    const log={sequence,frames:[],mode:'timed',steps:1,timed:true,done:true,errors:[],route:{yaw:0,pitch:0},
      launch:{},origin:{},timing:{n:1,elapsed:60,fps:1000/60}}
    for(const index of [0,1]){
      const changed=Number(arm==='blank')
      const cut={arm,changed,calls:1,indices:3,work:changed*3,bypasses:0,groups:{city:[1,3,changed,3*changed]}}
      h.begin(log,cut)
      surface.update()
      h.end()
      Object.assign(cut,{began:50,ended:55})
      log.frames.push({index,cut,render:[1280,720],focus:[1,2],eye:[1,2,3],t:index,level:2,range:10,altitude:280,
        fov:.75,view:Array(16).fill(0),dt:60,cpu:55,began:0,ms:55})
    }
    return log
  })
  return {logs,report:()=>summarize(logs,variants,trace)}
}
for(const draw of ['blank','stock'])test(draw+' preserves each frame zero and isolates the entire placement transaction',()=>{
  const cut=name=>draw==='blank'?name+'-blank':name
  const {logs,report}=fixture([draw,...['selection','stream','land','boroughs'].map(cut),draw])
  const {errors,rows}=report()
  assert.deepEqual(errors,[])
  assert.ok(logs.every(l=>l.frames[0].cut.regions.calls.populate[1]===25))
  assert.equal(rows[0].uploadMs,7)
  assert.equal(rows[0].queue.restarts,1)
  assert.equal(rows[1].delta.chartMs.mix,34)
  assert.equal(rows[1].delta.chartMinusUploadsMs.mix,27)
  assert.equal(rows[1].calls.publish,undefined)
  assert.equal(rows[2].delta.chartMs.mix,2)
  assert.equal(rows[2].queue.load,0)
  assert.equal(rows[3].delta.chartMs.mix,6)
  assert.equal(rows[4].calls.selection,undefined)
  logs[1].frames[1].cut.regions.calls.selection[3]=0
  assert.match(report().errors.join(),/suppression/)
})
test('insufficient or partial controls are rejected',()=>{
  assert.match(fixture(['blank','stream-blank']).report().errors.join(),/bracketing/)
  const {logs,report}=fixture(['blank','selection-blank','blank'])
  logs[0].frames[1].cut.regions.partial=true
  assert.match(report().errors.join(),/partial/)
})
test('a slow auxiliary frame is counted independently of survey and upload work',()=>{
  const {logs}=fixture(['stock'])
  const a=logs[0].frames[1],b=structuredClone(a)
  b.index=2
  b.dt+=200
  b.cut.groups['cube/tiles']=[80,45000,0,0]
  b.cut.groups['aux/city']=[5,400,0,0]
  const result=frameGroups([a,b])
  assert.equal(result.withCube.n,1)
  assert.equal(result.withoutCube.n,1)
  assert.equal(result.withCube.cube,80)
  assert.equal(result.withCube.aux,5)
  assert.equal(result.withCube.chart,result.withoutCube.chart)
  assert.equal(result.worst[0].i,2)
})
