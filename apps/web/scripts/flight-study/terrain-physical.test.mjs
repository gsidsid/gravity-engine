import assert from 'node:assert/strict'
import test from 'node:test'
import { runInThisContext } from 'node:vm'
import { installTerrain } from './terrain-webgl.mjs'

// Playwright serializes a single self-contained function. Exercise its exact
// readback comparison and diagnostic functions without a browser or any GPU.
const source=installTerrain.toString()
const start=source.indexOf('  function diff('),end=source.indexOf('  function preview(')
assert(start>=0&&end>start)
const {diff,contactDifferences}=runInThisContext('(function(width,height){'+
  source.slice(start,end)+';return {diff,contactDifferences}})(2,2)')
const frame=()=>[new Float32Array(16),new Uint8Array(16),new Uint8Array(16),new Uint8Array(16)]
const compare=(a,b,reflection=false)=>contactDifferences(a,b,frame(),2,2,reflection,diff(a,b).pixels)
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-12,actual+' vs '+expected)

test('strict raw changes survive physical decoding, including a roughness change below the shading floor',()=>{
  const a=frame(),b=frame()
  a[0][0]=.25
  b[0][0]=.250244140625
  a[1].set([128,128,0,0])
  b[1].set([128,128,1,0])
  a[2].set([127,19,220,1])
  b[2].set([128,19,220,2])
  a[3].set([1,253,230,1])
  b[3].set([2,254,231,9])
  assert.deepEqual(diff(a,b),{pixels:1,max:[.000244140625,1,1,8],changed:[1,1,1,1]})
  const {presence,first,material,meta,examples}=compare(a,b)
  assert.deepEqual(presence,{reference:1,candidate:1,appeared:0,disappeared:0})
  assert.equal(first.role,'emission')
  close(first.linearEmission.max,b[0][0]**2.2-a[0][0]**2.2)
  assert.equal(material.common,1)
  assert.equal(material.deferred,1)
  assert(material.normalDegrees.max>.0017&&material.normalDegrees.max<.0018)
  assert.deepEqual(material.normalDegrees.at,[0,1])
  close(material.albedo.max,1/255)
  close(material.storedRoughness.max,1/255)
  assert.equal(material.shadeRoughness.pixels,0)
  for(const m of [material.metal,material.sun,material.ao])close(m.max,1/255)
  assert.equal(meta.packedAlpha.max,8)
  assert.equal(meta.kindChanges,0)
  assert.equal(meta.frameChanges,1)
  assert.deepEqual(meta.transitions,{'1>9':1})
  assert.deepEqual(examples[0].candidate[1],[128,128,1,0])
  assert.throws(()=>contactDifferences(a,b,frame(),2,2,false,0),/disagree/)
})

test('octahedral carry and folded aliases do not imply a big normal error',()=>{
  const a=frame(),b=frame()
  a[3][3]=b[3][3]=a[3][7]=b[3][7]=1
  a[1].set([127,128,255,0, 0,0,0,0])
  b[1].set([128,128,0,0, 255,255,255,255])
  assert.deepEqual(diff(a,b),{pixels:2,max:[0,255,0,0],changed:[0,2,0,0]})
  const {material,examples}=compare(a,b)
  assert(material.normalDegrees.max>.0017&&material.normalDegrees.max<.0018)
  assert.equal(examples[1].normalDegrees,0)
  b[1].set([255,255,255,255])
  assert(compare(a,b).material.normalDegrees.max>179.99)
})

test('no normals against cleared pixels, no reflected emission and no inferred depth coverage',()=>{
  const a=frame(),b=frame()
  a[3][3]=1
  b[3][7]=5
  a[3][11]=1
  b[3][11]=5
  a[0][8]=.5
  b[0][8]=.75
  b[0][15]=1
  const {presence,material,meta,first,examples}=compare(a,b,true)
  assert.deepEqual(presence,{reference:2,candidate:3,appeared:2,disappeared:1})
  assert.equal(material.common,1)
  assert.equal(material.deferred,0)
  assert.equal(meta.kindChanges,3)
  assert.equal(meta.frameChanges,0)
  assert.equal(first.role,'reflectedColor')
  assert.equal(first.rgb.max,.25)
  assert.equal(first.alpha.max,1)
  assert.equal(first.linearEmission.pixels,0)
  assert.deepEqual(examples.map(e=>e.normalDegrees),[null,null,0,null])
  assert.equal(compare(a,b).first.linearEmission.pixels,1)
  b[0][11]=1
  assert.equal(compare(a,b).first.linearEmission.pixels,0)
})
