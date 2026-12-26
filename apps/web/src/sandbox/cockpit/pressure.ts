import type { Scene } from '@babylonjs/core/scene'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector4 } from '@babylonjs/core/Maths/math.vector'
import { laminate, waterMap } from '../canopy/film'
import { beadField } from '../canopy/water'
import { glazing } from '../canopy/weather'
import type { Tick } from '../simulation/schema'
import type { Pipeline } from '../light/pipeline'

// The light stage owns the last framebuffer. Apply the same deposits and
// moving water directly to the outer ply, where the depth guide can mask
// occupied pixels. No postprocess after the film, no second set of drops.
export function pressureGlass(scene: Scene, pane: ShaderMaterial, pipeline: Pipeline) {
  const model = glazing(), water = beadField()
  const coat = laminate(scene), thickness = waterMap(scene)
  const canvas = scene.getEngine().getRenderingCanvas()
  const layer = new Vector4(), drops = new Vector4()
  let last = -1, travel = 0
  thickness.draw([], 0)
  pane.setTexture('canopyFilm', coat).setTexture('thickness', thickness.texture)
  function update(sample?: Tick, shelter = 0, panel = 0) {
    const { weather, flow } = pipeline.frame
    const t = Math.max(0, Math.min(1, (panel - .005) / .215))
    const show = 1 - t*t*(3 - 2*t)
    const state = sample && model.sample(sample, shelter)
    const f = state?.frame
    const time = f?.time ?? weather.time
    if (show <= 0) {
      last = -1
      if (canvas?.dataset.glass) {
        delete canvas.dataset.glass
        delete canvas.dataset.moisture
      }
      pane.setVector4('drops', drops.setAll(0)).setVector4('surfaceState', layer.setAll(0))
      return
    }
    if (state?.start) travel = 0
    if (f && (state?.start || last < 0 || time - last >= 1 / 36)) {
      const dt = Math.max(0, time - last)
      const reset = !!state?.start || last < 0
      water.advance(f, dt, reset)
      thickness.draw(water.beads, time)
      if (!reset) travel = (travel + Math.min(.1, dt) * (.05 + 1.6 * Math.min(1, flow.mach * 4))) % 1000
      last = time
    }
    // A detail layer of pinned droplets and broken runs, below the size
    // resolved in the moving water map. The glass dries under cover.
    const rain = (1 - shelter) * Math.min(1, weather.rain / 18)
    const beads = Math.min(1, .51 * (f?.wet ?? weather.wet) + .58 * (f?.rain ?? 0) + rain)
    layer.set(f?.wet ?? weather.wet, f?.frost ?? 0, f?.fog ?? 0, f?.dust ?? 0)
    layer.scaleInPlace(show)
    drops.set(beads * show, travel, time % 3600, flow.mach)
    pane.setVector4('drops', drops).setVector4('surfaceState', layer)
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
  }
  return { update, dispose }
}
