type Chart<T> = { colour: T, relief: T }

/** Keep one outgoing orbital chart. A quick cache hit before anything
 * was drawn can take over immediately. Visible changes get at least
 * sixteen exposures, even if one upload takes a long time. */
export function chartChange<T extends {dispose():void}>() {
  let prior: Chart<T> | undefined
  let seen = false, share = 1
  let last: number | undefined
  function release() {
    prior?.colour.dispose()
    prior?.relief.dispose()
    prior = undefined
    last = undefined
    share = 1
  }
  return {
    get prior() { return prior },
    get share() { return share },
    shown() { seen = true },
    retire(colour: T, relief: T) {
      if (prior) return false
      if (seen) {
        prior = {colour, relief}
        share = 0
        seen = false
      } else {
        colour.dispose()
        relief.dispose()
      }
      return true
    },
    update(now: number) {
      if (!prior) return
      if (last !== undefined) share += Math.min(1 / 16, Math.max(0, now - last) / .6)
      last = now
      if (share >= 1) release()
    },
    clear() {
      release()
      seen = false
    },
  }
}
