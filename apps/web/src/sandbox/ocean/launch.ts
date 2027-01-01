import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture.js'
import type { IVector4Like } from '@babylonjs/core/Maths/math.like.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'
import { geometryPass } from '../../gpu/commands.ts'
import { gpu } from '../../gpu/device.ts'
import { selectSurfaceOutputs } from '../../gpu/surfaces.ts'
import { cameraReady } from '../../gpu/warmup.ts'
import { oceanDepthBias } from '../renderer/ocean-depth.ts'
import { prepareWaveMips } from './mipmaps.ts'

const variants = ['full', 'wake', 'open'] as const
type Variant = (typeof variants)[number]

/** A float shelf can change a pipeline key on a core WebGPU device.
 * Use the same textures as the sheet, including an arriving survey. */
export class SeaMaterial extends ShaderMaterial {
  private readonly charts = new Map<string, BaseTexture>()
  // Start on the complete material. Only exact zeros in every input can
  // rule out a local effect. A survey can arrive between flight updates.
  private readonly features = new Set(['ice', 'lake', 'seaState', 'stir', 'impact'])

  private variant(): Variant {
    if (this.features.has('ice') || this.features.has('lake')) return 'full'
    return this.features.size ? 'wake' : 'open'
  }

  private select(variant: Variant) {
    this.setDefine('OPEN_WATER', variant === 'open')
    this.setDefine('ACTIVE_WAKE', variant === 'wake')
  }

  private feature(name: string, active: boolean) {
    if (active === this.features.has(name)) return
    const previous = this.variant()
    if (active) this.features.add(name)
    else this.features.delete(name)
    const next = this.variant()
    if (next !== previous) this.select(next)
  }

  override setVector4(name: string, v: IVector4Like) {
    if (name === 'ice') this.feature(name, v.x !== 0 || v.y !== 0 || v.z !== 0)
    else if (name === 'impact') this.feature(name, v.y !== 0)
    else if (name === 'seaState' || name === 'stir') this.feature(name, v.w !== 0)
    return super.setVector4(name, v)
  }

  override setArray4(name: string, values: number[]) {
    if (name === 'lake') this.feature(name, values.some((v, i) => i % 4 === 3 && v !== 0))
    return super.setArray4(name, values)
  }

  // Without a submesh ShaderMaterial retains one reference to each
  // compiled effect. Leave the actual camera wrapper untouched.
  programs(mesh: Mesh) {
    const current = this.variant()
    const others = []
    try {
      for (const variant of variants) {
        if (variant === current) continue
        this.select(variant)
        if (this.isReady(mesh, false) && this._drawWrapper.effect) others.push(this._drawWrapper.effect)
      }
    } finally {
      this.select(current)
    }
    if (this.isReady(mesh, false) && this._drawWrapper.effect && others.length === variants.length - 1)
      return [this._drawWrapper.effect, ...others]
  }

  override isReadyForSubMesh(mesh: AbstractMesh, part: SubMesh, copies?: boolean) {
    // Replacing the wrapper's effect acquires a cache reference. Return
    // the superseded one, including repeated transitions over an ice edge.
    const previous = part.effect
    const ours = previous && part._drawWrapper.materialContext === this._materialContext
    const ready = super.isReadyForSubMesh(mesh, part, copies)
    if (ours && previous !== part.effect) previous.dispose()
    return ready
  }

  override setTexture(name: string, texture: BaseTexture) {
    this.charts.set(name, texture)
    return super.setTexture(name, texture)
  }

  bindings() {
    return Object.fromEntries(Array.from(this.charts, ([name, t]) => [name, t.getInternalTexture()]))
  }
}

/** One static, uninstanced sheet. Compile its real opaque camera layout
 * without enabling it, filling in any vertices or issuing a dry draw. */
export function seaLaunch(mesh: Mesh, water: SeaMaterial, light: { readonly opaquePixels: number }) {
  const scene = mesh.getScene(), part = mesh.subMeshes[0]
  let drawn = false, ready = false, failure: unknown
  const first = mesh.onAfterRenderObservable.add(() => {
    // Babylon also sends this notification when an asynchronous pipeline
    // omitted the mesh. Neither that frame nor the grouped hold qualifies.
    const engine = gpu(scene.getEngine())
    if (!light.opaquePixels || scene.metadata?.portCapture || !cameraReady(engine) ||
        (engine.asynchronousPipelineCreation && !ready)) return
    drawn = true
    first.remove()
    prepare.remove()
  })
  const prepare = scene.onBeforeDrawPhaseObservable.add(() => {
    if (!light.opaquePixels || scene.metadata?.portCapture) return
    const engine = gpu(scene.getEngine())
    if (!engine.asynchronousPipelineCreation) return
    const programs = water.programs(mesh)
    if (!programs) return
    // The attachments are installed lazily at pass creation. Deriving this
    // pipeline on the default framebuffer would leave a miss at the coast.
    geometryPass(engine)
    selectSurfaceOutputs(engine, programs[0])
    const textures = water.bindings()
    const sheets = programs.map(effect => ({ mesh, subMesh: part, effect, cullEnabled: water.backFaceCulling, textures }))
    const pending = engine.createRenderPipelineAsync(sheets)
    // The masked prepass must use the same linked vertex program as the
    // colour draw. Warm every layout before the first visible switch.
    const bias = engine.getZOffsetUnits()
    try {
      engine.setZOffsetUnits(oceanDepthBias)
      pending.push(...engine.createRenderPipelineAsync(sheets.map(sheet => ({ ...sheet, writeMask: 0 }))))
    } finally {
      engine.setZOffsetUnits(bias)
    }
    prepare.remove()
    void Promise.all([...pending, prepareWaveMips(engine._device)])
      .then(() => { ready = true }, error => { failure = error })
  })
  return {
    get drawn() {
      if (failure) throw failure
      return drawn
    },
    get prepared() {
      if (failure) throw failure
      return ready || drawn
    },
    dispose() { first.remove(); prepare.remove() },
  }
}
