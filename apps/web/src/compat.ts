import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder'
import '@babylonjs/core/Culling/ray'
import { loadCraft } from './craft'
import assets from './assets.json'

const canvas = document.querySelector('canvas')!
const input = document.querySelector('input')!
const out = document.querySelector('output')!
const engine = new Engine(canvas, true, { preserveDrawingBuffer: true })
const scene = new Scene(engine)
scene.useRightHandedSystem = true
scene.clearColor = new Color4(0.01, 0.03, 0.07, 1)
const camera = new ArcRotateCamera('Probe', 1.25, 0.86, 15, Vector3.Zero(), scene)
camera.attachControl(canvas, true)
new HemisphericLight('Light', new Vector3(0.4, 1, 0.55), scene).intensity = 2
const { socket } = await loadCraft(scene)
const gizmo = CreateSphere('Attachment', { diameter: 0.24 }, scene)
gizmo.parent = socket
input.value = socket.position.x.toString()
input.oninput = () => {
  if (Number.isFinite(input.valueAsNumber)) socket.position.x = input.valueAsNumber
}
engine.onContextLostObservable.add(() => (canvas.dataset.status = 'lost'))
engine.onContextRestoredObservable.add(() => (canvas.dataset.status = 'restored'))
canvas.addEventListener('click', (e) => {
  out.textContent = scene.pick(e.offsetX, e.offsetY).pickedMesh?.metadata?.stableId ?? ''
})
engine.runRenderLoop(() => {
  scene.render()
  if (!scene.isReady()) return
  canvas.dataset.status ??= 'ready'
  canvas.dataset.socket = JSON.stringify(socket.absolutePosition.asArray())
  canvas.dataset.asset = assets.model.sha256
  canvas.dataset.frame = String(scene.getFrameId())
})
