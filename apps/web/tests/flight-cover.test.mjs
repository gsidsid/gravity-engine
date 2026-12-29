import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { coverMaterial, coverPipeline, coverSamples, coverTemporal } from '../scripts/flight-cover.mjs'
import { compareDepth, depthFault } from '../scripts/flight-depth.mjs'

test('the cover probe observes the existing front tap and issues just one resolve dispatch', () => {
  const actual = name => readFileSync(new URL('../src/sandbox/light/'+name+'.ts', import.meta.url), 'utf8')
  const passes = actual('passes')
  const marked = coverMaterial(passes)
  assert(!passes.includes('auditSurface'))
  assert.equal(marked.split('out vec4 auditSurface').length, 2)
  assert(marked.indexOf('auditSurface.a=sky') < marked.indexOf('if(veil>.5){P=there;sky=true;}'))
  assert(marked.includes('outColor=vec4(clamp(result,vec3(0.),vec3(64.)),tag)'))
  assert.equal(marked.split('imageStore(surfaceImage,id,audit)').length, 2)
  const compute = actual('temporal')
  const instrumented = coverTemporal(compute)
  assert.equal(instrumented.split('binding: 11').length, 2)
  assert.equal(instrumented.split('pass.dispatchWorkgroups(').length, 2)
  assert(!compute.includes('auditSurface'))
  const pipeline = actual('pipeline')
  const paired = coverPipeline(pipeline)
  assert.equal(paired.split('this.draw()').length, pipeline.split('this.draw()').length)
  assert(!pipeline.includes('auditSurface'))
  assert(paired.includes('frame: this.count'))
  assert(paired.includes('t.audit.dispose()'))
  assert.throws(() => coverPipeline(paired))
  assert.throws(() => coverMaterial(passes.replace('bool distant=sky;', '')))
})

test('cloud cover hides only positive land, never the craft or a nearer surface', () => {
  assert.deepEqual(coverSamples([-8,0,0,522],[-8,0,125,522]),{occluded:1,exposed:1})
  for (const sample of [-1,NaN,Infinity,undefined]) assert.throws(()=>coverSamples([0],[sample]))
  assert.throws(()=>coverSamples([15],[14]))
  assert.throws(()=>coverSamples([-1],[0]))
  assert.throws(()=>coverSamples([0],[]))
})

test('a passing cloud still flags the displayed frame, a real missing tree flags both', () => {
  const size = 32
  const frame = {
    active:true, chart:'coast', depthEye:[0,0,0],
    view:[1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1],
    projection:[1,0,0,0, 0,1,0,0, 0,0,-1,-1, 0,0,-1,0],
  }
  const tap = (z,kind) => ({
    frame, gray:new Uint8Array(size*size).fill(60),
    depth:new Float32Array(size*size).fill(z),
    material:new Uint8Array(size*size).fill(kind),
  })
  const a=tap(121,3), cloud=tap(0,0), land=tap(200,1)
  const visible=compareDepth(a,cloud,size,size)
  const covered=compareDepth(a,a,size,size)
  const missing=compareDepth(a,land,size,size)
  assert.equal(depthFault(visible),'geometry discrepancy')
  assert.equal(depthFault(covered),undefined)
  assert.equal(depthFault(missing),'geometry discrepancy')
  assert(missing.forward.missing>0)
  assert.equal(missing.forward.missingByKind[3],missing.forward.missing)
  assert.equal(missing.forward.missingByKind[1],0)
  delete a.material
  assert(!('missingByKind' in compareDepth(a,cloud,size,size).forward))
})
