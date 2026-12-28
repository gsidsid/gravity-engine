import { test } from 'node:test'
import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { estimate,source } from './hidden-cost.mjs'
import { compareSurfaces,hiddenPage,orderPlan,tileNear } from './hidden-page.mjs'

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
test('tile ranges use world chart extents and local terrain floor, including inside and below the box',()=>{
  const bounds={terrainFloor:14,boundingBox:{minimumWorld:{x:-110,y:-4000,z:10},maximumWorld:{x:-100,y:30,z:12}}}
  assert.equal(tileNear({x:-105,y:20,z:11},bounds),0)
  assert.equal(tileNear({x:-97,y:10,z:11},bounds),5)
  assert.equal(tileNear({x:-105,y:33,z:8},bounds),Math.hypot(3,2))
  assert.throws(()=>tileNear({x:0,y:0,z:0},{boundingBox:bounds.boundingBox}),/GroundBounds/)
})
test('stable near ordering retains painter ties, contact slot, and separate canopy and vegetation policies',()=>{
  const stock=[{id:2,kind:'canopy'},{id:4,kind:'foliage'},{id:5,kind:'tile',near:22},
    {id:1,kind:'contact'},{id:3,kind:'tile',near:9},{id:0,kind:'tile',near:9},{id:6,kind:'fixed'}]
  assert.deepEqual(orderPlan('tiles',stock),[2,4,3,1,0,5,6])
  assert.deepEqual(orderPlan('canopy',stock),[4,5,1,3,0,2,6])
  assert.deepEqual(orderPlan('foliage',stock),[5,1,3,0,2,4,6])
  assert.deepEqual(orderPlan('mixed',stock),[3,1,0,5,2,4,6])
  assert.deepEqual(stock.map(p=>p.id),[2,4,5,1,3,0,6])
  assert.throws(()=>orderPlan('canopy',stock.slice(1)),/vegetation/)
  assert.throws(()=>orderPlan('tiles',stock.slice(0,2)),/tile/)
})

// Mock the two real queues with three indistinguishable draw calls. Force
// in-place sorting and a stock tie, so failing to reset between arms shows up.
function replay({order,prepass=false,ignoreOrder=false,liveWalls=false,contact=0,omit=false,badCount=false,
  promote=false,drop=false,drift=false,badFull=false}={}){
  const main={},camera={globalPosition:{x:0,y:0,z:0}}
  const lumen={drawing:true,wide:false,targets:{main,w:2,h:1}}
  let tick=0,depthClears=0,prepasses=0,prepared=0
  const visits=[]
  const gl={
    COLOR_ATTACHMENT0:10,FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE:1,FLOAT:11,UNSIGNED_NORMALIZED:12,
    DEPTH_TEST:2,LEQUAL:3,DEPTH:4,DEPTH_FUNC:5,VIEWPORT:6,DRAW_FRAMEBUFFER_BINDING:7,READ_FRAMEBUFFER_BINDING:8,
    getParameter(k){return ({5:3,6:[0,0,2,1],7:main,8:main})[k]},
    getFramebufferAttachmentParameter(_,a,k){return k===1?(a===10?11:12):(a===10?16:8)},
    isEnabled:k=>k===2,isContextLost:()=>false,getError:()=>0,drawBuffers(){},colorMask(){},depthMask(){},depthRange(){},
    clearBufferfv(k){if(k===4)depthClears++},readBuffer(){},readPixels(...args){args.at(-1)[3]=1},
    drawElements(){tick++},useProgram(){},
  }
  let color=true
  const engine={_gl:gl,_currentEffect:{defines:'#define TILED'},_currentRenderTarget:main,
    stopRenderLoop(){},wipeCaches(){},setColorWrite(v){color=v},getColorWrite(){return color},applyStates(){}}
  if(liveWalls){
    gl.TRIANGLES=4
    gl.drawElementsInstanced=()=>{tick++}
    lumen.contactDepth={draws:55}
    lumen.wallDepth={draws:19,eligible:p=>!!p.ready,seed(s,e,q){
      assert.equal(s,scene)
      assert.equal(e,engine)
      assert.equal(q,group._opaqueSubMeshes)
      e.setColorWrite(false)
      gl.colorMask(false,false,false,false)
      const initial=this.draws===19
      for(const part of q.data.filter(p=>this.eligible(p,''))){
        gl.drawElementsInstanced(4,(badCount&&!initial||badFull&&part.late)?9:6,2,0,3)
        this.draws++
      }
      e.setColorWrite(true)
      gl.colorMask(true,true,true,true)
      return true
    }}
  }
  const part=x=>{
    const wall=liveWalls&&(x===10||x===11)
    const index={},position={}
    const mesh={name:'Ground 0:'+x+':0',getBoundingInfo:()=>({terrainFloor:-1,
      boundingBox:{minimumWorld:{x,z:0},maximumWorld:{x:x+1,y:0,z:1}}}),
      metadata:{streetWall:wall},thinInstanceCount:3,geometry:{getIndexBuffer:()=>index},
      getVertexBuffer:()=>position,getWorldMatrix:()=>({m:[1,x]}),
      _thinInstanceDataStorage:{matrixBuffer:{},matrixData:new Float32Array(48)}}
    return {getMesh:()=>mesh,ready:wall&&x===10,late:x===11,indexStart:0,indexCount:6,
    render(){
      lumen.wide=true
      if(liveWalls){
        gl.useProgram(x)
        engine._currentEffect.defines=wall?'#define WALL_PANES':'#define TILED'
      }
      if(wall){
        gl.drawElementsInstanced(4,6,2,0,3)
        if(this.late)this.ready=true
        else if(drop)this.ready=false
        if(drift)mesh._thinInstanceDataStorage.matrixData[47]++
      }
      else gl.drawElements(4,6,2,0)
      visits.at(-1).push(x)
    },
  }}
  const opaque=[part(10),part(2)]
  if(promote)opaque.push(part(11))
  const group={render(){},_opaqueSubMeshes:{length:opaque.length,data:opaque},_alphaTestSubMeshes:{length:1,data:[part(1)]},
    _depthOnlySubMeshes:{length:0},_opaqueSortCompareFn:()=>0,
    _renderOpaque(q){
      visits.push([])
      gl.depthMask(true)
      if(!ignoreOrder)q.data.sort(this._opaqueSortCompareFn)
      for(const item of q.data)item.render()
    },
    _renderAlphaTest(q){q.data[0].render()},
  }
  const scene={activeCamera:camera,renderingManager:{getRenderingGroup:()=>group},getEngine:()=>engine,getTransformMatrix:()=>({m:[2]}),
    clearColor:{r:0,g:0,b:0},resetCachedMaterial(){},render(){
      if(liveWalls){
        if(!omit)lumen.wallDepth.seed(scene,engine,group._opaqueSubMeshes)
        lumen.contactDepth.draws+=contact
      }
      group.render()
    }}
  const window={__afterFlightFrame(){},__routeLog:{frames:[{}]}}
  if(prepass)window.__terrainDepth=({gl})=>{
    prepared++
    return ()=>{prepasses++;gl.drawElements(4,3,2,0)}
  }
  const pack=()=>out=>new Float32Array(out.buffer).set([.3,.4])
  runInNewContext('('+hiddenPage.toString()+')({site:liveWalls?"city":"forest",liveWalls,rounds:1,order,at:1},pack,compareSurfaces,orderPlan,tileNear)',
    {window,performance:{now:()=>tick},pack,compareSurfaces,orderPlan,tileNear,order,liveWalls})
  window.__afterFlightFrame({scene,camera,lumen,canvas:{dataset:{state:'ready'}}})
  scene.render()
  return {report:window.__hidden,visits,depthClears,prepasses,prepared}
}
test('measured order changes opaque visits only, clears both arms and rejects ignored or forged permutations',()=>{
  const {report,visits,depthClears}=replay({order:'tiles'})
  assert.equal(report.exact,true,report.errors.join())
  const a=[10,2,1],b=[2,10,1]
  assert.deepEqual(visits,[a,a,b,a,b,b,a])
  assert.equal(depthClears,6)
  assert.equal(estimate(report).meanOrderedMs,3)
  assert.match(replay({order:'tiles',ignoreOrder:true}).report.errors.join(),/Draw stream changed/)
  for(const tamper of [
    r=>r.ordering.trial.reverse(),r=>r.ordering.movedDraws=0,r=>r.ordering.stock[0].near=0,
    r=>r.ordering.stock[0].calls++,r=>r.samples[1].parts--,r=>r.samples[5].differing[3]++,
    r=>r.samples[3].arm='primed',r=>r.samples[1].mismatch=1,
  ]){
    const r=structuredClone(report)
    tamper(r)
    assert.throws(()=>estimate(r))
  }
})
test('measured prepass draws cost time, start from clear depth and stay outside ordinary draw signatures',()=>{
  const {report,prepasses,prepared,depthClears}=replay({prepass:true})
  assert.equal(report.exact,true,report.errors.join())
  assert.equal(prepared,1)
  assert.equal(prepasses,3)
  assert.equal(depthClears,6)
  assert.equal(report.calls,3)
  assert.equal(estimate(report).meanSavedMs,-1)
  assert.equal(replay().depthClears,3)
  assert.match(replay({order:'tiles',prepass:true}).report.errors.join(),/combine/)
})
test('live walls require the untouched release seed and repeat the real masked draw without contact',()=>{
  const {report,depthClears}=replay({liveWalls:true})
  assert.equal(report.exact,true,report.errors.join())
  assert.equal(report.productionSeeds.walls,1)
  assert.equal(report.productionSeeds.contact,0)
  assert.equal(depthClears,7)
  assert.deepEqual(Array.from(report.samples,s=>s.wallSeeds),[0,1,0,1,1,0])
  assert.equal(estimate(report).meanSavedMs,-1)
  for(const tamper of [
    r=>r.productionSeeds.contact=1,r=>r.productionSeeds.walls=0,r=>r.samples[4].wallSeeds=0,
    r=>r.samples[2].wallSeeds=1,r=>r.families.WALL_PANES=0,
  ]){
    const forged=structuredClone(report)
    tamper(forged)
    assert.throws(()=>estimate(forged))
  }
  assert.match(replay({liveWalls:true,contact:1}).report.errors.join(),/Overlapping/)
  assert.match(replay({liveWalls:true,omit:true}).report.errors.join(),/No live wall draws/)
  assert.match(replay({liveWalls:true,badCount:true}).report.errors.join(),/Changed submitted wall/)
})
test('a first ordinary bind can add a wall only to the extra full proof, never to measured seed counts',()=>{
  const options={liveWalls:true,promote:true}
  const {report}=replay(options)
  assert.equal(report.exact,true,report.errors.join())
  assert.equal(report.productionSeeds.walls,1)
  assert.equal(report.families.WALL_PANES,2)
  assert.equal(report.wallAdmission.full.wallSeeds,2)
  assert.equal(report.wallAdmission.instances,3)
  assert.deepEqual(Array.from(report.samples,s=>s.wallSeeds),[0,1,0,1,1,0])
  assert.deepEqual(Array.from(report.samples[1].proof.newlyReady),[1])
  assert.equal(estimate(report).meanSavedMs,-1)
  for(const tamper of [
    r=>r.wallAdmission.full.differing[1]=1,r=>r.wallAdmission.full.proof.submitted.pop(),
    r=>r.samples[4].proof.newlyReady=[],r=>r.samples[1].proof.submitted[0]=1,
    r=>r.samples[3].proof.missing.push(0),r=>r.wallAdmission.rejected=[],
  ]){
    const forged=structuredClone(report)
    tamper(forged)
    assert.throws(()=>estimate(forged))
  }
  const dropped=replay({...options,drop:true}).report
  assert.match(dropped.errors.join(),/Different live seed count/)
  assert.deepEqual(Array.from(dropped.checking.missing),[0])
  assert.match(replay({...options,drift:true}).report.errors.join(),/active instance stream changed/)
  assert.match(replay({...options,badFull:true}).report.errors.join(),/Changed submitted wall/)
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
