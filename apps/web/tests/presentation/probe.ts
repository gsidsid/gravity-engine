// Imported only by the isolated Playwright build. All cuts, commands and
// failure injection stay in this process. There is no live session endpoint.
import { nativeOrigin } from './origin.ts'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Vector3, Matrix } from '@babylonjs/core/Maths/math.vector'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import {
  displayBackend,
  spatialTool,
  trajectory,
  type SpatialHost,
} from '../../src/presentation/babylon.ts'
import { fetchTerrain, terrainSlot } from '../../src/presentation/terrain.ts'
import { AssetLibrary } from '../../src/presentation/library.ts'
import { inputContexts } from '../../src/presentation/input.ts'
import {
  Observations,
  tools,
  effects,
  type Entity,
  type Snapshot,
} from '../../src/presentation/views.ts'
import { locate, type Quat, type Vec3, type Policy } from '../../src/presentation/space.ts'
import { instrument, type InspectorHost } from './inspector.ts'
import fixture from '../../content/presentation.json'

const original = document.querySelector('canvas')!
const out = document.querySelector('output')!
const manifest = new URL(
  document.querySelector<HTMLMetaElement>('meta[name=assets]')!.content,
  location.href,
)
const { canvas, engine, scene, failure } = await displayBackend(original, {
  webGPU: true,
  initialize: async (c) => {
    c.getContext('2d')
    throw Error('fixture backend failure')
  },
})
const gl = canvas.getContext('webgl2')!
const renderer = gl.getExtension('WEBGL_debug_renderer_info')
const device = renderer
  ? gl.getParameter(renderer.UNMASKED_RENDERER_WEBGL)
  : gl.getParameter(gl.RENDERER)
const camera = new ArcRotateCamera(
  'camera',
  fixture.camera.alpha,
  fixture.camera.beta,
  fixture.camera.radius,
  Vector3.Zero(),
  scene,
)
camera.minZ = 0.02
camera.maxZ = 250
new HemisphericLight('sun', new Vector3(0.4, 1, 0.55), scene).intensity = 2
const epoch = BigInt(fixture.at_us)
const positionM = fixture.position_m as unknown as Vec3
const entity: Entity = {
  id: fixture.entity,
  epoch: 7n,
  positionM,
  attitude: fixture.attitude_xyzw as unknown as Quat,
  uncertaintyM: 0.0001,
  elements: [fixture.socket],
  fields: { 'fixture.thermometer': { version: 1, value: 290500 } },
}
const observations = new Observations({ source: 'draft', generation: 6n })
let policy: Policy = { mode: 'physical', originM: positionM }
let sequence = 0n
function publish(entities: Entity[] = [entity]) {
  const snapshot: Snapshot = {
    source: 'draft',
    generation: 6n,
    sequence: sequence++,
    revision: fixture.id,
    frame: fixture.frame,
    atUs: epoch,
    validUntilUs: epoch + 300n,
    entities,
  }
  return observations.publish(snapshot)
}
const faults: string[] = []
const assets = await AssetLibrary.open(scene, manifest)
let lost = false,
  refreshes = 0
const host: SpatialHost & InspectorHost = {
  scene,
  assets,
  out,
  policy: () => policy,
  model: () => ({ id: fixture.asset }),
  fault: (_, error) => faults.push(String(error)),
  graphics(ok) {
    lost = !ok
    canvas.dataset.status = ok ? 'restored' : 'lost'
  },
  refresh() {
    refreshes++
  },
}
const registry = tools<typeof host>(spatialTool<typeof host>(), instrument)
let visual = registry.open('space', host, observations)
const meter = registry.open('thermometer', host, observations)
const actions: { action: string; value: number }[] = []
const inputs = inputContexts(window)
inputs.bind(
  [
    { control: 'KeyW', mode: 'hold', action: 'lower', priority: 0 },
    { control: 'KeyW', mode: 'hold', action: 'throttle', priority: 10 },
    { control: 'Space', mode: 'press', action: 'toggle' },
    { control: 'roll', mode: 'analog', action: 'roll', deadZone: 0.25 },
  ],
  (action, value) => actions.push({ action, value }),
)
const flashes: string[] = []
const confirm = effects<string>(6n, (e) => flashes.push(e.value))
const event = { id: 'warn.1', generation: 6n, cursor: 7n, atUs: epoch, value: 'lamp' }
confirm(event)
publish()
let frames = 0
const ready = () => scene.meshes.find((m) => m.metadata?.stableId === fixture.entity)
function render() {
  if (lost) return
  scene.render()
  if (!ready() || !scene.isReady()) return
  canvas.dataset.frame = String(++frames)
  canvas.dataset.status ??= 'ready'
}
engine.runRenderLoop(render)

function project(v: Vector3) {
  const p = Vector3.Project(
    v,
    Matrix.IdentityReadOnly,
    scene.getTransformMatrix(),
    camera.viewport.toGlobal(canvas.clientWidth, canvas.clientHeight),
  )
  return [p.x, p.y, p.z]
}
function anchor() {
  const root = ready()!
  const socket = scene.transformNodes.find((n) => n.name === fixture.socket)!
  const mat = root.computeWorldMatrix(true)
  socket.computeWorldMatrix(true)
  const location = root.getAbsolutePosition()
  const xyz = project(location)
  const [x, y] = xyz
  return {
    xyz,
    picked: scene.pick(x, y).pickedMesh?.metadata?.stableId,
    forward: Vector3.TransformNormal(new Vector3(0, 0, 1), mat)
      .normalize()
      .asArray(),
    socket: socket.getAbsolutePosition().subtract(location).asArray(),
    telemetry: out.textContent,
    selected: visual.selection?.id,
    width: gl.drawingBufferWidth,
    height: gl.drawingBufferHeight,
  }
}

function precision() {
  const initial = anchor().xyz
  const drift: number[] = []
  let picks = 0
  for (let i = 0; i < fixture.rebases; i++) {
    const originM: Vec3 = [positionM[0] + i * 17.5, positionM[1] - i * 29.75, positionM[2] + i * 11.625]
    policy = { mode: 'physical', originM }
    const offset = locate(positionM, policy)
    camera.setTarget(new Vector3(...offset.position), false, true, true)
    publish()
    render()
    const { xyz: current, picked } = anchor()
    if (picked === fixture.entity) picks++
    drift.push(Math.hypot(current[0] - initial[0], current[1] - initial[1]))
  }
  policy = { mode: 'physical', originM: positionM }
  camera.setTarget(Vector3.Zero(), false, true, true)
  publish()
  render()
  const period = 1_000_000n
  const curve = trajectory(
    scene,
    [
      {
        fromUs: epoch,
        toUs: epoch + 2n * period,
        maxRateRadS: 2 * Math.PI,
        sample(t) {
          const a = (Number(t - epoch) * 2 * Math.PI) / Number(period)
          return [positionM[0], positionM[1] + 4 * Math.cos(a), positionM[2] + 4 * Math.sin(a)]
        },
      },
    ],
    policy,
    canvas.clientWidth,
    canvas.clientHeight,
  )
  render()
  const points = curve.segments[0].length
  const vertices = curve.mesh.getTotalVertices()
  curve.mesh.dispose(false, true)
  const scales = []
  for (const view of [
    { mode: 'map', originM: positionM, metersPerUnit: 2 },
    {
      mode: 'backdrop',
      originM: [positionM[0] + 15, positionM[1], positionM[2]],
      eyeM: [positionM[0] + 30, positionM[1], positionM[2]],
      depthM: 15,
    },
  ] as const) {
    policy = view
    if (view.mode === 'backdrop') camera.alpha = camera.beta = Math.PI / 2
    publish()
    render()
    scales.push({ mode: view.mode, scale: ready()!.scaling.x, id: anchor().picked })
  }
  policy = { mode: 'physical', originM: positionM }
  publish()
  render()
  camera.alpha = fixture.camera.alpha
  camera.beta = fixture.camera.beta
  render()
  return {
    drift,
    picks,
    vertices,
    points,
    scales,
    unmoved: observations.current!.snapshot.entities[0].positionM.every((v, i) => v === positionM[i]),
  }
}

function counts() {
  return {
    observers: observations.observers,
    pointer: scene.onPointerObservable.observers.length,
    context: engine.onContextRestoredObservable.observers.length,
    meshes: scene.meshes.length,
    transforms: scene.transformNodes.length,
    materials: scene.materials.length,
    textures: scene.textures.length,
    ...assets.residency,
  }
}

async function cycles() {
  const before = counts()
  const extra = await assets.acquire(fixture.asset, 'second')
  const shared = counts()
  extra.root.setEnabled(false)
  visual.suspend()
  const suspended = counts()
  visual.resume()
  const trials = []
  for (let i = 0; i < 12; i++) {
    visual.dispose()
    if (visual.selection) throw Error('Disposed selection')
    visual = registry.open('space', host, observations)
    await new Promise(requestAnimationFrame)
    render()
    if (
      visual.selection ||
      !visual.select({ id: entity.id, epoch: entity.epoch, element: fixture.socket })
    )
      throw Error('Selection leaked or failed to rebind')
    trials.push(counts())
  }
  extra.release()
  extra.release()
  await new Promise(requestAnimationFrame)
  const after = counts()
  publish([{ ...entity, epoch: entity.epoch + 1n }])
  if (visual.selection) throw Error('Reused a vanished target')
  publish()
  return { before, shared, suspended, trials, after }
}

async function failures() {
  const alternate = (folder: string) =>
    new URL('/' + folder + '/' + manifest.pathname.split('/').at(-1), location.origin)
  const fail = async (f: () => Promise<unknown>) => {
    try {
      await f()
    } catch (e) {
      return String(e)
    }
    throw Error('Expected an unavailable resource')
  }
  const outside = await fail(() => assets.acquire('not-observed', 'hidden'))
  const remote = await fail(() =>
    AssetLibrary.open(scene, new URL(manifest.pathname, 'https://example.invalid/')),
  )
  const restricted = await fail(() =>
    AssetLibrary.open(
      scene,
      new URL(document.querySelector<HTMLMetaElement>('meta[name=denied]')!.content, location.href),
    ),
  )
  const tiny = await AssetLibrary.open(scene, manifest, { budget: 32 })
  const budget = await fail(() => tiny.acquire(fixture.asset, 'small budget'))
  tiny.dispose()
  const limited = await AssetLibrary.open(scene, manifest, { nodes: 8 })
  const live = await limited.acquire(fixture.asset, 'single')
  const nodes = await fail(() => limited.acquire(fixture.asset, 'too many'))
  live.release()
  limited.dispose()
  const cancelled = await AssetLibrary.open(scene, manifest)
  const controller = new AbortController()
  const pending = cancelled.acquire(fixture.asset, 'old', controller.signal)
  controller.abort()
  const superseded = await fail(() => pending)
  const abandoned = cancelled.residency
  cancelled.dispose()
  const fallback = []
  for (const mode of ['missing', 'corrupt']) {
    const lib = await AssetLibrary.open(scene, alternate(mode))
    const instance = await lib.acquire(fixture.asset, 'replacement')
    fallback.push({
      mode,
      loaded: instance.asset,
      failures: instance.failures,
      sha256: instance.model.model.sha256,
      socket: instance.sockets.has(fixture.socket),
    })
    instance.release()
    lib.dispose()
  }
  return { outside, remote, restricted, budget, nodes, superseded, abandoned, fallback }
}

function finish() {
  visual.dispose()
  meter.dispose()
  inputs.dispose()
  assets.dispose()
  const final = counts()
  engine.dispose()
  return { final, held: inputs.held, bindings: inputs.count, flashes, refreshes, faults }
}

Object.assign(window, {
  probe: {
    info: () => ({
      device,
      failure,
      canvasReplaced: canvas !== original,
      webgl: gl.getParameter(gl.VERSION),
    }),
    anchor,
    precision,
    cycles,
    failures,
    finish,
    terrain,
    nativeGPU,
    nativeOrigin,
    counts,
    actions: () => actions,
    lostUpdate: () => {
      const fresh = {
        ...entity,
        fields: { 'fixture.thermometer': { version: 2, value: { kelvin: 302 } } },
      }
      publish([fresh])
      confirm(event)
      return out.textContent
    },
    expire: () => {
      observations.observeTime(epoch + 301n)
      return out.textContent
    },
    analog: (v: number) => inputs.axis('roll', v),
    reduced: (value: boolean) => {
      engine.setHardwareScalingLevel(value ? 1.5 : 1)
      render()
      return anchor()
    },
  },
})

async function nativeGPU() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const backend = await displayBackend(c, { webGPU: true })
  const { scene: world, engine: device } = backend
  try {
    if (!device.isWebGPU) return { native: false, failure: backend.failure }
    new ArcRotateCamera('webgpu', 1.25, 0.86, 15, Vector3.Zero(), world)
    new HemisphericLight('sun', new Vector3(0.4, 1, 0.55), world)
    const lib = await AssetLibrary.open(world, manifest)
    const instance = await lib.acquire(fixture.asset, fixture.entity)
    device.runRenderLoop(() => world.render())
    await world.whenReadyAsync()
    await new Promise(requestAnimationFrame)
    const placed = world.pick(128, 128).pickedMesh?.metadata?.stableId === fixture.entity
    const ready = world.isReady()
    device.stopRenderLoop()
    instance.release()
    lib.dispose()
    return { native: true, placed, ready }
  } finally {
    device.dispose()
  }
}

async function terrain() {
  visual.suspend()
  const surface = terrainSlot(scene)
  const data = await fetchTerrain(new URL('/landing.json', location.href), fixture.terrain_sha256)
  const originM = data.origin_m
  const view = { mode: 'physical', originM } as const
  await surface.replace(fixture.terrain_sha256, async () => data, view)
  const patch = surface.current!
  const { mesh } = patch
  const xyz = mesh.getVerticesData('position')!
  const indices = mesh.getIndices()!
  let max_error_m = 0
  const visits = new Map<number, Set<number>>()
  for (const [tile, block] of data.tiles.entries())
    for (const [tri, face] of block.triangles.entries())
      for (const [k, index] of face.entries()) {
        if (indices[tile * 512 * 3 + tri * 3 + k] !== index) throw Error('Retriangulated surface')
        const [x, y, z] = data.vertices_m[index]
        max_error_m = Math.max(
          max_error_m,
          Math.hypot(xyz[index * 3] - y, xyz[index * 3 + 1] - z, xyz[index * 3 + 2] - x),
        )
        if (!visits.has(index)) visits.set(index, new Set())
        visits.get(index)!.add(tile)
      }
  const seams = [...visits.values()].filter((set) => set.size > 1).length
  camera.alpha = camera.beta = Math.PI / 2
  camera.radius = 35
  scene.render()
  const ref = new Vector3(5.25, 5.75, 2)
  const p = project(ref)
  const picked = scene.pick(p[0], p[1])
  const tile = picked.pickedMesh === mesh ? patch.tileAt(picked.faceId) : undefined
  const shifted: Policy = {
    mode: 'physical',
    originM: [originM[0] + 64, originM[1] - 48, originM[2] + 31],
  }
  patch.update(patch.epoch, patch.frame, shifted)
  camera.setTarget(mesh.position.clone(), false, true, true)
  scene.render()
  const after = project(Vector3.TransformCoordinates(ref, mesh.computeWorldMatrix(true)))
  const drift_px = Math.hypot(p[0] - after[0], p[1] - after[1])
  patch.update(patch.epoch + 1000000n, patch.frame, view)
  const spin_error_m = Math.abs(mesh.position.x - 100000 * Math.sin(0.0002))
  const release = surface.pin()
  const broken = structuredClone(data)
  broken.tiles[0].triangles[0][2] = -1
  const rejected = await surface
    .replace('bad', async () => broken, view)
    .then(
      () => false,
      () => surface.current === patch,
    )
  const stale = surface.replace('slow', async () => data, view)
  await surface.replace('current', async () => data, view)
  const staleRejected = !(await stale)
  const pinned = surface.current === patch && !mesh.isDisposed()
  release()
  const promoted = surface.current?.revision === 'current'
  const newest = surface.current!.mesh
  surface.dispose()
  camera.alpha = fixture.camera.alpha
  camera.beta = fixture.camera.beta
  camera.radius = fixture.camera.radius
  camera.setTarget(Vector3.Zero(), false, true, true)
  visual.resume()
  render()
  return {
    vertices: visits.size,
    triangles: indices.length / 3,
    seams,
    max_error_m,
    tile,
    drift_px,
    spin_error_m,
    rejected,
    staleRejected,
    pinned,
    promoted,
    oldDisposed: mesh.isDisposed(),
    newDisposed: newest.isDisposed(),
  }
}
