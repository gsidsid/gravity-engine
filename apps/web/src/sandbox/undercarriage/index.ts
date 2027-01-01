import type { Rollout } from '../simulation/rollout.ts'
import { mount } from '../vessel/fittings'
import type { Scene } from '@babylonjs/core/scene'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import type { Shell } from '../vessel/geometry'
import { stock, type StockPart } from '../vessel/stock.ts'
import { uploadPlate } from '../vessel/upload'
import { vesselCoating } from '../vessel/environment'
import { visibility } from '../vessel/reveal'
import { fittingShell, floods, lamps, motors, wells } from './fittings'
import { articulated } from './articulation'
import { truck } from './trucks'
import { fraction, landingGeometry, wheels, wheelLayout, type LiftBalance } from './layout'
import { outflow } from './exhaust'
import { deckWash } from './wash'

export type LandingPart = 'gear' | 'lights' | 'lift'
export type LandingState = {
  /** Measured extension and delivered lift fraction from the flight sample. */
  gear: number
  lift: number
  lights: boolean
  vanes?: readonly [number, number]
  balance?: LiftBalance
  /** Solver displacement and signed speed along the runway. */
  rollout?: Pick<Rollout, 'stroke_m' | 'speed_m_s'>
  rolloutTime_s?: number
  /** Optical distance and centre to receiving plane, in metres. */
  distance?: number
  ground?: number
}

/** Register before the ship shadow pass, then update after every pose
 * change. No private timeline. The worker or a restored sample owns it. */
export function createUndercarriage(scene: Scene, root: TransformNode, profile = wheels) {
  wheelLayout(profile)
  const shared = vesselCoating(root)
  const coating = shared ?? new StandardMaterial('Kestrel • landing equipment', scene)
  const parts = new Map<AbstractMesh, LandingPart>()
  const batches: { mesh: AbstractMesh; coarse: number; fine: number; closed: number }[] = []
  const prepared = (name: string) => shared && profile === wheels ? stock.part(name) : undefined
  function upload(shell: Shell | StockPart, part: LandingPart, name: string, coarse: number, closed = 0) {
    const mesh = uploadPlate(shell, name, root, scene, coating)
    parts.set(mesh, part)
    const sockets = part === 'lift' ? landingGeometry.motors
      : part === 'gear' ? landingGeometry.feet : floods.map(f => f.lens)
    mount(root, mesh, 'position', sockets)
    batches.push({ mesh, coarse, closed, fine: mesh.getTotalIndices() })
    return mesh
  }
  function fixed(part: LandingPart, name: string, build: (g: Shell, trim: boolean) => void) {
    const packed = prepared(name)
    if (packed) return upload(packed, part, name, packed.coarse)
    const { shell, coarse } = fittingShell(build)
    upload(shell, part, name, coarse)
  }
  fixed('gear', 'landing bays', wells)
  fixed('lift', 'lift chambers', motors)
  fixed('lights', 'approach lamps', lamps)
  const move = articulated(
    (shell, joint, trim) => truck(shell, joint, trim, profile),
    (shell, coarse, closed) => upload(shell, 'gear', 'landing trucks', coarse, closed),
    prepared('landing trucks'),
    profile,
  )
  const jets = outflow(scene, root)
  const deck = deckWash(scene, root, profile)
  let previous = -1,
    parked = false,
    last = NaN, speed = 0, phase = 0
  function update(seconds: number, state: LandingState) {
    const distance = state.distance ?? 0
    const detail = distance > 740 ? 0 : distance > 135 ? 1 : 2
    const stroke = fraction(state.gear)
    if (previous !== detail || parked !== (stroke === 0)) {
      previous = detail
      parked = stroke === 0
      for (const { mesh, coarse, fine, closed } of batches) {
        mesh.setEnabled(detail > 0)
        mesh.subMeshes[0].indexCount = parked && closed ? closed : detail === 1 ? coarse : fine
      }
    }
    const active = detail > 0 && root.isEnabled() && visibility(root) > 0
    const lights = active && state.lights === true
    const lift = active ? fraction(state.lift) : 0
    const rolling = stroke === 1 ? state.rollout : undefined
    if (rolling) {
      const time = state.rolloutTime_s ?? seconds
      const dt = time - last
      if (dt >= 0 && dt < 1) {
        // No slip at contact. About body +Z, a forward (+X) roll
        // turns the bottom of the tyre backwards.
        phase = (phase - .5 * (speed + rolling.speed_m_s) * dt / profile.radius) % (2 * Math.PI)
      } else phase = 0
      last = time
      speed = rolling.speed_m_s
    } else {
      last = NaN
      phase = 0
    }
    const compression = rolling?.stroke_m ?? 0
    // Only the rim fasteners break the tyre's rotational symmetry.
    // Their 16 mm heads occupy less than a pixel at a chase distance.
    if (active) move(stroke, compression, distance < 42 ? phase : 0)
    const ground = active ? (state.ground ?? Infinity) : Infinity
    jets.update(seconds, lights, lift, ground, state.vanes, state.balance)
    deck.update(stroke, lights, lift, ground, state.vanes, state.balance, compression)
  }
  update(0, { gear: 0, lift: 0, lights: false })
  return {
    update,
    part: (mesh?: AbstractMesh | null) => (mesh ? parts.get(mesh) : undefined),
    dispose() {
      jets.dispose()
      deck.dispose()
      for (const mesh of parts.keys()) mesh.dispose()
      parts.clear()
      if (!shared) coating.dispose()
    },
  }
}
