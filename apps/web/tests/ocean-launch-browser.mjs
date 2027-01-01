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

  let visits = 0, active
  sheet.onBeforeDrawObservable.add(() => {
    visits++
    active = sheet.subMeshes[0].effect
  })
  const requests = [], late = [], release = Promise.withResolvers()
  const layouts = []
  const compile = device.createRenderPipelineAsync, sync = device.createRenderPipeline
  const compute = device.createComputePipeline
  const surface = desc => desc.fragment?.targets.length === 4 && desc.depthStencil?.format === 'depth32float'
  device.createRenderPipelineAsync = function(desc) {
    const pending = compile.call(this, desc)
    if (!surface(desc)) return pending
    requests.push(pending)
    layouts.push([desc.depthStencil.depthBias ?? 0, ...desc.fragment.targets.map(t => t.writeMask ?? 15)])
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
    pipe.render()
    engine.endFrame()
    await device.queue.onSubmittedWorkDone()
    return { visits, prepared: ocean.prepared, drawn: ocean.drawn, film: pipe.filmSubmissions }
  }
  try {
    const first = await draw(), blocked = await draw()
    // A new WGSL module may not be ready until a later task. Keep the
    // same launch panel up while its pipeline requests reach the driver.
    for (let i = 0; i < 50 && requests.length < 6; i++) { await next(); await draw() }
    if (requests.length < 6) throw Error('Missing water layouts ' + JSON.stringify(layouts))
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
    const changes = []
    let firstIce = 0
    function inspect() {
      if (!active) throw Error('Water omitted on a visible material change')
      const variant = active.defines.includes('OPEN_WATER') ? 'open' : active.defines.includes('ACTIVE_WAKE') ? 'wake' : 'full'
      changes.push({ id: active.uniqueId, variant,
        references: active._refCount, samplers: active.getSamplers().slice().sort() })
    }
    inspect()
    for (let i = 0; i < 6; i++) {
      active = undefined
      ocean.update(i % 2 ? frame : { ...frame, ice: [1, 0, 0, 1] })
      await draw()
      inspect()
      if (!i) {
        const frozen = await read(pipe.targets.main.textures[3])
        for (let k = 3; k < frozen.length; k += 4) if (frozen[k] === 1) firstIce++
      }
    }
    // A late survey can enable the last lake while the flight is paused.
    const lake = sheet.material._vectors4Arrays.lake.slice()
    for (const state of [1, 0]) {
      active = undefined
      lake.splice(-4, 4, 1e6, 1e6, 200, state)
      sheet.material.setArray4('lake', lake)
      await draw()
      inspect()
    }
    // Cross the ice and lake boundaries with a splash in progress. A
    // resting frame can still contain the last pressure and foam field.
    const material = sheet.material, saved = material._vectors4
    const impact = saved.impact.clone(), ice = saved.ice.clone()
    for (const [splash, frozen, pool] of [[1,0,0], [1,1,0], [1,0,0], [1,0,1], [1,0,0], [0,0,0]]) {
      active = undefined
      material.setVector4('impact', impact.clone().set(.31,splash,0,0))
      material.setVector4('ice', ice.clone().set(0,.01*frozen,0,frozen))
      lake[lake.length - 1] = pool
      material.setArray4('lake', lake)
      await draw()
      inspect()
    }
    return { first, blocked, linked, ready, coast, sea, firstIce, layouts, changes, requests: requests.length, late }
  } finally {
    release.resolve()
    delete device.createRenderPipelineAsync
    delete device.createRenderPipeline
    delete device.createComputePipeline
    ocean.dispose()
    pipe.dispose()
  }
}
