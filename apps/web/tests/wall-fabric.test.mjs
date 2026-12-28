import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'
import { wallFabric } from '../src/sandbox/renderer/wallFabric.ts'
import { finish } from '../src/sandbox/view/slices.ts'

const hooks = registerHooks({
  resolve(name,context,next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if(name==='../light/pipeline' && /\/(urban\/illuminance|port\/finish)\.ts$/.test(context.parentURL))
        return {shortCircuit:true,url:'data:text/javascript,export const pipelineOf=s=>s.pipe'}
      if(name.startsWith('@babylonjs/core/') && !name.endsWith('.js'))name+='.js'
      if(name.endsWith('.json'))return {...next(name,context),importAttributes:{type:'json'}}
      if(/^\.\.?\//.test(name) && !/\.(ts|js)$/.test(name))
        name+=existsSync(new URL(name+'.ts',context.parentURL))?'.ts':'/index.ts'
    }
    return next(name,context)
  },
})
const { Streets } = await import('../src/sandbox/urban/batches.ts')
const { PortFinish } = await import('../src/sandbox/port/finish.ts')
const { drawStreet } = await import('../src/sandbox/view/streetModels.ts')
const { warmLibrary } = await import('../src/sandbox/view/streetWarm.ts')
const { glaze } = await import('../src/sandbox/light/glass.ts')
hooks.deregister()

test('wall proof rejects a single unsafe vertex, mixed triangle, road, vehicle, bare or projection tag',()=>{
  const index = [0,1,2], uv = [.76,.01,.99,.01,.99,.118]
  const panel = (...tags) => tags.flatMap(id=>[0,0,id,.52])
  for (const tag of [0,3,8,19,64,70,71,74,80,91]) {
    const p = panel(tag,tag,tag)
    assert.ok(wallFabric(uv,p,index))
    for (const v of [-32,-34,-36,-40,-43.82,-47.5,NaN,Infinity])
      assert.equal(wallFabric([...uv.slice(0,5),v],p,index),false)
    if(tag<64)for(const [x,y] of [[-1,0],[0,-1],[0,-3.61],[0,-16.3]])
      assert.equal(wallFabric([...uv.slice(0,4),x,y],p,index),false)
  }
  // Explicit finish replaces the vehicle paint and all other base colours.
  assert.ok(wallFabric([-2,-8,-2,-8,-2,-8],panel(72,72,72),index))
  for (const id of [76,77,78,79,74.5,96,-1,NaN])assert.equal(wallFabric(uv,panel(id,id,id),index),false)
  assert.equal(wallFabric(uv,panel(74,74,84),index),false)
  assert.equal(wallFabric(uv,panel(0,72,72),index),false)
  for(const bad of [undefined,[],panel(64,64)])assert.equal(wallFabric(uv,bad,index),false)
  for(const idx of [[],[0,1],[0,1,-1],[0,1,3],[0,1,.5]])assert.equal(wallFabric(uv,panel(64,64,64),idx),false)
})

const shader=Object.assign(Object.create(PortFinish.prototype),{name:'PortMetal',surfaces:{}})
function defines(mesh,extra={}){
  const flags={DIFFUSE:true,DIFFUSEDIRECTUV:1,WALL_PANES:mesh.isVerticesDataPresent('wallPane'),...extra}
  shader.prepareDefines(flags,{},mesh)
  return flags
}

test('installed street walls opt in once including measured roof marks and real lettering',t=>{
  const engine=new NullEngine(), scene=new Scene(engine)
  scene.pipe={haze:{local:new Set()},lamps:new Set()}
  const root=new TransformNode('chart',scene)
  const streets=new Streets(root,{material:new StandardMaterial('metal',scene)},{})
  t.after(()=>{scene.dispose();engine.dispose()})
  for(const family of [32,25]){
    const design=[...warmLibrary('alpine')].find(d=>d.family===family)
    const model=streets.part('street wall '+family+'/0/1',g=>drawStreet(g,design))
    model.street=design
    finish(streets.load(model))
    const mesh=model.mesh
    assert.ok(glaze(mesh).length)
    const panel=mesh.getVerticesData('portFace')
    assert.ok(panel.some((x,i)=>i%4===2 && x>=80))
    assert.ok(panel.some((x,i)=>i%4===1 && x< -1.9))
    assert.equal(mesh.metadata.wallFabric,true)
    assert.equal(defines(mesh).WALL_FABRIC,true)
    for(const extra of [{DIFFUSE:false},{WALL_PANES:false},{DIFFUSEDIRECTUV:0},{DIFFUSEDIRECTUV:2}])
      assert.equal(defines(mesh,extra).WALL_FABRIC,false)
    mesh.metadata.cityEntry={share:.5}
    assert.equal(defines(mesh).WALL_FABRIC,true)
    assert.equal(defines(mesh).CITY_OPAQUE,false)
    for(const patch of [{daylight:null},{wallFabric:false},{cityShapes:{}}]){
      const original=mesh.metadata
      mesh.metadata={...original,...patch}
      assert.equal(defines(mesh).WALL_FABRIC,false)
      mesh.metadata=original
    }
  }
})
