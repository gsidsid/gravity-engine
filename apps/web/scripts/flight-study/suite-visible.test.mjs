import test from 'node:test'
import assert from 'node:assert/strict'
import {visibleTerrain,terrainExcused,sunCache,directSun} from './suite-visible.mjs'

// Exercise the actual serialization boundary used by suite.mjs.
const inspect=Function('return ('+visibleTerrain+')')()
const solar=Function('return ('+sunCache+')')()

// Frame 12 of the 48-step Dune zoom, in the camera's RH chart. Heights
// here are controlled inputs, not inferred from a screenshot.
function zoom(speed=100,metres=32){
  const origin={x:speed===100?40:214,y:speed===100?-164.5:-152.69,z:-576}
  const root={position:origin,isEnabled:()=>true}
  const eye=[-4632.000412184097,3490.640652179718,0]
  const observer=[eye[0]-origin.x,eye[1]-origin.y,eye[2]-origin.z]
  const view=[0,.6018345952,-.7986207604,0,0,.7986207604,.6018345952,0,1,0,0,0,0,0,-5800,1]
  const projection=[1.42901933,0,0,0,0,2.54047894,0,0,0,0,-1.00022,-1,0,0,-11.6,0]
  const camera={viewport:{x:0,y:0,width:1,height:1},getViewMatrix:()=>({m:view}),getProjectionMatrix:()=>({m:projection})}
  const t={shown:0,covered:true,focused:false,lensReady:false,metres}
  const grid=new Map()
  const f={low:true,mainCamera:true,camera,canvas:{width:1280,height:720},scene:{activeCamera:camera},
    planetScene:{ground:root,auditGrid:grid,auditActive:true,auditTiles:t}}
  function add(x,z,step,high=190){
    const size=64*step,left=x*size+origin.x,back=z*size+origin.z
    const bounds={terrainFloor:origin.y-50,boundingBox:{
      minimumWorld:{x:left,z:back},maximumWorld:{x:left+size,y:high+origin.y,z:back+size}}}
    const mesh={parent:root,isEnabled:()=>true,getBoundingInfo:()=>bounds}
    const tile={level:Math.log2(step/8),size,x,z,low:80,high,mesh}
    const patch={tile,goal:{tile},low:tile.low,high}
    grid.set(tile,patch)
    t.shown++
    return {tile,patch,bounds}
  }
  const under=add(Math.floor(observer[0]/(64*metres)),0,metres)
  return {f,t,add,under,observer,view,projection,read:()=>inspect(f,observer)}
}

test('the active viewpoint can exclude a coarse shadow of the eye for either flight speed',()=>{
  for(const speed of [100,535])for(const metres of [32,64]){
    const {read,add,t}=zoom(speed,metres)
    add(-1,0,16)
    const p=read()
    assert.equal(p.reason,undefined)
    assert.equal(p.tested,2)
    assert.equal(p.visible,0)
    assert.equal(p.offscreen,1)
    assert.equal(p.tiles[0].rect,null)
    assert.equal(p.tiles[0].pixels,0)
    assert(terrainExcused(t,JSON.parse(JSON.stringify(p))))
    assert(!t.focused&&!t.lensReady,'raw scheduler evidence is preserved')
  }
})

test('a separate unresolved sibling or a higher ridge in front of the camera keeps the miss',()=>{
  const {read,t,add}=zoom()
  add(-2,0,32)
  const p=read()
  assert.equal(p.visible,1)
  assert.equal(p.offscreen,1)
  assert(p.mask.some(x=>x!==0))
  assert(p.tiles[1].pixels>0&&p.tiles[1].pixels<=1280*720)
  assert(!terrainExcused(t,p))
  const high=zoom(535)
  high.under.patch.high=2900
  high.under.bounds.boundingBox.maximumWorld.y=2900+high.f.planetScene.ground.position.y
  assert.equal(high.read().visible,1)
  assert(!terrainExcused(high.t,high.read()))
})

test('fail closed on stale, partial, ambiguous or near-contact inputs',()=>{
  for(const change of [
    s=>s.t.covered=false,s=>s.t.shown++,s=>s.t.metres=8,s=>s.t.metres=64,
    s=>s.f.planetScene.auditActive=false,s=>s.f.mainCamera=false,s=>s.f.camera.viewport.height=.8,
    s=>s.under.tile.provisional=true,s=>s.under.tile.mesh.parent=null,s=>s.under.tile.mesh.isVisible=false,
    s=>s.under.bounds.terrainFloor=undefined,s=>s.under.bounds.boundingBox.minimumWorld.x+=12,
    s=>s.observer[0]+=20,s=>s.projection[11]=0,s=>s.view[0]=NaN,
    s=>s.add(-3,0,32),s=>s.under.patch.goal.tile=undefined,
  ]){
    const s=zoom()
    change(s)
    assert(!terrainExcused(s.t,s.read()),String(change))
  }
  const s=zoom()
  for(const change of [{version:0},{tested:0},{visible:1},{mask:[]},{tiles:[]},{reason:'bounds'}])
    assert(!terrainExcused(s.t,{...s.read(),...change}))
  s.t.lensReady=s.t.focused=true
  assert.equal(s.read(),undefined)
})

test('cache fill needs a valid submitted direct shadow path and a fully present site',()=>{
  const trace={enabled:true,static:true,site:true,plane:true,tile:31,mapped:false,root:3000}
  const f={canvas:{dataset:{shadows:'loading'}},lumen:{portShare:1,web:{usable:true},auditSun:trace}}
  const p=solar(f)
  assert(directSun(p))
  assert(directSun({...p,tile:1}))
  for(const change of [{enabled:false},{static:false},{plane:false},{tile:0},{tile:32},{mapped:true},
    {site:false},{usable:false},{version:0},{status:'ready'},{root:-1},{share:.999}]){
    assert(!directSun({...p,...change}))
  }
  delete f.lumen.auditSun
  assert(!directSun(solar(f)))
})
