import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import { Constants } from '@babylonjs/core/Engines/constants'
import { overlay } from '../renderer/overlay'
import { spray } from './spray.wgsl'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { cells, emitters, particles, span, Wash, type Blast, type SprayLevel } from './wash.ts'
import type { OceanFrame } from './waves.ts'

export function createSpindrift(scene: Scene, root: TransformNode, water?: ShaderMaterial, life?: number) {
  const wake = new Wash(life)
  const mesh = new Mesh(water ? 'Entrained water' : 'Inland spray', scene)
  const seed = new Float32Array(particles * 3)
  let s = 9397
  const random = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < seed.length; i++) seed[i] = random()
  // Two spare channels provide continuous, filtered breakup in the mist.
  for (let i = 0; i < wake.pixels.length; i += 4) {
    wake.pixels[i + 2] = random() * 256
    wake.pixels[i + 3] = random() * 256
  }
  const map = RawTexture.CreateRGBATexture(
    wake.pixels,
    cells,
    cells,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  map.wrapU = map.wrapV = Texture.WRAP_ADDRESSMODE
  water?.setTexture('washMap', map)
  const shader = overlay('Suspended spray', scene, spray, {
    attributes: ['position', 'seed', 'launch', 'impulse', 'carried'],
    uniforms: ['worldView', 'projection', 'origin', 'sun', 'air'],
    samplers: ['washMap'],
  }, Constants.ALPHA_COMBINE)
  shader.setTexture('washMap', map)
  mesh.parent = root
  mesh.material = shader
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  mesh.setVerticesData('position', [-1,-1,0, 1,-1,0, 1,1,0, -1,1,0])
  mesh.setIndices([0,1,2,0,2,3])
  function instances(kind: string, data: Float32Array, stride: number) {
    mesh.setVerticesBuffer(new VertexBuffer(scene.getEngine(), data, kind, {
      stride, size: stride, instanced: true, updatable: kind !== 'seed',
    }))
  }
  instances('seed', seed, 3)
  instances('launch', wake.launch, 4)
  instances('impulse', wake.impulse, 4)
  instances('carried', wake.carried, 2)
  mesh.setEnabled(false)
  const origin = new Vector3(),
    place = new Vector3(),
    air = new Vector2(),
    stir = new Vector4()
  let last = NaN,
    lastX = NaN,
    lastZ = NaN
  return {
    map, stir,
    get east() { return wake.east },
    get south() { return wake.south },
    restart() {
      last = NaN
      wake.restart()
      mesh.setEnabled(false)
    },
    update(frame: OceanFrame, waves: readonly number[], blasts: readonly Blast[] = [],
           pool?: { hits: ReturnType<typeof emitters>; level: SprayLevel }) {
      const {
        offset: [x, z],
        time,
        sun,
      } = frame
      if (time !== last || lastX !== x || lastZ !== z) {
        last = time
        lastX = x
        lastZ = z
        wake.update(frame, pool?.hits ?? emitters(frame), waves, blasts, pool?.level)
        if (wake.active) map.update(wake.pixels)
        if (wake.emitted) {
          mesh.forcedInstanceCount = wake.count
          mesh.updateVerticesData('launch', wake.launch)
          mesh.updateVerticesData('impulse', wake.impulse)
          mesh.updateVerticesData('carried', wake.carried)
        }
      }
      mesh.setEnabled(wake.mist)
      if (wake.mist)
        shader
          .setVector3('origin', origin.set(x - wake.originX, time - wake.start, z - wake.originZ))
          .setVector2('air', air.set(wake.airX, wake.airZ))
          .setVector3('sun', sun)
      // Open-sea vertices are vessel-relative. The bank mesh uses the chart.
      if (pool) stir.set(x+wake.stir[0],z+wake.stir[1],wake.stir[2],wake.stir[3])
      water?.setVector4('stir', stir.set(...(wake.stir as [number, number, number, number])))
      water?.setVector3('washOrigin', place.set(x - wake.east, z - wake.south, 1 / span))
      return wake.active ? 1 : 0
    },
    dispose() {
      mesh.dispose()
      shader.dispose()
      map.dispose()
    },
  }
}
