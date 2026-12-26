import type { Tick } from '../simulation/schema.ts'

// The frame mixer and the two receiving surfaces are separate consumers
// of one structured-cloned observation. Both surface paths retain its wind
// vector by identity (even in calm air). Associate that object with the
// delivered nozzles for the same solver instant. No global "current ship",
// changes to the message or clocks, or ownership of a replay's lifetime.
const samples = new WeakMap<readonly number[], Tick>()

export function observeAirframe(t: Tick) {
  const wind = t.air?.environment?.wind_m_s
  if (wind) samples.set(wind, t)
}

export function observedAt(wind: readonly number[], seconds: number) {
  const tick = samples.get(wind)
  return tick?.craft.state.time_s === seconds ? tick : undefined
}
