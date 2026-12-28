import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import { installCityGeometry } from './city-geometry-page.mjs'
import { inspectCity } from './city-geometry-report.mjs'

function setup(search='') {
  const window = {location:{search}}
  runInNewContext('(' + installCityGeometry + ')()', { window })
  const matrix = [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]
  const main = {}, calls = []
  const engine = {
    currentRenderPassId: 3, _currentRenderTarget: main, _depthCullingState: { cull: true, cullFace: 1029, frontFace: 2305 },
    _currentEffect: { _vertexSourceCode: '#define BEND 1.e-7\nworldPos.y-=fall(worldPos.xyz);' },
    drawElementsType(...args) { calls.push(args) }, drawArraysType() {},
  }
  class Mesh {
    name = 'Urban • street wall 9/0/2 • launch facilities'
    metadata = { city: true, streetWall: true, streetInstances: true }
    worldMatrixFromCache = { m: matrix }
    hasThinInstances = true
    _thinInstanceDataStorage = { matrixData: new Float32Array(matrix.concat(matrix)) }
    _draw() { engine.drawElementsType(0,0,6,2) }
    getClassName() { return 'Mesh' }
    getIndices() { return [0,1,2, 0,2,1] }
    isVerticesDataPresent() { return false }
    getVerticesData(kind) { if (kind === 'position') return [0,0,0, .02,0,0, 0,.02,0] }
  }
  const mesh = new Mesh()
  mesh._thinInstanceDataStorage.matrixData[28] = 2
  let begin
  const scene = { getEngine: () => engine, getTransformMatrix: () => ({ m: matrix }), activeCamera: { renderPassId: 3 },
    meshes: [mesh], onBeforeRenderObservable: { add: fn => { begin = fn } } }
  const f = { scene, lumen: { targets: { main } }, canvas: { width: 200, height: 100 } }
  const take = frame => window.__cityGeometry.take(frame, f)
  assert.equal(take(null), null)
  return { take, mesh, engine, begin, calls, f }
}

test('truth capture restores actual rejected draws, demands all samples and fails on omissions', () => {
  const { take,mesh,begin,f } = setup('?flight=dustport&cityTruth=1')
  const planes = f.scene.frustumPlanes = []
  mesh.isInFrustum = () => false
  begin()
  assert.equal(mesh.isInFrustum([]),false)
  assert.equal(mesh.isInFrustum(planes),true)
  mesh._draw()
  const cityGeometry = take({})
  assert.equal(cityGeometry.truth.tested,1)
  const q = { calls:1,asked:1,empty:1,triangles:4,rejected:4 }
  const draw = { passes:{main:q},meshes:{[cityGeometry.truth.reject[0].key]:q} }
  const log = { done:true, frames:[{index:0,range:30,requested:{shot:true},draw,cityGeometry}] }
  assert.equal(inspectCity(log)[0].actualTriangles,4)
  q.empty = 0
  assert.throws(() => inspectCity(log),/Unconfirmed reject/)
  begin()
  assert.equal(mesh.isInFrustum(planes),true)
  f.scene.getEngine().drawElementsType(0,0,3,1)
  assert.equal(take({}).truth.missing[0],mesh.name)
})

test('proxy screen requires foreground coverage of the entire rear drawing and never suppresses a draw', () => {
  const {take,mesh,engine,begin,calls,f} = setup('?flight=dustport&cityProxy=1')
  f.scene.getTransformMatrix = () => ({ m:[1,0,0,0, 0,1,0,0, 0,0,1,-1, 0,0,0,0] })
  const m = mesh._thinInstanceDataStorage.matrixData
  m[14]=-40
  m[30]=-200
  m[28]=0
  const p = [-10,-10,0,10,-10,0,10,10,0,-10,10,0]
  mesh.getVerticesData = k => k==='position'?p:k==='uv'?new Float32Array(8):null
  mesh.getIndices = () => [0,1,2, 0,2,3]
  mesh.material={}
  mesh.subMeshes=[{materialDefines:{CITY_OPAQUE:true,LUMEN:true}}]
  engine._depthCullingState.depthMask=true
  engine._currentEffect._fragmentSourceCode='void main(){}'
  const read=()=>{begin();mesh._draw();return take({}).proxy.groups.wall2}
  const enclosed=read()
  assert.equal(enclosed.hidden,2)
  assert.equal(enclosed.top8,2)
  assert.equal(enclosed.pages16,0)
  m[28]=45
  assert.equal(read().hidden,0)
  m[28]=0
  engine._currentEffect={ ...engine._currentEffect,_fragmentSourceCode:'void main(){discard;}' }
  assert.equal(read().hidden,0)
  assert.equal(calls.length,3)
})

test('all draw arguments preserved, with side passes excluded and weights per actual placement', () => {
  const { take, mesh, engine, begin, calls } = setup()
  begin()
  mesh._draw()
  engine._currentRenderTarget = {}
  mesh._draw()
  const { groups, indices } = take({})
  assert.deepEqual(calls, [[0,0,6,2],[0,0,6,2]])
  assert.equal(indices, 12)
  assert.equal(groups.wall2.measured, 12)
  assert.equal(groups.wall2.outside, 6)
  assert.equal(groups.wall2.culled, 3)
  assert.equal(groups.wall2.small, 3)
})

test('a subsequent lens replaces the count and private VAO streams provide totals only', () => {
  const { take, mesh, begin, f } = setup()
  begin()
  mesh._draw()
  begin()
  f.canvas.width = 1200
  mesh._draw()
  assert.equal(take({}).groups.wall2.large, 3)
  begin()
  mesh._hasDrawObservers = () => true
  mesh._draw()
  const frame = take({})
  assert.equal(frame.indices, 12)
  assert.equal(frame.groups.wall2.measured, 0)
})

test('a shared reject needs all copies to agree and preserves the visible winding', () => {
  const { take, mesh, begin, f } = setup()
  const scene = f.scene
  scene.getTransformMatrix = () => ({ m: [1,0,0,0, 0,1,0,0, 0,0,1,-1, 0,0,0,0] })
  Object.assign(scene.activeCamera, { mode: 0, globalPosition: { x: 0, z: 0 } })
  const read = mesh.getVerticesData.bind(mesh)
  mesh.getVerticesData = k => k === 'uv' ? new Float32Array(6) : read(k)
  const m = mesh._thinInstanceDataStorage.matrixData
  m[14] = m[30] = -5
  begin()
  mesh._draw()
  const group = take({}).groups.wall2
  assert.equal(group.sharedCull, 6)
  assert.equal(group.checked, 2)
  assert.equal(group.violations, 0)
  m[30] = 5
  begin()
  mesh._draw()
  assert.equal(take({}).groups.wall2.sharedCull, 0)
})

test('whole batch rejection needs every transformed box and every query, including on a returning view', () => {
  const { take, mesh, begin } = setup()
  const read = mesh.getVerticesData.bind(mesh)
  mesh.getVerticesData = k => k === 'uv' ? new Float32Array(6) : read(k)
  const m = mesh._thinInstanceDataStorage.matrixData
  m[12] = -10
  begin()
  mesh._draw()
  const partial = take({})
  assert.equal(partial.groups.wall2.placementCull, 6)
  assert.equal(partial.reject.length, 0)
  m[28] = 10
  begin()
  mesh._draw()
  const cityGeometry = take({})
  assert.equal(cityGeometry.groups.wall2.batchCull, 12)
  const q = { calls: 1, asked: 1, empty: 1, triangles: 4, rejected: 4 }
  const draw = { passes: { main: q }, meshes: { [cityGeometry.reject[0].key]: q } }
  const log = { done:true, frames:[{ index:0, range:3, requested:{ shot:true }, draw, cityGeometry }] }
  assert.equal(inspectCity(log)[0].offscreenBatches, 4)
  q.empty = 0
  assert.throws(() => inspectCity(log), /Unconfirmed reject/)
  m[12] = 0
  begin()
  mesh._draw()
  assert.equal(take({}).reject.length, 0)
})
