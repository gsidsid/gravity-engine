/** One complete observation. Offline views can consume a projection of a
 * frame without loading the online transport or its WebAssembly receiver. */
import type { Frame, Welcome } from './generated/session_pb.js'

export interface Cut {
  readonly session: string
  readonly welcome: Welcome
  readonly frame: Frame
  /** How often your ship has entered a region with another clock. When this changes, times and
   * positions can step, also backward. */
  readonly moves: number
}
