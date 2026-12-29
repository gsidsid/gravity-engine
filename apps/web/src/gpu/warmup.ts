/**
 * Metal can compile a pipeline at the first actual draw. Keep cold effects
 * on separate, fenced launch frames when the primary camera first sees a
 * whole biome. Other passes and already resident effects always draw.
 */
export class MaterialWarmup {
  private readonly resident = new WeakSet<object>()
  private target?: object
  private admitted = 0
  private partial = false

  begin(target: object) {
    this.target = target
    this.admitted = 0
    this.partial = false
  }

  allows(target: object | null, effect: object | null, count: number) {
    if (!this.target || this.target !== target || !effect || this.resident.has(effect)) return true
    // Single-triangle landing and seed-head trials signal readiness on
    // their first draw. Always execute them in the designated frame.
    if (count > 3 && this.admitted >= 2) {
      this.partial = true
      return false
    }
    this.resident.add(effect)
    this.admitted++
    return true
  }

  end() {
    const complete = !this.partial
    this.target = undefined
    this.partial = false
    return complete
  }
}
