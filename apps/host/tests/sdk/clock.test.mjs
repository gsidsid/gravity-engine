// The world clock estimate against a simulated server and network with a known true clock.
//   node --test apps/host/tests/sdk/clock.test.mjs
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WorldClock } from '../../sdk/clock.ts'

const START = 9_007_199_254_740_993n // Past the exact range of a double.
const TICK = 1000 / 60

function random(seed) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647
}

/** Every frame and answer the client would get. Times are server milliseconds from zero. */
function simulate(options) {
  const { rtt, up = 0.5, seed = 7, seconds = 40, pauseAt, pause, answers = true } = options
  // Extra delay for what is sent at a time, on top of the usual uneven delay.
  const { slowDown = () => 0, slowUp = () => 0 } = options
  // How long the simulation of a tick takes, in a server that then runs its world slowly.
  const { step = () => 0 } = options
  const next = random(seed)
  const uneven = (base) => base * (0.875 + next() / 4) + (next() < 0.03 ? base * 0.8 : 0)
  // The schedule: world time equals server time minus `held`, which grows at a hold.
  const holds = []
  const moves = [{ at: 0, held: 0 }]
  const heldAt = (t) => {
    let [lo, hi] = [0, moves.length]
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (moves[mid].at <= t) lo = mid
      else hi = mid
    }
    return moves[lo].held
  }
  const views = []
  const saves = []
  let free = 0
  let held = 0
  // As Pace in the server's writer.rs: lateness that is not the fault of slow steps.
  let excused = 0
  let last = { begin: 0, step: 0 }
  for (let tick = 1; tick * TICK + held < seconds * 1000; tick++) {
    const due = tick * TICK + held
    let begin = Math.max(due, free)
    if (pauseAt && begin >= pauseAt && !holds.length && !views.paused) {
      begin += pause
      views.paused = true
    }
    let behind = begin - due
    excused = free < due ? behind : Math.max(0, excused + begin - last.begin - last.step - TICK)
    const more = behind - Math.max(excused, 100)
    if (more > 1e-6) {
      moves.push({ at: begin, held: (held += more) })
      behind -= more
    }
    const work = step(begin)
    last = { begin, step: work }
    free = begin + work + 2 + next() * 6 + (next() < 0.01 ? 90 : 0)
    saves.push({ at: free, world: tick * TICK })
    if (behind >= 500) {
      holds.push({ at: free, by: behind })
      held += behind
      moves.push({ at: free, held })
    }
    if (tick % 3 === 0 || behind >= 500) views.push({ at: free, world: tick * TICK })
  }
  const seen = (t) => views.findLast((v) => v.at <= t)?.world ?? 0
  const events = []
  let latest = 0
  const deliver = (sent, event) => {
    latest = Math.max(latest, sent + uneven(rtt * (1 - up)) + slowDown(sent))
    events.push({ ...event, at: latest })
  }
  const out = views.map((v) => ({ at: v.at, frame: v.world }))
  let arrive = 0
  for (let n = 0; n * 500 < seconds * 1000 && answers; n++) {
    const sent = 300 + n * 500
    events.push({ at: sent, ask: n })
    arrive = Math.max(arrive, sent + uneven(rtt * up) + slowUp(sent))
    out.push({ at: arrive, answer: n, world: seen(arrive) })
  }
  for (const o of out.sort((a, b) => a.at - b.at)) deliver(o.at, o)
  const saved = (t) => {
    let [lo, hi] = [0, saves.length]
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1
      if (saves[mid].at <= t) lo = mid
      else hi = mid
    }
    return saves[lo].world
  }
  return { events: events.sort((a, b) => a.at - b.at), truth: (t) => t - heldAt(t), saved, holds, seconds }
}
const us = (ms) => START + BigInt(Math.floor(ms * 1000))

/** Feed the events to the kit's clock and compare every 20 ms. The local clock drifts. */
function follow(run, { drift = 5e-5, clock = new WorldClock(60), asleep, noticed = true } = {}) {
  // While the computer sleeps, nothing runs and the local clock stands still.
  const sleeping = (t) => asleep && t >= asleep.from && t < asleep.to
  const slept = (t) => (asleep ? Math.min(Math.max(t - asleep.from, 0), asleep.to - asleep.from) : 0)
  const local = (t) => 123_456 + (t - slept(t)) * (1 + drift)
  let woke = !asleep
  const nonces = new Map()
  const rows = []
  let i = 0
  for (let t = 0; t < run.seconds * 1000; t += 20) {
    if (sleeping(t)) continue
    if (!woke && t >= asleep.to) {
      woke = true
      if (noticed) clock.reset()
    }
    for (; i < run.events.length && run.events[i].at <= t; i++) {
      const e = run.events[i]
      if ('ask' in e && sleeping(e.at)) continue
      // What came during the sleep is handled on waking.
      const now = local(sleeping(e.at) ? asleep.to : e.at)
      if ('ask' in e) nonces.set(e.ask, clock.ask(now))
      if ('frame' in e) clock.frame(us(e.frame), now)
      if ('answer' in e) {
        const nonce = nonces.get(e.answer)
        if (nonce) clock.answer({ nonce, receiveUs: us(e.world), replyUs: us(e.world) }, now)
      }
    }
    const read = clock.read(local(t))
    if (read) rows.push({ t, ...read, off: Math.abs(Number(read.atUs - us(run.truth(t)))) })
  }
  return rows
}
const wrong = (rows) => rows.filter((r) => r.off > r.errorUs)
const middle = (values) => values.sort((a, b) => a - b)[values.length >> 1]
/** The usual bound in the last two seconds. A single late save can widen it for a moment. */
const settled = (rows) => middle(rows.slice(-100).map((r) => r.errorUs))

test('the error stays within the stated bound at 30, 100 and 200 ms with uneven delay', (t) => {
  for (const rtt of [30, 100, 200])
    for (const up of [0.1, 0.5, 0.9])
      for (let seed = 1; seed <= 6; seed++) {
        const rows = follow(simulate({ rtt, up, seed }), { drift: seed % 2 ? 5e-5 : -5e-5 })
        const name = `${rtt} ms, ${up * 100}% up, seed ${seed}`
        assert.deepEqual(wrong(rows).slice(0, 2), [], name)
        assert.ok(rows.length > 1950, name)
        assert.ok(rows[0].t < 900, name)
        // The bound must also be useful: about half a round trip, half a tick and a little slack.
        const late = rows.slice(250)
        const bounds = late.map((r) => r.errorUs).sort((a, b) => a - b)
        assert.ok(bounds[bounds.length >> 1] < rtt * 520 + 14_000, name)
        // A late burst can look like a pause. The bound may widen for a moment, not for long.
        assert.ok(bounds[Math.floor(bounds.length * 0.95)] < rtt * 750 + 14_000, name)
        assert.ok(late.filter((r) => r.stalled).length < late.length * 0.02, name)
        assert.ok(Math.abs(late.at(-1).roundTripUs / 1000 - rtt) < rtt * 0.15 + 1, name)
        assert.ok(
          late.every((r) => r.frameAgeUs >= 0),
          name,
        )
        if (seed === 1 && up === 0.5) {
          const top = (key) => (Math.max(...late.map((r) => r[key])) / 1000).toFixed(1)
          t.diagnostic(`${rtt} ms: largest error ${top('off')} ms, largest bound ${top('errorUs')} ms`)
        }
      }
})

test('a pause that sets the world clock back widens the bound and then recovers', () => {
  for (const pause of [300, 420, 700, 1500])
    for (const rtt of [30, 200])
      for (let seed = 1; seed <= 6; seed++) {
        const run = simulate({ rtt, seed, pauseAt: 15_000, pause })
        const name = `pause ${pause}, ${rtt} ms, seed ${seed}`
        assert.equal(run.holds.length, pause >= 500 ? 1 : 0, name)
        const rows = follow(run)
        assert.deepEqual(wrong(rows).slice(0, 2), [], name)
        assert.ok(
          rows.some((r) => r.stalled),
          name,
        )
        assert.ok(!rows.at(-1).stalled && settled(rows) < rtt * 550 + 14_000, name)
      }
})

test('the bound holds when one direction slows down or speeds up', () => {
  const step =
    (by, from, to = Infinity) =>
    (t) =>
      t >= from && t < to ? by : 0
  for (const by of [100, 230, 300, 600, 2000])
    for (const key of ['slowDown', 'slowUp'])
      for (const [from, to] of [
        [15_000, Infinity],
        [0, 15_000],
        [15_000, 18_000],
      ])
        for (let seed = 1; seed <= 4; seed++) {
          const rows = follow(
            simulate({ rtt: 30, seed, seconds: 45, [key]: step(by, from + seed * 13, to) }),
          )
          const name = `${key} by ${by} ms from ${from} to ${to}, seed ${seed}`
          assert.deepEqual(wrong(rows).slice(0, 2), [], name)
          assert.ok(settled(rows) < (to === Infinity ? 30 + by : 30) * 550 + 14_000, name)
        }
})

test('the bound holds in a world that runs slowly for 30 s, and recovers', (t) => {
  // The time per tick, with about 5 ms for the save: 98%, 80%, 50% and 30% of full speed.
  for (const [ms, limit] of [
    [12, 300_000],
    [15.8, 370_000],
    [28.3, 520_000],
    [50.5, 720_000],
  ])
    for (const rtt of [30, 200])
      for (let seed = 1; seed <= 4; seed++) {
        const step = (at) => (at >= 20_000 && at < 50_000 ? ms : 1)
        const run = simulate({ rtt, up: seed % 2 ? 0.5 : 0.1, seed, seconds: 90, step })
        const rows = follow(run)
        const name = `${ms} ms per tick, ${rtt} ms, seed ${seed}`
        assert.deepEqual(wrong(rows).slice(0, 2), [], name)
        assert.ok(rows.length > 4400, name)
        const during = rows.filter((r) => r.t > 25_000 && r.t < 50_000)
        const usual = middle(during.map((r) => r.errorUs))
        assert.ok(usual < limit, name)
        // A slow server is about 100 ms late. The bound nearly always covers the newest saved tick too.
        const early = during.filter((r) => Number(r.atUs - us(run.saved(r.t))) > r.errorUs + 17_000)
        assert.ok(early.length < during.length * 0.1, `${name}: ${early.length} of ${during.length}`)
        assert.ok(settled(rows) < rtt * 600 + 20_000, name)
        const lost = ((run.truth(20_000) + 30_000 - run.truth(50_000)) / 1000).toFixed(1)
        if (seed === 1)
          t.diagnostic(
            `${ms} ms, trip ${rtt} ms: ${lost} s lost, usual bound ${(usual / 1000).toFixed(0)} ms`,
          )
      }
})

test('one long step sets the clock back for good, without a gap in the frames', () => {
  for (const ms of [130, 180, 230, 330])
    for (const rtt of [30, 200])
      for (let seed = 1; seed <= 6; seed++) {
        let done = false
        const step = (at) => (at > 15_000 && !done ? ((done = true), ms) : 1)
        const run = simulate({ rtt, seed, step })
        const rows = follow(run)
        const name = `a step of ${ms} ms, ${rtt} ms, seed ${seed}`
        assert.ok(run.truth(16_000) < 16_000 - (ms - 118), name)
        // Between the set-back and the news of it, a millisecond or two can be missing.
        assert.deepEqual(
          wrong(rows).filter((r) => r.off > r.errorUs + 3000),
          [],
          name,
        )
        assert.ok(wrong(rows).length <= 2, name)
        assert.ok(settled(rows) < rtt * 600 + 20_000, name)
      }
})

test('a late frame does not hide a pause', () => {
  for (const pause of [510, 560, 700])
    for (const late of [150, 260, 320, 450])
      for (let seed = 1; seed <= 4; seed++) {
        const slowDown = (t) => (t > 14_900 && t < 15_001 ? late : 0)
        const rows = follow(simulate({ rtt: 30, seed, pauseAt: 15_000, pause, slowDown }))
        assert.deepEqual(wrong(rows).slice(0, 2), [], `pause ${pause}, late ${late}, seed ${seed}`)
        assert.ok(settled(rows) < 31_000)
      }
})

test('after a sleep that stops the local clock, a reset gives a correct estimate again', () => {
  for (const ms of [300, 1000, 4000, 15_000])
    for (let seed = 1; seed <= 4; seed++) {
      const asleep = { from: 15_000, to: 15_000 + ms }
      const run = simulate({ rtt: 30, seed })
      const rows = follow(run, { asleep })
      assert.deepEqual(wrong(rows).slice(0, 2), [], `asleep ${ms}, seed ${seed}`)
      const back = rows.find((r) => r.t >= asleep.to)
      assert.ok(back.t < asleep.to + 1500 && settled(rows) < 31_000)
      assert.ok(wrong(follow(run, { asleep, noticed: false })).length, 'the reset must be needed')
    }
})

test('without answers there is no estimate, and waiting samples are limited', () => {
  assert.equal(follow(simulate({ rtt: 30, answers: false })).length, 0)
  const clock = new WorldClock(60)
  const sent = Array.from({ length: 12 }, (_, i) => clock.ask(i))
  assert.equal(sent.filter((n) => n !== undefined).length, 8)
  assert.equal(clock.ask(100), undefined)
  // An unanswered sample expires, so a server that starts to answer is used again.
  assert.notEqual(clock.ask(20_100), undefined)
})

test('unknown, repeated and impossible answers are ignored', () => {
  const clock = new WorldClock(60)
  for (let i = 0; i < 6; i++) clock.frame(START + BigInt(i) * 50_000n, i * 50)
  const reply = (nonce, more) => ({ nonce, receiveUs: START, replyUs: START, ...more })
  assert.equal(clock.answer(reply(77n), 300), false)
  const first = clock.ask(300)
  assert.equal(clock.answer(reply(first, { replyUs: START - 1n }), 310), false)
  assert.equal(clock.read(310), undefined)
  const second = clock.ask(320)
  assert.equal(clock.answer(reply(second), 340), true)
  assert.equal(clock.answer(reply(second), 341), false)
  // An answer counts once five frames have followed it.
  for (let i = 7; i < 11; i++) clock.frame(START + BigInt(i) * 50_000n, i * 50)
  assert.equal(clock.read(501), undefined)
  clock.frame(START + 550_000n, 550)
  assert.equal(clock.read(551).roundTripUs, 20_000)
})

test('a reset forgets frames, round trips and open questions', () => {
  const clock = new WorldClock(60)
  const frames = (from, late = 0) => {
    for (let i = 0; i < 6; i++) clock.frame(START + BigInt((from + i * 50 - late) * 1000), from + i * 50)
  }
  const ask = (at, trip) => {
    clock.answer({ nonce: clock.ask(at), receiveUs: START, replyUs: START }, at + trip)
  }
  frames(0)
  ask(260, 90)
  frames(400)
  assert.equal(clock.read(660).roundTripUs, 90_000)
  const open = clock.ask(660)
  clock.reset()
  assert.equal(clock.read(670), undefined)
  assert.equal(clock.answer({ nonce: open, receiveUs: START, replyUs: START }, 680), false)
  // The frames now come 100 ms later than before.
  frames(700, 100)
  assert.equal(clock.read(950), undefined)
  ask(960, 20)
  frames(1000, 100)
  const read = clock.read(1250)
  assert.equal(read.roundTripUs, 20_000)
  assert.ok(Math.abs(Number(read.atUs - START) - 1_150_000) < 25_000)
})

test('an answer older than a frame that was already here is used only for its trip', () => {
  const read = (reply) => {
    const clock = new WorldClock(60)
    for (let i = 0; i < 26; i++) clock.frame(START + BigInt(i) * 50_000n, i * 50)
    clock.answer({ nonce: clock.ask(1260), receiveUs: reply, replyUs: reply }, 1290)
    for (let i = 26; i < 32; i++) clock.frame(START + BigInt(i) * 50_000n, i * 50)
    return clock.read(1560)
  }
  assert.deepEqual(read(0n), read(START + 1_250_000n))
  assert.equal(read(0n).roundTripUs, 30_000)
})

test('old answers and frames are forgotten', () => {
  const clock = new WorldClock(60)
  for (let i = 0; i < 6; i++) clock.frame(START + BigInt(i) * 50_000n, i * 50)
  clock.answer({ nonce: clock.ask(200), receiveUs: START, replyUs: START }, 230)
  for (let i = 6; i < 11; i++) clock.frame(START + BigInt(i) * 50_000n, i * 50)
  assert.ok(clock.read(500))
  assert.equal(clock.read(21_000), undefined)
  // Frames alone are not enough once the answers are too old.
  for (let i = 0; i < 440; i++) clock.frame(START + BigInt(i) * 50_000n, 21_000 + i * 50)
  clock.answer({ nonce: clock.ask(21_100), receiveUs: START, replyUs: START }, 21_130)
  assert.ok(clock.read(41_000))
  assert.equal(clock.read(42_900), undefined)
  for (const hz of [0, NaN, 1e9]) assert.throws(() => new WorldClock(hz), /invalid world rate/)
})
