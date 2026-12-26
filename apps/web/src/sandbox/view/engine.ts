import { Engine } from '@babylonjs/core/Engines/engine.js'

type Matrices = Parameters<Engine['setMatrices']>[1]

// Babylon caches the update flag of a Matrix. Two different terrain
// meshes carry different flags even when all sixteen floats are equal.
// A WebGL uniform retains its value across draws and program switches.
// Locations belong to a single linked program and are replaced on restore.
export class FlightEngine extends Engine {
  private uploaded?: WeakMap<WebGLUniformLocation, Float32Array>

  override setMatrices(location: WebGLUniformLocation | null, values: Matrices) {
    if (!location) return false
    if (values.length !== 16 || !(values instanceof Float32Array)) {
      this.uploaded?.delete(location)
      return super.setMatrices(location, values)
    }
    const cache = (this.uploaded ??= new WeakMap())
    const last = cache.get(location)
    if (last) {
      let i = 0
      while (i < 16 && Object.is(last[i], values[i])) i++
      if (i === 16) return true
    }
    if (!super.setMatrices(location, values)) return false
    if (last) last.set(values)
    else cache.set(location, values.slice())
    return true
  }

  override wipeCaches(bruteForce?: boolean) {
    if (bruteForce) this.uploaded = undefined
    super.wipeCaches(bruteForce)
  }
}
