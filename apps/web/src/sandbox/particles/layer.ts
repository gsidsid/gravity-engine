import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.multiRender'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import type { Effect } from '@babylonjs/core/Materials/effect'
import { EffectRenderer, EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage'
import { overlay } from '../renderer/overlay'
import type { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { pipelineOf } from '../light/pipeline'
import { airUniforms, type Airflow, type Triple } from './airflow'
import { water, type Ground } from './ground'
import { prepareIgnition, requestIgnition } from './ignition'
import { cells, span, dustCover, stepShader, seeShader } from './layer.wgsl'
import { turbulenceOf } from './noise'
import { Plots, plotDefines } from './plots.ts'
import type { Flame } from './puffs'

// Dust and snow that exhaust tears off the ground, as one continuous layer over
// the drawn terrain. Every cell of a map around the ship holds how much hangs
// above it, how thick that layer is, how it moves, its colour, and how much of
// the loose bed is already gone. The shared airflow drives it, so exhaust rules
// close to the ship and the wind takes over as the exhaust lets go. The map
// wraps around: a place on the site always falls in the same cell.

const plots = 80, plot = span / plots
/** Seconds a cloud may outlast the last push. */
const lingers = 45
/** Stands for ground that is not there. */
const heightless = -1e4

export type Lighting = { sky: Vector3; tint: Vector3 }

export function createLayer(scene: Scene) {
  const pipeline = pipelineOf(scene), engine = scene.getEngine()
  // The live pipeline requires WebGPU. CPU-only simulations still run
  // individual particles without a renderable half-float dust field.
  if (!pipeline || typeof engine.createMultipleRenderTarget !== 'function' ||
      !engine.getCaps().textureHalfFloatRender || !engine.getCaps().textureHalfFloatLinearFiltering) return
  const half = Constants.TEXTURETYPE_HALF_FLOAT
  const quad = new EffectRenderer(engine)
  const wrap = (name: string, fragmentShader: string, uniformNames: string[], samplerNames: string[]) =>
    new EffectWrapper({ engine, name, shaderLanguage: ShaderLanguage.WGSL,
      fragmentShader, uniformNames, samplerNames, defines: plotDefines(engine) })
  const stepping = wrap('Dust layer • step', stepShader, ['middle', 'before', 'turn', 'ride', ...airUniforms],
    ['bodyMap', 'wayMap', 'bedMap', 'landMap', 'toneMap', 'eddies'])
  const seeing = wrap('Dust layer • view', seeShader,
    ['middle', 'lens', 'bounds', 'turn', 'observer', 'sunward', 'sunLight', 'skyLight', 'flameAt', 'flameLight', 'airTint', 'fog', 'churn'],
    ['bodyMap', 'wayMap', 'bedMap', 'landMap', 'surfaceGuide', 'eddies'])

  let maps: RenderTargetWrapper[] | undefined, cloud: RenderTargetWrapper | undefined, now = 0
  const land = new Plots(plots * plots), tone = new Plots(plots * plots)
  /** Which place on the site each plot was last read for. */
  const known = new Int32Array(plots * plots * 2).fill(1 << 30)
  const sheet = ({ data }: Plots) => {
    const t = new RawTexture(engine.doNotHandleContextLost ? null : data, plots, plots, Constants.TEXTUREFORMAT_RGBA,
      scene, false, false, Constants.TEXTURE_BILINEAR_SAMPLINGMODE, Constants.TEXTURETYPE_FLOAT)
    t.wrapU = t.wrapV = Constants.TEXTURE_WRAP_ADDRESSMODE
    return t
  }
  const landMap = sheet(land), toneMap = sheet(tone), eddies = turbulenceOf(scene)
  const middle: [number, number] = [0, 0], before: [number, number] = [1e9, 1e9]
  let origin: Triple = [0, 0, 0], due = 0, clock = 0, frame = 0, row = 0, low = 0, high = 0
  const period = 2, phase = [0, 0.5], seeds = [0, 1]
  let look: (() => void) | undefined

  function run(effect: EffectWrapper, target: RenderTargetWrapper, bind: (e: Effect) => void, screen = quad) {
    engine.bindFramebuffer(target)
    screen.setViewport()
    engine.setAlphaMode(Constants.ALPHA_DISABLE)
    engine.depthCullingState.depthTest = false
    screen.applyEffectWrapper(effect)
    engine.setDepthWrite(false)
    bind(effect.effect)
    screen.draw()
  }
  function readMaps(e: Effect) {
    const t = maps![now].textures!
    e._bindTexture('bodyMap', t[0])
    e._bindTexture('wayMap', t[1])
    e._bindTexture('bedMap', t[2])
    e.setTexture('landMap', landMap)
    e.setTexture('eddies', eddies)
    e.setFloat4('middle', middle[0], middle[1], middle[0] - origin[0], middle[1] - origin[2])
  }

  /** Read the ground: what is new to the map at once, the rest in turns. */
  function survey(heightAt: (e: number, s: number) => number, groundAt: (e: number, s: number) => Ground) {
    const ci = Math.round(middle[0] / plot), cj = Math.round(middle[1] / plot), n = plots / 2
    row = (row + 5) % plots
    for (let b = -n; b < n; b++)
      for (let a = -n; a < n; a++) {
        const i = ci + a, j = cj + b
        const u = ((i % plots) + plots) % plots, v = ((j % plots) + plots) % plots, k = v * plots + u
        const turnOf = (v - row + plots) % plots < 5
        if (known[k * 2] === i && known[k * 2 + 1] === j && !turnOf) continue
        known[k * 2] = i
        known[k * 2 + 1] = j
        const e = (i + 0.5) * plot, s = (j + 0.5) * plot, y = heightAt(e, s), g = groundAt(e, s)
        const solid = Number.isFinite(y)
        // The sea throws up its own spray.
        land.set(k, solid ? y : heightless, solid && g !== water ? g.dust : 0,
          g.lifts_m_s, g.stock === undefined ? 0 : g.stock * 2.8)
        // Snow is so light that all of a drift goes up at once.
        tone.set(k, g.tone[0], g.tone[1], g.tone[2], g.thick * (g.stock === undefined ? 3 : 1))
      }
    tone.flush(toneMap)
    if (!land.flush(landMap)) return
    low = Infinity
    high = -Infinity
    for (let o = 0; o < land.data.length; o += 4) {
      if (land.data[o] === heightless) continue
      low = Math.min(low, land.data[o])
      high = Math.max(high, land.data[o])
    }
  }

  const material = overlay('Dust layer', scene, dustCover, {
    attributes: ['position'], uniforms: [], samplers: ['cloud'],
  }, Constants.ALPHA_PREMULTIPLIED)
  material.depthFunction = Constants.ALWAYS
  const mesh = new Mesh('Dust layer', scene)
  mesh.setVerticesData('position', new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]))
  mesh.setIndices([0, 1, 2])
  mesh.material = material
  mesh.isPickable = false
  mesh.alwaysSelectAsActiveMesh = true
  // Over the ground and its halos, under flames, sparks and smoke.
  mesh.alphaIndex = 1e6
  mesh.setEnabled(false)
  prepareIgnition(mesh, material)
  const bound = material.onBindObservable.add(() => {
    material.getEffect()?._bindTexture('cloud', cloud?.texture ?? engine.emptyTexture)
  })
  // Surfaces are shaded by now, so their depth is known. Trace the layer at half
  // the size, then go on with the picture.
  let guide: { width: number; height: number } | undefined
  const early = mesh.onBeforeRenderObservable.add(() => look?.())

  function clear() {
    due = clock = row = frame = 0
    phase[0] = seeds[0] = 0
    phase[1] = 0.5
    seeds[1] = 1
    // A chart can keep its coordinates but change from snow to bare soil.
    // Read all plots at the next ignition, then resume the five-row refresh.
    known.fill(1 << 30)
    before[0] = before[1] = 1e9
    mesh.setEnabled(false)
  }

  function grid(size: number, label: string) {
    return engine.createMultipleRenderTarget({ width: size, height: size }, {
      label, textureCount: 3, types: [half, half, half], samplingModes: [2, 2, 2],
      formats: [5, 5, 5], generateDepthBuffer: false, generateDepthTexture: false, generateMipMaps: false,
    }, true)
  }

  // Link alone does not create the Metal pipelines for these two formats.
  // Use one zero-area triangle in throwaway targets. No maps, clock,
  // terrain samples or dust history from this trial can reach the flight.
  let prepared = false
  function prepare() {
    if (maps || engine.getRenderingCanvas()?.dataset.launch !== 'preparing') return
    requestIgnition(scene)
    if (prepared || !stepping.effect.isReady() || !seeing.effect.isReady() || engine._currentRenderTarget) return
    const trial = new EffectRenderer(engine, { indices: [0, 0, 0] })
    const alpha = engine.getAlphaMode(), depth = engine.getDepthWrite()
    const bind = (e: Effect) => {
      for (const name of e.getSamplers()) e.setTexture(name, name === 'eddies' ? eddies : landMap)
    }
    let step: RenderTargetWrapper | undefined, view: RenderTargetWrapper | undefined
    trial.saveStates()
    try {
      step = grid(1, 'dust preparation')
      view = engine.createRenderTargetTexture(1, {
        type: half, format: Constants.TEXTUREFORMAT_RGBA, samplingMode: 2, generateDepthBuffer: false, generateMipMaps: false,
      })
      run(stepping, step, bind, trial)
      run(seeing, view, bind, trial)
      prepared = true
    } finally {
      engine.restoreDefaultFramebuffer()
      trial.restoreStates()
      engine.setAlphaMode(alpha)
      engine.setDepthWrite(depth)
      scene.resetCachedMaterial()
      step?.dispose()
      view?.dispose()
      trial.dispose()
    }
  }

  return {
    prepare,
    clear,
    get live() {
      return due > 0
    },
    /** The maps, for whoever marks the swept ground. */
    get marks() {
      return maps && due > 0 ? { bed: maps[now].textures![2], land: landMap, middle, origin, span } : undefined
    },
    /** `stirs` is true while something may tear dust loose, `steam` how much of
     * the exhaust turns to mist, 0 to 1. */
    step(dt: number, air: Airflow, stirs: boolean, steam: number, heightAt: (e: number, s: number) => number, groundAt: (e: number, s: number) => Ground) {
      if (stirs) due = lingers
      else due = Math.max(0, due - dt)
      if (!(due > 0) || air.thin) return
      if (!stepping.effect.isReady() || !seeing.effect.isReady()) return
      maps ??= [0, 1].map((i) => {
        const t = grid(cells, 'dust layer ' + i)
        for (const x of t.textures!) engine.updateTextureWrappingMode(x, Constants.TEXTURE_WRAP_ADDRESSMODE, Constants.TEXTURE_WRAP_ADDRESSMODE)
        return t
      })
      origin = air.origin
      // The map moves with the ship by whole plots.
      middle[0] = Math.round(origin[0] / plot) * plot
      middle[1] = Math.round(origin[2] / plot) * plot
      survey(heightAt, groundAt)
      clock += dt
      const restart = [0, 0]
      for (const i of [0, 1]) {
        phase[i] += dt / period
        if (phase[i] >= 1) {
          phase[i] %= 1
          restart[i] = 1
          seeds[i] = (seeds[i] + 2) % 31
        }
      }
      run(stepping, maps[1 - now], (e) => {
        readMaps(e)
        e.setTexture('toneMap', toneMap)
        e.setFloat4('before', before[0], before[1], dt, origin[1])
        e.setFloat4('turn', restart[0], restart[1], clock % 600, steam)
        e.setFloat4('ride', phase[0], phase[1], seeds[0], seeds[1])
        air.bind(e)
      })
      now = 1 - now
      before[0] = middle[0]
      before[1] = middle[1]
      engine.restoreDefaultFramebuffer()
      engine.depthCullingState.depthTest = true
      engine.setDepthWrite(true)
      scene.resetCachedMaterial()
    },
    draw(air: Airflow, light: Lighting, flame?: Flame) {
      const camera = scene.activeCamera
      if (!(due > 0) || !maps || !camera || before[0] > 1e8) return mesh.setEnabled(false)
      origin = air.origin
      frame++
      mesh.setEnabled(true)
      look = () => {
        const depth = pipeline.guide, back = engine._currentRenderTarget
        if (!depth || !maps) return
        if (!cloud || guide?.width !== depth.width || guide.height !== depth.height) {
          cloud?.dispose()
          guide = { width: depth.width, height: depth.height }
          cloud = engine.createRenderTargetTexture(guide, {
            label: 'dust', type: half, format: Constants.TEXTUREFORMAT_RGBA, samplingMode: 2, generateDepthBuffer: false, generateMipMaps: false,
          })
        }
        const lens = scene.getProjectionMatrix().m, f = pipeline.frame
        run(seeing, cloud, (e) => {
          readMaps(e)
          e._bindTexture('surfaceGuide', depth)
          e.setMatrix('observer', camera.getWorldMatrix())
          e.setFloat4('lens', lens[0], lens[5], lens[8], lens[9])
          e.setFloat4('bounds', origin[1], low - origin[1], high - origin[1], frame % 4096)
          e.setFloat4('turn', phase[0], phase[1], seeds[0], seeds[1])
          e.setVector3('sunward', f.sunward)
          e.setColor3('sunLight', f.sun)
          e.setVector3('skyLight', light.sky)
          e.setVector3('airTint', light.tint)
          e.setFloat('fog', scene.fogMode ? scene.fogDensity : 0)
          e.setFloat('churn', (clock % 3600) * 2.2)
          e.setFloat3('flameAt', flame?.at.x ?? 0, flame?.at.y ?? 0, flame?.at.z ?? 0)
          e.setFloat3('flameLight', flame?.light.x ?? 0, flame?.light.y ?? 0, flame?.light.z ?? 0)
        })
        if (back) engine.bindFramebuffer(back)
        else engine.restoreDefaultFramebuffer()
        engine.depthCullingState.depthTest = true
        scene.resetCachedMaterial()
      }
    },
    hide: () => mesh.setEnabled(false),
    dispose() {
      material.onBindObservable.remove(bound)
      mesh.onBeforeRenderObservable.remove(early)
      mesh.dispose()
      material.dispose()
      for (const t of [...(maps ?? []), cloud]) t?.dispose()
      landMap.dispose()
      toneMap.dispose()
      stepping.dispose()
      seeing.dispose()
      quad.dispose()
    },
  }
}
