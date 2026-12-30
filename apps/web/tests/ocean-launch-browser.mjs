import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { Pipeline } from '../src/sandbox/light/pipeline.ts'
import { createOcean } from '../src/sandbox/ocean/index.ts'

export async function exercise({ scene, engine, canvas, device, FreeCamera, Vector3, read }, dry) {
  const camera = scene.activeCamera = new FreeCamera('lens', new Vector3(0, 72, -80), scene)
  camera.setTarget(Vector3.Zero())
  canvas.dataset.launch = 'preparing'
  const pipe = new Pipeline(scene, new TransformNode('hull', scene))
  const ocean = createOcean(scene)
  const sheet = scene.getMeshByName('Open water')
  const frame = { time: 0, power: 0, wind: [8, 0, 2], offset: [0, 0], clearance: 72,
    waves: [[1, 0, 1.4, 74, .3]], sun: Vector3.Up(), air_k: 290 }
  ocean.root.setEnabled(!dry)
  if (!dry) ocean.update(frame)
  const next = () => new Promise(done => setTimeout(done, 10))
  while (!pipe.ready() || !sheet.material.isReadyForSubMesh(sheet, sheet.subMeshes[0], false)) await next()

  let visits = 0
  sheet.onBeforeDrawObservable.add(() => { visits++ })
  const requests = [], late = [], release = Promise.withResolvers()
  const compile = device.createRenderPipelineAsync, sync = device.createRenderPipeline
  const compute = device.createComputePipeline
  const surface = desc => desc.fragment?.targets.length === 4 && desc.depthStencil?.format === 'depth32float'
  device.createRenderPipelineAsync = function(desc) {
    const pending = compile.call(this, desc)
    if (!surface(desc)) return pending
    requests.push(pending)
    return Promise.all([pending, release.promise]).then(([p]) => p)
  }
  device.createRenderPipeline = function(desc) {
    if (surface(desc) && !canvas.dataset.launch) late.push(desc.label)
    return sync.call(this, desc)
  }
  device.createComputePipeline = function(desc) {
    if (!canvas.dataset.launch) late.push(desc.label)
    return compute.call(this, desc)
  }
  async function draw() {
    engine.beginFrame()
    scene.render()
    engine.endFrame()
    await device.queue.onSubmittedWorkDone()
    return { visits, prepared: ocean.prepared, drawn: ocean.drawn, film: pipe.filmSubmissions }
  }
  try {
    const first = await draw(), blocked = await draw()
    release.resolve()
    await Promise.all(requests)
    await next()
    while (dry && !ocean.prepared) await next()
    const linked = await draw(), ready = await draw()
    delete canvas.dataset.launch
    ocean.root.setEnabled(true)
    ocean.update(frame)
    const coast = await draw()
    const meta = await read(pipe.targets.main.textures[3])
    let sea = 0
    for (let i = 3; i < meta.length; i += 4) if (meta[i] === 5 || meta[i] === 6) sea++
    return { first, blocked, linked, ready, coast, sea, requests: requests.length, late }
  } finally {
    release.resolve()
    delete device.createRenderPipelineAsync
    delete device.createRenderPipeline
    delete device.createComputePipeline
    ocean.dispose()
    pipe.dispose()
  }
}
