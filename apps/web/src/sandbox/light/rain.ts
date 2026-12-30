import { EffectWrapper } from '@babylonjs/core/Materials/effectRenderer.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { afterDraws } from '../../gpu/commands.ts'
import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import type { RenderTargetWrapper } from '@babylonjs/core/Engines/renderTargetWrapper'
import { deposits, liquids, type Deposit, type Liquid } from './matter.ts'
import { weatherTile, weatherVertex, soakShader } from './weather.wgsl.ts'

export { weatherTile, weatherVertex, soakShader }

/** What the weather does to surfaces and to the air in front of the lens.
 * All values come from the simulation, so a seek shows the same state. */
export type Weather = {
  /** Water held by the ground, 0 dry to 1 soaked. It outlasts the rain. */
  wet: number
  /** Free water in millimetres and continuous snow depths in metres,
   * before stepping them for the snow sheets. */
  waterMm: number
  lying: number
  seasonal: number
  /** Rate of the falling rain, mm per hour. */
  rain: number
  /** Settled snow, metres, and falling snow, mm per hour of water. */
  snowDepth: number
  /** Snow that lies deeper on higher land: its depth, and the heights in the scene
   * at which it begins and at which all of it lies, metres. */
  pack: [number, number, number]
  snowfall: number
  /** Wind over the site, metres per second, in site axes. */
  wind: [number, number, number]
  time: number
  /** Of the air at the ground, kelvin. */
  temperature: number
  /** Hoar frost on cold open metal, 0 to 1. */
  hoar: number
  /** Snow lying on the ship, metres, and water on it, 0 to 1. */
  shipSnow: number
  shipWet: number
  /** Where the wind blows to that lays the snow, a unit vector east and south. */
  blow: [number, number]
  /** Lanes are ploughed as in the frozen port (1) or the others (0). -1 is wild land. */
  yard: number
  /** What settles and what rains on this world. */
  deposit: Deposit
  liquid: Liquid
  /** Height of the sea and how far its wash reaches above that, metres in the
   * scene. Land in between stays wet. A reach of 0 means no shore. */
  tide: [number, number]
}
export const calmWeather = (): Weather => ({
  wet: 0,
  waterMm: 0,
  lying: 0,
  seasonal: 0,
  rain: 0,
  snowDepth: 0,
  pack: [0, 0, 1],
  snowfall: 0,
  wind: [0, 0, 0],
  time: 0,
  temperature: 288,
  hoar: 0,
  shipSnow: 0,
  shipWet: 0,
  blow: [0.917, 0.399],
  yard: 0,
  deposit: deposits.snow,
  liquid: liquids.water,
  tide: [0, 0],
})

/** Copy the three raw RGBA8 attachments before overwriting exposed squares.
 * Use the render encoder because an independent queue submission would
 * run before this frame's opaque draws. Babylon opens the next pass lazily. */
export function copyWeather(engine: WebGPUEngine, source: RenderTargetWrapper, target: RenderTargetWrapper, w: number, h: number) {
  const encoder = afterDraws(engine)
  for (let i = 0; i < 3; i++) {
    const from = source.textures![1 + i]._hardwareTexture!.underlyingResource as GPUTexture
    const to = target.textures![i]._hardwareTexture!.underlyingResource as GPUTexture
    encoder.copyTextureToTexture({ texture: from }, { texture: to }, [w, h, 1])
  }
}

/** Only select a cheaper way to submit the exact same receiver fragments.
 * The support sensor says water is above terrain under the craft. The sea
 * sheet sets tide while in view and clears it when disabled. */
export function rainPoints(
  weather: Pick<Weather, 'yard' | 'tide'>, overWater: boolean, w: number, h: number,
) {
  if (!overWater || weather.yard >= -.5 || (weather.tide[0] === 0 && weather.tide[1] === 0)) return 0
  if (w < weatherTile || h < weatherTile) return 0
  return Math.ceil(w / weatherTile) * Math.ceil(h / weatherTile)
}

/** A single pipeline covers the frame or only the receiving sea tiles. */
export function weatherSurfaces(engine: WebGPUEngine) {
  return new EffectWrapper({
    engine,
    name: 'Light • rain on surfaces',
    shaderLanguage: ShaderLanguage.WGSL,
    vertexShader: weatherVertex,
    fragmentShader: soakShader,
    attributeNames: [],
    uniformNames: [
      'lens', 'clip', 'observer', 'full', 'toSite', 'plan', 'fall', 'pile', 'tide', 'toShip', 'toCoat',
      'stream', 'ice', 'chill', 'yard', 'portShare', 'liquid', 'sunward', 'most', 'shipSheet', 'coatSheet',
      'nearTiles', 'wideTiles', 'deposit', 'snowWind', 'snowShare', 'detailGrain', 'weatherTiles',
    ],
    samplerNames: [
      'depthMap', 'surfaceNormal', 'surfaceBase', 'surfaceMeta', 'roof', 'nearHeights', 'nearBed', 'wideHeights',
      'wideBed', 'shipHeights', 'shipBed', 'coatHeights', 'coatBed', 'snowGrain', 'frostFern',
    ],
  })
}
