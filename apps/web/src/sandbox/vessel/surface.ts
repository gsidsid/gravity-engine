import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { hull } from './hull.wgsl.ts'
import { foldUniforms } from './folds'
import { driveLevels, hinges, looseFrames } from './reveal.ts'
import { scarUniforms } from './scars'
import { inkTextures, type Marking } from '../light/marks'
import { pipelineOf } from '../light/pipelineRegistry.ts'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Effect } from '@babylonjs/core/Materials/effect.js'
import type { Scene } from '@babylonjs/core/scene'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { surfaceMaterial } from '../../gpu/surfaces.ts'

// Station porcelain shares the signage sheet. The hull instead receives
// its plating coordinates per vertex and generates the surface in place.
// R holds powder-coat grain, G brushed finish and BA insulation slope.
function detailSheet(pixels: Uint8Array) {
  // Grain occupies the second tile of the final row. This also leaves
  // the station's signage and cladding atlas untouched.
  const n = 256
  let state = 32937
  const random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296 - 0.5
  const folds = new Float32Array(16 * 16)
  for (let i = 0; i < folds.length; i++) folds[i] = random()
  const h = (x: number, y: number) => folds[(x & 15) + 16 * (y & 15)]
  for (let y = 0; y < n; y++) {
    const line = random()
    for (let x = 0; x < n; x++) {
      const u = x / 16 + 0.22 * Math.sin((y * Math.PI) / 32) + 0.08 * Math.cos((y * Math.PI) / 8)
      const v = y / 16 + 0.24 * Math.cos((x * Math.PI) / 64) + 0.12 * Math.sin((x * Math.PI) / 16)
      const i = Math.floor(u),
        j = Math.floor(v)
      const a = u - i,
        b = v - j,
        other = a + b > 1
      const dx = other ? h(i + 1, j + 1) - h(i, j + 1) : h(i + 1, j) - h(i, j)
      const dy = other ? h(i + 1, j + 1) - h(i + 1, j) : h(i, j + 1) - h(i, j)
      const k = 4 * (x + 1024 * (768 + y))
      pixels[k] = 128 + random() * 249
      pixels[k + 1] = 128 + line * 166 + random() * 72
      pixels[k + 2] = 128 + dx * 120 + random() * 12
      pixels[k + 3] = 128 + dy * 120 + random() * 12
    }
  }
  for (let y = 768; y < 1024; y++) {
    const a = y * 4096
    pixels.copyWithin(a + 1024, a, a + 1024)
  }
  return pixels
}

// Use the bound raster size, including odd dimensions and camera changes.
// Reset on every other pass so a capture cannot inherit a reduced view.
export function bindHullPixel(scene: Scene, effect: Effect) {
  if (pipelineOf(scene)?.opaquePixels && !scene.metadata?.portCapture && !scene.metadata?.reflectionGrain) {
    const engine = scene.getEngine()
    const w = engine.getRenderWidth(), h = engine.getRenderHeight()
    const width = engine.getRenderWidth(true), height = engine.getRenderHeight(true)
    if (w > 0 && h > 0 && w < width && h < height) {
      const focal = 0.5 * h * Math.abs(scene.getProjectionMatrix().m[5])
      if (focal > 0) {
        effect.setFloat3('hullPixel', w / width, h / height, 1 / focal)
        return
      }
    }
  }
  effect.setFloat3('hullPixel', 1, 1, 0)
}

// Both surfaces write the frame's shared material targets. Only light
// emitted by the craft or the docking bay is evaluated here.
export function hardware(scene: Scene, name: string, labels: Marking, stationAtlas?: Uint8Array) {
  const station = !!stationAtlas
  const m = new ShaderMaterial(name, scene, hull, {
    shaderLanguage: ShaderLanguage.WGSL,
    attributes: ['position', 'normal', 'uv', 'uv2', 'color', ...(station ? [] : ['plate'])],
    uniforms: [
      'world', 'worldViewProjection', 'beacon', 'inkGrid', 'inkPlace',
      ...(station ? [] : ['power', 'linerHeat', 'hullReveal', 'hullPixel', 'pieceFrame', 'driveMount', ...scarUniforms, ...foldUniforms]),
    ],
    samplers: ['inkMap', 'inkFar', ...(station ? ['marks'] : [])],
    defines: station ? ['STATION'] : [],
  })
  surfaceMaterial(m, station ? 'solid' : 'cutout')
  const ink = inkTextures(scene, labels)
  m.setTexture('inkMap', ink.map)
    .setTexture('inkFar', ink.small)
    .setVector4('inkGrid', Vector4.FromArray(ink.grid))
    .setVector4('inkPlace', Vector4.FromArray(ink.place))
  let marks: RawTexture | undefined
  if (stationAtlas) {
    marks = RawTexture.CreateRGBATexture(detailSheet(stationAtlas), 1024, 1024, scene, true, false)
    marks.name = 'station.surface'
    marks.anisotropicFilteringLevel = 8
    m.setTexture('marks', marks)
  } else {
    m.setFloat('hullReveal', 1)
    m.onBindObservable.add((mesh) => {
      const effect = m.getEffect()
      if (!effect) return
      bindHullPixel(scene, effect)
      const frame = mesh?.parent ? looseFrames.get(mesh.parent) : undefined
      const levels = mesh?.parent ? driveLevels.get(mesh.parent) : undefined
      effect.setFloat4('driveMount', levels?.[0] ?? 0, levels?.[1] ?? 0, levels?.[2] ?? 0, levels ? 1 : 0)
      effect.setFloat2('pieceFrame', frame ?? 0, mesh ? hinges.get(mesh) ?? 0 : 0)
    })
  }
  return {
    material: m,
    update(_time: number, power: number, beacon: number, heat = 0) {
      m.setFloat('beacon', beacon)
      if (!station) m.setFloat('power', power).setFloat('linerHeat', heat)
    },
    dispose() {
      m.dispose()
      marks?.dispose()
      ink.map.dispose()
      ink.small.dispose()
    },
  }
}
