import type { DataBuffer } from '@babylonjs/core/Buffers/dataBuffer.js'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import { EffectWrapper } from '@babylonjs/core/Materials/effectRenderer'
import type { Effect } from '@babylonjs/core/Materials/effect'
import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Engines/WebGPU/Extensions/engine.alpha'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { airUniforms } from '../particles/airflow'
import { flakeVertex, flakeFragment } from './flakes.wgsl.ts'
import { deposits, liquids, type Deposit, type Liquid } from './matter'
import { share } from './swarm'

// Flakes, drops and grains in the air, drawn over the finished frame: a
// temporal filter would thin out anything this small and fast. They hang in
// the moving air by absolute time, so a seek shows the same ones again.

/** What is in the air around the lens. Strengths are 0 to 1. */
export type Airborne = {
  rain: number
  /** Matter that falls, and matter that the wind lifts from the ground. */
  snow: number
  drift: number
  falling: Deposit
  loose: Deposit
  liquid: Liquid
  /** Place of the lens in the chart, and how far the air has moved. Metres. */
  at: [number, number, number]
  run: [number, number, number]
  /** Velocity of the air past the lens, scene axes, metres per second. */
  past: [number, number, number]
  seconds: number
  /** Strength of the whole effect, 0 above the weather. */
  amount: number
}
export const stillSky = (): Airborne => ({
  rain: 0,
  snow: 0,
  drift: 0,
  falling: deposits.snow,
  loose: deposits.snow,
  liquid: liquids.water,
  at: [0, 0, 0],
  run: [0, 0, 0],
  past: [0, 0, 0],
  seconds: 0,
  amount: 0,
})

// One resident 48 KiB index page. Each instance advances to the next
// batch of particles. The final batch can be short by a few flakes.
const page = 4096
function quads() {
  const indices = new Uint16Array(6 * page)
  for (let i = 0, v = 0; i < indices.length; v += 4) {
    indices[i++] = v
    indices[i++] = v + 1
    indices[i++] = v + 2
    indices[i++] = v
    indices[i++] = v + 2
    indices[i++] = v + 3
  }
  return indices
}

export class Flakes {
  private readonly indices: DataBuffer
  private readonly wrapper: EffectWrapper
  private readonly engine: WebGPUEngine
  constructor(engine: WebGPUEngine) {
    this.engine = engine
    this.indices = engine.createIndexBuffer(quads())
    this.wrapper = new EffectWrapper({
      name: 'Light • flakes',
      engine,
      shaderLanguage: ShaderLanguage.WGSL,
      vertexShader: flakeVertex,
      fragmentShader: flakeFragment,
      attributeNames: [],
      uniformNames: [
        'batch',
        'view',
        'projection',
        'toSite',
        'observer',
        'at',
        'past',
        'sunward',
        'sunLight',
        'skyLight',
        'blend',
        'fallen',
        'loose',
        'plan',
        'seconds',
        'period',
        'shutter',
        'pixel',
        'mapped',
        'cabin',
        'dropFall',
        'lampFrom',
        'lampTo', 'lampPair',
        'lampColor',
        'lamps',
        'clip',
        'screen',
        'exposure',
        ...airUniforms,
      ],
      samplerNames: ['roof', 'depthMap', 'meter'],
      onError: (_, errors) => console.error('Light • flakes: ' + errors),
    })
  }

  /** Draw over whatever is bound. `set` fills in the camera and the light. */
  draw(sky: Airborne, set: (effect: Effect) => void) {
    const { engine, wrapper } = this,
      effect = wrapper.effect
    const count = share(sky)
    if (!count || !effect.isReady()) return
    engine.enableEffect(wrapper.drawWrapper)
    engine.setState(false)
    engine.setDepthBuffer(false)
    engine.setDepthWrite(false)
    engine.setAlphaMode(Constants.ALPHA_COMBINE)
    const { falling, loose, liquid, past } = sky
    effect.setFloat4('blend', sky.rain, sky.snow, sky.drift, sky.amount)
    effect.setFloat4('fallen', ...falling.fresh, falling.falls)
    effect.setFloat4('loose', ...loose.fresh, loose.falls)
    effect.setFloat('dropFall', liquid.falls)
    effect.setFloat3('past', ...past)
    set(effect)
    const groups = Math.ceil(count / page)
    const width = Math.ceil(count / groups)
    effect.setFloat2('batch', width, count)
    engine.bindBuffers({}, this.indices, effect)
    engine.drawElementsType(Constants.MATERIAL_TriangleFillMode, 0, width * 6, groups)
    engine.setAlphaMode(Constants.ALPHA_DISABLE)
    engine.setDepthBuffer(true)
    engine.setDepthWrite(true)
  }
  dispose() {
    this.engine._releaseBuffer(this.indices)
    this.wrapper.dispose()
  }
}
