import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial.js'
import { PrepareDefinesForFrameBoundValues } from '@babylonjs/core/Materials/materialHelper.functions.js'
import { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'
import type { Effect } from '@babylonjs/core/Materials/effect.js'
import type { Scene } from '@babylonjs/core/scene.js'

type Program = {
  camera: number
  frame: number
  mode: number
  effect: Effect
  pipeline: ReturnType<Effect['getPipelineContext']>
  wrapper: SubMesh['_drawWrapper']
  geometry: Mesh['geometry']
  metadata: unknown
}

// The linked sampler list omits unused inputs. Only these exact layouts
// share bindings, so a future texture, another order or a different compiler
// can always fall back to the ordinary bind. The survey atlas has its own
// per-draw eye uniform and never takes this path.
const shell = 'diffuseSampler,emissiveSampler,inkMap,inkFar,portFlux,grainMap,finishMap'
const signs = shell + ',legendMap,legendFar'
const streets = signs + ',citySurvey,cityRoofs,cityPosters,cityDepth,cityRelief'
type Units = { pipeline: Program['pipeline']; layout: number; last: number }

function sameWorld(a: Matrix, b: Matrix) {
  const left = a.m, right = b.m
  for (let i = 0; i < 16; i++) if (!Object.is(left[i], right[i])) return false
  return true
}

/** The opaque terminal shell has fixed textures, static vertex layouts and
 * no Babylon lights. Reuse a clean program only on consecutive primary
 * camera draws. Each mesh still binds its own transforms. Never freeze the
 * moving lights, live weather, ink, field textures or arrival share. */
export class TerminalMaterial extends StandardMaterial {
  private readonly programs = new WeakMap<SubMesh, Program>()
  private readonly units = new WeakMap<Effect, Units>()
  private previous?: Effect
  private sequence = 0
  private render = -1
  private camera = -1
  private daylight?: object
  private entry?: object
  private share?: number
  private textures = -1

  // Babylon WebGL sends world as a loose uniform. The program caches a
  // Matrix's updateFlag, so hundreds of sibling meshes with identical
  // transforms can still send hundreds of matrices. Keep private copies
  // for the port and city charts. A miss always gets a fresh updateFlag.
  private recentWorld = new Matrix()
  private otherWorld = new Matrix()

  private sharedWorld(world: Matrix) {
    if (sameWorld(this.recentWorld, world)) return this.recentWorld
    const next = this.otherWorld
    if (!sameWorld(next, world)) {
      for (let i = 0; i < 16; i++) if (!Number.isFinite(world.m[i])) return world
      Matrix.FromArrayToRef(world.m, 0, next)
    }
    this.otherWorld = this.recentWorld
    this.recentWorld = next
    return next
  }

  override bindForSubMesh(world: Matrix, mesh: Mesh, part: SubMesh) {
    const scene = this.getScene(), camera = scene.activeCamera, engine = scene.getEngine()
    if (camera && !camera.cameraRigMode && !scene.activeCameras?.length &&
        engine.currentRenderPassId === camera.renderPassId && engine.getColorWrite() &&
        !scene.metadata?.portCapture && !scene.prePassRenderer && !scene.floatingOriginMode &&
        mesh.material === this && mesh.hasThinInstances && part.getRenderingMesh() === mesh &&
        !mesh._uniformBuffer.useUbo && mesh.transferToEffect === Mesh.prototype.transferToEffect &&
        world.m instanceof Float32Array) {
      world = this.sharedWorld(world)
    }
    // Babylon still binds every material, instance stream, camera and
    // lighting input and owns invalidation on a program switch or relink.
    super.bindForSubMesh(world, mesh, part)
  }

  // Babylon already avoids rebinding an identical effect. Between programs
  // using the same material buffer, allow the same reuse only after *each*
  // has actually bound this pass, with no intervening incompatible draw.
  // Thus every program still receives its own sampler and scene uniforms.
  protected override _mustRebind(scene: Scene, effect: Effect, part: SubMesh, visibility = 1) {
    if (!super._mustRebind(scene, effect, part, visibility)) return false
    const program = this.programs.get(part), meta = part.getMesh().metadata
    if (!program || program.effect !== effect || program.frame !== scene.getFrameId() ||
        program.camera !== scene.activeCamera?.uniqueId || program.metadata !== meta ||
        program.wrapper !== part._drawWrapper ||
        !program.pipeline || program.pipeline !== effect.getPipelineContext() ||
        program.wrapper._forceRebindOnNextCall || visibility !== 1 ||
        !this._uniformBuffer.useUbo || !this._uniformBuffer.isSync ||
        scene.metadata?.portCapture || meta?.cityShapes ||
        this.onBindObservable.hasObservers() || this.onUnBindObservable.hasObservers()) {
      this.previous = undefined
      return true
    }
    let slots = this.units.get(effect)
    if (!slots || slots.pipeline !== program.pipeline) {
      const names = effect.getSamplers().join(',')
      const layout = names === shell || names === signs ? 1 : names === streets ? 2 : 0
      this.units.set(effect, slots = { pipeline: program.pipeline, layout, last: -1 })
    }
    if (!slots.layout || (slots.layout === 2) !== !!meta?.daylight) {
      this.previous = undefined
      return true
    }
    const render = scene.getRenderId(), textures = this._getTexturesVersion()
    const entry = meta?.cityEntry, share = entry?.share
    if (!this.previous || scene.getCachedMaterial() !== this || scene.getCachedVisibility() !== 1 ||
        scene.getCachedEffect() !== this.previous || this.render !== render ||
        this.camera !== program.camera || this.textures !== textures ||
        this.daylight !== meta?.daylight || this.entry !== entry || this.share !== share) {
      ++this.sequence
    }
    this.previous = effect
    this.render = render
    this.camera = program.camera
    this.textures = textures
    this.daylight = meta?.daylight
    this.entry = entry
    this.share = share
    const first = slots.last !== this.sequence
    slots.last = this.sequence
    return first
  }

  override isReadyForSubMesh(mesh: AbstractMesh, part: SubMesh, instances = false) {
    const scene = this.getScene(), engine = scene.getEngine(), camera = scene.activeCamera
    if (!instances || !mesh.hasThinInstances || mesh.material !== this || part.getRenderingMesh() !== mesh ||
        !this.disableLighting || this.fogEnabled || this.checkReadyOnEveryCall || mesh.visibility !== 1 ||
        !mesh.isVisible || !mesh.isEnabled() ||
        !camera || camera.cameraRigMode || scene.activeCameras?.length || scene.metadata?.portCapture ||
        engine.currentRenderPassId !== camera.renderPassId || !engine.getColorWrite() ||
        scene.prePassRenderer || scene.useOrderIndependentTransparency) {
      this.programs.delete(part)
      return super.isReadyForSubMesh(mesh, part, instances)
    }

    const frame = scene.getFrameId(), geometry = (mesh as Mesh).geometry
    const previous = this.programs.get(part), meta = mesh.metadata
    const wrapper = part._drawWrapper, effect = wrapper.effect, defines = part.materialDefines
    // Survey metadata can be published after the geometry. Unlike a vertex
    // buffer change this need not dirty Babylon's attribute definitions.
    if (defines?.LUMEN && (defines.CITY_SHAPES !== !!meta?.cityShapes ||
        defines.CITY_COVER !== !!meta?.daylight ||
        defines.CITY_OPAQUE !== (!!meta?.daylight && !!meta?.streetInstances && !meta.cityEntry))) {
      defines.markAsUnprocessed()
    }
    if (previous && previous.camera === camera.uniqueId && previous.mode === camera.mode &&
        previous.frame >= frame - 1 && previous.frame <= frame && previous.geometry === geometry &&
        previous.metadata === meta && previous.wrapper === wrapper &&
        wrapper._wasPreviouslyReady && wrapper._wasPreviouslyUsingInstances && !wrapper._forceRebindOnNextCall &&
        effect && previous.effect === effect && previous.pipeline === effect.getPipelineContext() &&
        effect.isReady() && defines && !defines.isDirty) {
      // Clipping and depth changes are frame inputs, not material dirtiness.
      PrepareDefinesForFrameBoundValues(scene, engine, this, defines, true, null, true)
      if (!defines.isDirty) {
        previous.frame = frame
        return true
      }
    }

    const ready = super.isReadyForSubMesh(mesh, part, instances)
    const linked = part.effect
    if (ready && linked && !part.materialDefines?.isDirty) {
      this.programs.set(part, {
        camera: camera.uniqueId, frame, mode: camera.mode, effect: linked, pipeline: linked.getPipelineContext(),
        wrapper: part._drawWrapper, geometry, metadata: meta,
      })
    } else this.programs.delete(part)
    return ready
  }
}
