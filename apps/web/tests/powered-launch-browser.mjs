import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { transparencyPending } from '../src/gpu/surfaces.ts'
import { Pipeline } from '../src/sandbox/light/pipeline.ts'
import { Airflow } from '../src/sandbox/particles/airflow.ts'
import { createExhaust } from '../src/sandbox/particles/exhaust.ts'
import { lay } from '../src/sandbox/particles/ground.ts'
import { createLayer } from '../src/sandbox/particles/layer.ts'
import { mainEngine } from '../src/sandbox/particles/nozzle.ts'
import { createSwept } from '../src/sandbox/particles/swept.ts'

export async function depart({ scene, engine, canvas, device, FreeCamera, Vector3 }) {
  const camera = scene.activeCamera = new FreeCamera('launch', new Vector3(0, 4, -8), scene)
  camera.setTarget(Vector3.Zero())
  canvas.dataset.launch = 'preparing'
  const hull = new TransformNode('hull', scene)
  const pipe = new Pipeline(scene, hull)
  const air = new Airflow()
  air.pressure_pa = 101325
  air.density_kg_m3 = 1.2
  const dust = createLayer(scene)
  const swept = createSwept(scene)
  const lift = createExhaust(scene, hull, 'Lift', mainEngine,
    [{ at: [0, 0, 0], direction: [0, -1, 0], radius: .45 }])
  const meshes = ['Lift', 'Swept ground', 'Dust layer'].map(name => scene.getMeshByName(name))
  const hidden = new Set(), active = new Set()
  for (const mesh of meshes) mesh.onBeforeDrawObservable.add(() => {
    const record = canvas.dataset.launch ? hidden : active
    record.add(mesh.name)
  })
  while (!pipe.ready()) await new Promise(done => setTimeout(done, 10))
  async function draw(live = false) {
    engine.beginFrame()
    if (live) {
      const soil = lay('meadow', {})
      dust.step(.04, air, true, 0, () => -3, () => soil)
      dust.draw(air, { sky: Vector3.Up(), tint: Vector3.One() })
      swept.draw(dust.marks)
      lift.update(.04, .8, air)
    } else dust.prepare()
    scene.render()
    engine.endFrame()
    await device.queue.onSubmittedWorkDone()
  }

  let ready = 0
  for (let i = 0; i < 60 && ready < 3; i++) {
    await draw()
    if (dust.live || dust.marks || meshes.some(m => m.isEnabled())) throw Error('launch changed simulation')
    if (pipe.presented && hidden.size === 3 && !transparencyPending(scene)) ready++
    else ready = 0
  }
  delete canvas.dataset.launch
  const sync = device.createRenderPipeline, link = device.createRenderPipelineAsync, late = []
  function record(method) {
    return function (desc) {
      late.push(desc.label || desc.fragment.targets.map(t => t.format).join('/'))
      return method.call(this, desc)
    }
  }
  device.createRenderPipeline = record(sync)
  device.createRenderPipelineAsync = record(link)
  try {
    await draw(true)
    return { ready, hidden: [...hidden].sort(), active: [...active].sort(), late, shown: pipe.presented }
  } finally {
    device.createRenderPipeline = sync
    device.createRenderPipelineAsync = link
    lift.dispose()
    dust.dispose()
    swept.dispose()
    pipe.dispose()
  }
}
