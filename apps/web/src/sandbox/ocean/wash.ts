import { impingement, type Impact } from '../optics/impingement.ts'
import type { OceanFrame } from './waves.ts'

// The square follows water, not the camera. Its centre moves with the
// surface current, then shifts by whole texels to follow a moving emitter.
export const cells = 128
const cell = 1
export const span = cells * cell
export const particles = 1280
const lifetime = 4
const pressureLife = 0.49
const foamLife = 1.56
const current = 0.027
const rate = particles / lifetime
type Point = readonly [number, number]
type Frame = Pick<OceanFrame, 'offset' | 'wind' | 'time'>

export function emitters(frame: OceanFrame): readonly Impact[] {
  const { tick, clearance, power } = frame
  if (frame.contact || tick?.air?.environment?.water === false) return []
  if (tick) return impingement(tick, clearance, power)
  const force = Math.min(1, Math.max(0, power)) * Math.exp(-Math.max(0, clearance) * 0.041)
  return force > 0.001
    ? [{ east: 0, south: 0, force, radius: 1.55 + 0.115 * clearance, kind: 'drive', u: 0, w: 0 }]
    : []
}

export class Wash {
  // Two independently decaying quantities. A jet first deposits momentum,
  // then entrained bubbles outlast the fast surface disturbance.
  readonly pixels = new Uint8Array(cells * cells * 4)
  private field = new Float32Array(cells * cells * 2)
  private spare = new Float32Array(cells * cells * 2)
  east = 0
  south = 0
  active = false

  // Each particle keeps its own birth centre and impulse. Four vertices of
  // a quad share them. Only upload the buffers while new water is launched.
  readonly launch = new Float32Array(particles * 16)
  readonly impulse = new Float32Array(particles * 16)
  // Air displacement at birth. Later gusts can turn already detached mist.
  readonly carried = new Float32Array(particles * 8)
  airX = 0
  airZ = 0
  // Keep the small-scale surface pattern attached to its water parcel
  // through each shift of the moving texture.
  slideX = 0
  slideZ = 0
  emitted = false
  mist = false
  start = 0
  originX = 0
  originZ = 0
  private last = NaN
  private lastJet = -Infinity
  private lastBirth = -Infinity
  private x = 0
  private z = 0
  private seed = 43063
  private next = 0
  private owed = 0

  private random() {
    this.seed = (this.seed * 16807) % 2147483647
    return this.seed / 2147483647
  }

  private reset(time: number, [x, z]: Point) {
    this.start = this.last = time
    this.originX = this.east = this.x = x
    this.originZ = this.south = this.z = z
    this.lastJet = this.lastBirth = -Infinity
    this.next = this.owed = this.airX = this.airZ = this.slideX = this.slideZ = 0
    this.seed = 43063
    this.active = this.mist = false
    this.field.fill(0)
    for (let i = 0; i < this.pixels.length; i += 4) this.pixels[i] = this.pixels[i + 1] = 0
    this.impulse.fill(0)
  }

  private follow(x: number, z: number) {
    const dx = Math.round((x - this.east) / cell)
    const dz = Math.round((z - this.south) / cell)
    if (Math.abs(dx) < 12 && Math.abs(dz) < 12) return
    this.slideX += dx * cell
    this.slideZ += dz * cell
    this.east += dx * cell
    this.south += dz * cell
    const row = cells * 2
    this.spare.fill(0)
    if (Math.abs(dx) < cells) {
      const width = row - Math.abs(dx) * 2
      for (let j = Math.max(0, -dz); j < Math.min(cells, cells - dz); j++) {
        const from = (j + dz) * row + 2 * Math.max(0, dx)
        this.spare.set(this.field.subarray(from, from + width), j * row + 2 * Math.max(0, -dx))
      }
    }
    const temp = this.spare
    this.spare = this.field
    this.field = temp
  }

  // The shallow footprint is stretched in the projected jet direction.
  // Add material at fixed world points, including the path between frames.
  private deposit(
    hit: Impact,
    x: number,
    z: number,
    pressure: number,
    bubbles: number,
    wind: Frame['wind'],
  ) {
    const radius = 1.45 + hit.radius * 1.87 + 11 * Math.sqrt(hit.force)
    const cx = (x + hit.east - this.east) / cell + cells * 0.5 - 0.5
    const cz = (z + hit.south - this.south) / cell + cells * 0.5 - 0.5
    // Shear and stretch the footprint downwind and along the exhaust.
    // The jet stagnates at the impact point and leaves faster on the lee side.
    const dx = hit.u + Math.max(-0.8, Math.min(0.8, wind[0] * 0.074))
    const dz = hit.w + Math.max(-0.8, Math.min(0.8, wind[2] * 0.074))
    const extent = Math.hypot(dx, dz)
    const anisotropy = Math.min(0.46, 0.46 * extent) / Math.max(0.001, extent * extent)
    const shift = Math.min(0.42, 0.42 / Math.max(0.001, extent))
    const reach = (radius * 1.85) / cell
    const right = Math.min(cells - 1, cx + reach)
    const end = Math.min(cells - 1, cz + reach)
    for (let j = Math.max(0, Math.ceil(cz - reach)); j <= end; j++) {
      const v = ((j - cz) * cell) / radius
      for (let i = Math.max(0, Math.ceil(cx - reach)); i <= right; i++) {
        const u = ((i - cx) * cell) / radius
        const along = u * dx + v * dz
        const d = u * u + v * v - along * (along * anisotropy + shift)
        if (d >= 1) continue
        const rim = 1 - Math.max(0, d)
        const input = hit.force * rim * rim
        const at = 2 * (j * cells + i)
        this.field[at] = Math.min(1, this.field[at] + pressure * input)
        this.field[at + 1] = Math.min(1, this.field[at + 1] + input * bubbles * (1.27 + (1 - rim) * 8))
      }
    }
  }

  private eject(hit: Impact, state: Frame, waves: readonly number[], fraction: number) {
    const [x, z] = state.offset
    const speed = Math.sqrt(
      Math.min(1, hit.force * (hit.kind === 'drive' ? 3 : hit.kind === 'lift' ? 4 : 1)),
    )
    const radius = 0.33 + hit.radius * 0.92 + 1.8 * speed
    const turn = this.random() * Math.PI * 2
    const r = Math.sqrt(this.random()) * radius
    const east = this.x + fraction * (x - this.x) + hit.east + Math.cos(turn) * r
    const south = this.z + fraction * (z - this.z) + hit.south + Math.sin(turn) * r
    const born = this.last + fraction * (state.time - this.last)
    let height = 0
    for (let j = 0; j < waves.length; j += 4) {
      const angle = (east - x) * waves[j] + (south - z) * waves[j + 1] + waves[j + 3]
      height += waves[j + 2] * Math.sin(angle)
    }
    const u = hit.u * 14 * speed
    const w = hit.w * 14 * speed
    const airX = this.airX - (state.time - born) * state.wind[0]
    const airZ = this.airZ - (state.time - born) * state.wind[2]
    const seed = this.random()
    for (let i = this.next * 16; i < this.next * 16 + 16; i += 4) {
      this.launch[i] = east - this.originX
      this.launch[i + 1] = height
      this.launch[i + 2] = south - this.originZ
      this.launch[i + 3] = born - this.start
      this.impulse[i] = u
      this.impulse[i + 1] = speed
      this.impulse[i + 2] = w
      this.impulse[i + 3] = seed
      this.carried[i / 2] = airX
      this.carried[i / 2 + 1] = airZ
    }
    this.lastBirth = born
    this.emitted = true
    this.next = (this.next + 1) % particles
  }

  update(state: Frame, hits: readonly Impact[], waves: readonly number[]) {
    const { time, offset, wind } = state
    const [x, z] = offset
    this.emitted = false
    const dt = time - this.last
    if (dt === 0 && x === this.x && z === this.z) return
    // A save/load or large seek has no intervening impulse history.
    const distance = Math.hypot(x - this.x, z - this.z)
    if (!(dt > 0 && dt < 1.5) || distance > span * 2) return this.reset(time, offset)
    if (!this.active && !this.mist && !hits.length) {
      this.last = time
      this.x = x
      this.z = z
      return
    }
    if (!this.active) {
      this.start = this.last
      this.originX = this.x
      this.originZ = this.z
      this.east = x
      this.south = z
    }
    // Surface current carries the bubbles at a small fraction of air speed.
    this.airX += wind[0] * dt
    this.airZ += wind[2] * dt
    this.east += wind[0] * dt * current
    this.south += wind[2] * dt * current
    this.follow(x, z)
    const momentum = Math.exp(-dt / pressureLife)
    const bubbles = Math.exp(-dt / foamLife)
    for (let i = 0; i < this.field.length; i += 2) {
      this.field[i] *= momentum
      this.field[i + 1] *= bubbles
    }
    if (hits.length) {
      this.lastJet = time
      const steps = Math.max(1, Math.ceil(distance / 1.35))
      // Integrate a continuous source over this step. The solution of
      // dc/dt = source - c/lifetime is independent of the render rate.
      const pressure = (5.3 * pressureLife * (1 - momentum)) / steps
      const foam = (foamLife * (1 - bubbles)) / steps
      let force = 0
      for (const hit of hits) {
        force += hit.force
        for (let i = 0; i < steps; i++) {
          const u = (i + 0.5) / steps
          this.deposit(hit, this.x + (x - this.x) * u, this.z + (z - this.z) * u, pressure, foam, wind)
        }
      }
      // Sample the contributing nozzles in proportion to delivered pressure.
      // Emission is metered in simulation seconds and strictly bounded.
      const amount = rate * dt * Math.sqrt(Math.min(1, force))
      const count = Math.floor(this.owed + amount)
      for (let i = 0; i < count; i++) {
        let target = this.random() * force
        let at = 0
        while (at < hits.length - 1 && target > hits[at].force) target -= hits[at++].force
        this.eject(hits[at], state, waves, (i + 1 - this.owed) / amount)
      }
      this.owed += amount - count
    }
    this.last = time
    this.x = x
    this.z = z
    this.mist = time - this.lastBirth < lifetime
    this.active = time - this.lastJet < 8
    if (!this.active) return this.reset(time, offset)
    for (let i = 0; i < this.field.length; i += 2) {
      this.pixels[i * 2] = Math.round(255 * this.field[i])
      this.pixels[i * 2 + 1] = Math.round(255 * this.field[i + 1])
    }
  }
}
