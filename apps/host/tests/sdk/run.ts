import { create, fromBinary, toBinary } from '@bufbuild/protobuf'
import { PacketSchema, SyncSchema } from '../../sdk/generated/session_pb.js'
import { tenMinutes } from '../ten-minutes.js'
import { Channel, Ended, localGrant, type Cut, type Endpoint } from '../../sdk/channel.js'
import {
  project,
  forecast,
  schedule,
  claim,
  current,
  type Plan,
  type Stage,
  type Unseen,
} from '../../sdk/flight.js'
import { Forecasts } from '../../sdk/forecast.js'

function check(test: unknown, why: string): asserts test {
  if (!test) throw Error(why)
}
function plan(cut: Cut, throttlePpm = 400001): Plan {
  const now = cut.frame.atUs
  return {
    id: 'route',
    legs: [
      {
        id: 'depart',
        startUs: now + 903_501n,
        durationUs: 439_123n,
        axis: [0, 1, 0],
        throttlePpm,
        reserveMg: 1n,
      },
      {
        id: 'trim',
        startUs: now + 1_700_027n,
        durationUs: 341_231n,
        axis: [0, 0, 1],
        throttlePpm: 511113,
        reserveMg: 1n,
      },
    ],
  }
}
function request(cut: Cut, id: bigint, p: Plan, unseen?: Unseen) {
  const stages: Stage[] = [
    { atUs: cut.frame.atUs },
    { atUs: cut.frame.atUs + 474_511n, edit: { op: 'schedule', plan: p } },
  ]
  for (let i = 1; i <= 40; i++) stages.push({ atUs: cut.frame.atUs + 500_000n + BigInt(i) * 50_000n })
  return forecast(cut, id, stages, 72n, {}, unseen)
}
interface Info {
  port: number
  world: string
  rules: string
  content: string
}
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms))
function address({ port, world, rules, content }: Info): Endpoint {
  return {
    url: `ws://127.0.0.1:${port}/ws`,
    universe: world,
    domain: 'main',
    features: ['flight.v1', 'engineering.v1'],
    rules,
    content,
  }
}
/** Count time samples, and spoil every answer so that none can be matched. */
function tapped() {
  let asked = 0
  class Tapped extends WebSocket {
    send(data: Uint8Array) {
      if (fromBinary(PacketSchema, data).body.case === 'sync') asked++
      super.send(new Uint8Array(data))
    }
    set onmessage(handler: (event: MessageEvent) => void) {
      super.addEventListener('message', (event) => {
        const packet = fromBinary(PacketSchema, new Uint8Array(event.data))
        if (packet.body.case !== 'sync') return handler(event)
        packet.body.value = create(SyncSchema, { ...packet.body.value, nonce: 1n << 60n })
        handler(new MessageEvent('message', { data: toBinary(PacketSchema, packet).slice().buffer }))
      })
    }
  }
  return { asked: () => asked, Tapped }
}
/** Compare the world clock over a delayed connection with one over a direct connection. */
async function clocks(info: Info, relays: { rtt: number; port: number }[]) {
  const native = WebSocket
  const open = async (port: number, actor: number, tap?: typeof WebSocket) => {
    globalThis.WebSocket = tap ?? native
    try {
      return await Channel.open(address({ ...info, port }), await localGrant(info.port, actor))
    } finally {
      globalThis.WebSocket = native
    }
  }
  const links: Channel[] = []
  try {
    const near = await open(info.port, 1)
    links.push(near)
    near.measureTime(500)
    const results = []
    for (const { rtt, port } of relays) {
      const far = await open(port, 2)
      links.push(far)
      check(far.worldTime() === undefined, 'a time without a sample')
      far.measureTime(500)
      const wait = performance.now() + 5000
      while (!far.worldTime() || !near.worldTime()) {
        check(performance.now() < wait, `no time at ${rtt} ms`)
        await pause(10)
      }
      const row = { rtt, reads: 0, largestDifferenceUs: 0, errorUs: 0, nearErrorUs: 0, roundTripUs: 0 }
      for (const end = performance.now() + 4000; performance.now() < end; await pause(20)) {
        const [a, b] = [near.worldTime(), far.worldTime()]
        check(a && b, `time lost at ${rtt} ms`)
        const apart = Math.abs(Number(a.atUs - b.atUs))
        check(
          apart <= a.errorUs + b.errorUs,
          `${apart} us apart at ${rtt} ms, limits ${a.errorUs} and ${b.errorUs}`,
        )
        check(b.atUs >= far.cut.frame.atUs, 'time behind a frame that arrived')
        row.reads++
        row.largestDifferenceUs = Math.max(row.largestDifferenceUs, apart)
        Object.assign(row, { errorUs: b.errorUs, nearErrorUs: a.errorUs, roundTripUs: b.roundTripUs })
      }
      check(row.roundTripUs >= rtt * 800, `round trip ${row.roundTripUs} us at ${rtt} ms`)
      results.push(row)
      far.close()
    }
    // Wall time that jumps ahead means that the computer slept. The old estimate must go.
    const wall = Date.now
    try {
      Date.now = () => wall() + 60_000
      check(near.worldTime() === undefined, 'a time from before a sleep')
      const wait = performance.now() + 5000
      while (!near.worldTime()) {
        check(performance.now() < wait, 'no time after a sleep')
        await pause(10)
      }
    } finally {
      Date.now = wall
    }
    // A session never asks unless told to, and survives when no answer can be used.
    const { asked, Tapped } = tapped()
    const deaf = await open(info.port, 2, Tapped)
    links.push(deaf)
    await pause(300)
    check(asked() === 0, 'asked for the time without a request')
    const stop = deaf.measureTime(100)
    await pause(1500)
    const from = deaf.cut.frame.atUs
    await deaf.until((c) => c.frame.atUs > from + 100_000n)
    check(asked() === 8 && deaf.worldTime() === undefined, `${asked()} unanswered samples`)
    check((await deaf.command(claim(deaf.cut, 'after'))).outcome === 'CLAIMED', 'session after silence')
    stop()
    deaf.close()
    check(deaf.worldTime() === undefined, 'time after close')
    return { results, unanswered: asked() }
  } finally {
    for (const link of links) link.close()
  }
}
async function run(info: Info) {
  const { port, rules, content } = info
  const endpoint = address(info)
  const lane = new Forecasts()
  const events: string[] = []
  const seen: string[] = []
  let gap = false,
    frames = 0
  const observe = (c: Cut) => {
    frames++
    gap ||= c.frame.historyGap
    events.push(...c.frame.events.map((e) => e.kind))
  }
  const links: Channel[] = []
  try {
    const a = await Channel.open(endpoint, await localGrant(port, 1), observe)
    links.push(a)
    const b = await Channel.open(endpoint, await localGrant(port, 2), (c) =>
      seen.push(...c.frame.events.map((e) => e.kind)),
    )
    links.push(b)
    const at = project(a.cut)
    check(
      at.ship.subject === 9007199254741003n && at.ship.observedUs > 9007199254740992n,
      '64 bit observation',
    )
    check(at.systems?.members === 3 && at.ship.engine === 'coil.1', 'authored vehicle')
    check(
      at.sensors.has(72n) &&
        !at.service.size &&
        project(b.cut).sensors.has(19n) &&
        project(b.cut).service.has(at.ship.subject),
      'scoped links',
    )
    const initial = a.cut
    const warm = request(initial, 1n, plan(initial))
    const start = performance.now()
    const trial = await lane.run(warm)
    const coldMs = performance.now() - start
    check(trial.trace.readings[0].relative?.handle === '72', 'moving target')
    check(trial.trace.readings.at(-1)?.relative?.inside_observation_window === false, 'conditional future')
    check(
      !JSON.stringify(warm.request).includes('unseen') &&
        trial.trace.readings.every((r) => r.relative?.extrapolation.state === 'unknown'),
      'undisclosed limits',
    )
    const timings = []
    let answer = trial
    for (let n = 0; n < 50; n++) {
      const then = performance.now()
      answer = await lane.run(request(initial, BigInt(2 + n), plan(initial, 400002 + n)))
      check(answer.trace.reused === 1 && answer.trace.readings.length === 42, 'suffix invalidation')
      timings.push(performance.now() - then)
    }
    check(
      project(a.cut).ship.spentMg === 0n && !project(a.cut).ship.planned,
      'private forecast must be isolated',
    )
    const limits: Unseen = { velocity_m_s: 0.5, acceleration_m_s2: 1000 }
    const far = await lane.run(
      forecast(initial, 90n, [{ atUs: initial.frame.atUs + 600_000_000n }], 72n, {}, limits),
    )
    check(far.trace.readings[0].relative?.extrapolation.state === 'unbounded', 'unbounded target')
    const refused = await lane
      .run(request(initial, 91n, plan(initial), { ...limits, acceleration_m_s2: -1 }))
      .then(
        () => 'unexpected',
        (e: Error) => e.message,
      )
    check(refused.includes('stale or incompatible signal'), 'negative limit: ' + refused)
    const now = a.cut.frame.atUs
    const long: Plan = {
      id: 'long',
      legs: Array.from({ length: 16 }, (_, i) => ({
        id: 'coast-' + i,
        startUs: now + 1_000_000n + BigInt(i) * 600_000_000n,
        durationUs: 600_000_000n,
        axis: [0, 1, 0],
        throttlePpm: 1000,
        reserveMg: 0n,
      })),
    }
    const before = frames
    const busy = lane
      .run(
        forecast(
          a.cut,
          100n,
          [{ atUs: now, edit: { op: 'schedule', plan: long } }, { atUs: now + 10_000_000_000n }],
          72n,
          { work: 1_900_000 },
        ),
      )
      .then(
        () => 'unexpected',
        (e: Error) => e.message,
      )
    await a.until((c) => c.frame.atUs >= now + 150_000n)
    const progressed = frames - before
    const base = a.cut
    const stale = lane
      .run(request(base, 101n, plan(base)), () => false)
      .then(
        () => 'unexpected',
        (e: Error) => e.message,
      )
    check((await busy) === 'CANCELLED' && progressed > 0, 'interrupted worker did not yield to live data')
    check((await stale) === 'STALE_FORECAST', 'stale revisions must be dropped')
    const lease = await a.command(claim(a.cut, 'lease'))
    check(lease.outcome === 'CLAIMED', 'claim')
    const active = await a.until((c) => !!project(c).window)
    const bundle = plan(active)
    const q = request(active, 120n, bundle, { velocity_m_s: 0.5, acceleration_m_s2: 3 })
    const expected = await lane.run(q, (s) => current(s, a.cut))
    // Position error, plus 0.5 m/s and 3 m/s2 for the time since the signal.
    let widest = 0
    for (const { own, relative } of expected.trace.readings) {
      const t = Number(BigInt(own.at_us) - project(active).ship.observedUs) / 1e6
      const spread = relative?.extrapolation
      check(spread?.state === 'within' && spread.radius_m >= widest, 'growing radius')
      widest = spread.radius_m
      const flat = relative!.measurement_uncertainty_m + 0.5 * t + 1.5 * t * t
      check(Math.abs(widest - flat) <= 0.001 * flat, `radius ${widest} m, expected ${flat} m`)
    }
    const tenQ = tenMinutes(active, 130n)
    const ten = await lane.run(tenQ)
    const scheduled = await a.command(schedule(active, 'arm', bundle))
    check(scheduled.outcome === 'SCHEDULED', scheduled.outcome)
    check((await a.lookup('arm')).effectiveUs === scheduled.effectiveUs, 'durable receipt')
    const end = await a.until((c) => c.frame.atUs >= active.frame.atUs + 2_500_000n)
    const actual = project(end).ship
    const last = expected.trace.readings.at(-1)!.own
    check(
      !actual.burning &&
        !actual.planned &&
        actual.spentMg === BigInt(last.spent_mg) &&
        actual.fuelMg === BigInt(last.fuel_mg),
      'forecast/authority stock mismatch',
    )
    check(!current(expected.trace.source, end), 'source expired')
    check(
      !gap &&
        events.filter((v) => v === 'FINISHED').length === 2 &&
        !seen.some((x) => x === 'SCHEDULED' || x === 'IGNITED' || x === 'FINISHED'),
      'filtered events',
    )
    check(project(b.cut).ship.spentMg === 0n, 'unrelated inventory')
    const resume = end.frame.lastEvent
    a.close()
    const c = await Channel.open({ ...endpoint, lastEvent: resume }, await localGrant(port, 1))
    links.push(c)
    check(project(c.cut).ship.spentMg === actual.spentMg && !project(c.cut).window, 'restored custody')
    timings.sort((a, b) => a - b)
    return {
      observed: {
        gap,
        frames,
        progressed,
        events,
        coldMs,
        timings,
        reused: answer.trace.reused,
        spentMg: String(actual.spentMg),
        exactEpoch: String(initial.frame.atUs),
        subject: String(actual.subject),
        target: trial.trace.readings[0].relative,
        widestM: widest,
        content,
        rules,
        privateCutBytes: q.cut.byteLength,
      },
      batch: { cut: Array.from(q.cut), jobs: [q.request, q.request, tenQ.request] },
      answer: expected,
      ten,
    }
  } finally {
    lane.cancel()
    for (const c of links) c.close()
  }
}
const why = (e: unknown) => (e instanceof Ended ? e.reason : String(e))
const ending = (link: Channel) => new Promise<string>((done) => link.onClose((e) => done(why(e))))
/** The reasons a real server gives. The last one is known once the caller stops the server. */
async function endings(info: Info) {
  const join = async (change: Partial<Endpoint> = {}) =>
    Channel.open({ ...address(info), ...change }, await localGrant(info.port, 1))
  const turnedDown = (opening: Promise<Channel>) => opening.then(() => 'joined', why)
  const grant = await turnedDown(Channel.open(address(info), 'not a grant'))
  const rules = await turnedDown(join({ rules: 'other' }))
  const first = await join()
  const replaced = ending(first)
  const second = await join()
  const seen = { grant, rules, replaced: await replaced }
  last = ending(second)
  return seen
}
let last: Promise<string> | undefined
const stopped = () => last
Object.assign(globalThis, { run, clocks, endings, stopped })
