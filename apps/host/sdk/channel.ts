/** Typed transport for a browser or a dedicated worker. No DOM, fleet or render imports.
 * Rust owns delta assembly and event continuity. Each subscriber gets a complete
 * observation, including only the events delivered on that frame. */
import { create, fromBinary, toBinary } from '@bufbuild/protobuf'
import init, { Receiver } from './pkg/gravity.js'
import { WorldClock, type WorldTime } from './clock.js'
import { announced, closing, Ended } from './ended.js'
import {
  PacketSchema,
  JoinSchema,
  FrameSchema,
  AckSchema,
  ReceiptQuerySchema,
  SyncSchema,
  type Packet,
  type Frame,
  type Receipt,
  type Welcome,
  type Command,
  type Sample,
} from './generated/session_pb.js'

export { Ended, type Reason } from './ended.js'
export interface Endpoint {
  universe: string
  domain: string
  url: string
  rules: string
  content: string
  features: string[]
  lastEvent?: bigint
}
export interface Cut {
  readonly session: string
  readonly welcome: Welcome
  readonly frame: Frame
  /** How often your ship has entered a region with another clock. When this changes, times and
   * positions can step, also backward. */
  readonly moves: number
}
type Pending = { accept: (r: Receipt) => void; fail: (reason: Error) => void }
let moduleReady: ReturnType<typeof init> | undefined
/** Follow the ship into regions with their own clock. The server then sends another Welcome. */
const REGIONS = 'regions.1'
const checked = (v: unknown) => (v instanceof Error ? v : new Error(String(v)))

export async function localGrant(port: number, actor: number) {
  if (
    !Number.isSafeInteger(actor) ||
    actor < 1 ||
    actor > 256 ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65535
  )
    throw Error('invalid local endpoint')
  const r = await fetch(`http://127.0.0.1:${port}/grant/${actor}`, {
    method: 'POST',
    cache: 'no-store',
    credentials: 'omit',
    signal: AbortSignal.timeout(3000),
  })
  if (!r.ok) throw Error(`grant unavailable (${r.status})`)
  return r.text()
}

export class Channel {
  private socket: WebSocket
  private receiver: Receiver
  private pending = new Map<string, Pending>()
  private change = new Set<(c: Cut) => void>()
  private ended = new Set<(e: Error) => void>()
  private latest?: Cut
  private session = ''
  private welcome?: Welcome
  private sent = 0n
  private received = 0n
  private failure?: Error
  private clock?: WorldClock
  /** Wall time less local time, to notice a computer that slept. */
  private skew?: number
  private sampler?: ReturnType<typeof setTimeout>
  private resample?: () => void
  private moves = 0
  /** What this kit does by itself, whatever the app asks for. */
  private readonly kit = [REGIONS, ...Receiver.foresees()]
  private constructor(
    private readonly endpoint: Endpoint,
    grant: string,
  ) {
    this.socket = new WebSocket(endpoint.url)
    this.socket.binaryType = 'arraybuffer'
    this.receiver = new Receiver(endpoint.lastEvent ?? 0n)
    this.socket.onopen = () => {
      const value = create(JoinSchema, {
        grant,
        minMajor: 1,
        maxMajor: 1,
        features: [...new Set([...endpoint.features, ...this.kit])],
        rules: endpoint.rules,
        content: endpoint.content,
        lastEvent: endpoint.lastEvent,
      })
      try {
        this.send({ case: 'join', value })
      } catch (e) {
        this.close(checked(e))
      }
    }
    this.socket.onmessage = (event) => {
      try {
        if (!this.failure) this.receive(new Uint8Array(event.data))
      } catch (e) {
        // Once the socket is closing, nothing can be sent, and `onclose` brings the real reason.
        if (e instanceof Ended || this.socket.readyState === WebSocket.OPEN) this.close(checked(e))
      }
    }
    this.socket.onerror = () => this.close(Error('connection failed'))
    this.socket.onclose = (event) => this.close(closing(event.reason))
  }
  static async open(endpoint: Endpoint, grant: string, onCut?: (c: Cut) => void) {
    await (moduleReady ??= init())
    const link = new Channel({ ...endpoint, features: [...endpoint.features] }, grant)
    if (onCut) link.observe(onCut)
    try {
      await link.until(() => true)
      return link
    } catch (e) {
      link.close(checked(e))
      throw e
    }
  }
  get cut(): Cut {
    if (this.failure) throw this.failure
    if (!this.latest) throw Error('no authorized baseline')
    return this.latest
  }
  observe(listener: (cut: Cut) => void) {
    if (this.failure) throw this.failure
    this.change.add(listener)
    return () => {
      this.change.delete(listener)
    }
  }
  /** The error is an `Ended` when the server said why. */
  onClose(listener: (reason: Error) => void) {
    if (this.failure) listener(this.failure)
    else this.ended.add(listener)
    return () => {
      this.ended.delete(listener)
    }
  }
  /** The world clock now, with an error bound. It is undefined before `measureTime` has an answer,
   * so fall back to the time of the latest frame. */
  worldTime(): WorldTime | undefined {
    const now = this.now()
    return this.failure ? undefined : this.clock?.read(now)
  }
  /** Local time. On some systems it stands still while the computer sleeps, but wall time does not. */
  private now() {
    const now = performance.now()
    const skew = Date.now() - now
    if (this.skew !== undefined && Math.abs(skew - this.skew) > 200) this.clock?.reset()
    this.skew = skew
    return now
  }
  /** Ask the server for its time: quickly at first, then every `everyMs`, or twice a second while the
   * world is slow. Nothing is sent before this call. A server that ignores the question does not
   * disturb the session. */
  measureTime(everyMs = 2000) {
    if (!(everyMs >= 100 && everyMs <= 10_000)) throw Error('invalid sample interval')
    if (this.failure) throw this.failure
    let quick = 0
    const sample = () => {
      // A wide bound means a slow world, which needs newer answers.
      const usual = (this.worldTime()?.errorUs ?? 0) > 200_000 ? Math.min(everyMs, 500) : everyMs
      this.sampler = setTimeout(sample, quick-- > 0 ? 100 : usual)
      // A full socket or one that is closing misses this sample.
      if (!this.clock || this.socket.readyState !== WebSocket.OPEN || this.socket.bufferedAmount) return
      const nonce = this.clock.ask(this.now())
      if (nonce) this.send({ case: 'sync', value: create(SyncSchema, { nonce }) })
    }
    const start = () => {
      clearTimeout(this.sampler)
      quick = 5
      sample()
    }
    this.resample = start
    start()
    return () => {
      if (this.resample !== start) return
      this.resample = undefined
      clearTimeout(this.sampler)
    }
  }
  private send(body: Packet['body']) {
    if (this.failure) throw this.failure
    if (this.socket.readyState !== WebSocket.OPEN || this.socket.bufferedAmount > 262144)
      throw Error('channel cannot accept more input')
    const { universe, domain } = this.endpoint
    const bytes = toBinary(
      PacketSchema,
      create(PacketSchema, {
        major: 1,
        universe,
        domain,
        session: this.session,
        sequence: this.sent + 1n,
        body,
      }),
    )
    if (bytes.byteLength > 65536) throw Error('packet too large')
    this.socket.send(new Uint8Array(bytes))
    this.sent++
  }
  private receive(bytes: Uint8Array) {
    const now = this.now()
    if (bytes.length > 65536) throw Error('oversized observation')
    const p = fromBinary(PacketSchema, bytes)
    if (
      p.universe !== this.endpoint.universe ||
      p.domain !== this.endpoint.domain ||
      p.major !== 1 ||
      p.minor !== 0 ||
      p.sequence !== this.received + 1n
    )
      throw Error('unexpected envelope')
    this.received++
    if (p.body.case === 'error') throw announced(p.body.value)
    if (!this.welcome) {
      if (!p.session || p.body.case !== 'welcome') throw Error('welcome expected')
      this.negotiated(p.body.value)
      this.receiver.welcome(p.body.value.features)
      this.clock = new WorldClock(p.body.value.hz)
      this.welcome = p.body.value
      this.session = p.session
      return
    }
    if (p.session !== this.session) throw Error('wrong session')
    switch (p.body.case) {
      case 'welcome':
        // The ship is in another region now. Its frames start anew, on that region's clock.
        this.negotiated(p.body.value)
        this.receiver.restart()
        this.clock?.restart()
        this.welcome = p.body.value
        this.moves++
        this.resample?.()
        return
      case 'frame': {
        this.clock?.frame(p.body.value.atUs, now)
        const ack = this.receiver.receive(toBinary(FrameSchema, p.body.value))
        if (!ack) return
        const data = this.receiver.take()
        // The last frames can arrive after the socket began to close. Deliver them all the same.
        if (this.socket.readyState === WebSocket.OPEN)
          this.send({ case: 'ack', value: fromBinary(AckSchema, ack) })
        if (!data) return
        const frame = fromBinary(FrameSchema, data)
        this.latest = { frame, session: this.session, welcome: this.welcome, moves: this.moves }
        for (const fn of [...this.change]) fn(this.latest)
        return
      }
      case 'receipt': {
        const r = p.body.value
        this.pending.get(r.id)?.accept(r)
        return
      }
      case 'sync':
        this.clock?.answer(p.body.value, now)
        return
      default:
        throw Error('unexpected reply')
    }
  }
  private negotiated({ content, rules, features, hz }: Welcome) {
    if (
      content !== this.endpoint.content ||
      rules !== this.endpoint.rules ||
      (this.welcome && hz !== this.welcome.hz) ||
      !features.every((f) => this.endpoint.features.includes(f) || this.kit.includes(f))
    )
      throw Error('negotiation failed')
  }
  until(test: (cut: Cut) => boolean, timeoutMs = 4000): Promise<Cut> {
    return new Promise((resolve, reject) => {
      if (this.failure) throw this.failure
      if (this.latest && test(this.latest)) return resolve(this.latest)
      if (this.change.size >= 128) throw Error('listener budget reached')
      const done = () => {
        clearTimeout(timer)
        off()
        end()
      }
      const timer = setTimeout(() => {
        done()
        reject(Error('observation timeout'))
      }, timeoutMs)
      const off = this.observe((c) => {
        try {
          if (test(c)) {
            done()
            resolve(c)
          }
        } catch (e) {
          done()
          reject(e)
        }
      })
      const end = this.onClose((e) => {
        done()
        reject(e)
      })
    })
  }
  private request(id: string, body: Packet['body']): Promise<Receipt> {
    return new Promise((resolve, reject) => {
      if (!id || this.pending.has(id) || this.pending.size >= 32)
        throw Error('invalid or duplicate outstanding command')
      const done = () => {
        clearTimeout(timer)
        this.pending.delete(id)
      }
      const timer = setTimeout(() => {
        done()
        reject(Error('receipt timeout, query the same command ID'))
      }, 5000)
      this.pending.set(id, {
        accept: (r) => {
          done()
          resolve(r)
        },
        fail: (e) => {
          done()
          reject(e)
        },
      })
      try {
        this.send(body)
      } catch (e) {
        done()
        reject(e)
      }
    })
  }
  command(value: Command) {
    return this.request(value.id, { case: 'command', value })
  }
  lookup(id: string) {
    return this.request(id, { case: 'lookup', value: create(ReceiptQuerySchema, { id }) })
  }
  sample(value: Sample) {
    this.send({ case: 'sample', value })
  }
  invalidate() {
    if (!this.failure) this.receiver.invalidate()
  }
  close(error = Error('closed by client')) {
    if (this.failure) return
    this.failure = error
    clearTimeout(this.sampler)
    this.receiver.free()
    this.socket.close()
    this.latest = undefined
    this.change.clear()
    for (const p of this.pending.values()) p.fail(error)
    this.pending.clear()
    for (const cb of this.ended) cb(error)
    this.ended.clear()
  }
}
