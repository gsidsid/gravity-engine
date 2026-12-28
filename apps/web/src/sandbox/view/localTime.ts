// Traffic, clouds and wind keep moving after touchdown. The flight clock
// stops there. Keep the time already lived through each stop when the next
// physics tick arrives, without spinning the planet under a parked ship.
export function localTime() {
  let previous = NaN
  let parked = 0
  let stoppedAt = 0
  return {
    reset() {
      previous = NaN
      parked = stoppedAt = 0
    },
    read(t: number, dt: number, stopped: boolean, visible: boolean) {
      if (t < previous) parked = 0
      if (t !== previous || !stopped) stoppedAt = t + parked
      else if (visible) parked += dt
      previous = t
      return t + parked
    },
    // Spray ages from the current impact, even after an earlier stop.
    get stoppedAt() { return stoppedAt },
  }
}
