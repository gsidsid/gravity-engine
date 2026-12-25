import { zero, sourceRevision as calibration } from './zero.ts'
import type { Frame } from './src/presentation/views.ts'

export const sourceRevision = '__METERED_REVISION__'
export const calibrationRevision = calibration
const offset = 0
export function reading(frame: Frame) {
  const raw = frame.snapshot.entities[0].fields?.instrument.value
  if (typeof raw !== 'number' || frame.stale) throw Error('Missing current instrument')
  return ((raw + offset + zero) / 1000).toFixed(3) + ' K'
}
