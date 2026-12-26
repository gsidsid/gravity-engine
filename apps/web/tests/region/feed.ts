// A stand-in for the server of a world with regions, behind the browser's WebSocket. Its values
// are made up: a ship on a circular orbit, with others passing at constant speed.
import { create, fromBinary, toBinary } from '../../../host/node_modules/@bufbuild/protobuf'
import {
  FrameSchema,
  PacketSchema,
  ReceiptSchema,
  SyncSchema,
  WelcomeSchema,
  type Packet,
} from '../../../host/sdk/generated/session_pb.js'
import { MeasurementSchema, OwnShipSchema } from '../../../host/sdk/generated/operations_pb.js'

const RADIUS = 6_778_000
const RATE = Math.sqrt(3.986004418e14 / RADIUS ** 3)
const START = 9_007_199_254_740_993n // Past the exact range of a double.
const FRAME_MS = 50
type V = [number, number, number]

/** A place and a speed beside the ship, given as along, up and across, `t` seconds into its orbit. */
function orbit(t: number, [along, up, across]: V, [a, u, c]: V) {
  const [sin, cos] = [Math.sin(RATE * t), Math.cos(RATE * t)]
  const xyz = (x: number, y: number, z: number) => ({ x: x * cos - y * sin, y: x * sin + y * cos, z })
  const r = RADIUS + up
  return { positionM: xyz(r, along, across), velocityMS: xyz(u - RATE * along, a + RATE * r, c) }
}

export class Feed {
  static OPEN = 1
  static last: Feed
  readyState = 1
  bufferedAmount = 0
  onopen?: () => void
  onmessage?: (event: { data: Uint8Array }) => void
  onclose?: (event: { reason: string }) => void
  joined: string[] = []
  /** Percent of real time, as in a frame. */
  speed = 0
  private rules = ''
  private content = ''
  private count = 0n
  private frames = 0n
  private began = performance.now()
  /** The clock of the ship's region and the time that the ship has lived, in seconds. */
  private at = 0
  private lived = 0
  private timer = 0

  constructor(_url: string) {
    Feed.last = this
    setTimeout(() => this.onopen?.())
  }
  private universe() {
    return (performance.now() - this.began) / 1000
  }
  private time(seconds: number) {
    return START + BigInt(Math.round(seconds * 1e6))
  }
  private say(body: Packet['body']) {
    const envelope = { major: 1, universe: 'made-up', domain: 'main', session: 's', sequence: ++this.count }
    this.onmessage?.({ data: toBinary(PacketSchema, create(PacketSchema, { ...envelope, body })) })
  }
  welcome(rules = this.rules) {
    const value = create(WelcomeSchema, { rules, content: this.content, hz: 60 })
    this.say({ case: 'welcome', value })
  }
  /** Move the ship to a region whose clock is `behind` seconds late. */
  enter(speed: number, behind = 0) {
    this.speed = speed
    this.at = this.universe() - behind
    this.welcome()
    this.frame()
  }
  /** Back to the time of the universe. The time that was lost is not given back. */
  leave() {
    this.enter(0)
  }
  private frame() {
    clearTimeout(this.timer)
    if (this.readyState !== 1) return
    const { at } = this
    const atUs = this.time(at)
    const seen = { frame: 'primary', observedUs: atUs, validUntilUs: atUs + 1_000_000n }
    const own = create(OwnShipSchema, { subject: 1n, ...seen, ...orbit(at, [0, 0, 0], [0, 0, 0]) })
    const changed = [{ key: 'ship', value: { feature: 'flight.v1', data: toBinary(OwnShipSchema, own) } }]
    for (let i = 0; i < 9; i++) {
      const turn = i * 0.7
      const [far, pass] = [70 + 13 * (i % 4), 4 + (i % 3)]
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)]
      const velocity: V = [-pass * sin, 0, pass * cos]
      const place: V = [far * cos + velocity[0] * this.lived, 0, far * sin + velocity[2] * this.lived]
      const contact = create(MeasurementSchema, { handle: BigInt(i + 2), ...seen, ...orbit(at, place, velocity) })
      const data = toBinary(MeasurementSchema, contact)
      changed.push({ key: `contact.${i + 2}`, value: { feature: 'flight.v1', data } })
    }
    const tick = BigInt(Math.floor(at * 60) + 1000)
    const value = create(FrameSchema, { id: ++this.frames, tick, atUs, count: 1, speed: this.speed, changed })
    this.say({ case: 'frame', value })
    const wait = FRAME_MS / ((this.speed || 100) / 100)
    this.timer = window.setTimeout(() => {
      const step = this.speed ? FRAME_MS / 1000 : this.universe() - this.at
      this.at += step
      this.lived += step
      this.frame()
    }, wait)
  }
  send(data: Uint8Array) {
    const { body } = fromBinary(PacketSchema, data)
    // The answer takes a moment, as over a network.
    const answer = (reply: () => void) => setTimeout(() => this.readyState === 1 && reply(), 10)
    if (body.case === 'join') {
      this.joined = body.value.features
      ;[this.rules, this.content] = [body.value.rules, body.value.content]
      answer(() => {
        this.welcome()
        this.frame()
      })
    }
    if (body.case === 'sync') {
      const now = this.time(this.at)
      const value = create(SyncSchema, { nonce: body.value.nonce, receiveUs: now, replyUs: now })
      answer(() => this.say({ case: 'sync', value }))
    }
    if (body.case === 'lookup') {
      const value = create(ReceiptSchema, { id: body.value.id, outcome: 'UNKNOWN' })
      answer(() => this.say({ case: 'receipt', value }))
    }
  }
  close() {
    this.readyState = 3
    clearTimeout(this.timer)
  }
}
