import type {WorldKey} from '../simulation/worlds.ts'
import type firstPlan from './firstPlan.ts'
import {chartBytes} from './chartBytes.ts'
import {grain} from './tiles.ts'

export const firstWidth = 256
export const weatherWidth = 512
/** The simulator normally refreshes its global weather after this many seconds. */
export const weatherSpan = 1500

/** Only the initial opaque launch may wait for both global maps. Give a
 * slow live survey a bounded turn if neither a bake nor a cache hit was
 * available. A failed worker must never strand the pilot here. */
export function initialMaps() {
  let since: number | undefined
  return (missing: boolean, now: number) => {
    if (!missing) {
      since = undefined
      return true
    }
    since ??= now
    return now - since >= 8
  }
}

type Accept = (pixels: Uint8Array) => void

/** A missing package, cancellation or short read leaves the live strips in charge. */
function fetchChart(url: string, width: number, channels: number, accept: Accept) {
  const controller = new AbortController()
  const read = async () => {
    const response = await fetch(url, {signal: controller.signal})
    if (!response.ok) return
    const data = await response.arrayBuffer()
    if (controller.signal.aborted) return
    return chartBytes(new Uint8Array(data), width, channels, false)
  }
  void read().then(pixels => {
    if (pixels && !controller.signal.aborted) accept(pixels)
  }, () => {})
  return () => controller.abort()
}

/** Only the home globe's default season has prepared charts. */
function matches(world: WorldKey, plan: typeof firstPlan) {
  return !!plan && world.globe && world.seed === plan.seed && !world.day
}

export function firstGlobe(world: WorldKey, plan: typeof firstPlan, accept: Accept) {
  if (!matches(world, plan) || plan?.width !== firstWidth) return
  return fetchChart(plan.url, firstWidth, grain, accept)
}

/** Only the first weather interval can use the time-zero chart. A resumed
 * flight outside it always asks the workers for its own time. */
export function firstWeather(world: WorldKey, plan: typeof firstPlan, seconds: number, accept: Accept) {
  if (!matches(world, plan) || plan?.sky?.width !== weatherWidth || !(seconds >= 0 && seconds < weatherSpan)) return
  return fetchChart(plan.sky.url, weatherWidth, 4, accept)
}
