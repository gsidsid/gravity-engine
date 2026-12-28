import type { HullShape } from '../vessel/shape.ts'
import type { Airframe } from './airframe.ts'
import { airframeOf } from './airModel.ts'
import type { Pose, State, Triple } from './schema.ts'

const texts = new WeakMap<Airframe, string>()
export function partsText(hull?: HullShape) {
  const frame = airframeOf(hull)
  let text = texts.get(frame)
  if (!text) texts.set(frame, text = JSON.stringify(frame.parts))
  return text
}

type Controls = Pick<Pose, 'attitude_xyzw' | 'omega_rad_s'> & {
  stick: Triple
  lost: number[]
  inertia_kg_m2: number
  flaps_rad?: number[]
}

// A single 12 second coast can make 720 assisted steps. Share the immutable
// hull text with the live pilot and damage checks, keeping every control,
// missing part and flap position specific to its own integration step.
export function descentInput(
  request: { state: State; airframe?: never; [key: string]: unknown },
  controls?: Controls,
  hull?: HullShape,
) {
  const body = JSON.stringify(request)
  if (!controls) return body
  const rig = JSON.stringify(controls)
  return `${body.slice(0, -1)},"airframe":${rig.slice(0, -1)},"parts":${partsText(hull)}}}`
}
