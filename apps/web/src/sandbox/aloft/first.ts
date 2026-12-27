import type {WorldKey} from '../simulation/worlds.ts'
import type firstPlan from './firstPlan.ts'
import {grain} from './tiles.ts'

export const firstWidth = 256

/** Only the default season of the home globe has a prepared chart. The
 * other seasons have different vegetation even at the same latitude. */
export function firstGlobe(world: WorldKey, plan: typeof firstPlan, accept: (pixels: Uint8Array) => void) {
  if (!plan || !world.globe || world.seed !== plan.seed || world.day || plan.width !== firstWidth) return
  const controller = new AbortController()
  const read = async () => {
    const response = await fetch(plan.url, {signal: controller.signal})
    if (!response.ok) return
    const bytes = await response.arrayBuffer()
    if (bytes.byteLength === firstWidth * firstWidth / 2 * grain) return new Uint8Array(bytes)
  }
  // A missing package, cancellation or short read leaves the live survey in place.
  void read().then(pixels => {
    if (pixels && !controller.signal.aborted) accept(pixels)
  }, () => {})
  return () => controller.abort()
}
