import { Matrix, Vector4 } from '@babylonjs/core/Maths/math.vector.js'
import { fall } from '../land/curve.ts'

/** Moving bodies whose surfaces the temporal stage can follow. */
export const bodyLimit = 29
/** For the many copies of a mesh that move by themselves: the temporal stage
 * then keeps only what the present picture still agrees with. */
export const restless = 31

type Body = { now: Matrix; last: Matrix; fresh: boolean; moved: boolean }

/** Tells the temporal stage where a moving body was one frame ago, so that a
 * passing vehicle stays sharp. Claim a number once, call `move` in every frame
 * with the matrix the body is drawn with, and pass the number as `frame` to
 * `lumenSurface`. Zero, the site, is always a safe number for a body without
 * a place of its own: it then moves with the ground. */
export class Motion {
  private readonly bodies: (Body | undefined)[] = Array(bodyLimit).fill(undefined)
  private readonly packed = new Float32Array(bodyLimit * 16)
  private readonly scratch = new Matrix()
  // An instanced vehicle can change draw, detail and instance number
  // repeatedly on a single bend. Follow its route and site pose instead.
  private subject?: object
  private readonly vehicle = new Matrix()
  readonly road = new Vector4()
  /** How many matrices the shader has to receive. */
  used = 0

  /** 2 to 30, or 0 when every place is taken. */
  claim() {
    const i = this.bodies.indexOf(undefined)
    if (i < 0) return 0
    this.bodies[i] = { now: new Matrix(), last: new Matrix(), fresh: true, moved: false }
    return i + 2
  }
  release(frame: number) {
    if (frame > 1) this.bodies[frame - 2] = undefined
  }
  move(frame: number, world: Matrix) {
    const body = this.bodies[frame - 2]
    if (!body) return
    body.now.copyFrom(world)
    body.moved = true
  }
  follow(subject: object, placement: Float32Array) {
    if (subject !== this.subject) {
      this.leave()
      this.subject = subject
    }
    const slot = this.road.w || this.claim()
    this.road.set(placement[12], placement[13], placement[14], slot)
    Matrix.FromArrayToRef(placement, 0, this.vehicle)
  }
  leave() {
    this.release(this.road.w)
    this.road.setAll(0)
    this.subject = undefined
  }
  /** Once per frame, with the camera of the last frame. */
  advance(lastScreen: Matrix, site?: Matrix) {
    if (this.road.w) {
      if (!site) this.leave()
      else {
        this.vehicle.multiplyToRef(site, this.scratch)
        // The actual terminal shader applies curvature after placement.
        // Track the chassis centre. Wheel spin is not rigid body motion.
        const m = this.scratch.m
        this.scratch.setTranslationFromFloats(m[12], m[13] - fall(Math.hypot(m[12], m[14])), m[14])
        this.move(this.road.w, this.scratch)
      }
    }
    this.used = 0
    this.bodies.forEach((body, i) => {
      if (!body) return
      if (body.fresh || !body.moved) body.last.copyFrom(body.now)
      if (body.moved) body.fresh = false
      body.now.invertToRef(this.scratch)
      this.scratch.multiplyToRef(body.last, this.scratch)
      this.scratch.multiplyToRef(lastScreen, this.scratch)
      this.packed.set(this.scratch.m, i * 16)
      body.last.copyFrom(body.now)
      body.moved = false
      this.used = i + 1
    })
    return this.packed
  }
}
