import { engines, type Vehicle } from './vehicle.ts'

type Fitted = { vehicle?: Vehicle }
// The two feeds draw from a common tank, metered separately by the worker.
export const driveFor = (setup: Fitted) => engines(setup).drive
export const mainExhaust = (setup: Fitted) => engines(setup).mainExhaust
export const liftExhaust = (setup: Fitted) => engines(setup).liftExhaust
