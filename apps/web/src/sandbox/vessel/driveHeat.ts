import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'

type Apply = (seconds: number, power: number, heat: number) => void
const drives = new WeakMap<TransformNode, Apply>()

/** One drive per craft. Keep the controller independent of scene ownership. */
export function registerDrive(root: TransformNode, apply: Apply) {
  drives.set(root, apply)
  root.onDisposeObservable.addOnce(() => drives.delete(root))
}

function fraction(value: number) {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0
}

export function drivePower(value: number) {
  return value > 0.001 ? fraction(value) : 0
}

/** A later solver sample can correct the visible burn without steering the
 * craft again or advancing its navigation lights. Missing craft are harmless. */
export function driveAt(root: TransformNode, seconds: number, delivered: number, heat: number) {
  drives.get(root)?.(Number.isFinite(seconds) ? seconds : 0, drivePower(delivered), fraction(heat))
}

/** Normalized heat retained by the nozzle lining, separate from the gas
 * flowing through it. Advance with simulation seconds plus the service
 * clock after landing. Reset explicitly when opening a different flight. */
export function driveHeat() {
  let previous = NaN
  let heat = 0

  function reset() {
    previous = NaN
    heat = 0
  }

  function sample(seconds: number, deliveredFraction: number) {
    if (!Number.isFinite(seconds)) {
      reset()
      return 0
    }
    const dt = seconds - previous
    previous = seconds
    if (dt < 0) heat = 0
    if (!(dt > 0)) return heat
    const power = drivePower(deliveredFraction)
    // The gas changes immediately. The liner heats in a fraction of a
    // second and radiates its stored energy over the next few seconds.
    const tau = power > heat ? 0.68 : 2.65
    heat = power + (heat - power) * Math.exp(-dt / tau)
    if (!power && heat < 0.001) heat = 0
    return heat
  }

  return Object.assign(sample, { reset })
}
