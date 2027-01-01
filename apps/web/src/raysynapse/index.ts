import { createRenderer, type Renderer, type RendererOptions } from 'raysynapse'
import type { gpu } from '../gpu/device.ts'
import type { Scene } from '@babylonjs/core/scene.js'
import type { Camera } from '@babylonjs/core/Cameras/camera.js'
import type { LightFrame } from '../sandbox/light/pipeline'
import { Navigation } from './navigation.ts'
import { flightShader } from './display.ts'
import { ResolvePrograms } from './resolve.ts'
import { exterior, FlightShutter, halfStreak, shutterShader } from './shutter.ts'
import { FlightShot, SurfacePass, type Fields, type Lens } from './raster.ts'
import { AdaptiveScale, daylightExposure, daylightMinimum, LightingHistory, readLens } from './view.ts'
import type { frameBudget } from '../sandbox/optics/budget.ts'
import { outputPreference } from '../sandbox/renderer/presentation.ts'

type FlightRenderer = Renderer & { selectFlightView(): void }

/** One native Stage, camera, pipeline and history for the lifetime of one
 * flight. WebGPU is borrowed from the scene's asset and geometry adapter.
 * The hooks are installed in this instance's Wasm imports by the SDK port. */
export class RaySynapse {
  readonly shader = (name: string, source: string) => shutterShader(name, flightShader(name, source))
  readonly resolves = new ResolvePrograms()
  private readonly shutter = new FlightShutter()
  private readonly blur = new URLSearchParams(globalThis.location?.search).get('motionBlur') !== '0'
  private readonly reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  readonly shot = 1
  private readonly eye = new FlightShot()
  readonly device: GPUDevice
  readonly support = { quality: 'low' as const }
  readonly lens: Lens = { width: 0, height: 0, jx: 0, jy: 0, feedback: 0, phase: 0, preExposure: 1 }
  private readonly scale = new AdaptiveScale()
  // Off disables the additional reconstruction surfaces, not temporal
  // AA. The native stock resolve still uses jitter and motion history.
  get reconstruction() { return this.scale.current === 'native' ? 'off' : this.scale.current }
  private readonly engine: ReturnType<typeof gpu>
  private readonly canvas: HTMLCanvasElement
  private readonly navigation: Navigation
  private readonly history = new LightingHistory()
  private readonly surfaces: SurfacePass
  private readonly lifetime = new AbortController()
  private renderer?: FlightRenderer
  private program?: GPURenderPipeline
  private failure?: Error
  private layers?: () => void
  private fields?: Fields
  private supplied = false
  private entered = false
  private completed = false
  private encoder?: GPUCommandEncoder
  private commands?: GPUCommandBuffer
  private readonly timer: ReturnType<typeof setTimeout>

  constructor(engine: ReturnType<typeof gpu>, scene: Scene) {
    this.navigation = new Navigation(scene)
    this.engine = engine
    this.device = engine._device
    this.canvas = engine.getRenderingCanvas()!
    this.surfaces = new SurfacePass(engine)
    this.timer = setTimeout(() => {
      this.failure ??= Error('RaySynapse did not finish preparing the camera within 60 seconds')
      this.lifetime.abort()
    }, 60_000)
    this.prepare().catch(error => {
      if (!this.lifetime.signal.aborted) {
        this.failure = error instanceof Error ? error : Error(String(error))
        this.lifetime.abort()
      }
    }).finally(() => clearTimeout(this.timer))
  }

  private async prepare() {
    const options: RendererOptions & { gravity: RaySynapse } = {
      canvas: this.canvas, gravity: this, resize: 'manual', signal: this.lifetime.signal,
      // Gravity supplies the real planet, contact visibility, sky probe,
      // pools of local light and animated geometry in the custom pass.
      // Don't reserve duplicate pages, probes, skinning or defocus.
      quality: 'low', sky: null, animation: 'cpu',
      pipeline: {
        shadowPages: 0, diffuseGrid: false, contactShadows: false, focusBlur: false,
        temporalScale: 'native', temporalHistory: 'output',
      },
      lighting: { clear: [0, 0, 0, 1] },
      effects: {
        feedback: .88, continuousLighting: true,
        exposure: { mode: 'manual', ...daylightExposure, minimum: daylightMinimum(1) },
        finish: { filmic: true, contrast: 1, saturation: 1, bloomFilter: 'pyramid', bloom: .14, sharpen: .3 },
      },
      onError: error => {
        // Device loss is already handled by the flight recovery owner.
        if (!this.lifetime.signal.aborted && error.code !== 'device-lost') this.failure ??= error
      },
    }
    const [renderer, program] = await Promise.all([createRenderer(options), this.surfaces.prepared])
    await renderer.ready
    if (this.lifetime.signal.aborted) return
    this.program = program
    this.renderer = renderer as FlightRenderer
    this.canvas.dataset.renderer = 'raysynapse'
  }

  ready() {
    if (this.failure) throw this.failure
    return !!this.renderer
  }

  // Called by the native WebGPU host before it consumes the camera.
  constants(bytes: Uint8Array, offset: number, size: number) {
    if (!this.layers) return
    this.resolves.grid = readLens(this.lens, bytes, offset, size)
    this.supplied = true
  }

  // Called exactly once inside Pipeline::render. The custom planetary
  // geometry, visibility and atmosphere run before the forward draw list.
  camera(encoder: GPUCommandEncoder, descriptor: GPURenderPassDescriptor) {
    if (!this.layers || !this.supplied || this.entered) throw Error('Out-of-order RaySynapse camera')
    this.entered = true
    this.layers()
    this.engine.restoreDefaultFramebuffer(true)
    this.encoder = encoder
    const pass = encoder.beginRenderPass(descriptor)
    if (this.fields) {
      this.surfaces.draw(pass, this.program!, this.fields, this.lens)
      this.completed = true
    }
    return pass
  }

  finished(encoder: GPUCommandEncoder, commands: GPUCommandBuffer) {
    if (encoder !== this.encoder) return
    this.commands = commands
    this.encoder = undefined
  }

  submit(queue: GPUQueue, commands: GPUCommandBuffer[]) {
    if (!this.commands || !commands.includes(this.commands)) return queue.submit(commands)
    this.commands = undefined
    this.engine.submitView(commands)
  }

  publish(fields: Fields) {
    if (!this.entered || this.fields) throw Error('Missing or duplicate RaySynapse surface pass')
    this.fields = fields
  }

  render(camera: Camera, frame: LightFrame, width: number, height: number, budget: ReturnType<typeof frameBudget>,
         reset: boolean, view: number, layers: () => void) {
    const r = this.renderer!
    const previous = this.scale.current
    const scale = this.scale.select(width, height, budget, outputPreference.preferRate)
    if (previous !== scale) r.selectFlightView()
    r.resize(width, height)
    this.lens.foliage = scale === 'native' && !!frame.haze[0] && !!frame.ground?.isEnabled()
    const observer = camera.getWorldMatrix()
    const m = observer.m
    const cut = this.eye.advance(m, camera.fov, camera.minZ, this.history.changed(frame, view) || reset || !this.completed)
    this.navigation.sync(r, observer, cut, camera.minZ)
    r.camera.position = [m[12], m[13], m[14]]
    r.camera.direction = [-m[8], -m[9], -m[10]]
    r.camera.up = [m[4], m[5], m[6]]
    r.camera.fov = camera.fov
    r.camera.near = this.lens.near = this.eye.near
    r.camera.far = camera.maxZ
    if (cut) r.camera.cut()
    const sun = frame.sunward
    r.lighting.direction = [sun.x, sun.y, sun.z]
    r.lighting.radiance = [frame.sun.r, frame.sun.g, frame.sun.b]
    // Orbit, night and the flight deck have deliberate black levels.
    // Do not open the iris as the sky fills the frame during a roll.
    const day = frame.haze[0] && !frame.cabin && !view ? Math.min(1, Math.max(0, frame.sunward.y * 8 - .2)) : 0
    const meter = r.effects.exposure
    meter.mode = day ? 'automatic' : 'manual'
    if (day) meter.minimum = daylightMinimum(day)
    const finish = r.effects.finish
    finish.filmic = !view
    finish.sharpen = view ? 0 : scale === 'native' ? .3 : .52
    finish.bloom = view ? 0 : Math.min(1, 4 * frame.bloom)
    const ms = this.engine.getDeltaTime()
    const host = this.canvas.parentElement?.dataset
    const active = this.blur && this.canvas.dataset.state === 'ready' &&
      exterior(host?.view, host?.band, frame.running, frame.cabin, view, !!this.reduced?.matches)
    finish.maxBlurPixels = halfStreak
    finish.shutter = this.shutter.advance(width, height, ms, active, cut || scale !== previous)
    this.layers = layers
    this.supplied = this.entered = this.completed = false
    try {
      const seconds = frame.running ? Math.min(.1, Math.max(0, ms / 1000)) : 0
      r.render(seconds)
      if (!this.entered || this.encoder || this.commands)
        throw Error('RaySynapse did not submit the flight camera')
      if (this.completed) this.scale.submitted(this.device.queue)
      return this.completed
    } finally {
      this.resolves.grid = 0
      this.layers = undefined
      this.fields = undefined
      this.commands = undefined
      this.encoder = undefined
      this.entered = false
    }
  }

  dispose() {
    clearTimeout(this.timer)
    this.navigation.dispose()
    this.lifetime.abort()
    this.surfaces.dispose()
    this.renderer = undefined
  }
}
