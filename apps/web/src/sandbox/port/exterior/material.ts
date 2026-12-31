import { PushMaterial } from '@babylonjs/core/Materials/pushMaterial.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import type { Effect } from '@babylonjs/core/Materials/effect.js'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture.js'
import type { Matrix } from '@babylonjs/core/Maths/math.vector.js'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh.js'
import type { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh.js'
import type { Scene } from '@babylonjs/core/scene.js'
import { surfaceMaterial } from '../../../gpu/surfaces.ts'
import { glaze } from '../../light/glass.ts'
import type { inkTextures } from '../../light/marks.ts'
import type { LightFrame } from '../../light/pipeline.ts'
import type { Motion } from '../../light/motion.ts'
import { wallView } from '../../renderer/walls.ts'
import { RADIUS } from '../../simulation/schema.ts'
import type { Daylight } from '../../urban/daylight.ts'
import { lampGrid, type Flux } from '../irradiance.ts'
import { inspectionUniforms, inspectionSky, inspectionLamps, taskUniforms } from '../inspection.ts'
import { reliefs } from '../relief.ts'
import { plates } from '../plates.ts'
import { ShellSeries } from './series.ts'
import { exteriorSurface } from './surface.wgsl.ts'

type Print = ReturnType<typeof inkTextures>
type Labels = {
  map: BaseTexture
  ink: Print
  scale: readonly [number, number]
}
type TexturePair = { grain: BaseTexture; finish: BaseTexture }
type Sheets = Labels & TexturePair
type View = { portShare: number; frame: Pick<LightFrame, 'sunward' | 'weather'>; motion?: Motion }

const instances = 1,
  thin = 2,
  daylight = 4,
  opaque = 8,
  skyline = 16
const fitted = 32,
  panes = 64,
  vertical = 128,
  traffic = 256,
  inspection = 512,
  surveyed = 1024

/** A late survey or an arriving preview can change without dirtying the
 * mesh. Derive the variant directly from the published streams and state. */
export function shellLayout(mesh: AbstractMesh, copies: boolean, inspect = false, portShare = 0) {
  const meta = mesh.metadata
  let key = copies ? instances | (mesh.hasThinInstances ? thin : 0) : 0
  if (inspect) {
    key |= inspection
    if (reliefs.has(mesh)) key |= surveyed
  } else if (meta?.daylight) {
    key |= daylight
    if (meta.streetInstances && !meta.cityEntry) key |= opaque
    if (meta.cityShapes && copies) return key | skyline
  }
  // A complete solid shell can take part in early depth rejection. Keep
  // previews on the coverage program for their whole lifetime, including
  // the independent city handover after the launch field has arrived.
  if (!inspect && portShare >= 1 && !meta?.cityEntry) key |= opaque
  if (mesh.isVerticesDataPresent('portFace')) key |= fitted
  if (mesh.isVerticesDataPresent('motorPhase')) key |= traffic
  if (glaze(mesh).length) {
    key |= panes
    if (mesh.isVerticesDataPresent('profilePane')) key |= vertical
  }
  return key
}

function contract(key: number) {
  const attributes = ['normal']
  const uniformsNames = [
    'world',
    'viewProjection',
    'projection',
    'cameraPosition',
    'curvature',
    'sun',
    'portTime',
    'portClimate',
  ]
  const samplers: string[] = []
  if (!(key & opaque)) uniformsNames.push('portShare')
  if (key & skyline) {
    attributes.push('cityDrawing')
    uniformsNames.push('cityEye')
    samplers.push('cityShapes')
  } else {
    attributes.push('position', 'color', 'uv')
    uniformsNames.push('fluxScale', 'fluxOrigin', 'inkGrid', 'inkPlace', 'inkScale')
    samplers.push('sheet')
    if (key & inspection) {
      uniformsNames.push(...inspectionUniforms, ...taskUniforms)
      samplers.push('portScene')
      if (key & surveyed) {
        uniformsNames.push('partSpan')
        samplers.push('portHeights')
      }
    } else samplers.push('grainMap', 'finishMap')
    samplers.push('inkMap', 'inkFar', 'portFlux')
    if (key & fitted) {
      attributes.push('portFace')
      uniformsNames.push('legendGrid', 'legendPlace')
      samplers.push('legendMap', 'legendFar')
    }
    if (key & panes) {
      uniformsNames.push('mist', 'wet')
      if (key & vertical) attributes.push('profilePane')
      else attributes.push('pane', 'paneRise')
    }
    if (key & traffic) {
      attributes.push('motorPhase', 'motorDemand')
      if (!(key & inspection)) uniformsNames.push('motorSubject')
    }
  }
  if (key & instances) attributes.push('world0', 'world1', 'world2', 'world3')
  if (key & daylight) {
    samplers.push('citySurvey', 'cityRoofs')
    uniformsNames.push('canopyNear', 'canopyMid', 'canopyFar', 'cityFrame', 'cityGain')
    if (!(key & skyline)) {
      samplers.push('cityPosters')
      uniformsNames.push('projectionA', 'projectionB', 'projectionC', 'terminalOrigin', 'cityPixel')
    }
  }
  const names = [
    'INSTANCES',
    'THIN_INSTANCES',
    'CITY_COVER',
    'CITY_OPAQUE',
    'CITY_SHAPES',
    'PORT_FACE',
    'PANES',
    'PROFILE_PANES',
    'MOTOR_TRACTION',
    'INSPECTION',
    'SURVEYED_PARTS',
  ]
  const defines = names
    .filter((_, i) => key & (1 << i))
    .map((name) => '#define ' + name)
    .join('\n')
  const phase = key & skyline ? 'skyline' : key & opaque ? 'solid' : 'cutout'
  return { attributes, uniformsNames, samplers, defines, phase } as const
}
const contracts = new Map<number, ReturnType<typeof contract>>()
export function shellProgram(key: number) {
  let program = contracts.get(key)
  if (!program) contracts.set(key, (program = contract(key)))
  return program
}

/** A terminal emits physical surfaces for the shared light stage. A draw
 * wrapper holds one effect reference for its render pass. Do not share
 * that reference between meshes, which can stream out independently. */
export class TerminalMaterial extends PushMaterial {
  readonly terminalSurface = true
  readonly series?: ShellSeries
  private readonly grid: ReturnType<typeof lampGrid>
  private signs?: Print
  private readonly layouts = new WeakMap<Effect, number>()
  private readonly pending = new Map<number, Effect>()
  private render = -1
  private lastSurvey?: Daylight
  private transform = -1
  private readonly field: Flux
  readonly inspection: boolean
  private readonly view?: View
  private readonly sheets: Labels
  private readonly textures?: TexturePair

  constructor(scene: Scene, field: Flux, view: View, sheets: Sheets)
  constructor(scene: Scene, field: Flux, view: undefined, sheets: Labels)
  constructor(scene: Scene, field: Flux, view: View | undefined, sheets: Sheets | Labels) {
    super('Terminal • shell and glazing', scene)
    this.field = field
    this.view = view
    this.sheets = sheets
    this.inspection = !view
    if (view) {
      const series = this.series = new ShellSeries()
      const end = scene.onAfterRenderObservable.add(() => series.clear())
      this.onDisposeObservable.addOnce(() => { end.remove(); series.clear() })
    }
    if (view && 'grain' in sheets) this.textures = sheets
    this._shaderLanguage = ShaderLanguage.WGSL
    this.grid = lampGrid(field.site)
    this.fogEnabled = false
    if (view)
      surfaceMaterial(this, (part) => {
        const key = part?.effect && this.layouts.get(part.effect)
        if (key == null) throw Error('Terminal shell was registered without a surface layout')
        return shellProgram(key).phase
      })
    this.onDisposeObservable.addOnce(() => {
      this.signs?.map.dispose()
      this.signs?.small.dispose()
      for (const effect of this.pending.values()) if (!effect.isDisposed) effect.dispose()
      this.pending.clear()
    })
  }

  matches(mesh: Mesh, effect: Effect, copies: boolean) {
    return this.layouts.get(effect) === shellLayout(mesh, copies, this.inspection, this.view?.portShare)
  }

  override isReadyForSubMesh(mesh: AbstractMesh, part: SubMesh, copies = false) {
    const key = shellLayout(mesh, copies, this.inspection, this.view?.portShare)
    let effect = part.effect
    if (!effect || effect.isDisposed || this.layouts.get(effect) !== key) {
      const scene = this.getScene(),
        engine = scene.getEngine()
      const spec = shellProgram(key)
      const previous = effect
      const pending = this.pending.get(key)
      effect = pending && !pending.isDisposed ? pending : engine.createEffect(
        exteriorSurface,
        {
          attributes: spec.attributes,
          uniformsNames: spec.uniformsNames,
          samplers: spec.samplers,
          shaderLanguage: ShaderLanguage.WGSL,
          defines: spec.defines,
          fallbacks: null,
          onCompiled: this.onCompiled,
          onError: this.onError,
        },
        engine,
      )
      // At the last frame of a reveal the coverage shader already paints
      // every pixel. Keep that draw active while WebGPU compiles its solid
      // replacement. Share one pending reference across all matching parts.
      if (previous && !previous.isDisposed && (key & opaque) &&
          this.layouts.get(previous) === (key & ~opaque) && !effect.isReady()) {
        this.pending.set(key, effect)
        return this.ready(part, previous, copies)
      }
      this.pending.delete(key)
      this.layouts.set(effect, key)
      part.setEffect(effect, spec.defines, this._materialContext)
      // setEffect resets the draw context but leaves the old engine
      // reference alive. Release only our own, after its last submission.
      if (previous && !previous.isDisposed && this.layouts.has(previous))
        engine.onEndFrameObservable.addOnce(() => previous.dispose())
      this._notifyEffectCreated(effect, part)
      scene.resetCachedMaterial()
    }
    return this.ready(part, effect, copies)
  }

  private ready(part: SubMesh, effect: Effect, copies: boolean) {
    const ready = effect.isReady() && this.sheets.map.isReady()
    part._drawWrapper._wasPreviouslyReady = ready
    part._drawWrapper._wasPreviouslyUsingInstances = copies
    return ready
  }

  private print(effect: Effect, name: string, ink: Print) {
    effect.setTexture(name + 'Map', ink.map)
    effect.setTexture(name + 'Far', ink.small)
    effect.setFloat4(name + 'Grid', ...ink.grid)
    effect.setFloat4(name + 'Place', ...ink.place)
  }

  override bindForSubMesh(world: Matrix, mesh: Mesh, part: SubMesh) {
    const effect = part.effect!
    const key = this.layouts.get(effect)!
    const scene = this.getScene(),
      meta = mesh.metadata
    this._activeEffect = effect
    effect.setMatrix('world', world)
    if (key & surveyed) {
      const { bounds, texture } = reliefs.get(mesh)!
      effect.setFloat4('partSpan', bounds.width, bounds.height, bounds.bottom, bounds.top)
      effect.setTexture('portHeights', texture)
    }
    if (key & skyline) {
      effect.setTexture('cityShapes', meta.cityShapes)
      effect.setFloat4('cityEye', ...wallView(scene, mesh))
    }
    if (!(key & opaque))
      effect.setFloat(
        'portShare',
        Math.min(this.view?.portShare ?? mesh.visibility, meta?.cityEntry?.share ?? 1),
      )
    const transform = scene.getTransformMatrix()
    if (
      this.render !== scene.getRenderId() ||
      this.transform !== transform.updateFlag ||
      this.lastSurvey !== meta?.daylight ||
      this._mustRebind(scene, effect, part, mesh.visibility)
    ) {
      this.render = scene.getRenderId()
      this.transform = transform.updateFlag
      this.lastSurvey = meta?.daylight
      const frame = this.view?.frame
      effect.setMatrix('viewProjection', transform)
      effect.setMatrix('projection', scene.getProjectionMatrix())
      effect.setVector3('cameraPosition', scene.activeCamera!.globalPosition)
      effect.setFloat('curvature', 0.5 / RADIUS)
      effect.setFloat('portClimate', this.field.climate)
      effect.setFloat('portTime', this.field.time)
      if (key & traffic && !(key & inspection)) {
        const subject = this.view?.motion?.road
        if (subject) effect.setVector4('motorSubject', subject)
        else effect.setFloat4('motorSubject', 0, 0, 0, 0)
      }
      if (frame) effect.setVector3('sun', frame.sunward)
      else {
        inspectionSky(effect, scene)
        inspectionLamps(effect, this.field)
      }
      if (key & daylight) meta.daylight.bind(effect, !!(key & skyline))
      if (!(key & skyline)) {
        if (key & panes) {
          effect.setColor3('mist', scene.fogColor)
          const w = frame?.weather
          effect.setFloat2('wet', w?.wet ?? 0, w ? (w.time % 3600) * w.rain : 0)
        }
        if (key & fitted) {
          this.signs ??= plates(scene, this.field.site?.name ?? 'RANGE')
          this.print(effect, 'legend', this.signs)
        }
        this.print(effect, 'ink', this.sheets.ink)
        effect.setFloat2('inkScale', ...this.sheets.scale)
        effect.setTexture('sheet', this.sheets.map)
        if (this.textures) {
          effect.setTexture('grainMap', this.textures.grain)
          effect.setTexture('finishMap', this.textures.finish)
        }
        effect.setFloat3('fluxOrigin', ...this.grid.origin)
        effect.setFloat3('fluxScale', ...this.grid.scale)
        if (this.field.texture) effect.setTexture('portFlux', this.field.texture)
        else effect._bindTexture('portFlux', scene.getEngine().emptyTexture3D)
      }
    }
    this._afterBind(mesh, effect, part)
  }
}
