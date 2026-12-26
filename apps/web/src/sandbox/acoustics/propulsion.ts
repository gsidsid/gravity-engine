/** The four audible phases of one pressurized main-engine run. While the
 * pump is still charged, restoring thrust only brings combustion back up.
 * AudioContext time is independent of time warp and stops on suspension. */
export const coastSeconds = 3

export function pressureCycle() {
  let cutAt = Infinity, last = 0, load = 0
  function reset() { cutAt = Infinity; last = load = 0 }
  function advance(now:number, power:number, running=true) {
    if (!running) {
      reset()
      return
    }
    if (power > 0) {
      const warm = now < cutAt && cutAt !== Infinity
      const start = last === 0
      if (!warm && start) load = power
      last = power
      cutAt = Infinity
      load = Math.max(load, power)
      if (start) return {phase: warm ? 'resume' : 'ignite', load:power} as const
    } else if (last > 0) {
      cutAt = now + coastSeconds
      last = 0
      return {phase:'coast',load} as const
    } else if (now >= cutAt) {
      cutAt = Infinity
      return {phase:'shutdown',load} as const
    }
  }
  return {advance,reset}
}

// Use one continuously pressurized jet per axis. A valve bank reverses
// direction without a discrete switch sample at every guidance correction.
export function jetCurve(axis:number, force:number, previous:number) {
  const drive = Math.min(1,Math.abs(force))
  return {
    gain:.107 * drive ** .72,
    rate:[.754,.818,.69][axis] + drive * .063,
    cutoff:1250 + 1350*drive,
    pan:Math.sign(force || previous)*[.64,.39,.11][axis],
    lag:drive > 0 ? .066 : .057,
  }
}
