import { motor, type MotorOptions, type MotorRole, type Terminal } from '../motorpool/index'
import type { Stock } from './groundOps'
import type { Works } from './kit'

/** The workshop only needs the prototype. Tracks, poses, instance
 * controls and lighting stay with the yard throughout an approach. */
export type ApronModel =
  | { motor: MotorRole; options: MotorOptions }
  | { bay: Stock; site: Terminal; variant: number }

export function motorDetail(role: MotorRole, options: MotorOptions) {
  const model: ApronModel = { motor: role, options }
  return { model, create: (g: Works) => motor(g, role, options) }
}
