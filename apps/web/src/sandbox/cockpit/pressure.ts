import type { Scene } from '@babylonjs/core/scene'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector2, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { laminate, rimeMap, waterMap } from '../canopy/film'
import { beadField } from '../canopy/water'
import { glassChips } from './chips.ts'
import { glazing } from '../canopy/weather'
import type { Tick } from '../simulation/schema'
import type { Pipeline } from '../light/pipeline'

// The light stage owns the last framebuffer. Apply the same deposits and
// moving water directly to the outer ply, where the depth guide can mask
// occupied pixels. No postprocess after the film, no second set of drops.
export function pressureGlass(scene: Scene, pane: ShaderMaterial, pipeline: Pipeline) {
  const model = glazing(), water = beadField(), chips = glassChips(pane)
  const coat = laminate(scene), thickness = waterMap(scene), rime = rimeMap(scene)
  const canvas = scene.getEngine().getRenderingCanvas()
  const layer = new Vector4(), flux = new Vector2()
  let last = -1
  thickness.draw([], 0)
  pane.setTexture('canopyFilm', coat).setTexture('thickness', thickness.texture).setTexture('rime', rime.texture)
  function update(sample?: Tick, shelter = 0, panel = 0) {
    const { weather } = pipeline.frame
    const t = Math.max(0, Math.min(1, (panel - .005) / .215))
    const show = 1 - t*t*(3 - 2*t)
    chips(show > 0 ? sample : undefined)
    const state = sample && model.sample(sample, shelter)
    const f = state?.frame
    const time = f?.time ?? weather.time
    if (show <= 0) {
      last = -1
      if (canvas?.dataset.glass) {
        delete canvas.dataset.glass
        delete canvas.dataset.moisture
      }
      pane.setVector2('flux', flux.set(0, 0)).setVector4('surfaceState', layer.setAll(0))
      return
    }
    if (f && (state?.start || last < 0 || time - last >= 1 / 36)) {
      const dt = Math.max(0, time - last)
      const reset = !!state?.start || last < 0
      water.advance(f, dt, reset, rime.at)
      thickness.draw(water.beads, time)
      last = time
    }
    layer.set(f?.wet ?? weather.wet, (f?.frost ?? 0) * rime.grown(), f?.fog ?? 0, f?.dust ?? 0)
    layer.scaleInPlace(show)
    pane.setVector2('flux', flux.set(f?.rain ?? 0, f?.thaw ?? 0)).setVector4('surfaceState', layer)
    if (canvas && f) {
      canvas.dataset.glass = 'active'
      canvas.dataset.moisture = [f.wet,f.frost,f.fog,f.glassK,water.beads.length].map(n=>n.toFixed(3)).join(',')
    }
  }
  function dispose(){
    if (canvas) {
      delete canvas.dataset.glass
      delete canvas.dataset.moisture
    }
    coat.dispose()
    thickness.texture.dispose()
    rime.dispose()
  }
  return { update, dispose }
}
