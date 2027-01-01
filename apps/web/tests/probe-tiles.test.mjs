import test from 'node:test'
import assert from 'node:assert/strict'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { Scene } from '@babylonjs/core/scene.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { Observable } from '@babylonjs/core/Misc/observable.js'
import { GroundBounds } from '../src/sandbox/land/bounds.ts'
import { cell, tileIndices, decode, midpointLoss, quads, corners } from '../src/sandbox/land/tile.ts'
import { fall } from '../src/sandbox/land/curve.ts'
import { cameraStride, probeGrid, probeStride, reflectedStride } from '../src/sandbox/illumination/probeGrid.ts'
import { faceMask, groundFaces } from '../src/sandbox/illumination/bounds.ts'
import { capture } from '../src/sandbox/illumination/probe.ts'
import { tiles } from '../src/sandbox/illumination/tiles.ts'

test('camera and cube cuts retain visible tile triangles, skirts and independent draw ranges', () => {
  const engine = new NullEngine()
  Object.defineProperty(engine, 'isNDCHalfZRange', { value: true })
  const scene = new Scene(engine)
  const eye = new Vector3(256, -18, 256)
  scene.metadata = { gravityRadianceOrigin: eye }
  const source = tileIndices()
  const n = (quads + 1) ** 2
  const bytes = new Uint8Array(12 + 36 * n)
  new DataView(bytes.buffer).setUint32(0, n, true)
  const { position, low, high } = decode(bytes, { level: 0, x: 0, z: 0 }, () => 0)
  const mesh = new Mesh('Ground 0:0:0', scene)
  mesh.isPickable = false
  mesh.material = new StandardMaterial('Mountain ecology', scene)
  const effect = {}
  mesh.material.getEffect = () => effect
  mesh.setVerticesData('position', position)
  mesh.geometry.setIndexBuffer(engine.createIndexBuffer(source), corners, source.length, false)
  const target = {
    renderList: [mesh],
    onBeforeBindObservable: new Observable(),
    onAfterRenderObservable: new Observable(),
    onAfterUnbindObservable: new Observable(),
    resetRefreshCounter() {},
  }
  let uploads = 0,
    released = 0,
    bound
  const used = new Set()
  engine.createIndexBuffer = (data) => ({ data, id: ++uploads })
  const release = engine._releaseBuffer.bind(engine)
  engine._releaseBuffer = buffer => {
    if (!used.has(buffer)) return release(buffer)
    released++
    return true
  }
  engine.bindBuffers = (_, index, shader) => {
    assert.equal(effect, shader)
    used.add(index)
    bound = index.data
  }
  const camera = new FreeCamera('ship', Vector3.Zero(), scene)
  const streamed = tiles(scene, camera)
  const dispose = capture(scene, target, () => true, { draw: () => true, restore() {} }, streamed)
  const triangle = (buffer, k) => (buffer[k] * corners + buffer[k + 1]) * corners + buffer[k + 2]

  function verify(reduce = true) {
    const sub = mesh.subMeshes[0]
    const original = mesh.geometry.getIndexBuffer()
    target.onBeforeBindObservable.notifyObservers(target)
    let submitted = 0
    for (let face = 0; face < 6; face++) {
      const list = target.getCustomRenderList(face, target.renderList, 1)
      bound = undefined
      if (list.length) mesh.onBeforeDrawObservable.notifyObservers(mesh)
      const actual = bound ?? source
      const seen = new Set()
      if (list.length) {
        submitted += sub.indexCount
        for (let k = sub.indexStart; k < sub.indexStart + sub.indexCount; k += 3)
          seen.add(triangle(actual, k))
        assert.equal(seen.size * 3, sub.indexCount)
      }
      for (let k = 0; k < source.length; k += 3) {
        if (seen.delete(triangle(source, k))) continue
        assert.ok(reduce && face !== 2 && face !== 3)
        // All three vertices of every rejected triangle must lie outside
        // the same side plane. Checking vertices independently misses edges.
        let left = true,
          right = true
        for (let j = k; j < k + 3; j++) {
          const x = position[3 * source[j]] + mesh.position.x - eye.x
          const z = position[3 * source[j] + 2] + mesh.position.z - eye.z
          const f = face === 0 ? x : face === 1 ? -x : face === 4 ? -z : z
          const side = face < 2 ? z : x
          left &&= f < side
          right &&= f < -side
        }
        assert.ok(left || right, 'visible triangle dropped')
      }
      assert.equal(seen.size, 0)
      target.onAfterRenderObservable.notifyObservers(face)
      assert.equal(sub.indexStart, 0)
      assert.equal(sub.indexCount, source.length)
      assert.equal(mesh.geometry.getIndexBuffer(), original)
    }
    target.onAfterUnbindObservable.notifyObservers(target)
    bound = undefined
    mesh.onBeforeDrawObservable.notifyObservers(mesh)
    assert.equal(bound, undefined)
    if (reduce) assert.ok(submitted < source.length * 4.25)
  }
  function cameraDraw(x, z, manager = scene.renderingManager, adaptive = false) {
    mesh.position.set(x, -70, z)
    mesh.computeWorldMatrix(true)
    const sub = mesh.subMeshes[0]
    const lens = Matrix.PerspectiveFovRH(0.77, 1.6, 0.2, 52000, true)
    scene.setTransformMatrix(Matrix.Identity(), lens)
    scene.onBeforeDrawPhaseObservable.notifyObservers(scene)
    // The temporal sample is chosen after visibility and before group zero.
    const sample = lens.clone()
    sample.addAtIndex(8, 0.9 / 899)
    sample.addAtIndex(9, -0.8 / 506)
    scene.setTransformMatrix(Matrix.Identity(), sample)
    scene.onBeforeRenderingGroupObservable.notifyObservers({ camera, renderingManager: manager }, 1)
    bound = undefined
    let actual
    engine.drawElementsType = (_, start, count) => {
      assert.equal(actual, undefined)
      actual = (bound ?? source).subarray(start, start + count)
    }
    mesh._draw(sub, 0)
    scene.onAfterDrawPhaseObservable.notifyObservers(scene)
    assert.equal(sub.indexStart, 0)
    assert.equal(sub.indexCount, source.length)
    if (adaptive) return actual
    // Each missing triangle lies outside one common side plane, even
    // after the vertex shader lowers its corners to match the planet.
    const mask = new Uint8Array(corners)
    for (let i = 0; i < corners; i++) {
      const point = Vector3.FromArray(position, 3 * i).add(mesh.position)
      point.y -= fall(Math.hypot(point.x, point.z))
      for (let f = 2; f < 6; f++) if (scene.frustumPlanes[f].dotCoordinate(point) < 0) mask[i] |= 1 << f
    }
    const seen = new Set()
    for (let i = 0; i < actual.length; i += 3) seen.add(triangle(actual, i))
    assert.equal(seen.size * 3, actual.length)
    for (let i = 0; i < source.length; i += 3)
      if (!seen.delete(triangle(source, i)))
        assert.ok(mask[source[i]] & mask[source[i + 1]] & mask[source[i + 2]])
    assert.equal(seen.size, 0)
    return actual.length
  }
  try {
    verify()
    for (const dx of [133.7, -152, 255.5, -256]) {
      mesh.position.set(dx, 0, -dx * 0.8)
      mesh.computeWorldMatrix(true)
      verify()
    }
    scene.getActiveMeshes().push(mesh)
    // No physical survey bounds means the mesh must stay intact, even
    // when the shared geometry happens to have plausible local extents.
    assert.equal(cameraDraw(200, -660), source.length)
    mesh.setBoundingInfo(new GroundBounds(mesh, { x: 0, z: 0, size: quads * cell }, low, high))
    assert.equal(cameraDraw(200, -660, {}), source.length)
    for (const [x, z] of [
      [200, -660],
      [-690, -650],
      [2050, -3700],
      [-9200, -14000],
    ]) {
      const count = cameraDraw(x, z)
      assert.ok(count > 0 && count < source.length)
    }
    assert.equal(cameraDraw(1800, -300), 0)
    assert.equal(uploads, 1)
    assert.equal(used.size, 1)
    const near = cameraDraw(-256, -720, undefined, true)
    const heights = new Float32Array(n)
    const loss = { heights, drawn: { heights }, two: 0, four: 0, eight: 0 }
    const aperture = { x: 0, y: 0, z: 0, w: 0 }
    mesh.metadata = { relief: loss }
    mesh.material.metadata = { aperture }
    const distant = () => cameraDraw(-256, -12000, undefined, true)
    assert.deepEqual(distant(), probeGrid(8))
    assert.deepEqual(cameraDraw(-256, -720, undefined, true), near)
    aperture.z = aperture.w = 16
    assert.deepEqual(distant(), source)
    aperture.z = aperture.w = 0
    loss.drawn.heights = heights.slice()
    assert.deepEqual(distant(), source)
    loss.drawn.heights = heights
    assert.deepEqual(distant(), probeGrid(8))
    mesh.metadata = null
    assert.equal(uploads, 1)
    mesh.position.setAll(0)
    mesh.computeWorldMatrix(true)
    scene.forceWireframe = true
    verify(false)
    scene.forceWireframe = false
    engine.onContextRestoredObservable.notifyObservers(engine)
    assert.equal(released, 0)
    verify()
    assert.equal(uploads, 2)
    assert.equal(used.size, 2)
    // An excavated tile uses CPU indices even if its count happens to match.
    mesh.setIndices(source)
    assert.equal(mesh.getIndices(), source)
    verify(false)
    assert.equal(cameraDraw(200, -660), source.length)
    scene.removeMesh(mesh)
    // The shared index buffer lives until the final tile stream is gone.
    assert.equal(released, 0)
    streamed.dispose()
    assert.equal(released, 1)
    mesh.dispose()
  } finally {
    dispose()
    streamed.dispose()
    scene.dispose()
    engine.dispose()
  }
})


test('reflected terrain keeps all six seams through relief, skirts and changing altitude', () => {
  // Compare with a separate side-plane rejection for each cubic camera.
  // Coordinates match Babylon right-handed probe order.
  const axes=[[1,0,0],[-1,0,0],[0,-1,0],[0,1,0],[0,0,-1],[0,0,1]]
  let seed=935
  const sample=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/2**32
  let count=0
  for(let trial=0;trial<2400;trial++){
    const size=128*2**(trial%10)
    const x=(sample()-.5)*6*size,z=(sample()-.5)*6*size
    const high=(sample()-.55)*3*size
    const low=high-40-4.5*size/quads-sample()*size-fall(Math.hypot(Math.abs(x)+size,Math.abs(z)+size))
    const bits=groundFaces(x,low,z,x+size,high,z+size)
    for(let i=0;i<6;i++)if(!(bits&(1<<i))){
      const dir=axes[i]
      const corners=[]
      for(const u of [x,x+size])for(const v of [low,high])for(const w of [z,z+size])corners.push([u,v,w])
      assert.ok(corners.every(c=>c.reduce((s,v,j)=>s+dir[j]*v,0)<0) ||
        axes.some(side=>side.some((k,j)=>k&&!dir[j]) &&
        corners.every(c=>c.reduce((s,v,j)=>s+(dir[j]-side[j])*v,0)<0)))
    }
    for(let i=0;i<6;i++)if(bits&(1<<i))count++
  }
  assert.ok(count<2400*3.5, 'the ground should not visit every face')
  assert.equal(groundFaces(1,1,1,1,1,1)&(1|8|32),1|8|32)
  assert.equal(groundFaces(-1,-1,-1,-1,-1,-1)&(2|4|16),2|4|16)
  assert.equal(groundFaces(-1,-1,-1,1,1,1),63)
})

test('a tile reuses the conservative curved floor after a rebase and honors the active pair',()=>{
  const engine=new NullEngine(),scene=new Scene(engine),mesh=new Mesh('Ground 0:0:0',scene)
  try{
    mesh.setBoundingInfo(new GroundBounds(mesh,{x:0,z:0,size:512},-36,2))
    for(const [x,y,z,mask] of [[3000,0,0,1],[-3000,0,0,2],[0,-3000,0,4],[0,3000,0,8],[0,0,-3000,16],[0,0,3000,32]]){
      mesh.position.set(x,y,z)
      mesh.computeWorldMatrix(true)
      assert.equal(faceMask(mesh,0,0,0,63),mask)
      assert.equal(faceMask(mesh,0,0,0,63^mask),0)
    }
    mesh.alwaysSelectAsActiveMesh=true
    assert.equal(faceMask(mesh,0,0,0,63),63)
  }finally{scene.dispose();engine.dispose()}
})


test('reflection grids cover each patch once, with the original rim and every skirt triangle',()=>{
  for(const step of [2,4,8]){
    const grid=probeGrid(step)
    const full=tileIndices()
    const skirt=quads*4*6
    assert.deepEqual(grid.slice(-skirt),full.slice(-skirt))
    assert.ok(grid.length < full.length/2)
    const edges=new Set()
    let area=0
    const row=quads+1
    for(let k=0;k<grid.length-skirt;k+=3){
      const a=grid[k],b=grid[k+1],c=grid[k+2]
      const determinant=(b%row-a%row)*(Math.floor(c/row)-Math.floor(a/row))-
        (c%row-a%row)*(Math.floor(b/row)-Math.floor(a/row))
      assert.ok(determinant>0 && Math.max(a,b,c)<row*row)
      area+=determinant
      for(const [u,v] of [[a,b],[b,c],[c,a]]){
        if(!edges.delete(v*corners+u)){
          assert.ok(!edges.has(u*corners+v))
          edges.add(u*corners+v)
        }
      }
    }
    assert.equal(area,quads*quads*2)
    for(let k=full.length-skirt;k<full.length;k+=6)assert.ok(edges.delete(full[k]*corners+full[k+2]))
    assert.equal(edges.size,0)
  }
})

test('the reflection lens only thins subpixel grids and retains nearby broken relief',()=>{
  assert.equal(probeStride(128,512,0,48),1)
  assert.equal(probeStride(128,512,700,48),1)
  assert.equal(probeStride(128,512,800,48),2)
  assert.equal(probeStride(128,512,800,300),1)
  assert.equal(probeStride(128,512,1600,48),4)
  assert.equal(probeStride(256,512,1600,48),2)
  assert.equal(probeStride(0,512,5000,48),1)
})

test('a snow sheet selects faces once per capture and restores the camera even on disposal', () => {
  const engine = new NullEngine(), scene = new Scene(engine)
  const origin = Vector3.Zero()
  scene.metadata = { gravityRadianceOrigin: origin }
  let first = 0, selected = 0, restored = 0
  const mesh = new Mesh('Banks and drifts of snow', scene)
  mesh.metadata = { snowReflection: {
    reflect(p, pixels) {
      assert.equal(p, origin)
      assert.equal(pixels, 128)
      assert.equal(first, 0)
      first = 3
      ++selected
      return 4
    },
    endReflection() { ++restored; first = 0 },
  } }
  const target = {
    renderList: [mesh], getSize: () => ({ width: 128 }),
    onBeforeBindObservable: new Observable(),
    onAfterRenderObservable: new Observable(),
    onAfterUnbindObservable: new Observable(),
    resetRefreshCounter() {},
  }
  const stop = capture(scene, target, () => true, { draw: () => true, restore() {} })
  target.onBeforeBindObservable.notifyObservers(target)
  for (let face = 0; face < 6; ++face) {
    const draw = target.getCustomRenderList(face, target.renderList, 1)
    assert.equal(draw.length, face === 2 ? 1 : 0)
    assert.equal(first, 3)
    target.onAfterRenderObservable.notifyObservers(face)
  }
  target.onAfterUnbindObservable.notifyObservers(target)
  assert.deepEqual([first, selected, restored], [0, 1, 1])
  target.onBeforeBindObservable.notifyObservers(target)
  target.getCustomRenderList(0, target.renderList, 1)
  stop()
  assert.deepEqual([first, selected, restored], [0, 2, 2])
  scene.dispose()
  engine.dispose()
})

test('probe simplification follows measured bends while preserving narrow peaks and the normal fallback', () => {
  const n=quads+1
  const plane=Float32Array.from({length:n*n},(_,i)=>(i%n)*4+Math.floor(i/n)*7)
  const bend=fall(1)
  const bounds=heights=>{
    const two=midpointLoss(heights)
    const four=two+midpointLoss(heights,2)
    return {two,four,eight:four+midpointLoss(heights,4)}
  }
  const flat=bounds(plane)
  assert.deepEqual(flat,{two:0,four:0,eight:0})
  assert.equal(reflectedStride(128,512,700,740,undefined,bend),1)
  assert.equal(reflectedStride(128,512,700,740,flat,bend),2)
  assert.equal(reflectedStride(128,512,1100,740,flat,bend),4)
  assert.equal(reflectedStride(128,512,2200,740,flat,bend),8)
  assert.equal(reflectedStride(128,512,20,740,flat,bend),1)
  for (const j of [0,1,5,22,63,64])for (const i of [0,1,17,40,63,64]) {
    if(!(i%2||j%2))continue
    const rough=plane.slice()
    rough[j*n+i]+=28
    const measured=bounds(rough)
    assert.equal(measured.two,28)
    assert.equal(reflectedStride(128,512,2200,740,measured,bend),1)
  }
})

test('midpoint losses bound each coarser triangle plane, including negative terrain and the last row',()=>{
  const n=quads+1
  const h=Float32Array.from({length:n*n},(_,i)=>Math.sin(i*.71)*11+Math.sin(i*.006)*370-55)
  let error=0
  for(const step of [2,4,8]) {
    error+=midpointLoss(h,step/2)
    for(let z=0;z<=quads;z++)for(let x=0;x<=quads;x++){
      const a=Math.min(quads-step,x-x%step),b=Math.min(quads-step,z-z%step)
      const u=(x-a)/step,v=(z-b)/step,k=b*n+a
      const actual=u+v<=1?h[k]*(1-u-v)+h[k+step]*u+h[k+n*step]*v:
        h[k+step+n*step]*(u+v-1)+h[k+step]*(1-v)+h[k+n*step]*(1-u)
      assert.ok(Math.abs(actual-h[z*n+x])<=error+1e-6)
    }
  }
})
test('camera relief follows the projection, holds through small oscillations and respects curvature', () => {
  const smooth = { two: .01, four: .03, eight: .08 }
  const at = (scale, previous = 1, measured = smooth, bend = 0) =>
    cameraStride(8, scale, scale, measured, bend, previous)
  assert.equal(at(.2), 8)
  assert.equal(at(.31), 4)
  assert.equal(at(.31, 8), 8)
  assert.equal(at(.39, 8), 4)
  assert.equal(at(.72), 2)
  assert.equal(at(1.7, 8), 1)
  assert.equal(at(.2, 1, { ...smooth, eight: 7 }), 4)
  assert.equal(at(.2, 1, { two: 3, four: 4, eight: 7 }), 1)
  assert.equal(at(.2, 1, smooth, .01), 2)
  assert.equal(at(0), 1)
  assert.equal(at(Infinity), 1)
})
