import { fading, seen } from '../view/detail.ts'

/** Small plants are sown and drawn as far as this, in metres. Those of the
 * usual height cover six pixels or less there. */
export const furthest = 90
/** How far a plant is seen: until it covers two pixels of the screen. The
 * setting of `detail.ts` stays out of it, a flower costs so little there.
 * They grow fewer towards the end, `seed` says which ones go first. */
export const seenTo = (height: number, seed: number, pixel = seen().pixel) =>
  Math.min(furthest, height / (fading.to * pixel)) * (0.55 + 0.45 * ((seed * 97.3) % 1))
