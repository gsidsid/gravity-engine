import type { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { createLand } from '../land'
import type { Tick } from '../simulation/schema'
import { createSpindrift } from './spindrift'
import { createSpray } from './spray'
import { inlandEmitters, span, waterStrike, type DepthAt, type SprayLevel } from './wash.ts'
import type { OceanFrame } from './waves.ts'

type Ground = Pick<ReturnType<typeof createLand>, 'setPoolWake' | 'hasPool'>

/** The pool is already drawn on the terrain, potentially high above a
 * visible ocean. Allocate its small spray batch and foam field only
 * when an outlet or the hull actually disturbs a liquid triangle. */
export function inlandWater(scene: Scene, depthAt: DepthAt, level: SprayLevel) {
  let root: TransformNode | undefined
  let spray: ReturnType<typeof createSpindrift> | undefined
  let splash: ReturnType<typeof createSpray> | undefined
  let trail = false
  const impact = new Vector4(), point = new Vector2(), wind = new Vector3()
  const noHits: ReturnType<typeof inlandEmitters> = []

  return {
    update(ground: Ground | undefined, tick: Tick, time: number, east: number, south: number,
           foot: number, power: number, sun: Vector3, stoppedAt: number) {
      const air = tick.air, env = air?.environment
      if (!ground || !env || !air) {
        root?.setEnabled(false)
        return
      }
      const depth = env.pool_m
      const stopped = depth && air.crashed ? waterStrike(air,stoppedAt) : undefined
      const striking = stopped && time>=stopped.time && time<stopped.time+3
      const clearance = tick.craft.altitude_m - (air.ground_m ?? 0)
      const near = clearance<=98 && ground.hasPool?.()
      if (!near && !trail && !striking) {
        root?.setEnabled(false)
        return
      }
      const frame: OceanFrame = {
        tick, time, power, sun, contact:stopped, offset:[east,south],
        clearance:Math.max(0,clearance), wind:env.wind_m_s, waves:[],
      }
      const hits = near ? inlandEmitters(frame,depthAt) : noHits
      if (!hits.length && !trail && !striking) {
        root?.setEnabled(false)
        return
      }
      root ??= new TransformNode('Flooded ground • spray',scene)
      root.setEnabled(true)
      // Each launch keeps the actual elevation it had at birth, so the
      // preceding mist stays behind when the ship crosses a bank.
      root.position.y = -tick.craft.altitude_m - foot
      if (hits.length || trail) {
        spray ??= createSpindrift(scene,root,undefined,4)
        trail = !!spray.update(frame,[],[],{hits,level})
        if (trail) ground.setPoolWake(spray.map,spray.east,spray.south,1/span,spray.stir)
        else ground.setPoolWake()
      }
      if (striking) {
        splash ??= createSpray(scene,root)
        const strength = Math.min(1.4,.08*Math.abs(stopped.speed)) * Math.min(1,(depth??0)/.75)
        impact.set(time-stopped.time,strength,air.ground_m ?? 0,clearance)
        splash.update(impact,point,wind.set(...env.wind_m_s))
      } else if (splash) splash.update(impact.setAll(0),point,wind)
    },
    restart(ground?: Ground) {
      trail = false
      ground?.setPoolWake()
      root?.setEnabled(false)
      spray?.restart()
      splash?.update(impact.setAll(0),point,wind)
    },
    dispose() {
      spray?.dispose()
      splash?.dispose()
      root?.dispose()
    },
  }
}
