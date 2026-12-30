// Loaded only from a private Vite worktree. The browser owns one cached
// model. Each rule gets a new source, view, observation and subscription.
// Each render gets a new camera, depth clear and awaited GPU readback.
import { startGPU } from './src/gpu/device.ts'
import { Scene } from '@babylonjs/core/scene'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import '@babylonjs/core/Culling/ray'
import { AssetLibrary } from './src/presentation/library.ts'
import { Observations, tools } from './src/presentation/views.ts'
import * as projection from './projection.ts'
import * as camera from './camera.ts'
import config from './fixture.json'

declare global {
  interface Window {
    gravityResult(record: object): Promise<void>
  }
}

const generation = crypto.randomUUID()
const instant = BigInt(config.at_us)
const out = document.querySelector('output')!
const canvas = document.querySelector('canvas')!
const engine = await startGPU(canvas, { flight: true })
const gpu = engine._device
const info = gpu.adapterInfo
const device = ['WebGPU', info.vendor, info.architecture, info.description, info.isFallbackAdapter ? 'software' : 'hardware'].filter(Boolean).join(' ')
const bgra = navigator.gpu.getPreferredCanvasFormat() === 'bgra8unorm'
const failures: string[] = []
gpu.addEventListener('uncapturederror', e => failures.push(e.error.message))
void gpu.lost.then(loss => { if (loss.reason !== 'destroyed') failures.push(loss.message || 'GPU device lost') })
const scene = new Scene(engine)
scene.useRightHandedSystem = true
scene.clearColor = new Color4(0, 0, 0, 0)
new HemisphericLight('sun', new Vector3(0.4, 1, 0.55), scene).intensity = 2
const lib = await AssetLibrary.open(scene, new URL(config.manifest, location.href))
const model = await lib.acquire(config.asset, config.entity)
const socket = model.sockets.get(config.socket)
if (!socket || model.model.model.sha256 !== config.sha256 || model.failures.length)
  throw Error('Asset selection mismatch')
const added = { mesh: 0, geometry: 0, shader: 0 }

function makeCamera() {
  const view = new ArcRotateCamera(
    'camera',
    config.camera.alpha,
    config.camera.beta,
    config.camera.radius,
    Vector3.Zero(),
    scene,
  )
  view.minZ = 0.02
  view.maxZ = 250
  scene.activeCamera = view
  return view
}
const ready = makeCamera()
engine.runRenderLoop(() => scene.render())
await scene.whenReadyAsync()
await document.fonts.ready
await new Promise(requestAnimationFrame)
engine.stopRenderLoop()
ready.dispose()
scene.onNewMeshAddedObservable.add(() => added.mesh++)
scene.onNewGeometryAddedObservable.add(() => added.geometry++)
engine.onBeforeShaderCompilationObservable.add(() => added.shader++)

function gauge(rule: typeof projection) {
  out.textContent = ''
  const source = new Observations({ source: 'draft', generation: 1n })
  const view = tools<HTMLOutputElement>({
    id: 'temperature',
    mount(el) {
      return {
        update(f) {
          el.textContent = rule.reading(f)
        },
      }
    },
  }).open('temperature', out, source)
  try {
    source.publish({
      source: 'draft',
      frame: config.frame,
      generation: 1n,
      revision: rule.sourceRevision,
      atUs: instant,
      validUntilUs: instant,
      sequence: 0n,
      entities: [
        {
          id: config.entity,
          epoch: 1n,
          positionM: [0, 0, 0],
          fields: { instrument: { version: 1, value: 290500 } },
        },
      ],
    })
    if (!out.getBoundingClientRect().width) throw Error('Invisible instrument')
    return { reading: out.textContent, calibration: rule.calibrationRevision }
  } finally {
    view.dispose()
    if (source.observers !== 0) throw Error('Leaked projection observer')
  }
}

async function render(apply: (c: ArcRotateCamera) => void) {
  const view = makeCamera()
  try {
    apply(view)
    const w = engine.getRenderWidth(true), h = engine.getRenderHeight(true)
    engine.beginFrame()
    scene.render()
    // Encode the read before releasing the canvas image at endFrame.
    const pending = engine.readPixels(0, 0, w, h)
    engine.endFrame()
    const bytes = new Uint8Array(await pending as Uint8Array)
    if (failures.length) throw Error(failures.join('\n'))
    if (!scene.isReady()) throw Error('Unready shader or model')
    if (bytes.length !== w * h * 4) throw Error('Incomplete WebGPU readback')
    if (bgra) for (let i = 0; i < bytes.length; i += 4) {
      const b = bytes[i]
      bytes[i] = bytes[i + 2]
      bytes[i + 2] = b
    }
    const picked = scene.pick(w / 2, h / 2).pickedMesh?.metadata?.stableId
    const screen = Vector3.Project(
      socket!.absolutePosition,
      Matrix.IdentityReadOnly,
      scene.getTransformMatrix(),
      view.viewport.toGlobal(w, h),
    )
    const hash = await crypto.subtle.digest('SHA-256', bytes)
    const pixels = Array.from(new Uint8Array(hash), (n) => n.toString(16).padStart(2, '0')).join('')
    return {
      pixels,
      readback_bytes: bytes.byteLength,
      radius: view.radius,
      picked,
      landmark: [screen.x, screen.y],
    }
  } finally {
    view.dispose()
  }
}

let hold = false
let paused: object | undefined
async function run(kind: string, revision: string, act: () => unknown) {
  const start = performance.now()
  const value = await act()
  const result = {
    kind,
    revision,
    generation,
    value,
    elapsed_ms: performance.now() - start,
    at_us: config.at_us,
    added: { ...added },
    meshes: scene.meshes.length,
    cameras: scene.cameras.length,
  }
  if (hold) {
    hold = false
    paused = result
    return
  }
  await window.gravityResult(result)
}
if (!import.meta.hot) throw Error('Vite hot updates required')
import.meta.hot.accept('./projection.ts', (m) => {
  if (!m) throw Error('Projection did not compile')
  void run('projection', m.sourceRevision, () =>
    gauge({
      reading: m.reading,
      sourceRevision: m.sourceRevision,
      calibrationRevision: m.calibrationRevision,
    }),
  )
})
import.meta.hot.accept('./camera.ts', (m) => {
  if (!m) throw Error('Camera did not compile')
  void run('camera', m.sourceRevision, () => render(m.configure))
})

const hello = {
  generation,
  device,
  width: engine.getRenderWidth(true),
  height: engine.getRenderHeight(true),
  meshes: scene.meshes.length,
  residency: lib.residency,
  projection: { revision: projection.sourceRevision, ...gauge(projection) },
  camera: { revision: camera.sourceRevision, ...(await render(camera.configure)) },
  asset: model.model.model.sha256,
}
Object.assign(window, {
  bench: {
    hello,
    async reference(values: number[]) {
      const refs = []
      for (const radius of values)
        refs.push(
          await render((c) => {
            c.radius = radius
          }),
        )
      return refs
    },
    hold() {
      hold = true
    },
    get waiting() {
      return !!paused
    },
    async release() {
      if (!paused) throw Error('No deferred result')
      const value = paused
      paused = undefined
      await window.gravityResult(value)
    },
    dispose() {
      model.release()
      lib.dispose()
      engine.dispose()
      return { added, residency: lib.residency }
    },
  },
})
