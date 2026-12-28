import test from 'node:test'
import assert from 'node:assert/strict'
import {runInNewContext} from 'node:vm'
import {recordUrbanOcclusion,summarizeUrbanOcclusion} from './urban-occ.mjs'
const {mask,rigid,rectangles,poses,opaque}=recordUrbanOcclusion()

test('one whole distant volume needs full angular, vertical and depth coverage',()=>{
  const cover=mask(8,.1)
  assert(cover.add(-40,100,40,100,-30,60))
  const report=cover.finish()
  assert(report.columns>40)
  assert(cover.hidden(0,10000,180,-100,400))
  assert(!cover.hidden(0,10000,180,-3000,400))
  assert(!cover.hidden(0,10000,180,-100,6000))
  assert(!cover.hidden(3000,10000,180,-100,400))
  assert(!cover.hidden(0,-10000,180,-100,400))
  assert(!cover.hidden(0,100,20,-3,5))
})

test('a narrow slit defeats the proof, overlapping panels and angular wrap remain sound',()=>{
  const panel=(low,high)=>{
    const cover=mask(1,.1)
    cover.add(-40,-100,40,-100,-40,low)
    cover.add(40,-100,-40,-100,high,50)
    cover.finish()
    return cover.hidden(0,-10000,180,-300,400)
  }
  assert(!panel(-.01,.01))
  assert(panel(5,-5))
  const open=mask(1,.1)
  open.add(-40,100,-.001,100,-30,60)
  open.add(.001,100,40,100,-30,60)
  open.finish()
  assert(!open.hidden(0,10000,180,-100,400))
})

test('motion, a near-plane crossing and a small depth margin prevent unsafe rejection',()=>{
  const current=mask(1,.1),guarded=mask(8,.1)
  for(const m of [current,guarded]){
    m.add(-6,100,6,100,-30,60)
    m.finish()
  }
  assert(current.hidden(0,10000,180,-100,400))
  assert(!guarded.hidden(0,10000,180,-100,400))
  assert(!mask(8,2).add(-60,9,60,9,-50,50))
  const limited=mask(1,.005)
  limited.add(-200,3500,200,3500,-180,220)
  limited.finish()
  assert(!limited.hidden(0,7400,90,-50,50))
})

test('only exact closed vertical quads survive, even when the bounding box looks solid',()=>{
  const p=[-8,32,1, 8,32,1, 8,0,1, -8,0,1]
  for(const index of [[0,2,1,0,3,2],[0,1,2,0,2,3]]){
    assert.equal(rectangles(p,index)[0].area,512)
    assert.equal(rectangles(p,index.slice(0,3)).length,0)
    assert.equal(rectangles([...p.slice(0,11),1.001],index).length,0)
  }
  assert.equal(rectangles(p,[0,2,1,0,1,2]).length,0)
  assert.equal(rectangles(p,[0,2,1,0,2,3]).length,0)
  assert(rigid([0,0,0,-32]))
  assert(!rigid([0,0,0,-2]))
})

test('uncertain opacity, changing geometry and fading street entries do not count',()=>{
  const mesh={metadata:{daylight:true,streetInstances:true},material:{backFaceCulling:true,cullBackFaces:true},
    visibility:1,isVerticesDataPresent:()=>false}
  const defs='#define CITY_COVER\n#define THIN_INSTANCES\n#define LUMEN\n#define CITY_OPAQUE'
  assert(opaque(mesh,defs))
  for(const flag of ['MOTOR_TRACTION','ALPHATEST','CLIPPLANE2','LOGARITHMICDEPTH'])
    assert(!opaque(mesh,defs+'\n#define '+flag))
  assert(!opaque(mesh,defs.replace('CITY_OPAQUE','CITY_SHAPES')))
  assert(!opaque({...mesh,metadata:{...mesh.metadata,cityEntry:{share:1}}},defs))
  assert(!opaque({...mesh,material:{...mesh.material,disableDepthWrite:true}},defs))
})

test('only submitted matrices count, at most once, with no hash or yaw collision',()=>{
  const seen=poses()
  const data=new Float32Array([1,0,0,0,0,1,0,0,0,0,1,0,12,32,71,1])
  seen.add(data,1,36)
  assert.equal(seen.match(12,31,71,1,0),0)
  assert.equal(seen.match(12,32,71,0,1),0)
  assert.equal(seen.match(12,32,71,1,0),36)
  assert.equal(seen.match(12,32,71,1,0),0)
  seen.add(data,1,36)
  seen.add(data,1,18)
  assert.equal(seen.match(12,32,71,1,0),0)
})

test('the serialized page hook counts a real draw pair and never drops or duplicates a draw',()=>{
  const events=()=>({add(fn){this.fire=fn}})
  const gl={CULL_FACE_MODE:1,FRONT_FACE:2,DEPTH_FUNC:3,DEPTH_BITS:4,DEPTH_WRITEMASK:5,
    DEPTH_TEST:6,CULL_FACE:7,BACK:8,CCW:9,LESS:10,
    isEnabled:id=>id===6||id===7,getParameter:id=>[null,8,9,10,24,true][id]}
  const identity=[1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1]
  const matrix=(x,z)=>new Float32Array([...identity.slice(0,12),x,0,z,1])
  const defs='#define CITY_COVER\n#define THIN_INSTANCES\n#define LUMEN\n#define CITY_OPAQUE'
  let sent=0
  const engine={_gl:gl,currentRenderPassId:1,_currentEffect:{},drawElementsType(){sent++}}
  const scene={getEngine:()=>engine,useRightHandedSystem:true,onBeforeDrawPhaseObservable:events(),
    onAfterDrawPhaseObservable:events()}
  const camera=scene.activeCamera={getScene:()=>scene,globalPosition:{x:0,y:0,z:0},mode:0,minZ:.1,
    getTransformationMatrix:()=>({m:[1,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0]})}
  class Mesh{
    constructor(name,z,indices){
      this.name='Urban • '+name
      this.geometry={}
      this.metadata={daylight:true,streetInstances:true,cityShapes:name==='distant 1/0'}
      this.material={backFaceCulling:true,cullBackFaces:true}
      this.visibility=this.thinInstanceCount=1
      this.getTotalIndices=()=>indices
      this._thinInstanceDataStorage={matrixData:matrix(0,z)}
      this.worldMatrixFromCache={m:identity}
    }
    getClassName(){return 'Mesh'}
    isVerticesDataPresent(){return false}
    getVerticesData(key){return key==='uv'?[0,0]:[-40,60,0,40,60,0,40,-40,0,-40,-40,0]}
    getIndices(){return [0,2,1,0,3,2]}
    _draw(){
      engine._currentEffect.defines=defs+(this.metadata.cityShapes?'\n#define CITY_SHAPES':'')
      engine.drawElementsType(0,0,this.getTotalIndices(),1)
    }
  }
  scene.meshes=[new Mesh('street wall 1/0/1',100,6),new Mesh('distant street',10000,30),new Mesh('distant 1/0',10000,36)]
  const window={__routeLog:{ready:true,whole:true,frames:[{}],mode:'timed'},__beforeFlightFrame:x=>x}
  runInNewContext('('+recordUrbanOcclusion.toString()+')({sample:1})',{window})
  const city={wards:[[0,10000,168,102,0,100,1,0,0,1]]}
  assert.equal(window.__beforeFlightFrame(77,{camera,radius:6000000,sounding:{site:{capital:city}},
    readers:{address(){},building(w,a,lot){lot.push(0,10000,20,20,0,70,1,0)}}}),77)
  scene.onBeforeDrawPhaseObservable.fire()
  for(const m of scene.meshes)m._draw()
  scene.onAfterDrawPhaseObservable.fire()
  assert.equal(sent,3)
  const trace=window.__urbanOcclusion
  assert.equal(trace.errors.length,0,JSON.stringify(trace.errors))
  const row=summarizeUrbanOcclusion(trace).modes.timed
  assert.equal(row.all,72)
  assert.equal(row.matchedSkyline,36)
  assert.equal(row.reservedWards,1)
  assert.equal(row.reserved,66)
})
