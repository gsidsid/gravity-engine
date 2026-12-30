import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Effect } from '@babylonjs/core/Materials/effect'
import type { Matrix } from '@babylonjs/core/Maths/math.vector'
import type { LightFrame } from '../light/pipeline'
import { liquids } from '../light/matter.ts'

export const airUniforms = ['airScreen', 'airColumn', 'airLimits']

type Primary = {
  camera: Camera
  screen: [number, number, number, number]
  column: [number, number, number, number]
  limits: [number, number, number, number]
}

/** Only the primary opaque draw will be shaded through this air. The
 * cube, warm-up draws and the pilot's near plane keep the full material. */
export class TerrainAir {
  private primary?: Primary

  prepare(camera: Camera, projection: Matrix, lens: readonly number[], w: number, h: number,
          frame: LightFrame, view: number, radius: number) {
    this.primary = undefined
    const [strength, wet, sight, datum] = frame.haze
    // ThroughAir has equal extinction in all channels below 4 km sight.
    if (!(strength === 1 && sight >= .09 && sight < 4 && wet >= 0 && wet <= 1 &&
      Math.abs(datum) < 1e5 && frame.sunward.y > .08 && frame.sunward.y <= 1.001) ||
      frame.site || frame.raySite || frame.cabin !== 0 || view !== 0) return
    const { snowDepth, lying, hoar, pack, tide, liquid, yard } = frame.weather
    const [high, from, full] = pack
    if (!(yard === -1 && liquid === liquids.water && snowDepth === 0 && lying === 0 && hoar === 0 &&
      (high === 0 || (high > 0 && Number.isFinite(high) && Math.abs(from) < 1e5 &&
        full > from && Number.isFinite(full))) && Math.abs(tide[0]) < 1e5 && tide[1] >= 0 && tide[1] < 1e3)) return

    const { minZ, maxZ, viewport } = camera
    if (!(radius >= 1e6 && Number.isFinite(radius) && w >= 2 && h >= 2 && Number.isInteger(w) && Number.isInteger(h) &&
      minZ >= .055 && minZ < 1e3 && maxZ > minZ && maxZ <= 1e7 &&
      viewport.x === 0 && viewport.y === 0 && viewport.width === 1 && viewport.height === 1 &&
      projection.m[11] === -1 && projection.m[15] === 0 &&
      lens.length === 4 && lens.every(Number.isFinite) && lens[0] > 0 && lens[0] < 6 && lens[1] > 0 && lens[1] < 6)) return
    const observer = camera.getWorldMatrix(), m = observer.m
    if (!(m[15] === 1 && Math.hypot(m[12], m[13], m[14]) < 1e5)) return
    // A rigid camera preserves the length of a mirrored ray. Even at
    // the 160 km cut this tolerance leaves under a metre of error.
    for (let a = 0; a < 12; a += 4)
      for (let b = a; b < 12; b += 4) {
        const dot = m[a] * m[b] + m[a+1] * m[b+1] + m[a+2] * m[b+2]
        if (!(Math.abs(dot - (a === b ? 1 : 0)) < 2e-6)) return
      }
    const amount = Math.min(1, 2 * (4 - sight), 10 * (frame.sunward.y - .08))
    this.primary = {
      camera, screen: [w, h, minZ, maxZ],
      column: [.05 + 3.9 / sight + .09 * wet, datum, Math.max(0, (m[13] - datum) * .00074), amount],
      limits: [high > 0 ? from : 1e7, .5 / radius, tide[1] > 0 ? tide[0] + 1.4 * tide[1] : -1e7,
        Math.hypot(lens[0] / w, lens[1] / h)],
    }
  }

  bind(effect: Effect, camera: Camera | null) {
    const p = this.primary
    if (!p || camera !== p.camera) {
      effect.setFloat4('airScreen', 0, 0, 0, 0)
      return
    }
    effect.setFloat4('airScreen', ...p.screen)
    effect.setFloat4('airColumn', ...p.column)
    effect.setFloat4('airLimits', ...p.limits)
  }
}
