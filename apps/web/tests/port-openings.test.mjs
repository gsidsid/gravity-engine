import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import test from 'node:test'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera.js'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Scene } from '@babylonjs/core/scene.js'

const hooks = registerHooks({
  resolve(name, context, next) {
    if (context.parentURL?.includes('/src/sandbox/')) {
      if (name.startsWith('@babylonjs/core/') && !name.endsWith('.js')) name += '.js'
      if (name.endsWith('.json')) return { ...next(name, context), importAttributes: { type: 'json' } }
      if (/^\.\.?\//.test(name) && !/[.](ts|json|js)$/.test(name)) name += '.ts'
    }
    return next(name, context)
  },
})
const { tile } = await import('../src/sandbox/port/kit.ts')
const { Fronts } = await import('../src/sandbox/port/fronts.ts')
const { measuredFace, fittings } = await import('../src/sandbox/port/fenestration.ts')
const { dot, sub } = await import('../src/sandbox/vessel/geometry.ts')
hooks.deregister()

test('wall runs and projecting fittings emerge continuously at their own approach distances',()=>{
  const face={ id:tile.glazing, width:24,height:12 }
  function parts(distance){
    const result={}
    fittings(face,distance,(kind,x,y,z,w,h,d)=>{result[kind]??={x,y,z,w,h,d}})
    return result
  }
  const full=parts(0)
  assert.deepEqual(parts(40),full)
  for(const [part,limit,band] of [['jamb',155,46],['ledge',155,46],['anchor',61,19],['rib',61,19]]){
    let last=full[part].d
    for(let d=limit-band;d<=limit;d++){
      const view=parts(d)[part]
      if(view){
        assert.equal(view.x,full[part].x)
        assert.equal(view.y,full[part].y)
        if(part==='jamb')assert.equal(view.h,12)
        if(part==='ledge')assert.equal(view.w,24.012)
      }
      const depth=view?.d??0
      assert.ok(depth<=last&&last-depth<.08*full[part].d)
      last=depth
    }
    assert.equal(last,0)
  }
})

// Independent exhaustive selection. Compare actual instance matrices so
// changing the order of equal-distance faces also trips the test.
function reference(eye, faces) {
  const selected = []
  for (const face of faces) {
    const v = sub(eye, face.center), normal = dot(v, face.normal)
    const beyond = (axis, size) => Math.max(0, Math.abs(dot(v, axis)) - size / 2)
    const distance = Math.hypot(beyond(face.side, face.width), beyond(face.up, face.height), normal)
    if (normal >= -4 && distance < 155) selected.push({ face, distance })
  }
  let count = 0
  const result = new Map()
  for (const { face, distance } of selected.sort((a, b) => a.distance - b.distance)) {
    if (count === 3900) break
    fittings(face, distance, (kind, x, y, z, w, h, d) => {
      if (count === 3900) return
      count++
      if (!result.has(kind)) result.set(kind, [])
      const { side, up, normal, center } = face
      const at = center.map((v, i) => v + side[i]*x + up[i]*y + normal[i]*z)
      result.get(kind).push(...side.map(v => w*v), 0, ...up.map(v => h*v), 0, ...normal.map(v => d*v), 0, ...at, 1)
    })
  }
  return { result, count }
}

test('installed fittings match the full opening survey through turns, ties and skewed or collapsed supports', t => {
  const engine = new NullEngine(), scene = new Scene(engine)
  t.after(() => { scene.dispose(); engine.dispose() })
  const root = new TransformNode('terminal', scene), fronts = new Fronts(), faces = []
  const camera = scene.activeCamera = new FreeCamera('pilot', Vector3.Zero(), scene)
  const pane = { id: tile.glazing, at: 0, normal: [0,0,1], p: [[-8,6,0],[8,6,0],[8,-6,0],[-8,-6,0]] }
  const row = (x, z, tilt = 0, rise = 1) => {
    const matrix = new Float32Array([1,0,0,0, tilt,rise,0,0, 0,0,1,0, x,0,z,1])
    fronts.collect([pane], matrix)
    faces.push(measuredFace(pane, matrix))
  }
  for (let i = 0; i < 150; i++) row(i / 25, 0)
  for (let i = 0; i < 70; i++) row(3600 + i * 20, -1000, 1, .003)
  row(9200, 0, 1, 0)
  const update = fronts.build(root, new StandardMaterial('walls', scene))
  function visit(x, y, z, yaw = 0) {
    root.position.set(-x, -y, -z)
    root.rotation.y = yaw
    const world = root.computeWorldMatrix(true)
    camera.position.copyFrom(Vector3.TransformCoordinates(new Vector3(x,y,z), world))
    camera.getViewMatrix(true)
    update()
    const local = Vector3.TransformCoordinates(camera.globalPosition, Matrix.Invert(world))
    const { result, count } = reference(local.asArray(), faces)
    const visible = root.getChildMeshes().filter(m => m.isVisible)
    assert.equal(visible.length, result.size)
    for (const mesh of visible) {
      const key = mesh.name.split(' • ')[1]
      const rows = mesh._thinInstanceDataStorage.matrixData.subarray(0, mesh.thinInstanceCount * 16)
      assert.deepEqual(rows, Float32Array.from(result.get(key)), key)
    }
    return count
  }
  assert.equal(visit(0, 0, 7), 3900)
  assert.equal(visit(0, 0, 156), 0)
  assert(visit(0, 0, 154, .73) > 0)
  assert.equal(visit(0, 0, -5), 0)
  assert(visit(4100, 1800, -963, -1.2) > 0)
  assert(visit(9200, 6200, 12, .4) > 0)
  assert.equal(visit(0, 0, 7), 3900)
})
