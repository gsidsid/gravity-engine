import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { terminal } from './terminal-fixture.mjs'

// Check direct effect writes against Babylon's ordinary mesh transfer.
function program(){
  const state={writes:0}
  state.context={
    setMatrix(name,value){
      assert.equal(name,'world')
      state.writes++
      const m=value.m
      state.bits=new Uint32Array(m.buffer,m.byteOffset,16).slice()
    },
    setFloat(name,value){
      assert.equal(name,'visibility')
      state.visibility=value
    },
  }
  return state
}

function fixture(t){
  const {engine,scene,camera,wall}=terminal(t,{inspection:true})
  const facades=Array.from({length:5},wall)
  const meshes=facades.map(f=>f.mesh)
  const pair=()=>({stock:program(),trial:program()})
  const transfer=(p,world,mesh)=>{
    mesh.getMeshUniformBuffer().bindToEffect(p.context,'Mesh')
    mesh.transferToEffect(world)
  }
  function draw(p,world,mesh=meshes[0]){
    const before=new Uint32Array(world.m.buffer,world.m.byteOffset,16).slice()
    const flag=world.updateFlag
    transfer(p.stock,world,mesh)
    const facade=facades[meshes.indexOf(mesh)]
    assert.ok(facade.check(mesh.hasThinInstances))
    const uniforms=facade.bind(world)
    const [bound]=uniforms.get('world')
    p.trial.context.setMatrix('world',bound)
    p.trial.context.setFloat('visibility',...uniforms.get('portShare'))
    assert.deepEqual(p.stock.bits,before)
    assert.deepEqual(p.trial.bits,p.stock.bits)
    assert.equal(p.trial.visibility,Math.min(mesh.metadata?.cityEntry?.share??1,mesh.visibility))
    assert.equal(p.stock.visibility,mesh.visibility)
    assert.equal(world.updateFlag,flag)
    assert.deepEqual(new Uint32Array(world.m.buffer,world.m.byteOffset,16),before)
    return bound
  }
  return {scene,camera,engine,meshes,draw,pair}
}

test('two moving charts and interleaved programs bind each mesh with the current world and visibility',t=>{
  const {scene,camera,meshes,draw,pair}=fixture(t)
  const programs=Array.from({length:12},pair),seen=new Set()
  for(let frame=0;frame<12;frame++){
    scene.incrementRenderId()
    camera.position.x+=13
    camera.fov=.4+.1*(frame%6)
    for(let i=0;i<300;i++){
      const world=Matrix.Translation(frame*7.25,24-i%2,-1900+frame*.03125)
      const mesh=meshes[i%meshes.length]
      mesh.visibility=i%17?1:.5
      mesh.metadata={cityEntry:{share:i/300},daylight:{sun:frame}}
      const value=draw(programs[i%12],world,mesh)
      assert.equal(value,world)
      seen.add(value)
    }
  }
  assert.equal(seen.size,3600)
  for(const {stock,trial} of programs){
    assert.equal(stock.writes,300)
    assert.equal(trial.writes,stock.writes)
  }
})

test('signed zero, one-bit changes, third-transform interleaving and returning to an earlier view preserve all 16 words',t=>{
  const {pair,draw}=fixture(t)
  const p=pair()
  for(let i=0;i<16;i++){
    const base=Matrix.Identity()
    for(const bits of [0,0x80000000,0x3f800000,0x3f800001,0,0x80000000]){
      const words=new Uint32Array(base.m.buffer,base.m.byteOffset,16)
      words[i]=bits
      base.markAsUpdated()
      draw(p,base)
    }
  }
  assert.equal(p.trial.writes,p.stock.writes)
})

test('ordinary draws, a relink and in-place movement cannot leave a stale world or suppress visibility',t=>{
  const {pair,draw,scene,meshes}=fixture(t)
  const p=pair(),world=Matrix.Translation(4,8,9)
  draw(p,world)
  world.setTranslationFromFloats(9,12,16)
  draw(p,world)
  const copy=Matrix.FromArray(world.m)
  meshes[0].visibility=.375
  draw(p,copy)
  assert.equal(p.trial.writes,3)
  scene.metadata={portCapture:true}
  const reflection=Matrix.Translation(-2,0,0)
  assert.equal(draw(p,reflection),reflection)
  scene.metadata.portCapture=false
  draw(p,copy)
  assert.equal(p.trial.writes,5)
  const relinked=pair()
  draw(relinked,copy)
  assert.equal(relinked.trial.writes,1)
})

test('custom transfer, non-instanced, secondary and multi-camera passes keep the supplied Matrix',t=>{
  const {pair,draw,engine,camera,scene,meshes}=fixture(t)
  const p=pair(),world=Matrix.Translation(3,1,-7)
  const fallback=()=>assert.equal(draw(p,world),world)
  const pass=engine.createRenderPassId('survey')
  engine.currentRenderPassId=pass
  fallback()
  engine.currentRenderPassId=camera.renderPassId
  engine.releaseRenderPassId(pass)
  scene.activeCameras=[camera]
  fallback()
  scene.activeCameras=null
  const mesh=meshes[0]
  mesh.transferToEffect=Mesh.prototype.transferToEffect.bind(mesh)
  fallback()
  delete mesh.transferToEffect
  assert.equal(draw(p,world),world)
  mesh.thinInstanceSetBuffer('matrix',null)
  fallback()
})
