import type { Yard } from './framing'
import { freightWing } from '../../../citykit/freightwing/index'
import { sidings } from './sidings'

export function exchange(yard: Yard) {
  const station = freightWing(yard)
  sidings(station)
}
