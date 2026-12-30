import '@babylonjs/core/Engines/WebGPU/Extensions/engine.renderTarget'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { surfaceMaterial } from '../../gpu/surfaces.ts'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import type { Scene } from '@babylonjs/core/scene'
import { groundFaces } from '../illumination/bounds'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { vertexSource, fragmentSource } from './drifts.wgsl.ts'
import { packDeposit, type Deposit } from './matter'
import type { SnowSheets } from './snow'
import { bankCount, bankExtent, bankLevel, bankReach, bankStart, gridCells, ringPlaces, sinks } from './rings'

// Snow deep enough to stand out is ground of its own: a mesh around the lens
// that rises where the snow sheets say so. Banks and drifts then hide what is
// behind them, throw shadows and show a silhouette. Where the snow is thinner
// than `sinks` the mesh runs below the ground, and the weather stage draws the
// last centimetres as a relief on whatever lies there.
//
// Five square grids lie inside each other, each with cells twice as wide as
// the one before. Near its rim a grid takes the shape of the next one, so no
// gap opens between them.

function grids(scene: Scene) {
  const mesh = new Mesh('Banks and drifts of snow', scene),
    { positions, indices } = gridCells()
  const data = new VertexData()
  data.positions = positions
  data.indices = indices
  data.applyToMesh(mesh)
  mesh.cullingStrategy = Mesh.CULLINGSTRATEGY_STANDARD
  mesh.isPickable = false
  mesh.doNotSyncBoundingInfo = true
  return mesh
}

export class Drifts {
  readonly mesh: Mesh
  private readonly material: ShaderMaterial
  private readonly minimum = Vector3.Zero()
  private readonly maximum = Vector3.Zero()
  private level = 0
  constructor(scene: Scene, sheetsOf: () => SnowSheets | undefined) {
    this.mesh = grids(scene)
    this.material = new ShaderMaterial(
      'Banks and drifts of snow',
      scene,
      {
        vertexSource,
        fragmentSource,
      },
      {
        shaderLanguage: ShaderLanguage.WGSL,
        attributes: ['position'],
        uniforms: ['world', 'viewProjection', 'places', 'eyeAt', 'lensAt', 'toSun', 'pixel', 'glimpse', 'firstBank', 'bankMerge', 'portShare', 'deposit', 'nearTiles', 'wideTiles', 'snowShare', 'detailGrain'],
        samplers: ['nearBed', 'wideBed', 'snowGrain'],
      },
    )
    surfaceMaterial(this.material, 'cutout')
    this.material.backFaceCulling = false
    this.material.onBindObservable.add(() => {
      const effect = this.material.getEffect()
      if (effect) sheetsOf()?.lend(effect)
    })
    this.select(0)
    this.mesh.material = this.material
    this.mesh.metadata = { snowReflection: this }
    this.mesh.setEnabled(false)
  }

  private select(level: number) {
    const first = Math.floor(level)
    this.mesh.subMeshes[0].indexCount = bankCount(first)
    this.material.setInt('firstBank', first).setFloat('bankMerge', level - first)
  }

  reflect(origin: Vector3, pixels: number) {
    const { minimumWorld: a, maximumWorld: b } = this.mesh.getBoundingInfo().boundingBox
    this.select(bankStart(pixels, Math.max(a.y - origin.y, origin.y - b.y)))
    return groundFaces(a.x-origin.x, a.y-origin.y, a.z-origin.z, b.x-origin.x, b.y-origin.y, b.z-origin.z)
  }

  endReflection() {
    this.select(this.level)
  }
  /** Before the scene is drawn. `site` carries the snow; without it there is none. */
  update(site: TransformNode | undefined, depth: number, matter: Deposit, sunward: Vector3, lens: Vector3, pixel: number, share: number) {
    if (!site?.isEnabled() || depth <= 0.02) return void this.mesh.setEnabled(false)
    const back = Matrix.Invert(site.computeWorldMatrix(true)),
      eye = Vector3.TransformCoordinates(lens, back)
    // The sheet at an upper landing pad is still useful up here, but
    // this mesh belongs to the ground at the foot of the terminal.
    if (Math.abs(eye.y) >= bankReach('wide')) return void this.mesh.setEnabled(false)
    // Includes wind loads, plough banks, jet lips and the sheet's
    // hysteresis on depth changes. Keep a large margin above the pack.
    const ceiling = 16 + depth * 24
    if (this.mesh.parent !== site) this.mesh.parent = site
    // The vertex buffer contains grid addresses. Supply physical bounds
    // to both the camera frustum and the independent reflection faces.
    this.minimum.set(eye.x - bankExtent, -sinks, eye.z - bankExtent)
    this.maximum.set(eye.x + bankExtent, ceiling, eye.z + bankExtent)
    this.mesh.getBoundingInfo().reConstruct(this.minimum, this.maximum, site.getWorldMatrix())
    this.level = bankLevel(eye.y, ceiling)
    this.select(this.level)
    this.mesh.setEnabled(true)
    this.material
      .setArray4('places', ringPlaces(eye.x, eye.y, eye.z))
      .setVector3('eyeAt', eye)
      .setVector3('lensAt', lens)
      .setVector3('toSun', Vector3.TransformNormal(sunward, back).normalize())
      .setFloat('pixel', pixel)
      .setFloat('portShare', share)
      .setArray4('deposit', packDeposit(matter))
  }
  dispose() {
    this.material.dispose()
    this.mesh.dispose()
  }
}
