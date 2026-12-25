import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Vector3, Matrix, Quaternion } from '@babylonjs/core/Maths/math.vector'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { CreateTube } from '@babylonjs/core/Meshes/Builders/tubeBuilder'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import '@babylonjs/core/Culling/ray'
import { loadCraft } from './craft'
import { displayBackend } from './presentation/babylon.ts'
import { buildPlanet } from './earth'
import { RADIUS, type Observation } from './model'
import preset from '../content/orbit.json'
import assets from './assets.json'

export type Layers = { path: boolean; labels: boolean; stars: boolean; reduced: boolean }
export const LOADING = 'Loading scene'
export const RECOVERING = 'Graphics interrupted · recovering'
export type CameraMode = 'Orbit' | 'Vehicle'
export function renderPoint(x: number, y: number, z: number) {
  return new Vector3(y / RADIUS, z / RADIUS, x / RADIUS)
}

export async function display(
  target: HTMLCanvasElement,
  labels: HTMLElement[],
  onSelect: (mode: CameraMode) => void,
  onStatus: (message: string) => void,
  webGPU = false,
) {
  // A failed WebGPU start replaces the canvas, so use only the returned one.
  const { engine, scene, canvas, failure } = await displayBackend(target, { webGPU })
  canvas.dataset.graphics = engine.isWebGPU ? 'webgpu' : 'webgl2'
  if (failure) console.info('WebGPU did not start, using WebGL 2.', failure)
  let current: Observation | undefined,
    loaded = false,
    stale = false
  // What went wrong while loading. It stays true after graphics come back.
  let fault = ''
  const report = (message: string) => {
    fault = message
    if (!stale) onStatus(message)
  }
  // Graphics can be lost at any time, also before the ship has arrived.
  engine.onContextLostObservable.add(() => {
    stale = true
    canvas.dataset.status = 'lost'
    onStatus(RECOVERING)
  })
  engine.onContextRestoredObservable.add(() => {
    stale = false
    canvas.dataset.status = 'restored'
    onStatus(fault || (loaded ? '' : LOADING))
    if (loaded && current) update(current)
  })
  scene.clearColor = new Color4(0.014, 0.022, 0.04, 1)
  const initial = preset.camera
  const camera = new ArcRotateCamera(
    'Orbit',
    initial.alpha,
    initial.beta,
    initial.radius,
    Vector3.Zero(),
    scene,
  )
  camera.fov = 0.76
  camera.minZ = 0.01
  camera.maxZ = 135
  camera.upVector = new Vector3(0, Math.cos(initial.roll), Math.sin(initial.roll))
  camera.wheelDeltaPercentage = 0.035
  camera.pinchDeltaPercentage = 0.002
  camera.panningSensibility = 0
  camera.attachControl(canvas, true)
  camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')
  // With reduced motion the camera stops with the pointer. The higher speed covers the distance
  // that coasting would have added, so a drag or a turn of the wheel still goes as far.
  // camera.inertia keeps its value, because Babylon limits a fast wheel by it.
  const calm = matchMedia('(prefers-reduced-motion: reduce)')
  const settle = () => {
    const { movement, inertia } = camera
    movement.rotationInertia = movement.zoomInertia = calm.matches ? 0 : inertia
    movement.speed = calm.matches ? 1 / (1 - inertia) : 1
  }
  settle()
  calm.addEventListener('change', settle)
  const sun = new DirectionalLight('Sun', new Vector3(0.21, -0.65, -0.73), scene)
  sun.intensity = 2.25
  const light = new HemisphericLight('Fill', new Vector3(0.2, 0.75, 0.6), scene)
  light.intensity = 0.62
  light.groundColor = new Color3(0.44, 0.5, 0.68)
  const planet = buildPlanet(scene, preset.seed, report)
  const craft = new TransformNode(assets.instance.id, scene)
  try {
    const model = await loadCraft(scene)
    model.root.parent = craft
    canvas.dataset.model = assets.model.sha256
  } catch {
    const marker = CreateSphere('Stand-in', { diameter: 2 }, scene)
    marker.metadata = { stableId: assets.instance.id }
    marker.parent = craft
    report('Model unavailable · using marker')
  }
  const trace = new StandardMaterial('Trace', scene)
  trace.emissiveColor = Color3.FromHexString('#c5f85d')
  trace.disableLighting = true
  trace.backFaceCulling = false
  let orbit: Mesh | undefined
  let mode: CameraMode = 'Orbit',
    path: Vector3[] = [],
    span = initial.radius
  let layers: Layers = { path: true, labels: true, stars: true, reduced: false }
  let frame = 0
  const fit = () => Math.max(1, (1.29 * canvas.clientHeight) / canvas.clientWidth)
  function reset(selected: CameraMode = mode) {
    mode = selected
    camera.target = selected === 'Vehicle' ? craft.position.clone() : Vector3.Zero()
    camera.inertialAlphaOffset = camera.inertialBetaOffset = camera.inertialRadiusOffset = 0
    camera.lowerRadiusLimit = mode === 'Orbit' ? 1.38 : 0.22
    camera.upperRadiusLimit = mode === 'Orbit' ? Math.max(31, span * fit() * 1.5) : 2.4
    camera.alpha = mode === 'Orbit' ? initial.alpha : 1.17
    camera.beta = mode === 'Orbit' ? initial.beta : 0.76
    camera.radius = (mode === 'Orbit' ? span : 0.58) * fit()
  }
  function update(sample: Observation) {
    current = sample
    craft.position.copyFrom(renderPoint(...sample.position_m))
    const velocity = renderPoint(...sample.velocity_m_s).normalize()
    const normal = Vector3.Cross(craft.position, velocity).normalize()
    craft.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(
      Vector3.Cross(normal, velocity),
      normal,
      velocity,
    )
    if (sample.path_m.length) {
      path = []
      const points = sample.path_m
      for (let i = 0; i < points.length; i += 3)
        path.push(renderPoint(points[i], points[i + 1], points[i + 2]))
      span = initial.radius * Math.max(0.8, path[(path.length - 1) / 2].length() / 1.856)
      const close = path.slice()
      close[close.length - 1] = close[0].clone()
      orbit?.dispose()
      orbit = CreateTube(
        'Forecast',
        { path: close, radius: (0.0046 * span) / initial.radius, tessellation: 6 },
        scene,
      )
      orbit.material = trace
      orbit.isPickable = false
      orbit.setEnabled(layers.path)
      reset()
    }
    canvas.dataset.generation = String(sample.generation)
  }
  function setLayers(next: Layers) {
    if (layers.reduced !== next.reduced) engine.setHardwareScalingLevel(next.reduced ? 1.5 : 1)
    layers = next
    orbit?.setEnabled(next.path)
  }
  function project(point: Vector3, el: HTMLElement, enabled: boolean) {
    const { x, y, z } = Vector3.Project(
      point,
      Matrix.IdentityReadOnly,
      scene.getTransformMatrix(),
      camera.viewport.toGlobal(canvas.clientWidth, canvas.clientHeight),
    )
    const delta = point.subtract(camera.position)
    const t = -Vector3.Dot(camera.position, delta) / delta.lengthSquared()
    const hidden = t >= 0 && t <= 1 && camera.position.add(delta.scale(t)).lengthSquared() < 1
    const visible =
      enabled &&
      !hidden &&
      z > 0 &&
      z < 1 &&
      x >= 0 &&
      y >= 0 &&
      x <= canvas.clientWidth &&
      y <= canvas.clientHeight
    el.hidden = !visible
    el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
    return { x, y, visible }
  }
  // A tap, not any release: a drag that ends on the Earth must not put the view back.
  const taps = scene.onPointerObservable.add(({ pickInfo }) => {
    const mesh = pickInfo?.pickedMesh
    if (mesh?.metadata?.stableId === assets.instance.id) onSelect('Vehicle')
    else if (mesh === planet.sphere) onSelect('Orbit')
  }, PointerEventTypes.POINTERTAP)
  const observer = new ResizeObserver(() => {
    engine.resize()
    if (mode === 'Orbit') camera.radius = span * fit()
  })
  observer.observe(canvas)
  engine.runRenderLoop(() => {
    if (stale) return
    if (mode === 'Vehicle') camera.target.copyFrom(craft.position)
    orbit?.setEnabled(layers.path && mode === 'Orbit')
    const d = Vector3.Distance(craft.position, camera.position)
    // Symbolic map marker. All telemetry and path vertices remain in SI.
    craft.scaling.setAll(mode === 'Vehicle' ? 0.023 : Math.min(0.075, 0.006 * d))
    planet.update(camera.position, layers.stars)
    scene.render()
    if (!current || !path.length) return
    const show = layers.labels && mode === 'Orbit'
    const ship = project(craft.position, labels[0], show)
    const pe = project(path[0], labels[1], show && layers.path)
    const ap = project(path[(path.length - 1) / 2], labels[2], show && layers.path)
    const width = canvas.clientWidth,
      height = canvas.clientHeight
    labels[0].classList.toggle('below', (ship.y > height * 0.5 && ship.y < height - 88) || ship.y < 70)
    labels[0].classList.toggle('flipped', ship.x > width - 120)
    for (const [i, p] of [pe, ap].entries()) {
      const el = labels[i + 1]
      const left = p.x < width * 0.5
      const space = left ? p.x : width - p.x
      el.classList.toggle('onleft', left)
      el.classList.toggle('brief', space < 115)
      if (
        space < 40 ||
        p.y < 16 ||
        p.y > height - 16 ||
        (ship.visible && Math.hypot(p.x - ship.x, p.y - ship.y) < 74)
      )
        el.hidden = true
    }
    if (!scene.isReady()) return
    canvas.dataset.status ??= 'ready'
    canvas.dataset.frame = String(++frame)
    canvas.dataset.atUs = current.at_us
    canvas.dataset.ship = JSON.stringify(ship)
    canvas.dataset.mode = mode
  })
  loaded = true
  return {
    update,
    setLayers,
    reset,
    zoom(factor: number) {
      camera.radius *= factor
    },
    dispose() {
      taps.remove()
      observer.disconnect()
      calm.removeEventListener('change', settle)
      camera.detachControl()
      engine.dispose()
    },
  }
}
