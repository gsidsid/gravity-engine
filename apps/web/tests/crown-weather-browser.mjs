import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Pipeline } from '../src/sandbox/light/pipeline.ts'
import { emptyCanopy } from '../src/sandbox/genesis/crownMaterial.ts'
import { canopyTriangle } from '../src/sandbox/renderer/shore.ts'
import { canopyOf } from '../src/sandbox/light/canopy.ts'

export async function exercise({ scene, engine, canvas, device, FreeCamera, Vector3, RawTexture }) {
  const camera = scene.activeCamera = new FreeCamera('lens', new Vector3(0,2,-8), scene)
  camera.setTarget(Vector3.Zero())
  canvas.dataset.launch = 'preparing'
  const root = new TransformNode('survey',scene)
  const pipe = new Pipeline(scene, new TransformNode('ship',scene))
  const cover = RawTexture.CreateRGBATexture(new Uint8Array(4),1,1,scene)
  const mesh = new Mesh('Canopy',scene)
  mesh.alwaysSelectAsActiveMesh = true
  canopyTriangle(mesh)
  const material = mesh.material = emptyCanopy(root,['#define WOODLAND'],cover)
  const weather = canopyOf(scene)
  weather.bind(material)
  material.prepare([mesh])
  const next = () => new Promise(done => setTimeout(done,10))
  while (!pipe.ready() || !material.isReadyForSubMesh(mesh,mesh.subMeshes[0],false)) await next()
  let active
  mesh.onBeforeDrawObservable.add(() => { active = mesh.subMeshes[0].effect })
  const late = []
  const create = device.createRenderPipeline
  device.createRenderPipeline = function(desc) {
    if (desc.fragment?.targets.length === 4 && !canvas.dataset.launch) late.push(desc.label)
    return create.call(this,desc)
  }
  async function draw(x=0,y=0) {
    weather.laden.x = x
    weather.laden.y = y
    weather.bind(material)
    active = undefined
    engine.beginFrame()
    pipe.render()
    engine.endFrame()
    await device.queue.onSubmittedWorkDone()
    if (active) return {
      id: active.uniqueId, clear: active.defines.includes('CLEAR_CROWNS'), refs: active._refCount,
      samplers: active.getSamplers().slice().sort(),
    }
  }
  try {
    let ready
    for (let attempt=0; attempt<90 && !ready?.clear; attempt++) {
      ready = await draw()
      await next()
    }
    if (!ready?.clear) throw Error('No clear program ' + JSON.stringify(ready))
    delete canvas.dataset.launch
    const changes = []
    for (let i=0; i<3; i++) {
      for (const [snow,hoar] of [[0,0],[1,0],[0,0],[0,1]]) {
        const result = await draw(snow,hoar)
        if (!result) throw Error('Lost canopy on switch')
        changes.push(result)
      }
    }
    return {changes,late}
  } finally {
    device.createRenderPipeline = create
    mesh.dispose()
    root.dispose()
    cover.dispose()
    pipe.dispose()
  }
}
