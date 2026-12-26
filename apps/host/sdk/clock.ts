/** World time between frames, with an error bound. Pure arithmetic: no socket, timers or imports.
 *
 * The world clock says which tick is due. The server saves each tick after that moment and sends
 * every third one. So the clock is never behind a frame that has arrived. That frame was late by
 * its trip, which is shorter than the shortest round trip, and by the time the save took.
 *
 * The clock runs at real speed, but it can be set back, never ahead. An upper limit from the past
 * therefore stays true. A lower limit does not, so it uses only the newest frames.
 *
 * - When steps take too long, as in a crowd, the server is LATE_MS late and sets its clock back a
 *   little at each step. The world then runs slowly, for as long as that lasts.
 * - A server that stalls may set its clock back by half a second or more. A download that slows
 *   down looks the same. Both show as a gap in the frames. The bound then widens, and frames and
 *   answers from before the gap are no longer combined with later ones.
 *
 * At normal speed the bound needs one recent frame that was saved within one tick of its due time
 * and travelled about as fast as the fastest. */
export interface WorldTime {
  /** Best estimate of the world clock now, in microseconds. It can step back as limits tighten. */
  readonly atUs: bigint
  /** The world clock is within this distance of `atUs`, in microseconds. */
  readonly errorUs: number
  /** Median recent round trip to the server, in microseconds. */
  readonly roundTripUs: number
  /** How far the newest frame is behind `atUs`, in microseconds. */
  readonly frameAgeUs: number
  /** Frames have stopped arriving, so the world may have paused. */
  readonly stalled: boolean
}

const WINDOW_MS = 20_000
const GAP_MS = 250
const SETTLE_MS = 1000
/** How late a slow server runs before it sets its clock back: `LATE` in the server's pace.rs. */
const LATE_MS = 100
/** Frames that fell this far behind within a second or two mean a slow world. */
const FALL_US = 40_000
/** One frame can be late because its save was. A few in a row are not. */
const FIRST_FRAMES = 5
const OUTSTANDING = 8
/** Clock drift of 100 parts per million over the window, and coarse browser timers. */
const SLACK_US = 3000

export class WorldClock {
  private readonly tickUs: number
  private origin?: bigint
  /** The best (world time - local time) of each second, newest last. */
  private best: { second: number; offset: number }[] = []
  /** `after` is how many frames had arrived before the answer did. */
  private trips: { sent: number; at: number; us: number; after: number; offset: number }[] = []
  /** (world time - local time) of the frames of the last GAP_MS. */
  private latest: { at: number; offset: number }[] = []
  private asked = new Map<bigint, { at: number; newest: number }>()
  private nonce = 0n
  private newest = 0
  private arrived?: number
  private since = 0
  private frames = 0
  private total = 0
  /** Upper limit from before a gap. A stall can only set the world clock back. */
  private ceiling?: number
  private settled = false

  constructor(hz: number) {
    if (!(hz >= 1 && hz <= 1000)) throw Error('invalid world rate')
    this.tickUs = 1e6 / hz
  }
  /** Record a frame, or one chunk of it, that arrived at local time `now` in milliseconds. */
  frame(atUs: bigint, now: number) {
    if (this.arrived === undefined) this.since = now
    else if (now - this.arrived > GAP_MS) {
      this.ceiling = this.upper(this.arrived)
      this.best = []
      this.frames = 0
      this.since = now
      this.settled = false
    }
    this.arrived = now
    this.frames++
    this.total++
    this.observe(atUs, now)
    if (!this.settled && this.frames >= FIRST_FRAMES)
      this.settled = this.ceiling === undefined || now - this.since >= SETTLE_MS
  }
  /** Forget all measurements, because the local clock jumped or stood still. */
  reset() {
    this.best = []
    this.latest = []
    this.trips = []
    // Nonces stay unique, so an answer to an older sample is ignored.
    this.asked.clear()
    this.arrived = this.ceiling = undefined
    this.frames = 0
    this.settled = false
  }
  /** Begin again with the clock of another region, which can be behind. */
  restart() {
    this.reset()
    this.origin = undefined
    this.newest = 0
  }
  /** Start a sample. Returns its nonce, or undefined while too many wait for an answer. */
  ask(now: number): bigint | undefined {
    for (const [nonce, { at }] of this.asked) if (now - at > WINDOW_MS) this.asked.delete(nonce)
    if (this.asked.size >= OUTSTANDING) return
    this.asked.set(++this.nonce, { at: now, newest: this.newest })
    return this.nonce
  }
  /** Record an answer. An unknown, repeated or impossible one is ignored and returns false. */
  answer(reply: { nonce: bigint; receiveUs: bigint; replyUs: bigint }, now: number) {
    const question = this.asked.get(reply.nonce)
    if (!question) return false
    const sent = question.at
    this.asked.delete(reply.nonce)
    if (reply.replyUs < reply.receiveUs || now < sent) return false
    this.trips = this.trips.filter((t) => now - t.at <= WINDOW_MS)
    // A time before a frame that was already here cannot be the server's. Use only the trip.
    const at = this.origin === undefined ? -Infinity : Number(reply.replyUs - this.origin)
    const offset = at >= question.newest ? at - sent * 1000 : Infinity
    this.trips.push({ sent, at: now, us: (now - sent) * 1000, after: this.total, offset })
    return true
  }
  /** The world clock at local time `now`, or undefined until frames and an answer are in. */
  read(now: number): WorldTime | undefined {
    const top = this.upper(now)
    if (top === undefined || this.origin === undefined || this.arrived === undefined) return
    const stalled = now - this.arrived > GAP_MS
    const local = now * 1000
    const lately = Math.max(...this.latest.map((f) => f.offset))
    const slow = this.fastest(now, 1000)! - lately > FALL_US
    // A server that has just set its clock back is still LATE_MS behind it.
    const ahead = Math.min(local + lately - SLACK_US, this.newest + LATE_MS * 1000)
    // Right after a gap, a late frame can hide that the server is still pausing.
    const low = stalled || slow || !this.settled ? this.newest : Math.max(this.newest, ahead)
    const high = Math.max(low, local + top)
    const at = Math.round((low + high) / 2)
    const trips = this.recent(now)
    return {
      atUs: this.origin + BigInt(at),
      errorUs: Math.ceil((high - low) / 2) + 1,
      roundTripUs: Math.round(trips[trips.length >> 1]),
      frameAgeUs: at - this.newest,
      stalled,
    }
  }
  private observe(atUs: bigint, now: number) {
    this.origin ??= atUs
    const at = Number(atUs - this.origin)
    this.newest = Math.max(this.newest, at)
    const offset = at - now * 1000
    this.latest = this.latest.filter((f) => now - f.at < GAP_MS)
    this.latest.push({ at: now, offset })
    const second = Math.floor(now / 1000)
    const last = this.best.at(-1)
    if (last?.second === second) last.offset = Math.max(last.offset, offset)
    else this.best.push({ second, offset })
    while (this.best[0].second < second - WINDOW_MS / 1000) this.best.shift()
  }
  private fastest(now: number, window = WINDOW_MS) {
    const kept = this.best.filter((b) => b.second >= Math.floor((now - window) / 1000))
    return kept.length ? Math.max(...kept.map((b) => b.offset)) : undefined
  }
  private recent(now: number) {
    return this.trips
      .filter((t) => now - t.at <= WINDOW_MS)
      .map((t) => t.us)
      .sort((a, b) => a - b)
  }
  /** Upper limit of (world time - local time). */
  private upper(now: number) {
    const recent = this.trips.filter((t) => now - t.at <= WINDOW_MS)
    if (!recent.length) return
    if (!this.settled) return this.ceiling
    const fastest = this.fastest(now)
    if (fastest === undefined) return
    // An older round trip says nothing about the frames since. A quick one says nothing about the
    // slow frames before it, so it counts once a few frames have followed it.
    const trips = recent.filter((t) => t.sent >= this.since && t.after + FIRST_FRAMES <= this.total)
    if (!trips.length) return this.ceiling
    const frames = fastest + Math.min(...trips.map((t) => t.us)) + this.tickUs
    // The server read its newest frame after the question was sent. While frames come without a gap,
    // that frame was not much older than GAP_MS. This limit follows a slow world.
    const lag = 3 * this.tickUs + GAP_MS * 1000
    const replies = Math.min(...trips.map((t) => t.offset)) + lag
    return Math.min(frames, replies) + SLACK_US
  }
}
