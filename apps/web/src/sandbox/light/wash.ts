// Where engine wash has blown loose matter off the ground, and how it comes
// back. The air has no memory, so the ground keeps it here.

export const scarLimit = 6
/** Wind that starts to lift fresh snow, and that strips a crust, m/s. */
export const lifts = 8

type Scar = { x: number; z: number; radius: number; share: number }
export type Gust = { x: number; z: number; radius: number }

export class Wash {
  private readonly scars: Scar[] = []
  private last = NaN
  /** What the shader reads: x, z, radius, share gone. Changes in steps, because
   * each change lays the snow around it again. */
  readonly packed = new Array<number>(scarLimit * 4).fill(0)

  /** `gusts` are the patches that the wash scours now, in site axes, `depth`
   * and `fallen_m_s` the lying snow and how fast more of it comes down. */
  update(time: number, gusts: readonly Gust[], depth: number, fallen_m_s: number) {
    const dt = time - this.last
    // After a jump in time nobody knows what was blown away.
    if (!(dt >= 0 && dt < 1)) this.scars.length = 0
    this.last = time
    if (!(dt > 0 && dt < 1)) return this.pack()
    const heal = depth > 0 ? (fallen_m_s * dt) / depth : 1
    for (const s of this.scars) s.share -= heal
    for (const g of gusts) {
      const old = this.scars.find((s) => Math.hypot(s.x - g.x, s.z - g.z) < 0.4 * Math.max(s.radius, g.radius))
      // A deep bed takes longer to clear.
      const gain = (dt * 0.12) / Math.max(0.03, depth)
      if (old) {
        old.share = Math.min(1, old.share + gain + heal)
        // Snow leaves from the middle outwards.
        old.radius += Math.max(0, g.radius - old.radius) * Math.min(1, dt * 1.5)
      } else {
        if (this.scars.length === scarLimit) {
          const least = this.scars.reduce((a, b) => (a.share * a.radius < b.share * b.radius ? a : b))
          this.scars.splice(this.scars.indexOf(least), 1)
        }
        this.scars.push({ x: g.x, z: g.z, radius: g.radius * 0.35, share: Math.min(1, gain) })
      }
    }
    for (let i = this.scars.length - 1; i >= 0; i--) if (this.scars[i].share <= 0) this.scars.splice(i, 1)
    this.pack()
  }
  /** Share of the loose matter that is gone at a place on the site, 0 to 1. */
  gone(x: number, z: number) {
    let left = 1
    for (const s of this.scars) {
      const t = Math.min(1, Math.max(0, (Math.hypot(x - s.x, z - s.z) / s.radius - 0.7) / 0.4))
      left *= 1 - s.share * (1 - t * t * (3 - 2 * t))
    }
    return 1 - left
  }
  /** Radius of the swept patch around a place, and the share gone from it. */
  swept(x: number, z: number): [radius: number, share: number] {
    let best: [number, number] = [0, 0]
    for (const s of this.scars) if (Math.hypot(x - s.x, z - s.z) < 0.4 * s.radius && s.radius * s.share > best[0] * best[1]) best = [s.radius, s.share]
    return best
  }
  private pack() {
    this.packed.fill(0)
    this.scars.forEach((s, i) => {
      const radius = 1.18 ** Math.round(Math.log(s.radius) / Math.log(1.18)),
        share = Math.round(s.share * 5) / 5
      if (share > 0) this.packed.splice(i * 4, 4, Math.round(s.x * 2) / 2, Math.round(s.z * 2) / 2, radius, share)
    })
  }
}
