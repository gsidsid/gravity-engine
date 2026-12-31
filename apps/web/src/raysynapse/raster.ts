import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine.js'
import type { InternalTexture } from '@babylonjs/core/Materials/Textures/internalTexture.js'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper.js'
import type { Matrix, Vector4 } from '@babylonjs/core/Maths/math.vector.js'
import type { CloudCover, CloudView } from '../sandbox/sky/cloudscape'
import { lightView } from '../sandbox/light/dispatch.ts'
import { bodyLimit } from '../sandbox/light/motion.ts'
import { skyStart, planetStart, bodyStart, flightSurface } from './surface.wgsl.ts'

export interface Fields {
  lit: RenderTargetWrapper
  depth: InternalTexture
  meta: InternalTexture
  emission: InternalTexture
  observer: Matrix
  /** Current unjittered world-to-clip projection. */
  screen: Matrix
  axes?: CloudCover['axes']
  siteBefore: Matrix
  shipBefore: Matrix
  clouds?: CloudView
  planet?: Vector4
  lens: number[]
  near: number
  far: number
  jitter: number[]
  reset: boolean
  gain: number
  debug: boolean
  cabin: number
  gale: number
  bodies: number
  transforms: Float32Array
  stationary?: boolean
}

export interface Lens {
  width: number
  height: number
  jx: number
  jy: number
  feedback: number
  phase: number
  preExposure: number
  near?: number
  /** Only a native-size temporal view of the local terrain. */
  foliage?: boolean
}

function distanceSquared(a: ArrayLike<number>) {
  return a[12] ** 2 + a[13] ** 2 + a[14] ** 2
}

/** Flight cameras sit relative to the ship. A smooth move to the map
 * can cover kilometres per frame. The native heuristic assumes quarter-
 * metre acceleration, so explicitly declare one shot and cut on jumps
 * relative to the visible range, a sudden turn, roll, or focal change. */
export class FlightShot {
  private readonly last = new Float32Array(16)
  private fov = 0
  private requested = 0
  private held = 0
  near = 0

  advance(m: ArrayLike<number>, fov: number, near: number, cut: boolean) {
    const p = this.last
    const distance = (p[12] - m[12]) ** 2 + (p[13] - m[13]) ** 2 + (p[14] - m[14]) ** 2
    const turn = p[8] * m[8] + p[9] * m[9] + p[10] * m[10]
    const roll = p[4] * m[4] + p[5] * m[5] + p[6] * m[6]
    // A turn or roll over 20 degrees, a focal change over 0.1 radians
    // or travel over half the visible range in a single frame.
    const jump = cut || !this.fov || turn < .94 || roll < .94 || Math.abs(fov - this.fov) > .1 ||
      distance > .25 * Math.max(4, Math.min(distanceSquared(m), distanceSquared(p)))
    p.set(m)
    this.fov = fov

    // Gravity retains its exact moving near plane for the glass, seat
    // and terrain. The native camera takes half-stop steps with a small
    // overlap, restoring full precision when the lens comes to rest.
    this.held = this.requested === near ? this.held + 1 : 0
    this.requested = near
    if (jump || this.held >= 3) this.near = near
    else if (near < this.near || near > 1.6 * this.near)
      this.near = Math.min(near, .12 * 2 ** (.5 * Math.floor(2 * Math.log2(near / .12))))
    return jump
  }
}

/** Both projections have the same far plane. In right-handed [0,1]
 * perspective 1-z is proportional to near/(far-near). Preserve 1 exactly
 * and avoid a second unprojection of distant land. */
export function depthScale(near: number, far: number, native: number) {
  return native === near ? 1 : (native / near) * ((far - near) / (far - native))
}

/** The dolly compresses scene positions once the camera is 14.5 km
 * away. A planetary sample, however, is a physical vector in metres
 * from the eye. Move it through the planet's own frame, then project
 * from the previous eye. Keep the subtraction of two planetary offsets
 * in double precision. Stars use only the prior camera's orientation. */
export class SkyHistory {
  private readonly sky = new Float32Array(16)
  private readonly globe = new Float64Array(16)
  private paired = false

  write(a: Float32Array, { screen, planet, axes, reset }: Pick<Fields, 'screen' | 'planet' | 'axes' | 'reset'>) {
    const m = screen.m
    a.set(this.sky, skyStart)
    this.sky.set(m)
    if (!planet || planet.w <= 0 || !axes) {
      this.paired = false
      a.fill(0, planetStart, bodyStart)
      return
    }
    const [east, up, south] = axes
    const g = this.globe
    if (!this.paired || reset) a.fill(0, planetStart, bodyStart)
    for (let r = 0; r < 4; r++) {
      // Previous fixed-planet-to-clip matrix times the current
      // eye-to-planet transform. A missing pair has w=0 and rejects.
      if (this.paired && !reset) {
        const x = g[r], y = g[r+4], z = g[r+8]
        const e = x * east[0] + y * east[1] + z * east[2]
        const u = x * up[0] + y * up[1] + z * up[2]
        const s = x * south[0] + y * south[1] + z * south[2]
        const i = planetStart + r
        a[i] = e
        a[i+4] = u
        a[i+8] = s
        a[i+12] = g[r+12] - e * planet.x - u * planet.y - s * planet.z
      }
      // Only the linear columns of the screen matrix apply. Supply the
      // actual camera-to-centre vector instead of its scene translation.
      const x = m[r], y = m[r+4], z = m[r+8]
      for (let k = 0; k < 3; k++) g[4*k+r] = x * east[k] + y * up[k] + z * south[k]
      g[r+12] = x * planet.x + y * planet.y + z * planet.z
    }
    this.paired = true
  }
}

type Binding = { away: InternalTexture; blades: GPUBuffer; group: GPUBindGroup }

// Reject a moving view before touching storage. The fragment checks
// the much tighter projected motion and axial distance for each plant.
function stillGround(f: Fields) {
  const p = f.siteBefore.m, q = f.screen.m
  for (let i = 0; i < 16; i++) if (Math.abs(p[i] - q[i]) > .00001) return false
  return true
}

/** The deferred materials are a custom draw of the native camera, ahead
 * of forward objects. Never make a second device or copy a canvas. */
export class SurfacePass {
  readonly prepared: Promise<GPURenderPipeline>
  private readonly sky = new SkyHistory()
  private readonly layout: GPUBindGroupLayout
  private readonly engine: WebGPUEngine
  private readonly sampler: GPUSampler
  private readonly buffer: GPUBuffer
  private blades: GPUBuffer
  private lastWidth = 0
  private lastHeight = 0
  private lastPhase?: number
  private lastExposure = 0
  private readonly data = new Float32Array(bodyStart + bodyLimit * 16)
  private readonly groups = new WeakMap<RenderTargetWrapper, WeakMap<InternalTexture, Binding>>()

  constructor(engine: WebGPUEngine) {
    this.engine = engine
    const device = engine._device, visibility = GPUShaderStage.FRAGMENT
    const label = 'RaySynapse • planetary surfaces'
    this.sampler = device.createSampler({ minFilter: 'linear', magFilter: 'linear' })
    this.buffer = device.createBuffer({ label, size: this.data.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
    this.blades = device.createBuffer({ label: 'RaySynapse • empty foliage', size: 4, usage: GPUBufferUsage.STORAGE })
    this.layout = device.createBindGroupLayout({
      label, entries: [
        { binding: 0, visibility, buffer: {} },
        { binding: 1, visibility, sampler: { type: 'filtering' } },
        { binding: 2, visibility, texture: {} },
        { binding: 3, visibility, texture: { sampleType: 'unfilterable-float' } },
        ...[4, 5, 6, 7].map(binding => ({ binding, visibility, texture: {} })),
        { binding: 8, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'storage' } },
      ],
    })
    const module = device.createShaderModule({ label, code: flightSurface })
    this.prepared = device.createRenderPipelineAsync({
      label, layout: device.createPipelineLayout({ bindGroupLayouts: [this.layout] }),
      vertex: { module, entryPoint: 'vertex' },
      fragment: { module, entryPoint: 'surface', targets: [{ format: 'rgba16float' }, { format: 'rgba16float' }] },
      depthStencil: { format: 'depth32float', depthWriteEnabled: true, depthCompare: 'always' },
    })
  }

  // Reuse the same pixel only on consecutive native camera samples.
  // The view owns one signed depth, no colour or second history chain.
  // A new surface, device or cut starts without a previous footprint.
  // Zero disables storage, one replaces it and two also permits reads.
  private foliage(f: Fields, lens: Lens) {
    const device = this.engine._device
    const { width, height, phase } = lens
    const size = 4 * width * height
    // A paused simulation freezes wind displacement, even in a storm.
    // Only distant crown coverage may use that exception in the shader.
    const enabled = lens.foliage && !f.debug && !f.reset && (f.gale < 2 || f.stationary) &&
      (f.jitter[0] !== 0 || f.jitter[1] !== 0) && width === f.lit.width && height === f.lit.height &&
      size <= Math.min(device.limits.maxStorageBufferBindingSize, device.limits.maxBufferSize) && stillGround(f)
    if (!enabled) {
      this.lastPhase = undefined
      return 0
    }
    if (this.blades.size < size) {
      this.blades.destroy()
      this.blades = device.createBuffer({ label: 'RaySynapse • foliage', size, usage: GPUBufferUsage.STORAGE })
    }
    const exposure = f.gain * lens.preExposure
    // transport.cpp packs view.sample % 1024. A real cut restarts at
    // one with zero feedback, even if the previous sample was zero.
    const reuse = lens.feedback > 0 && this.lastPhase !== undefined && phase === (this.lastPhase + 1) % 1024 &&
      width === this.lastWidth && height === this.lastHeight &&
      exposure > .8 * this.lastExposure && exposure < 1.25 * this.lastExposure
    this.lastWidth = width
    this.lastHeight = height
    this.lastPhase = phase
    this.lastExposure = exposure
    return reuse ? 2 : 1
  }

  // Render-size changes replace the light, depth and material images
  // together. Weather and its two cloud textures alternate independently.
  private bindings(f: Fields) {
    const { engine } = this
    let cache = this.groups.get(f.lit)
    if (!cache) this.groups.set(f.lit, cache = new WeakMap())
    const cloud = f.clouds?.light.getInternalTexture() ?? engine.emptyTexture
    const away = f.clouds?.away.getInternalTexture() ?? engine.emptyTexture
    const previous = cache.get(cloud)
    if (previous?.away === away && previous.blades === this.blades) return previous.group
    const maps = [f.lit.texture!, f.depth, f.meta, f.emission, cloud, away]
    const group = engine._device.createBindGroup({
      label: 'RaySynapse • planetary fields', layout: this.layout,
      entries: [
        { binding: 0, resource: { buffer: this.buffer } },
        { binding: 1, resource: this.sampler },
        ...maps.map((map, i) => ({ binding: 2 + i, resource: lightView(map) })),
        { binding: 8, resource: { buffer: this.blades } },
      ],
    })
    cache.set(cloud, { away, blades: this.blades, group })
    return group
  }

  draw(pass: GPURenderPassEncoder, program: GPURenderPipeline, f: Fields, lens: Lens) {
    const a = this.data
    a.set(f.observer.m)
    a.set(f.siteBefore.m, 16)
    a.set(f.shipBefore.m, 32)
    if (f.clouds) a.set(f.clouds.toScreen.m, 48)
    a.set(f.lens, 64)
    if (f.planet) f.planet.toArray(a, 68)
    else a.fill(0, 68, 72)
    a[72] = f.near
    a[73] = f.far
    a[74] = f.lit.width
    a[75] = f.lit.height
    a[76] = lens.width
    a[77] = lens.height
    a.set(f.jitter, 78)
    a[80] = Number(f.reset)
    a[81] = f.gain
    a[82] = f.cabin
    a[83] = f.gale
    a[84] = f.bodies
    a[85] = Number(!!f.clouds)
    a[86] = Number(f.debug)
    a[87] = lens.preExposure
    a[88] = depthScale(f.near, f.far, lens.near ?? f.near)
    a[89] = this.foliage(f, lens)
    a[90] = Number(!!f.stationary)
    this.sky.write(a, f)
    if (f.bodies) a.set(f.transforms, bodyStart)
    // RaySynapse submits before render() returns. There is never another
    // unsubmitted camera sharing this buffer, even for consecutive views.
    this.engine._device.queue.writeBuffer(this.buffer, 0, a.buffer, 0, (bodyStart + f.bodies * 16) * 4)
    // Camera attachments stay at output size. The native pass sets its
    // scene viewport only after our beginRenderPass hook returns.
    pass.setViewport(0, 0, lens.width, lens.height, 0, 1)
    pass.setPipeline(program)
    pass.setBindGroup(0, this.bindings(f))
    pass.draw(3)
  }

  dispose() {
    this.buffer.destroy()
    this.blades.destroy()
  }
}
