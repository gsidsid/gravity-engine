import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { bend, curve } from '../../../land/curve'
import { thicknessOf } from '../../../light/haze'
import { steerLock } from '../../../motorpool/chassis'
import { axles, rolling, spec } from '../../../urban/fleet/schedule'
import { campAxles, campRolling, campSpec } from '../../../urban/fleet/bodyworkCampFrame'
import { contactFragment } from './contactShader'
import { coupeHalf } from '../workshop/coupePlan'

const chassis = [...spec, ...campSpec]
const wheels = [...rolling, ...campRolling]
const centers = [...axles, ...campAxles]
const vertexSource = String.raw`
  precision highp float;
  #ifndef BEND
  ${bend()}
  #endif
  ${curve}
  attribute vec3 position;
  attribute vec2 uv;
  attribute vec4 car;
  attribute vec4 stations;
  attribute float contactBed;
  varying float support;
  uniform mat4 world, view, projection;
  varying vec2 localPoint;
  varying vec4 body;
  varying vec4 steering;
  varying float depth;
  void main(){
    vec4 point=world*vec4(position,1.);
    point.y-=fall(point.xyz);
    vec4 eye=view*point;
    gl_Position=projection*eye;
    depth=length(eye.xyz);
    localPoint=uv*(car.xy+.68);
    body=car;
    steering=stations;
    support=contactBed;
  }
`

/** One dynamic draw per service, independent of the solar shadow range.
 * Use the actual submitted transform after pitch, bank and lift motion.
 * This leaves no orphaned impressions if a route is culled or rewound. */
export function rollingContact(root: TransformNode, name: string) {
  const scene = root.getScene()
  const haze = thicknessOf(scene)
  const mesh = new Mesh(name + ' • tyre contact', scene)
  const shade = new ShaderMaterial(
    name + ' • underbody occlusion',
    scene,
    { vertexSource, fragmentSource: contactFragment(Math.tan(steerLock), true) },
    {
      attributes: ['position', 'uv', 'car', 'stations', 'contactBed'],
      uniforms: ['world', 'view', 'projection', 'air'],
      needAlphaBlending: true,
    },
  )
  shade.onBindObservable.add(() => shade.getEffect()?.setFloat('air', haze.value))
  shade.disableDepthWrite = true
  shade.zOffset = -1
  shade.zOffsetUnits = -2
  mesh.metadata = { gravityMobile: true, skipRadiance: true, city: true }
  mesh.alwaysSelectAsActiveMesh = true
  mesh.doNotSyncBoundingInfo = true
  mesh.isPickable = false
  mesh.isVisible = false
  mesh.parent = root
  mesh.material = shade
  mesh.onDisposeObservable.addOnce(() => shade.dispose())

  let capacity = 0, count = 0
  let position = new Float32Array(0)
  let car = new Float32Array(0)
  let stations = new Float32Array(0)
  let beds = new Float32Array(0)
  function grow() {
    capacity = capacity ? capacity * 2 : 32
    const points = new Float32Array(capacity * 12)
    const bodies = new Float32Array(capacity * 16)
    const wheels = new Float32Array(capacity * 16)
    points.set(position)
    bodies.set(car)
    wheels.set(stations)
    const supported = new Float32Array(capacity * 4)
    supported.set(beds)
    beds = supported
    position = points
    car = bodies
    stations = wheels
    const uv = new Float32Array(capacity * 8)
    const indices: number[] = []
    for (let i = 0; i < capacity; i++) {
      const k = 4 * i
      uv.set([-1, -1, 1, -1, -1, 1, 1, 1], 8 * i)
      indices.push(k, k + 1, k + 3, k, k + 3, k + 2)
    }
    mesh.setVerticesData('position', position, true)
    mesh.setVerticesData('uv', uv)
    mesh.setVerticesData('car', car, true, 4)
    mesh.setVerticesData('stations', stations, true, 4)
    mesh.setVerticesData('contactBed', beds, true, 1)
    mesh.setIndices(indices)
  }

  function place(matrix: Float32Array, k: number, model: number, turn: number, range: number, drawID?: number, deflection = 0, bed = 0) {
    if (range >= 226 ** 2) return
    if (count === capacity) grow()
    const frame = chassis[model], track = wheels[model], axle = centers[model]
    const a = frame[1] * .5, b = drawID===17 ? coupeHalf : frame[0] * .5
    // At a kerb-height eye 8.4 mm of separation can shift the core
    // sideways by 50 mm. On a proven tangent, settle onto a 1.5 mm
    // allowance over the skin. Restore the full reserve before any
    // transfer, bend, bank, transition in tyre loading or distant LOD.
    let support = 0
    if (bed > 0 && range < 36 ** 2 && deflection === .0119 &&
        (model === 0 || model === 4) && drawID !== 17 &&
        !matrix[k + 1] && !matrix[k + 9]) {
      const t = Math.min(1, (36 ** 2 - range) / (36 ** 2 - 12 ** 2))
      support = bed * t * t * (3 - 2 * t)
    }
    const lift = .008 + deflection - .0069 * support
    let i = count * 12, j = count * 16
    count++
    for (let corner = 0; corner < 4; corner++) {
      const x = (corner & 1 ? 1 : -1) * (a + .68)
      const z = (corner & 2 ? 1 : -1) * (b + .68)
      for (let h = k; h < k + 3; h++) {
        position[i++] = matrix[h + 12] + matrix[h] * x + matrix[h + 8] * z + matrix[h + 4] * lift
      }
      beds[j >> 2] = support
      car[j] = a
      car[j + 1] = b
      car[j + 2] = track[1]
      car[j + 3] = track[0]
      stations[j] = axle[0]
      stations[j + 1] = axle[1]
      stations[j + 2] = axle[2] ?? axle[1]
      stations[j + 3] = turn
      j += 4
    }
  }
  function commit() {
    mesh.isVisible = count > 0
    if (count) {
      mesh.updateVerticesData('position', position)
      mesh.updateVerticesData('car', car)
      mesh.updateVerticesData('stations', stations)
      mesh.updateVerticesData('contactBed', beds)
      mesh.subMeshes[0].indexCount = 6 * count
    }
    count = 0
  }
  return { place, commit, dispose() { mesh.dispose(false, false) } }
}
