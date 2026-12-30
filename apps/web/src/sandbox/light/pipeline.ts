import { frameBudget } from '../optics/budget'
import { facadeInputs } from '../citykit/roadlights/streetscape'
import { Evening, eveningNames } from '../citykit/roadlights/afterDark'
import { cityWeatherUniforms } from '../citykit/glazing/rainShadow'
import { activeColumn } from '../citykit/glazing/air'
import { RADIUS } from '../simulation/body'
import { snowClearance } from '../renderer/snowReach'
import { GroundRain } from '../renderer/rainGround'
import { TerrainAir } from '../renderer/terrainAir'
import { bankReach } from './rings'
import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Engines/Extensions/engine.multiRender'
import '@babylonjs/core/Engines/Extensions/engine.renderTarget'
import { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import type { Effect } from '@babylonjs/core/Materials/effect'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import type { WebGLRenderTargetWrapper } from '@babylonjs/core/Engines/WebGL/webGLRenderTargetWrapper'
import type { Engine } from '@babylonjs/core/Engines/engine'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Material } from '@babylonjs/core/Materials/material'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { SubMesh } from '@babylonjs/core/Meshes/subMesh'
import { drawOrder } from '../renderer/order'
import { RenderingGroup } from '@babylonjs/core/Rendering/renderingGroup'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { surfaceMark } from './glsl'
import { pathGrid } from './pathGrid'
import { portOpening } from './portOpening'
import {
  cloudsOverShader,
  colourShader,
  filmShader,
  gatherShader,
  glareSizes,
  smoothShader,
  growShader,
  meterShader,
  preparedResolveShader,
  resolveShader,
  shadeShader,
  streetReturnShader,
  shrinkShader,
  traceShader,
} from './passes'
import { deepest, fittedCoat, mantle, uncovered } from './climate'
import { calmWeather, copyWeather, rainPoints, roofShader, soakShader, weatherTile, weatherVertex, type Weather } from './rain'
import { frostShader, grainShader, outlineShader, settleShader, skylineShader, SnowSheets, type Coat, type Placed } from './snow'
import { light, type Lamp } from './lamps'
import { cell_m, cells, grainSize, grainTile, highest_m, lay, stillGround, stirs, wrap, type Creeping } from './creep'
import { bankEye, Drifts } from './drifts'
import { Flakes, stillSky, type Airborne } from './flakes'
import { cloudCoverOf } from '../sky/cloudscape'
import { period, places } from './swarm'
import { lifts, Wash } from './wash'
import { canopyOf } from './canopy'
import { airflowOf } from '../particles/airflow'
import { Motion } from './motion'
import { minglesShader, shapeOf, shroudShader, stillAir, type Flow } from './shroud'
import { sunMapShader, sunMapSize, sunMapTiles, sunPlane, type SunPlane } from './sunmap'
import { clearAir, dustDepth, withoutDust, type DustyAir } from './dust'
import { COARSE, Haze, mistShader, type Air } from './haze'
import { openWeb, type Web } from './web'

/** A volume drawn over the shaded frame, such as valley haze. */
export type Veil = { wrapper: EffectWrapper; apply(effect: Effect): void; active(): boolean }
export type LightFrame = {
  site?: TransformNode
  /** A visible port retained on a neighbouring terrain chart. */
  raySite?: TransformNode
  /** A still-hidden port beneath a converging flight. Only the static
   * visibility maps may use this transform. Never move the sun, sky,
   * fuselage or currently displayed terrain into its local frame. */
  incoming?: TransformNode
  /** Height of the preview datum while the full terminal is disabled. */
  apronLevel?: number
  /** Which graded footprint can carry displaced banks at the apron datum. */
  snowField?: import('../berths/reserve').PortTheme
  /** Fixed to the world where there is no site, so that land and sea keep their
   * place in the past pictures while the ship flies over them. */
  ground?: TransformNode
  ship: TransformNode
  sunward: Vector3
  sun: Color3
  sky?: BaseTexture | null
  /** False while the simulation clock stands still. */
  running: boolean
  /** Pixels nearer than this move with the ship. */
  cabin: number
  bloom: number
  weather: Weather
  /** A draw hint only, based on physical support below the ship. */
  overWater?: boolean
  /** Whatever falls or blows around the lens. */
  airborne: Airborne
  /** Air around the ship, and the temperature of its parts from nose to drive. */
  flow: Flow
  skin: [number, number, number, number]
  char: number
  /** Rime on the ship, metres. */
  ice: number
  /** Haze over open ground: amount, wetness, sight in km, height of the ground. */
  haze: [number, number, number, number]
  /** Fine dust in the same air. */
  dust: DustyAir
  creep: Creeping
  /** The same air as the lamps see it. */
  air: Air
  /** Brightness of things painted for daylight, 1 on a clear morning. */
  shown: number
  /** Brightness of lit windows, panels and lamp light on surfaces, 1 by day. */
  kindled: number
}
/** West and north edge, width and depth of the area with roof heights, metres. */
const plan = [-1600, -1500, 3300, 3000] as const
// Include the slanted-face offset of rained() and the roof filter. This
// bound also works while the port is seen from a different, rotated chart.
const roofReach = Math.hypot(Math.max(-plan[0], plan[0] + plan[2]), Math.max(-plan[1], plan[1] + plan[3])) + 32
const HALF = Constants.TEXTURETYPE_HALF_FLOAT,
  BYTE = Constants.TEXTURETYPE_UNSIGNED_BYTE
const pipelines = new WeakMap<Scene, Pipeline>()
export const pipelineOf = (scene: Scene) => pipelines.get(scene)

export class Pipeline {
  readonly web: Web
  /** Complement of the unresolved skyline, only during port reveal. */
  portShare = 1
  /** Light of lamps and windows in the air. */
  readonly haze: Haze
  veil?: Veil
  view = 0
  exposure = 1
  private readonly fogTint = new Color3()
  /** How far the eye may open for a dark view, 0 to 1. */
  private open = 0
  private readonly budget = frameBudget()
  private projected = 0
  private departureAt = 1
  /** Count completed lighting passes, never elapsed time under the panel. */
  /** Advances only after the last full-screen draw has been submitted. */
  get filmSubmissions() { return this.projected }
  get presented() { return this.projected >= this.departureAt }
  /** Only the main opaque phase, after the jittered projection and clear. */
  get opaquePixels() {
    const t = this.targets
    return this.drawing && t && this.engine._currentRenderTarget === t.main ? t.w * t.h : 0
  }
  /** Development: draw one stage this many extra times to learn its cost. */
  extra: { stage: string; times: number } = { stage: '', times: 0 }
  readonly frame: LightFrame
  /** Flames and flares that light the surfaces around them. */
  readonly lamps = new Set<Lamp>()
  private readonly evening = new Evening()
  /** Vehicles and other bodies that move by themselves. */
  readonly motion = new Motion()
  private bodiesBefore = new Float32Array(0)
  private readonly scene: Scene
  private readonly engine: Engine
  private readonly quad: EffectRenderer
  private readonly stages: Record<
    'mist' | 'shroud' | 'cloudsOver' | 'mingle' | 'sunMap' | 'roof' | 'soak' | 'grain' | 'fern' | 'skyline' | 'outline' | 'settle' | 'trace' | 'gather' | 'smooth' | 'returnLight' | 'shade' | 'colour' | 'resolve' | 'shrink' | 'grow' | 'meter' | 'film',
    EffectWrapper
  >
  private targets?: ReturnType<Pipeline['allocate']>
  private count = 0
  /** Roof heights of the current site, renewed when its solids change. */
  private roof?: RenderTargetWrapper
  private roofed = -1
  /** Sunlight on the fixed solids, filled piece by piece. */
  private sunMap?: RenderTargetWrapper
  private sunPlane?: SunPlane
  private sunTile = 0
  private soaked = false
  private readonly groundRain = new GroundRain()
  private readonly terrainAir = new TerrainAir()
  bindTerrainAir(effect: Effect) {
    const { metadata, activeCamera } = this.scene
    this.terrainAir.bind(effect, this.opaquePixels && !metadata?.portCapture && !metadata?.reflectionGrain ? activeCamera : null)
  }
  /** Captures and launch warmups have no subsequent weather pass. */
  bindGroundRain(effect: Effect, terrain: boolean) {
    this.groundRain.bind(effect, !!this.opaquePixels && !this.scene.metadata?.portCapture, terrain)
  }
  private tiledTarget?: WebGLFramebuffer
  private tiledDisabled = false
  private buried = uncovered
  /** Only this draw's weather can retire the terrain underneath it. */
  get mantle() {
    return this.drawing ? this.buried : uncovered
  }
  private snow?: SnowSheets
  private drifts?: Drifts
  private flakes?: Flakes
  private readonly wash = new Wash()
  private creepGrain?: RawTexture
  private creepMap?: RawTexture
  private creepLaid = -1
  private readonly toCoat = Matrix.Identity()
  private hull?: ReturnType<typeof shapeOf>
  private readonly toShip = Matrix.Identity()
  private reset = true
  private freshPaths = true
  private historyAge = 0
  private solidRevision = -1
  private hadSky = false
  private drawing = false
  private wide = false
  private lit = false
  private readonly jitter = [0, 0]
  private grid = pathGrid(0)
  private readonly drawn = Matrix.Identity()
  private readonly lens = [1, 1, 0, 0]
  private readonly toWard = Matrix.Identity()
  private readonly toSite = Matrix.Identity()
  /** World to solid coordinates. Shared by ray queries and their moving actors. */
  readonly toSolids = Matrix.Identity()
  private readonly siteBefore = Matrix.Identity()
  private readonly shipBefore = Matrix.Identity()
  private readonly last = {
    view: Matrix.Identity(),
    screen: Matrix.Identity(),
    site: Matrix.Identity(),
    ship: Matrix.Identity(),
  }
  private moving = true
  private readonly writers = new WeakMap<Effect, boolean>()
  private readonly turns = new WeakMap<Effect, number>()
  private readonly backdrops = new WeakSet<AbstractMesh>()
  private readonly release: (() => void)[] = []

  constructor(scene: Scene, ship: TransformNode) {
    this.scene = scene
    this.engine = scene.getEngine() as Engine
    this.web = openWeb(scene)
    this.haze = new Haze(scene, this.engine, this.web)
    this.quad = new EffectRenderer(this.engine)
    this.frame = {
      ship,
      sunward: new Vector3(0, 1, 0),
      sun: new Color3(1, 1, 1),
      running: true,
      cabin: 0,
      bloom: 0.04,
      weather: calmWeather(),
      airborne: stillSky(),
      haze: [0, 0, 80, 0],
      dust: clearAir(),
      creep: stillGround(),
      air: { sight_m: 80000, cloud: 0, precipitation: 0, sunHeight: 0.5, sunshine: 1, forward: 0.6 },
      shown: 1,
      kindled: 1,
      flow: stillAir(),
      skin: [290, 290, 290, 290],
      char: 0,
      ice: 0,
    }
    const stage = (name: string, fragmentShader: string, uniformNames: string[], samplerNames: string[], vertexShader?: string) =>
      new EffectWrapper({
        engine: this.engine,
        name: 'Light • ' + name,
        ...(vertexShader && { vertexShader, attributeNames: [] }),
        // The declared outputs replace the default one.
        fragmentShader: fragmentShader.replace('in vec2 vUV', 'varying vec2 vUV'),
        uniformNames,
        samplerNames,
      })
    const eye = ['lens', 'clip', 'observer'],
      main = ['depthMap', 'emission', 'surfaceNormal', 'surfaceBase', 'surfaceMeta']
    const above = ['toSite', 'plan', 'fall', 'pile'],
      sunny = ['sunAcross', 'sunUp', 'sunToward', 'sunBox']
    this.stages = {
      shroud: stage(
        'hot air',
        shroudShader,
        [...eye, 'low', 'extent', 'ahead', 'sunLight', 'skyLight', 'toShip', 'air', 'heat', 'frame'],
        ['depthMap', 'hull'],
      ),
      mist: stage('light in the air', mistShader, [...eye, 'full'], ['lit', 'halo', 'core', 'depthMap']),
      cloudsOver: stage('clouds over the ground', cloudsOverShader,
        [...eye, 'cloudView', 'sunward', 'cloudy', 'aloft', 'planetKm', 'landView', 'landReach', 'aboveCity', 'airMass'],
        ['depthMap', 'surfaceMeta', 'cloudLight', 'cloudAway', 'landLight']),
      mingle: stage('hot air over the frame', minglesShader, [], ['lit', 'air']),
      sunMap: stage('sun map', sunMapShader, ['roots', ...sunny], ['web']),
      roof: stage('roofs', roofShader, ['roots', 'plan'], ['web']),
      soak: stage(
        'rain on surfaces',
        soakShader,
        [...eye, 'full', ...above, ...cityWeatherUniforms, 'tide', 'toShip', 'toCoat', 'stream', 'ice', 'chill', 'yard', 'portShare', 'liquid', 'sunward', 'most', 'shipSheet', 'coatSheet', 'nearTiles', 'wideTiles', 'deposit', 'snowWind', 'snowShare', 'detailGrain', 'weatherTiles'],
        ['depthMap', 'surfaceNormal', 'surfaceBase', 'surfaceMeta', 'roof', 'nearHeights', 'nearBed', 'wideHeights', 'wideBed', 'shipHeights', 'shipBed', 'coatHeights', 'coatBed', 'snowGrain', 'frostFern'],
        weatherVertex,
      ),
      grain: stage('snow grain', grainShader, [], []),
      fern: stage('frost feathers', frostShader, [], []),
      skyline: stage('heights for snow', skylineShader, ['roots', 'piece', 'texel'], ['web']),
      outline: stage('heights of one solid', outlineShader, ['roots', 'piece', 'texel'], ['web']),
      settle: stage('snow settling', settleShader, ['piece', 'texel', 'bed', 'scars', 'deposit', 'roots', 'WIND'], ['heights', 'web']),
      trace: stage(
        'paths',
        traceShader,
        [...eye, 'full', 'frame', 'pathGrid', 'roots', 'toSite', 'streetRise', 'chartBend', 'terminalLow', 'terminalHigh', 'sunward', 'sunLight', 'skyMips', 'sunSpread', 'shown', 'plan', 'sunMapped', 'portShare', 'sparing', 'grounded', 'kindled', 'lunar', 'urbanNight', 'streetLens', ...facadeInputs, 'siteBefore', 'shipBefore', ...sunny],
        [...main, 'web', 'sky', 'roof', 'sunMap', 'bouncePast', 'guidePast'],
      ),
      gather: stage(
        'history',
        gatherShader,
        [...eye, 'siteBefore', 'shipBefore', 'full', 'pathGrid', 'reset', 'moving'],
        ['bounceNow', 'mirrorNow', 'guideNow', 'bouncePast', 'mirrorPast', 'guidePast', 'surfaceBase'],
      ),
      smooth: stage(
        'wavelet',
        smoothShader,
        [...eye, 'full', 'stride', 'level', 'pathCorner', 'streetLens'],
        ['bounceMap', 'mirrorMap', 'guideMap', 'countMap', 'surfaceBase', 'surfaceMeta'],
      ),
      returnLight: stage(
        'Street bounce',
        streetReturnShader,
        [...eye, 'full', 'kindled'],
        [...main, 'pools', 'poolWays'],
      ),
      shade: stage(
        'shading',
        shadeShader,
        [...eye, 'full', 'sunward', 'sunLight', 'fogTint', 'skyMips', 'shown', 'kindled', 'pooled', 'fogDensity', 'airMass', 'cityLayer', 'streetLens', ...facadeInputs, ...eveningNames, 'dust', 'dustTone', 'fogBank', 'whirls', 'whirlTurn', 'view', 'toShip', 'skinK', 'stream', 'lamps', 'lampFrom', 'lampTo', 'lampColor', 'lampPair', 'toSite', 'creepAt', 'creepWind', 'creepRun', 'creepWay', 'creepShift', 'creepLifts', 'creepJet', 'creepBlown', 'cloudBody', 'cloudStyle', 'cloudKind', 'cloudLens'],
        [...main, 'bounceMap', 'mirrorMap', 'guideMap', 'sky', 'pools', 'poolWays', 'nearLight', 'cloudMap', 'creepMap', 'creepGrain'],
      ),
      resolve: stage(
        'supersampling',
        preparedResolveShader,
        [...eye, 'siteBefore', 'shipBefore', 'full', 'target', 'jitter', 'age', 'moving', 'shipDepth', 'gale', 'bodies', 'bodyBefore', 'cloudView', 'cloudy', 'planet'],
        ['lit', 'past', 'surfaceMeta', 'depthMap', 'cloudLight', 'cloudAway', 'emission'],
      ),
      colour: stage('temporal colour', colourShader, [], ['lit']),
      shrink: stage('glare down', shrinkShader, ['pitch', 'first', 'streetScatter'], ['source', 'lamps']),
      grow: stage('glare up', growShader, ['pitch', 'spread'], ['source', 'below']),
      meter: stage('exposure', meterShader, ['open', 'glareScale'], ['glare']),
      film: stage(
        'film',
        filmShader,
        ['pitch', 'glareScale', 'bloom', 'frame', 'exposure', 'raw'],
        ['source', 'glow', 'meter'],
      ),
    }
    this.hook()
    pipelines.set(scene, this)
  }

  /** Let a blended material fade where it meets a surface (see softEdge). */
  soften(material: Material) {
    const bound = material.onBindObservable.add(() => {
      const { guide } = this
      if (guide) material.getEffect()?._bindTexture('surfaceGuide', guide)
    })
    return () => material.onBindObservable.remove(bound)
  }
  /** Surfaces of this frame at half the size: z is the depth along the view axis. */
  get guide() {
    return this.targets?.paths.textures![2]
  }

  /** Learn the shape of the ship again after its parts changed. */
  shape(meshes: readonly Mesh[]) {
    this.hull?.texture.dispose()
    this.hull = meshes.length ? shapeOf(this.scene, meshes) : undefined
  }
  private aboard(effect: Effect) {
    const { ahead } = this.frame.flow
    effect.setMatrix('toShip', this.toShip)
    effect.setFloat4('stream', ahead[0], ahead[1], ahead[2], this.frame.char)
  }

  /** Forget the past after a jump in place, time or scene. */
  cut() {
    this.reset = true
  }

  /** Only an accepted flight reset forgets the weather at the old site.
   * Camera cuts and opening or dismissing the map must keep the snow. */
  restartWeather() {
    this.wash.restart()
    this.snow?.restart()
    canopyOf(this.scene).restart()
    this.frame.creep.creep.clear()
    this.frame.creep.dry = 0
    this.frame.weather = calmWeather()
    this.frame.airborne = stillSky()
    this.frame.dust = clearAir()
  }

  /** Place of a solid in the frame. The graphics chip skips what a finished
   * solid hides, but not behind a surface that may still discard a pixel. The
   * ground has the dearest pixels of all, so plants, stones and buildings hide
   * what they can of it first. Each change between old and new materials also
   * costs a store of all targets. */
  private turn(part: SubMesh) {
    const material = part.getMaterial(),
      effect = part.effect
    if (!material || !effect) return 2
    if (material.disableDepthWrite) {
      const mesh = part.getMesh() as Mesh
      if (!this.backdrops.has(mesh)) {
        this.backdrops.add(mesh)
        // The sky is a small sphere around the lens. Push it behind everything.
        const gl = this.engine._gl as WebGL2RenderingContext
        const before = mesh.onBeforeRenderObservable.add(() => {
          if (this.drawing) gl.depthRange(1, 1)
        })
        const after = mesh.onAfterRenderObservable.add(() => gl.depthRange(0, 1))
        this.release.push(() => {
          before?.remove()
          after?.remove()
        })
      }
      return 3
    }
    let turn = this.turns.get(effect)
    if (turn === undefined) {
      const source = effect.fragmentSourceCode
      // Water spans the entire chart, even under hundreds of metres of dry
      // terrain. Let the actual opaque shoreline and docks reject hidden
      // fragments before evaluating ice, swell, spray and caustics.
      turn = !source.includes(surfaceMark) ? 2
        : material.name === 'Swell and whitecaps' ? 1.75
        : material.name.endsWith(' ecology') ? 1.5
        : /\bdiscard\b/.test(source) ? 1 : 0
      if (effect.isReady()) this.turns.set(effect, turn)
    }
    return turn
  }

  /** Metres from the eye to the near side of a part. */
  private near(part: SubMesh) {
    // Visibility can shorten a whole-mesh draw to an index prefix. During
    // that draw Babylon no longer treats it as global, but it never created
    // a separate bound for it. The owning volume still encloses the prefix.
    const bounds = part.getBoundingInfo() ?? part.getMesh().getBoundingInfo()
    const { centerWorld: c, radiusWorld } = bounds.boundingSphere,
      eye = this.scene.activeCamera!.globalPosition
    return Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z) - radiusWorld
  }

  private hook() {
    const { scene, engine } = this
    const gl = engine._gl as WebGL2RenderingContext
    const all = [0, 1, 2, 3].map((i) => gl.COLOR_ATTACHMENT0 + i),
      one = [gl.COLOR_ATTACHMENT0, gl.NONE, gl.NONE, gl.NONE]
    // WebGL refuses a draw whose shader leaves an enabled target unwritten.
    const enable = engine.enableEffect
    engine.enableEffect = (effect) => {
      enable.call(engine, effect)
      if (!this.drawing) return
      const current = (engine as unknown as { _currentEffect: Effect | null })._currentEffect
      if (!current) return
      let writes = this.writers.get(current)
      if (writes === undefined) {
        writes = current.fragmentSourceCode.includes(surfaceMark)
        if (current.isReady()) this.writers.set(current, writes)
      }
      if (writes !== this.wide) {
        this.wide = writes
        gl.drawBuffers(writes ? all : one)
      }
    }
    this.release.push(() => (engine.enableEffect = enable))
    const order = drawOrder<SubMesh>(p => this.turn(p), RenderingGroup.PainterSortCompare, p => this.near(p))
    // Pieces of one material, such as the tiles of the ground, start with the
    // nearest. Hills behind hills then cost next to nothing.
    scene.setRenderingOrder(0, order.compare)
    this.release.push(() => scene.setRenderingOrder(0, null))
    const camera = () => scene.activeCamera!
    const open = portOpening(scene, engine)
    const begin = scene.onBeforeDrawPhaseObservable.add(() => {
      order.begin()
      if (!this.ready()) return
      const status = engine.getRenderingCanvas()?.dataset
      const launching = status?.launch === 'preparing'
      this.web.update(launching ? 26 : 6, launching, launching && status.scenery === 'loading')
      if (launching && this.web.complete && this.web.hasStatic && this.solidRevision !== this.web.revision) {
        // The first full tree resets temporal history. Give it the eight
        // frames of the sun survey even at night. Snow needs two initial
        // height surveys before its eight-step blend can finish.
        this.departureAt = this.projected + (deepest(this.frame.weather) > 0 ? 10 : 8)
      }
      this.prepare(camera())
      this.haze.prepare(this.frame.site, camera().globalPosition)
      const t = this.targets!
      engine.bindFramebuffer(t.main)
      gl.drawBuffers(all)
      // Before clearing the frame, with the same targets as in flight.
      // Transparent signs normally draw on the lit image, before bloom.
      if (launching) open((blended, draw) => {
        if (!blended) return draw()
        this.depthTest(true)
        try {
          draw()
        } finally {
          this.depthTest(false)
          engine.bindFramebuffer(t.main)
          gl.drawBuffers(all)
        }
      })
      engine.setColorWrite(true)
      engine.applyStates()
      gl.colorMask(true, true, true, true)
      gl.depthMask(true)
      const c = scene.clearColor
      gl.clearBufferfv(gl.COLOR, 0, [c.r, c.g, c.b, 1])
      for (let i = 1; i < 4; i++) gl.clearBufferfv(gl.COLOR, i, [0, 0, 0, 0])
      gl.clearBufferfv(gl.DEPTH, 0, [1])
      gl.drawBuffers(one)
      engine.wipeCaches(true)
      this.wide = false
      this.drawing = true
      this.lit = false
      const group = scene.renderingManager.getRenderingGroup(0)
      if (group && !group.onBeforeTransparentRendering)
        group.onBeforeTransparentRendering = () => this.light()
    })
    const end = scene.onAfterDrawPhaseObservable.add(() => {
      if (!this.drawing && !this.lit) return
      if (!this.lit) this.light()
      this.lit = false
      this.finish()
      scene.updateTransformMatrix()
    })
    const before = scene.onBeforeRenderObservable.add(() => {
      this.web.deckHeight = this.placeSolids()?.position.y ?? 0
      const { weather, site, sunward } = this.frame,
        lens = scene.activeCamera
      if (!this.drifts && !(weather.snowDepth > 0.02 && site)) return
      this.drifts ??= new Drifts(scene, () => this.snow)
      if (!lens) return
      // Its first beds come from the frame before.
      const tall = this.targets?.h ?? engine.getRenderHeight(true)
      this.drifts.update(this.web.usable && this.snow?.matches(this.web.root, this.web.texture?.getInternalTexture(), this.web.staticRevision) && this.ready() ? site : undefined, weather.snowDepth, weather.deposit, sunward, lens.globalPosition, (2 * Math.tan(lens.fov / 2)) / tall, this.portShare, this.frame.snowField ?? (weather.yard > .5 ? 'ice' : 'alpine'))
    })
    const restored = engine.onContextRestoredObservable.add(() => {
      this.tiledTarget = undefined
      this.tiledDisabled = false
      this.projected = 0
      this.departureAt = 1
      this.reset = true
      this.roofed = -1
      this.sunPlane = undefined
      this.budget.reset()
    })
    this.release.push(() => {
      restored.remove()
      begin.remove()
      end.remove()
      before.remove()
    })
  }

  /** Run before the vessel and shield copy their poses. Ground and water
   * carry a separate moving anchor for reprojection and weather. */
  private placeSolids() {
    const { site, raySite } = this.frame
    const root = site?.isEnabled() ? site : raySite?.isEnabled() ? raySite : undefined
    if (root) root.computeWorldMatrix(true).invertToRef(this.toSolids)
    else if (!this.toSolids.isIdentity()) Matrix.IdentityToRef(this.toSolids)
    return root
  }

  ready() {
    return Object.values(this.stages).every((s) => s.effect.isReady())
  }

  private allocate(width: number, height: number, output?: {
    meter: RenderTargetWrapper, image: RenderTargetWrapper[], glow: RenderTargetWrapper[], wide: RenderTargetWrapper[],
  }) {
    const { engine } = this
    const w = Math.max(2, Math.round(this.budget.size.width / 2) * 2)
    const h = Math.max(2, Math.round(this.budget.size.height / 2) * 2)
    const many = (label: string, size: { width: number; height: number }, types: number[], depth = false, linear = false) =>
      engine.createMultipleRenderTarget(
        size,
        {
          label,
          textureCount: types.length,
          types,
          samplingModes: types.map(() => (linear ? 2 : 1)),
          formats: types.map(() => Constants.TEXTUREFORMAT_RGBA),
          generateDepthBuffer: depth,
          generateDepthTexture: depth,
          depthTextureFormat: Constants.TEXTUREFORMAT_DEPTH32_FLOAT,
          generateMipMaps: false,
        },
        false,
      )
    const single = (label: string, size: { width: number; height: number }) =>
      engine.createRenderTargetTexture(size, {
        label,
        type: HALF,
        format: Constants.TEXTUREFORMAT_RGBA,
        samplingMode: 2,
        generateDepthBuffer: false,
        generateMipMaps: false,
      })
    const size = { width: w, height: h },
      half = { width: w / 2, height: h / 2 }
    const main = many('surfaces', size, [HALF, BYTE, BYTE, BYTE], true)
    // The depth attachment is appended after the colour targets.
    const depth = main.textures![4]
    // Resolution feedback only resizes the surface and light buffers.
    // Resolve history, the exposure meter and both glare chains use
    // physical output pixels, independent of this frame's inner size.
    const glow: RenderTargetWrapper[] = output?.glow ?? [],
      wide: RenderTargetWrapper[] = output?.wide ?? []
    if (!output) glareSizes(width, height).forEach((extent, i, chain) => {
      glow.push(single('glare', extent))
      if (i + 1 < chain.length) wide.push(single('glare spread', extent))
    })
    return {
      width,
      height,
      w,
      h,
      main,
      depth,
      soak: undefined as RenderTargetWrapper | undefined,
      air: undefined as RenderTargetWrapper | undefined,
      meter: output?.meter ?? single('exposure', { width: 1, height: 1 }),
      lit: single('lit', size),
      hazy: single('hazy', size),
      halo: single('halos', { width: Math.ceil(w / COARSE), height: Math.ceil(h / COARSE) }),
      core: single('lamps', size),
      pool: many('lamp light', { width: Math.ceil(w / COARSE), height: Math.ceil(h / COARSE) }, [HALF, HALF]),
      paths: many('paths', half, [HALF, HALF, HALF]),
      past: [0, 1].map(() => many('path history', half, [HALF, HALF, HALF])),
      wave: [0, 1].map(() => many('wavelet', half, [HALF, HALF])),
      image: output?.image ?? [0, 1].map(() => single('supersampled', { width, height })),
      glow,
      wide,
      glareX: width / (4 * glow[0].width),
      glareY: height / (4 * glow[0].height),
    }
  }
  private free(width = 0, height = 0) {
    const t = this.targets
    if (!t) return
    t.soak?.dispose()
    t.air?.dispose()
    for (const x of [t.main, t.lit, t.hazy, t.halo, t.core, t.pool, t.paths, ...t.past, ...t.wave])
      x.dispose()
    this.targets = undefined
    this.freshPaths = true
    const {meter, image, glow, wide} = t
    if (width === t.width && height === t.height) return {meter, image, glow, wide}
    for (const x of [meter, ...image, ...glow, ...wide]) x.dispose()
    this.reset = true
  }

  private prepare(camera: Camera) {
    const { engine, scene, frame, last } = this
    this.buried = frame.site ? uncovered : mantle(frame.weather, camera.minZ)
    const width = engine.getRenderWidth(true),
      height = engine.getRenderHeight(true)
    const canvas = engine.getRenderingCanvas()
    // Shader compilation, asset preparation and hidden tabs are not evidence
    // that the GPU should draw fewer pixels. Measure sustained flight instead.
    const stable = canvas?.dataset.state === 'ready' && canvas.dataset.scenery !== 'loading'
    const changed = this.budget.update(width, height, engine.getDeltaTime(), true, stable)
    if (changed || this.targets?.width !== width || this.targets.height !== height) {
      const output = this.free(width, height)
      this.targets = this.allocate(width, height, output)
      if (canvas) {
        canvas.dataset.renderSize = this.targets.w + 'x' + this.targets.h
        canvas.dataset.optics = 'temporal'
      }
    }
    const { w, h } = this.targets
    this.grid = pathGrid(++this.count)
    this.jitter[0] = this.grid.jx
    this.jitter[1] = this.grid.jy
    const view = camera.getViewMatrix(),
      straight = camera.getProjectionMatrix()
    // Motion since the last frame, for the ground and for the ship.
    const fixed = [frame.site, frame.ground].find((node) => node?.isEnabled())
    const site = fixed?.computeWorldMatrix(true) ?? Matrix.IdentityReadOnly
    const roof = frame.site ? site : frame.raySite?.getWorldMatrix()
    this.groundRain.prepare(frame.weather, frame.haze[1], camera.minZ, RADIUS,
      roof?.m[12] ?? 0, roof?.m[14] ?? 0, roof ? roofReach : 0)
    const ship = frame.ship.computeWorldMatrix(true)
    const screen = view.multiply(straight)
    const back = Matrix.Invert(site as Matrix)
    this.toSite.copyFrom(back)
    back.multiplyToRef(last.site, this.siteBefore)
    this.siteBefore.multiplyToRef(last.screen, this.siteBefore)
    ship.invertToRef(this.toShip)
    this.toShip.multiplyToRef(last.ship, this.shipBefore)
    this.shipBefore.multiplyToRef(last.screen, this.shipBefore)
    const same = (a: Matrix, b: Matrix) => {
      for (let i = 0; i < 16; i++) if (Math.abs(a.m[i] - b.m[i]) > 1e-5 * Math.max(1, Math.abs(b.m[i]))) return false
      return true
    }
    const still = !frame.running && same(screen, last.screen) && same(site as Matrix, last.site) && same(ship, last.ship)
    if (still !== !this.moving) this.moving = !still
    this.bodiesBefore = this.motion.advance(last.screen)
    last.screen.copyFrom(screen)
    last.site.copyFrom(site as Matrix)
    last.ship.copyFrom(ship)
    // Shift the frustum by less than a pixel. In a right-handed projection
    // the depth is -z, so a positive entry moves the image the other way.
    this.drawn.copyFrom(straight)
    this.drawn.setRowFromFloats(
      2,
      straight.m[8] - (2 * this.jitter[0]) / w,
      straight.m[9] - (2 * this.jitter[1]) / h,
      straight.m[10],
      straight.m[11],
    )
    this.lens[0] = 1 / straight.m[0]
    this.lens[1] = 1 / straight.m[5]
    this.lens[2] = this.drawn.m[8]
    this.lens[3] = this.drawn.m[9]
    scene.setTransformMatrix(view, this.drawn)
    this.terrainAir.prepare(camera, this.drawn, this.lens, w, h, frame, this.view, RADIUS)
  }

  /** Blended meshes test against the depth that the shading pass reads. A
   * texture cannot be both at once, so it is attached only in between. */
  private depthTest(on: boolean) {
    const gl = this.engine._gl as WebGL2RenderingContext
    const { lit, depth } = this.targets!
    this.engine.bindFramebuffer(lit)
    gl.framebufferTexture2D(
      gl.FRAMEBUFFER,
      gl.DEPTH_ATTACHMENT,
      gl.TEXTURE_2D,
      on ? (depth._hardwareTexture!.underlyingResource as WebGLTexture) : null,
      0,
    )
  }
  private drawn_ = { name: '', target: null as RenderTargetWrapper | null, effect: null as Effect | null }
  private submit(points: number) {
    if (points) this.engine.drawArraysType(Constants.MATERIAL_PointListDrawMode, 0, points)
    else this.quad.draw()
  }
  private draw(points = 0) {
    this.submit(points)
    const { stage, times } = this.extra
    if (stage !== this.drawn_.name || !this.drawn_.target || !this.drawn_.effect) return
    // Tiled hardware skips a draw that the next one covers, so each copy
    // gets a render pass of its own.
    const gl = this.engine._gl as WebGL2RenderingContext
    // Neither clear a live glare input nor repeat into the target just cleared.
    const other = stage === 'meter' ? this.targets!.glow[0] : this.targets!.meter
    for (let i = 0; i < times; i++) {
      this.engine.bindFramebuffer(other)
      gl.clear(gl.COLOR_BUFFER_BIT)
      this.engine.bindFramebuffer(this.drawn_.target)
      this.quad.setViewport()
      this.quad.bindBuffers(this.drawn_.effect)
      this.submit(points)
    }
  }
  private bind(name: keyof Pipeline['stages'], target: RenderTargetWrapper | null) {
    const { engine, quad } = this,
      wrapper = this.stages[name]
    // Measure both grids together, retaining the actual program for repeated draws.
    this.drawn_.effect = wrapper.effect
    if (name === 'colour') name = 'resolve'
    this.drawn_.name = name
    this.drawn_.target = target
    if (target) engine.bindFramebuffer(target)
    else engine.restoreDefaultFramebuffer()
    const gl = engine._gl as WebGL2RenderingContext
    if (target?.isMulti) gl.drawBuffers(target.textures!.map((_, i) => gl.COLOR_ATTACHMENT0 + i))
    quad.setViewport()
    engine.setAlphaMode(Constants.ALPHA_DISABLE)
    quad.applyEffectWrapper(wrapper)
    engine.setDepthWrite(false)
    return wrapper.effect
  }
  private see(effect: Effect) {
    const camera = this.scene.activeCamera!
    effect.setFloat4('lens', this.lens[0], this.lens[1], this.lens[2], this.lens[3])
    effect.setFloat2('clip', camera.minZ, camera.maxZ)
    effect.setMatrix('observer', camera.getWorldMatrix())
  }
  private surfaces(effect: Effect) {
    const t = this.targets!
    const set = (name: string, texture: InternalTexture) => effect._bindTexture(name, texture)
    set('depthMap', t.depth)
    set('emission', t.main.textures![0])
    set('surfaceNormal', this.skin(1))
    set('surfaceBase', this.skin(2))
    set('surfaceMeta', this.skin(3))
    effect.setFloat2('full', t.w, t.h)
  }

  /** Normal (1), colour and roughness (2), or metal, sunlight share, occlusion
   * and kind (3), after the weather. The weather may leave the last one out. */
  private skin(i: 1 | 2 | 3) {
    const t = this.targets!
    return (this.soaked && t.soak!.textures![i - 1]) || t.main.textures![i]
  }
  /** The city chart has its own centre and a pre-curvature elevation.
   * Do not use the port origin or yesterday's roof map across a flight. */
  private bindShelter(effect: Effect) {
    const ward = activeColumn(this.scene)
    const region = ward?.canopy
    if (!ward || !region || !(region.roofs + region.streets)) {
      effect.setFloat4('localCeiling', 0, 0, 0, 0)
      return
    }
    ward.root.computeWorldMatrix().invertToRef(this.toWard)
    effect.setMatrix('localMap', this.toWard)
    effect.setFloat4('localCeiling', region.roofs, region.streets, .5 / RADIUS, ward.amount)
    effect.setFloatArray4('localSection', region.rows)
  }

  private weather(effect: Effect) {
    this.bindShelter(effect)
    const { wet, rain, snowDepth, pack, time, tide } = this.frame.weather
    effect.setMatrix('toSite', this.toSite)
    effect.setFloat4('plan', ...plan)
    const most = deepest(this.frame.weather),
      [high, from, full] = pack
    effect.setFloat4('fall', wet, rain, most, time % 3600)
    effect.setFloat4('pile', most ? snowDepth / most : 0, most ? Math.min(1, high / most) : 0, from, full)
    effect.setFloat3('tide', ...tide, 0.5 / RADIUS)
    effect._bindTexture('roof', (this.frame.site && this.roof?.texture) ?? this.engine.emptyTexture)
  }
  /** The raw and weathered targets are distinct, single-sampled RGBA8 groups.
   * The viewport is in target pixels, unrelated to the canvas' CSS extent.
   * A clipped blit can leave an MRT attachment unwritten on ANGLE. */
  private wetSquares(effect: Effect, points: number) {
    const { engine } = this, gl = engine._gl as WebGL2RenderingContext
    const { main, soak, w, h } = this.targets!
    const source = (main as WebGLRenderTargetWrapper)._framebuffer
    const target = (soak as WebGLRenderTargetWrapper)._framebuffer
    const v = engine.currentViewport
    if (!source || !target || source === target || main.samples !== 1 || soak!.samples !== 1 ||
        !v || v.x !== 0 || v.y !== 0 || v.width !== 1 || v.height !== 1 ||
        gl.isContextLost() || gl.isEnabled(gl.SCISSOR_TEST)) return false
    const first = target !== this.tiledTarget
    if (first) {
      const range = gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE) as Float32Array | null
      if (!range || range[0] > weatherTile || range[1] < weatherTile) {
        this.tiledDisabled = true
        return false
      }
    }
    copyWeather(gl, source, target, w, h)
    effect.setFloat('weatherTiles', 1)
    this.draw(points)
    // Probe the actual attachment combination once, including after a resize
    // or context restoration. On failure redraw this very frame conventionally.
    if (first && gl.getError() !== gl.NO_ERROR) {
      this.tiledDisabled = true
      return false
    }
    this.tiledTarget = target
    return true
  }
  private rain() {
    const { engine, web } = this
    const { wet, tide } = this.frame.weather,
      snowDepth = deepest(this.frame.weather)
    this.soaked = false
    this.canopy()
    const { ice } = this.frame
    const survey = this.frame.site ?? this.frame.incoming
    if (!survey || !web.hasStatic) {
      // A moving ship in the wilderness needs weather and its own frost,
      // but no site-sized shelter or solar cache from a previous port.
      this.roof?.dispose()
      this.roof = undefined
      this.sunMap?.dispose()
      this.sunMap = this.sunPlane = undefined
    }
    // Open country can show rain and the seasonal snow line on the first
    // frame. Roof maps and fitted coats need the actual traced scene.
    const traced = web.usable
    if (traced && survey && web.hasStatic && (!this.roof || this.roofed !== web.staticRevision)) {
      this.roof ??= engine.createRenderTargetTexture(
        { width: 2048, height: 2048 },
        {
          label: 'roofs',
          type: HALF,
          format: Constants.TEXTUREFORMAT_R,
          samplingMode: 1,
          generateDepthBuffer: false,
          generateMipMaps: false,
        },
      )
      this.roofed = web.staticRevision
      this.sunPlane = undefined
      const effect = this.bind('roof', this.roof)
      // Movers do not shelter anything for long.
      effect.setFloat4('roots', web.root, 0, 0, 1)
      effect.setFloat4('plan', ...plan)
      effect._bindTexture('web', web.texture!.getInternalTexture())
      this.draw()
    }
    const { weather } = this.frame
    const { hoar, shipSnow, shipWet, deposit, liquid, yard } = weather
    const t = this.targets!
    const coating = snowDepth > 0 || hoar > 0 || shipSnow > 0
    const weathered = coating || wet > 0.01 || ice > 0 || shipWet > 0.01 || tide[1] > 0 || this.groundRain.needsSoak
    // On a dry departure the first patch of cold air can be seconds
    // away. Exercise the actual driver variant under the launch cover
    // without replacing even one pixel of the dry g-buffer.
    const preparing = !t.soak && this.frame.haze[0] > 0 &&
      engine.getRenderingCanvas()?.dataset.launch === 'preparing'
    if (!weathered && !preparing) return
    t.soak ??= engine.createMultipleRenderTarget(
      { width: t.w, height: t.h },
      {
        label: 'weathered surfaces',
        textureCount: 3,
        types: [BYTE, BYTE, BYTE],
        samplingModes: [1, 1, 1],
        formats: [Constants.TEXTUREFORMAT_RGBA, Constants.TEXTUREFORMAT_RGBA, Constants.TEXTUREFORMAT_RGBA],
        generateDepthBuffer: false,
        generateMipMaps: false,
      },
      false,
    )
    const snow = (this.snow ??= new SnowSheets(engine))
    const lens = this.scene.activeCamera!.globalPosition
    const eye = bankEye(lens, this.toSite)
    const parked = traced && this.frame.site && snowDepth > 0 ? this.parked(eye) : undefined
    if (!coating && (preparing || ice > 0)) {
      snow.textures((name, target) => this.bind(name, target), () => this.draw())
    }
    if (coating) {
      this.scour(snow)
      snow.advance(
        (name, target) => this.bind(name, target),
        () => this.draw(),
        traced
          ? { root: web.root, texture: web.texture!.getInternalTexture()!, revision: web.staticRevision }
          : { root: -1, texture: engine.emptyTexture },
        eye,
        Math.max(snowDepth, shipSnow),
        yard,
        deposit,
        traced && fittedCoat(shipSnow, snowDepth) ? this.shipCoat() : undefined,
        parked,
        weather.blow,
        traced && !preparing
          ? snowClearance(weather, ice, this.scene.activeCamera!.getWorldMatrix().m, this.toSite.m,
              RADIUS, Math.max(bankReach('near'), bankReach('wide')))
          : -Infinity,
      )
    }
    const effect = this.bind('soak', t.soak)
    effect._bindTexture('depthMap', t.depth)
    effect._bindTexture('surfaceNormal', t.main.textures![1])
    effect._bindTexture('surfaceBase', t.main.textures![2])
    effect._bindTexture('surfaceMeta', t.main.textures![3])
    effect.setFloat2('full', t.w, t.h)
    this.see(effect)
    this.weather(effect)
    this.aboard(effect)
    snow.bind(effect, parked)
    effect.setMatrix('toCoat', this.toCoat)
    effect.setVector3('sunward', this.frame.sunward)
    effect.setFloat4('chill', hoar, shipSnow, shipWet, this.frame.site?.isEnabled() ? 0 : this.frame.apronLevel ?? 0)
    effect.setFloat2('snowWind', weather.blow[0], weather.blow[1])
    effect.setFloat4('liquid', ...liquid.soaks, liquid.gloss)
    effect.setFloat('ice', ice)
    effect.setFloat('yard', yard)
    effect.setFloat('portShare', this.portShare)
    const points = weathered && !survey && !this.frame.raySite && !this.tiledDisabled
      ? rainPoints(weather, !!this.frame.overWater, t.w, t.h) : 0
    if (points && this.wetSquares(effect, points)) {
      this.soaked = true
      return
    }
    effect.setFloat('weatherTiles', 0)
    if (!weathered) {
      engine.enableScissor(0, 0, 2, 2)
      this.draw()
      engine.disableScissor()
      return
    }
    this.draw()
    this.soaked = true
  }
  /** Snow and sand that run low over the ground (see creep.ts). */
  private creeping(effect: Effect) {
    const { creep: c } = this.frame,
      eye = this.scene.activeCamera!.globalPosition,
      { creep: map, at, lift, run, wind } = c,
      on = stirs(c) && eye.y - lift - map.base < highest_m
    effect.setFloat4('creepAt', 0, 0, 0, 0)
    if (!on) {
      effect._bindTexture('creepGrain', this.engine.emptyTexture)
      effect._bindTexture('creepMap', this.engine.emptyTexture)
      return
    }
    if (!this.creepGrain) {
      this.creepGrain = new RawTexture(grainTile(), grainSize, grainSize, Constants.TEXTUREFORMAT_RGBA, this.scene, true, false, Constants.TEXTURE_TRILINEAR_SAMPLINGMODE)
      this.creepGrain.wrapU = this.creepGrain.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE
    }
    this.creepMap ??= new RawTexture(map.map, cells, cells, Constants.TEXTUREFORMAT_RGBA, this.scene, false, false, 1, Constants.TEXTURETYPE_FLOAT)
    effect.setTexture('creepGrain', this.creepGrain)
    effect.setTexture('creepMap', this.creepMap)
    if (this.creepLaid !== map.version) {
      this.creepMap.update(map.map)
      this.creepLaid = map.version
    }
    const speed = Math.hypot(...wind)
    effect.setFloat4('creepAt', map.corner[0] * cell_m - at[0], map.corner[1] * cell_m - at[1], lift + map.base, c.dry)
    effect.setFloat4('creepWind', wind[0] / speed, wind[1] / speed, speed, 0)
    effect.setFloat2('creepRun', wrap(at[0] - run[0]), wrap(at[1] - run[1]))
    const threads = lay(c)
    effect.setArray4('creepWay', threads.way)
    effect.setArray4('creepShift', threads.shift)
    effect.setFloat2('creepLifts', c.snow_m_s, c.sand_m_s)
    const [x, z, height, wash, bare] = this.washing()
    effect.setFloat4('creepJet', x, z, height, wash)
    effect.setFloat2('creepBlown', wrap(14 * this.frame.weather.time, 360), bare)
  }
  /** Share of the snow at a place on the site that exhaust has blown away. */
  bared(x: number, z: number) {
    return this.wash.gone(x, z)
  }
  /** Wash of the strongest exhaust over the ground: its foot in the picture,
   * height, speed there, and the radius that it strips. */
  private washing(): [number, number, number, number, number] {
    const air = airflowOf(this.scene)
    let best: [number, number, number, number, number] = [0, 0, 0, 0, 0]
    for (const jet of air.burning) {
      const patch = air.scours(jet, lifts)
      if (!patch || patch.radius_m <= best[4]) continue
      const [x, y, z] = patch.center,
        height = Math.hypot(x - jet.at[0], y - jet.at[1], z - jet.at[2])
      best = [x, z, height, lifts * (patch.radius_m / height) ** 1.1, patch.radius_m]
    }
    return best
  }
  /** Exhaust that strikes the ground takes the snow with it. */
  private scour(snow: SnowSheets) {
    const air = airflowOf(this.scene),
      { weather } = this.frame,
      gusts = []
    for (const jet of air.burning) {
      const patch = air.scours(jet, lifts)
      if (!patch) continue
      const at = Vector3.TransformCoordinates(Vector3.FromArray(patch.center), this.toSite)
      gusts.push({ x: at.x, z: at.z, radius: patch.radius_m })
    }
    // Fresh snow is about ten times as deep as its water.
    this.wash.update(weather.time, gusts, weather.snowDepth, weather.snowfall / 3.6e5)
    this.wash.packed.forEach((v, i) => (snow.scars[i] = v))
  }
  /** Plants draw before the weather does, so they see the scars of the last frame. */
  private canopy() {
    const { weather } = this.frame,
      [x, y, z] = weather.wind
    const canopy = canopyOf(this.scene)
    canopy.update(
      {
        time_s: weather.time,
        fall_mm_h: weather.snowfall,
        depth_m: weather.snowDepth,
        wind_m_s: Math.hypot(x, y, z),
        temperature_k: weather.temperature,
      },
      weather.deposit,
      weather.hoar,
    )
    canopy.settle(this.toSite.getTranslation(), this.wash.packed)
  }
  /** The ship's own solids, seen from above in its own axes. */
  private shipCoat(): Coat | undefined {
    const roots = this.web.rootsOf(this.frame.ship)
    if (!roots || !this.hull) return
    const { low, extent } = this.hull,
      span = Math.max(extent[0], extent[2])
    return { roots, low: [low[0] - (span - extent[0]) / 2, low[2] - (span - extent[2]) / 2], span }
  }
  /** The nearest large thing that moves on the site, such as a shuttle on its
   * turntable. Its snow has to turn with it. */
  private parked(eye: Vector3): Placed | undefined {
    const found = this.web.nearestMover(eye.x, eye.y, eye.z, 9, 260)
    if (!found) return
    Matrix.FromArrayToRef(found.matrix, 0, this.toCoat)
    this.toCoat.invert()
    this.toSite.multiplyToRef(this.toCoat, this.toCoat)
    return { id: found.id, coat: found.coat }
  }

  /** Continue the map of sunlight, or start again when the sun has moved. */
  private charts() {
    const {site, incoming} = this.frame
    if (!this.web.usable || !(site || incoming) || !this.web.hasStatic) return
    // Fill the same static visibility map as the pilot descends. Retain
    // its site-space direction test at handoff and on every subsequent
    // frame. A turn, a new root or a sun change still invalidates it.
    const basis = site ? this.toSite : Matrix.Invert(incoming!.computeWorldMatrix(true))
    const sun = Vector3.TransformNormal(this.frame.sunward, basis).normalize()
    const [x, y, z] = this.sunPlane?.toward ?? [0, 0, 0]
    if (sun.y < 0.05) this.sunPlane = undefined
    else if (sun.x * x + sun.y * y + sun.z * z < 0.999999) {
      this.sunPlane = sunPlane(sun, plan)
      this.sunTile = 0
    }
    const [across, down] = sunMapTiles
    if (!this.sunPlane || this.sunTile >= across * down) return
    const [width, height] = sunMapSize
    this.sunMap ??= this.engine.createRenderTargetTexture(
      { width, height },
      {
        label: 'sun map',
        type: HALF,
        format: Constants.TEXTUREFORMAT_R,
        samplingMode: 1,
        generateDepthBuffer: false,
        generateMipMaps: false,
      },
    )
    const effect = this.bind('sunMap', this.sunMap)
    effect.setFloat4('roots', this.web.root, 0, 0, 1)
    effect._bindTexture('web', this.web.texture!.getInternalTexture())
    this.towardSun(effect)
    const w = width / across,
      h = height / down
    // With the launch panel closed, service adjacent tiles together.
    // The viewport and UVs stay fixed. Never cross a map row or increase
    // the single-tile work budget for a live frame.
    const column = this.sunTile % across
    const tiles = this.engine.getRenderingCanvas()?.dataset.launch === 'preparing'
      ? Math.min(4, across - column) : 1
    this.engine.enableScissor(column * w, Math.floor(this.sunTile / across) * h, tiles * w, h)
    this.draw()
    this.engine.disableScissor()
    this.sunTile += tiles
  }
  get mapped() {
    return !!this.frame.site && !!this.sunPlane && this.sunTile >= sunMapTiles[0] * sunMapTiles[1]
  }
  private bindFacades(effect: Effect, settlement: ReturnType<typeof activeColumn>) {
    const railCount = this.portShare > .01 ? settlement?.rails.count ?? 0 : 0
    effect.setFloat('railCount', railCount)
    if (settlement && (settlement.faces.count || railCount) && this.portShare > .01) {
      const field = settlement.faces
      if (railCount) effect.setFloatArray4('railRow', settlement.rails.rows)
      effect.setMatrix('blockFrame', this.toWard)
      effect.setFloatArray4('blockRow', field.rows)
      const oxide = settlement.theme === 'badlands' ? .94 : settlement.theme === 'ice' ? .08 : .39
      effect.setFloat3('blockField', field.count, .5 / RADIUS, oxide)
    } else effect.setFloat3('blockField', 0, 0, 0)
  }

  private towardSun(effect: Effect) {
    const p = this.sunPlane
    if (!p) return
    effect.setFloat3('sunAcross', ...p.across)
    effect.setFloat3('sunUp', ...p.up)
    effect.setFloat3('sunToward', ...p.toward)
    effect.setFloat4('sunBox', ...p.box)
  }

  /** Runs between the opaque and the blended meshes. */
  private light() {
    if (this.lit || !this.drawing) return
    this.drawing = false
    this.lit = true
    const { engine, frame } = this
    const t = this.targets!
    const flag = (v: boolean) => (v ? 1 : 0)
    const sky = frame.sky?.isReady() ? frame.sky : undefined
    const skyMips = sky ? Math.log2(Math.max(2, sky.getSize().width)) : 0
    const now = this.count & 1
    const enabled = this.web.usable
    if (this.solidRevision !== this.web.revision || this.hadSky !== !!sky) {
      this.solidRevision = this.web.revision
      this.hadSky = !!sky
      this.reset = true
    }
    this.rain()
    this.charts()
    const canvas = engine.getRenderingCanvas()
    if (canvas) {
      const status = !enabled || frame.site && this.sunPlane && !this.mapped ? 'loading' : 'ready'
      if (canvas.dataset.shadows !== status) canvas.dataset.shadows = status
    }
    const settlement = !this.view ? activeColumn(this.scene) : undefined
    this.evening.measure(this.scene,frame.sunward,frame.air,this.portShare,settlement)
    let effect = this.bind('trace', t.paths)
    this.evening.bind(effect,true)
    // Trace and final shading use the same building and rail survey.
    // Capture its local frame once, before either pass.
    if (settlement && this.portShare > .01 && (settlement.faces.count || settlement.rails.count))
      settlement.root.computeWorldMatrix().invertToRef(this.toWard)
    this.bindFacades(effect, settlement)
    const streetLens = (settlement?.amount ?? 0) * this.portShare
    effect.setFloat2('streetLens', streetLens, frame.weather.wet)
    this.towardSun(effect)
    effect.setFloat('portShare', this.portShare)
    effect.setFloat('sunMapped', flag(this.mapped))
    effect._bindTexture('sunMap', this.sunMap?.texture ?? engine.emptyTexture)
    effect.setFloat4('plan', ...plan)
    effect._bindTexture('roof', (frame.site && this.roof?.texture) ?? engine.emptyTexture)
    this.surfaces(effect)
    this.see(effect)
    effect.setFloat('frame', this.count)
    const { x, y, dx, dy } = this.grid
    effect.setFloat4('pathGrid', x, y, dx, dy)
    effect.setFloat('shown', frame.shown)
    // A ship over open terrain still has a packed static root, but both
    // of its children are empty leaves. Only moving solids can be hit.
    effect.setFloat4('roots', this.web.hasStatic ? this.web.root : -1, 0, this.web.moving, flag(enabled))
    const rise = this.web.streetRise
    effect.setFloat('streetRise', rise)
    effect.setFloat('chartBend', 0.5 / RADIUS)
    if (rise) {
      const b = this.web.terminalBounds
      effect.setFloat3('terminalLow', b[0], b[1], b[2])
      effect.setFloat3('terminalHigh', b[3], b[4], b[5])
    }
    effect._bindTexture('web', this.web.texture?.getInternalTexture() ?? engine.emptyTexture)
    effect._bindTexture('sky', sky?.getInternalTexture() ?? engine.emptyCubeTexture)
    effect.setFloat('skyMips', skyMips)
    effect.setMatrix('toSite', this.toSolids)
    effect.setVector3('sunward', frame.sunward)
    effect.setColor3('sunLight', frame.sun)
    effect.setFloat('sunSpread', 0.0068)
    effect.setFloat('sparing', flag(!this.reset && !this.freshPaths))
    effect.setFloat('kindled', frame.kindled)
    effect.setFloat('grounded', 1)
    effect.setMatrix('siteBefore', this.siteBefore)
    effect.setMatrix('shipBefore', this.shipBefore)
    effect._bindTexture('bouncePast', t.past[1 - now].textures![0])
    effect._bindTexture('guidePast', t.past[1 - now].textures![2])
    this.draw()

    effect = this.bind('gather', t.past[now])
    this.see(effect)
    const bindAll = (names: string[], from: RenderTargetWrapper) =>
      names.forEach((n, i) => effect._bindTexture(n, from.textures![i]))
    bindAll(['bounceNow', 'mirrorNow', 'guideNow'], t.paths)
    bindAll(['bouncePast', 'mirrorPast', 'guidePast'], t.past[1 - now])
    effect._bindTexture('surfaceBase', this.skin(2))
    effect.setMatrix('siteBefore', this.siteBefore)
    effect.setMatrix('shipBefore', this.shipBefore)
    effect.setFloat2('full', t.w, t.h)
    effect.setFloat4('pathGrid', x, y, dx, dy)
    effect.setFloat('reset', flag(this.reset || this.freshPaths))
    effect.setFloat('moving', flag(this.moving))
    this.draw()

    let from = t.past[now]
    for (let level = 0; level < 4; level++) {
      const to = t.wave[level & 1]
      effect = this.bind('smooth', to)
      this.see(effect)
      bindAll(['bounceMap', 'mirrorMap'], from)
      effect._bindTexture('guideMap', t.past[now].textures![2])
      effect._bindTexture('countMap', t.past[now].textures![0])
      effect._bindTexture('surfaceBase', this.skin(2))
      effect.setFloat2('full', t.w, t.h)
      effect.setFloat2('pathCorner', x, y)
      effect.setFloat('stride', 1 << level)
      effect.setFloat('level', level)
      effect._bindTexture('surfaceMeta', this.skin(3))
      effect.setFloat2('streetLens', streetLens, frame.weather.wet)
      this.draw()
      from = to
    }

    // Light of every lamp on what stands around it, before the surfaces are shaded.
    const pooled = this.haze.active && this.haze.pools && !this.view
    if (pooled) {
      const times = this.extra.stage === 'pool' ? 1 + this.extra.times : 1
      for (let i = 0; i < times; i++) {
        engine.bindFramebuffer(t.pool)
        this.quad.setViewport()
        this.haze.draw('pool', frame.air, t.depth, [t.w, t.h], frame.weather.time, (e) => this.see(e), this.portShare)
      }
    }

    // Reuse the quarter-size lamp target. Airlight clears it between
    // the opaque pass and the halo draw. The history buffers never refer
    // to this transient return and it costs no extra full-frame target.
    const exchange = pooled && this.evening.scattering[0] > 0
    if (exchange) {
      effect = this.bind('returnLight', t.halo)
      this.surfaces(effect)
      this.see(effect)
      effect.setFloat('kindled', frame.kindled)
      effect._bindTexture('pools', t.pool.textures![0])
      effect._bindTexture('poolWays', t.pool.textures![1])
      this.draw()
    }
    effect = this.bind('shade', t.lit)
    effect._bindTexture('nearLight', exchange ? t.halo.texture! : engine.emptyTexture)
    this.evening.bind(effect)
    this.bindFacades(effect, settlement)
    effect.setFloat2('streetLens', streetLens, frame.weather.wet)
    this.surfaces(effect)
    this.see(effect)
    bindAll(['bounceMap', 'mirrorMap'], from)
    effect._bindTexture('guideMap', t.past[now].textures![2])
    effect.setVector3('sunward', frame.sunward)
    effect.setColor3('sunLight', frame.sun)
    effect.setColor3('fogTint', withoutDust(this.scene.fogColor, this.fogTint))
    effect.setFloat('skyMips', skyMips)
    effect.setFloat('shown', frame.shown)
    effect.setFloat('pooled', flag(pooled))
    for (const [i, name] of ['pools', 'poolWays'].entries()) effect._bindTexture(name, pooled ? t.pool.textures![i] : engine.emptyTexture)
    effect.setFloat('kindled', frame.kindled)
    effect._bindTexture('sky', sky?.getInternalTexture() ?? engine.emptyCubeTexture)
    effect.setFloat('fogDensity', this.scene.fogMode ? this.scene.fogDensity : 0)
    // Keep the street layer low. Rain, dust storms and the flight
    // instruments still use the physical weather at this position.
    const column = frame.haze[0] ? settlement : undefined
    const city = column?.amount ?? 0
    const clear = city * (1 - .75 * Math.min(1, frame.haze[1]))
    const alpine = column?.theme === 'alpine' ? clear : 0
    const ice = column?.theme === 'ice' ? city : 0
    effect.setFloat4('cityLayer', alpine, ice, column?.base ?? 0, frame.weather.time % 65536)
    effect.setFloat4('airMass', frame.haze[0] * (1 - .087 * clear), frame.haze[1], frame.haze[2], frame.haze[3])
    effect.setMatrix('toSite', this.toSite)
    this.creeping(effect)
    effect.setFloat4('dust', frame.dust.loss_per_km * (1 - .11 * clear), (1 + .21 * clear) / dustDepth, frame.dust.run[0], frame.dust.run[1])
    effect.setFloat4('dustTone', ...frame.dust.tone, frame.dust.foot)
    effect.setFloat2('fogBank', frame.dust.fog_per_km < 0.02 ? 0 : frame.dust.fog_per_km * (1 - .156 * clear), (1 + .34 * clear) / frame.dust.fog_m)
    effect.setArray4('whirls', frame.dust.whirls)
    effect.setArray4('whirlTurn', frame.dust.turns)
    effect.setFloat('view', this.view)
    const cover = cloudCoverOf(this.scene)
    effect._bindTexture('cloudMap', cover?.map.getInternalTexture() ?? engine.emptyTexture)
    if (cover) {
      effect.setVector4('cloudBody', cover.body)
      effect.setVector4('cloudStyle', cover.style)
      effect.setVector4('cloudKind', cover.kind)
      effect.setVector3('cloudLens', cover.lens)
    } else effect.setFloat4('cloudBody', 0, 1, 0, 0)
    this.aboard(effect)
    effect.setFloat4('skinK', ...frame.skin)
    light(effect, this.lamps, this.scene.activeCamera!.globalPosition)
    this.draw()
    const land = cover?.land?.camera === this.scene.activeCamera ? cover.land : undefined
    const clouds = cover?.view?.camera === this.scene.activeCamera ? cover.view : undefined
    if ((land || clouds) && !this.view) {
      effect = this.bind('cloudsOver', t.lit)
      this.see(effect)
      effect.setFloat4('airMass', ...frame.haze)
      effect._bindTexture('depthMap', t.depth)
      effect._bindTexture('surfaceMeta', this.skin(3))
      effect.setTexture('landLight', land?.light ?? null)
      if (land) {
        effect.setMatrix('landView', land.toScreen)
        effect.setFloat3('landReach', land.reach[0], land.reach[1], land.amount)
      } else effect.setFloat3('landReach', 0, 1, 0)
      effect.setFloat('cloudy', clouds ? 1 : 0)
      effect.setTexture('cloudLight', clouds?.light ?? null)
      effect.setTexture('cloudAway', clouds?.away ?? null)
      if (clouds) effect.setMatrix('cloudView', clouds.toScreen)
      effect.setFloat2('aboveCity', clear, ice)
      effect.setVector3('sunward', frame.sunward)
      effect.setFloat('aloft', cover!.lens.y).setFloat('planetKm', RADIUS / 1000)
      engine.setAlphaMode(Constants.ALPHA_COMBINE)
      this.draw()
      engine.setAlphaMode(Constants.ALPHA_DISABLE)
    }

    // Blended meshes continue on the shaded frame, against the same depth.
    this.depthTest(true)
    engine.depthCullingState.depthTest = true
    engine.setDepthWrite(true)
    this.scene.resetCachedMaterial()
  }

  private finish() {
    const { engine, frame } = this
    const t = this.targets!
    let effect: Effect,
      lit = t.lit
    this.depthTest(false)
    const { flow } = frame
    if (this.hull && (flow.shock > 0.002 || flow.vapour > 0.002) && frame.ship.isEnabled() && !this.view) {
      t.air ??= this.engine.createRenderTargetTexture(
        { width: t.w, height: t.h },
        { type: HALF, samplingMode: 1, generateDepthBuffer: false, generateMipMaps: false, label: 'hot air' },
      )
      effect = this.bind('shroud', t.air)
      const gl = engine._gl as WebGL2RenderingContext
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 1])
      this.see(effect)
      effect._bindTexture('depthMap', t.depth)
      effect.setTexture('hull', this.hull.texture)
      effect.setFloat3('low', ...(this.hull.low as [number, number, number]))
      effect.setFloat3('extent', ...(this.hull.extent as [number, number, number]))
      effect.setFloat3('ahead', ...flow.ahead)
      effect.setColor3('sunLight', frame.sun)
      effect.setFloat3('skyLight', 0.3, 0.33, 0.37)
      effect.setMatrix('toShip', this.toShip)
      effect.setFloat4('air', flow.mach, flow.shock, flow.vapour, flow.time % 600)
      effect.setFloat('heat', flow.heat)
      effect.setFloat('frame', this.count)
      this.draw()
      effect = this.bind('mingle', t.hazy)
      effect._bindTexture('lit', lit.texture!)
      effect._bindTexture('air', t.air.texture!)
      this.draw()
      // The mixed frame takes the place of the lit one for this frame.
      ;[t.lit, t.hazy] = [t.hazy, t.lit]
      lit = t.lit
    }
    if (this.veil?.active() && this.veil.wrapper.effect.isReady() && !this.view) {
      engine.bindFramebuffer(t.hazy)
      this.quad.setViewport()
      engine.setAlphaMode(Constants.ALPHA_DISABLE)
      this.quad.applyEffectWrapper(this.veil.wrapper)
      engine.setDepthWrite(false)
      effect = this.veil.wrapper.effect
      effect._bindTexture('textureSampler', t.lit.texture!)
      effect._bindTexture('sceneDepth', t.depth)
      this.veil.apply(effect)
      this.draw()
      lit = t.hazy
    }
    if (this.haze.active && !this.view) lit = this.airlight(lit)
    const now = this.count & 1
    // The last air pass may have written either buffer. Its opposite is
    // free, at exactly the inner resolution, with no depth attached. A
    // spatial reconstruction that reads raw colour has no temporal taps.
    let colour = lit
    if (preparedResolveShader !== resolveShader) {
      colour = lit === t.lit ? t.hazy : t.lit
      effect = this.bind('colour', colour)
      effect._bindTexture('lit', lit.texture!)
      this.draw()
    }
    effect = this.bind('resolve', t.image[now])
    this.see(effect)
    effect._bindTexture('lit', colour.texture!)
    effect._bindTexture('past', t.image[1 - now].texture!)
    effect._bindTexture('emission', t.main.textures![0])
    effect._bindTexture('surfaceMeta', t.main.textures![3])
    effect._bindTexture('depthMap', t.depth)
    effect.setMatrix('siteBefore', this.siteBefore)
    effect.setMatrix('shipBefore', this.shipBefore)
    effect.setFloat2('full', t.w, t.h)
    effect.setFloat2('target', t.width, t.height)
    effect.setFloat2('jitter', this.jitter[0], this.jitter[1])
    if (this.reset) this.historyAge = 0
    effect.setFloat('age', this.historyAge)
    this.historyAge = Math.min(this.historyAge + 1, 24)
    effect.setFloat('moving', this.moving ? 1 : 0)
    effect.setFloat('shipDepth', frame.cabin)
    effect.setFloat('gale', Math.hypot(...frame.weather.wind))
    effect.setFloat('bodies', this.motion.used)
    if (this.motion.used) effect.setMatrices('bodyBefore', this.bodiesBefore)
    const aloft = this.view ? undefined : cloudCoverOf(this.scene),
      clouds = aloft?.view?.camera === this.scene.activeCamera ? aloft?.view : undefined
    if (aloft?.planet) effect.setVector4('planet', aloft.planet)
    else effect.setFloat4('planet', 0, 0, 0, 0)
    effect.setFloat('cloudy', clouds ? 1 : 0)
    effect.setTexture('cloudLight', clouds?.light ?? null)
    effect.setTexture('cloudAway', clouds?.away ?? null)
    if (clouds) effect.setMatrix('cloudView', clouds.toScreen)
    this.draw()

    let source = t.image[now]
    t.glow.forEach((target, i) => {
      effect = this.bind('shrink', target)
      effect._bindTexture('source', source.texture!)
      effect.setFloat2('pitch', 1 / source.width, 1 / source.height)
      const lamps = !i && this.haze.active && !this.view
      effect.setFloat('first', i ? 0 : lamps ? 2 : 1)
      // Only the first glare reduction sees the actual lights. Keep
      // exposure, raw views and all non-urban lighting independent.
      effect.setFloat('streetScatter', i || this.view || frame.cabin ? 0 :
        this.evening.scattering[0] * (.67 + .33 * frame.weather.wet))
      effect._bindTexture('lamps', lamps ? t.core.texture! : engine.emptyTexture)
      this.draw()
      source = target
    })
    for (let i = t.wide.length - 1; i >= 0; i--) {
      effect = this.bind('grow', t.wide[i])
      effect._bindTexture('source', t.glow[i].texture!)
      effect._bindTexture('below', source.texture!)
      effect.setFloat2('pitch', 1 / source.width, 1 / source.height)
      // The quarter-size band replaces the two finest levels. The
      // original fraction of light from all coarser bands was 0.62².
      effect.setFloat('spread', i === 0 ? 0.62 * 0.62 : 0.62)
      this.draw()
      source = t.wide[i]
    }
    effect = this.bind('meter', t.meter)
    // The hour is already in the light, and a cabin is dark beside its windows.
    // So only daylight outside is judged by the view itself.
    const day = frame.haze[0] && !frame.cabin ? Math.min(1, Math.max(0, frame.sunward.y * 8 - 0.2)) : 0
    this.open = this.reset ? day : this.open + (day - this.open) * 0.06
    effect._bindTexture('glare', t.glow[t.glow.length - 1].texture!)
    effect.setFloat2('glareScale', t.glareX, t.glareY)
    effect.setFloat('open', this.open)
    this.draw()
    effect = this.bind('film', null)
    effect._bindTexture('source', t.image[now].texture!)
    effect._bindTexture('glow', source.texture!)
    effect._bindTexture('meter', t.meter.texture!)
    effect.setFloat2('glareScale', t.glareX, t.glareY)
    effect.setFloat2('pitch', 1 / t.width, 1 / t.height)
    effect.setFloat('bloom', frame.bloom)
    effect.setFloat('frame', this.count)
    effect.setFloat('exposure', this.exposure)
    effect.setFloat('raw', this.view ? 1 : 0)
    this.draw()
    if (!this.view) this.falling()
    engine.depthCullingState.depthTest = true
    engine.setDepthWrite(true)
    this.scene.resetCachedMaterial()
    this.reset = false
    this.freshPaths = false
    this.projected++
  }

  /** Whatever falls or blows, over the finished frame and its own depth. */
  private falling() {
    const { engine, frame, scene } = this,
      sky = frame.airborne
    if (!(sky.amount > 0.002 && sky.rain + sky.snow + sky.drift > 0.002)) return
    this.flakes ??= new Flakes(engine)
    this.flakes.draw(sky, (effect) => {
      const camera = scene.activeCamera!,
        width = engine.getRenderWidth(),
        height = engine.getRenderHeight(),
        fog = scene.fogColor
      effect.setMatrix('view', camera.getViewMatrix())
      effect.setMatrix('projection', camera.getProjectionMatrix())
      effect.setMatrix('observer', camera.getWorldMatrix())
      effect.setMatrix('toSite', this.toSite)
      effect.setFloat2('clip', camera.minZ, camera.maxZ)
      effect.setFloat2('screen', width, height)
      effect.setFloat('pixel', 2 / (camera.getProjectionMatrix().m[5] * height))
      effect.setFloatArray3('at', new Float32Array(places(sky.at, sky.run, [])))
      effect.setFloat('seconds', sky.seconds % period)
      effect.setFloat('period', period)
      effect.setFloat('shutter', 1 / 110)
      effect.setFloat('exposure', this.exposure)
      effect.setFloat('cabin', frame.cabin)
      this.bindShelter(effect)
      effect.setFloat('mapped', this.roof && frame.site ? 1 : 0)
      effect.setFloat4('plan', ...plan)
      effect.setVector3('sunward', frame.sunward)
      effect.setColor3('sunLight', frame.sun)
      effect.setFloat3('skyLight', fog.r * 0.5, fog.g * 0.5, fog.b * 0.5)
      light(effect, this.lamps, camera.globalPosition)
      airflowOf(scene).bind(effect)
      effect._bindTexture('roof', (frame.site && this.roof?.texture) ?? engine.emptyTexture)
      effect._bindTexture('depthMap', this.targets!.depth)
      effect._bindTexture('meter', this.targets!.meter.texture!)
    })
  }

  /** Add what lamps and windows send through the air. */
  private airlight(lit: RenderTargetWrapper) {
    const { engine, frame, haze } = this
    const t = this.targets!
    for (const [kind, target] of [['halo', t.halo], ['core', t.core]] as const) {
      const times = this.extra.stage === kind ? 1 + this.extra.times : 1
      for (let i = 0; i < times; i++) {
        engine.bindFramebuffer(target)
        this.quad.setViewport()
        haze.draw(kind, frame.air, t.depth, [t.w, t.h], frame.weather.time, (e) => {
          this.see(e)
          if (kind === 'halo') this.bindShelter(e)
        }, this.portShare)
      }
    }
    const to = lit === t.hazy ? t.lit : t.hazy
    const effect = this.bind('mist', to)
    this.see(effect)
    effect.setFloat2('full', t.w, t.h)
    effect._bindTexture('lit', lit.texture!)
    effect._bindTexture('halo', t.halo.texture!)
    effect._bindTexture('core', t.core.texture!)
    effect._bindTexture('depthMap', t.depth)
    this.draw()
    return to
  }

  dispose() {
    this.creepGrain?.dispose()
    this.creepMap?.dispose()
    this.haze.dispose()
    for (const undo of this.release) undo()
    this.free()
    for (const s of Object.values(this.stages)) s.dispose()
    this.roof?.dispose()
    this.snow?.dispose()
    this.drifts?.dispose()
    this.flakes?.dispose()
    this.sunMap?.dispose()
    this.hull?.texture.dispose()
    this.quad.dispose()
    pipelines.delete(this.scene)
  }
}
