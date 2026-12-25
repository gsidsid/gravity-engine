// Generated codecs are shared with the Rust server through relay.proto.
import {create, fromBinary, toBinary} from "@bufbuild/protobuf"
import {EnvelopeSchema, CommandSchema, JoinSchema, RelayViewSchema, RelayActionSchema,
  RelayAction_Verb as Verb, type Envelope, type Command, type Keyframe} from "./relay_pb"

const verbs = {claim: Verb.CLAIM, run: Verb.RUN, drain: Verb.DRAIN, refill: Verb.REFILL, release: Verb.RELEASE}
export type RelayVerb = keyof typeof verbs
export type RelaySnapshot = {
  energy: number, capacity: number, active: boolean, remainingMs: number,
  owner: "self"|"other"|"none", atUs: string,
}
export function connectRelay(options: {
  actor: "alpha"|"beta"|"observer", port?: number,
  onStatus: (status:string)=>void, onSnapshot:(snapshot:RelaySnapshot)=>void
}) {
  const address = "127.0.0.1:" + (options.port ?? 8765)
  const feature = "relay.v1"
  const pending = new Map<string, Command>()
  let stopped = false, session = "", seq = 0n, lastEvent = 0n, lastSeq = 0n
  let socket: WebSocket|undefined, last: Keyframe|undefined, retry: number|undefined
  const status = (message: string) => { if (!stopped) options.onStatus(message) }
  function send(body: Envelope["body"]) {
    if (socket?.readyState !== WebSocket.OPEN || stopped) return
    if (socket.bufferedAmount > 256 * 1024) { socket.close(); return }
    const packet = create(EnvelopeSchema, {major:1, world:"local", domain:"main", seq:++seq, session, body})
    socket.send(toBinary(EnvelopeSchema, packet))
  }
  function read(frame: ArrayBuffer) {
    if (frame.byteLength > 65536) throw new Error("oversize")
    const msg = fromBinary(EnvelopeSchema, new Uint8Array(frame))
    if (msg.major !== 1 || msg.minor !== 0 || (session && msg.session !== session) ||
      msg.domain !== "main" || msg.world !== "local" || msg.seq <= lastSeq) throw new Error("stream mismatch")
    lastSeq = msg.seq
    session = msg.session
    const body = msg.body
    if (body.case === "error") {
      status(body.value)
      // A newer connection owns the actor. Repeating the claim would evict it.
      if (body.value === "SESSION_REPLACED") { stopped = true; socket?.close() }
      return
    }
    if (body.case === "receipt") {
      pending.delete(body.value.id)
      status(body.value.outcome === "APPLIED" ? "Applied" : body.value.outcome.replaceAll("_"," "))
    }
    if (body.case !== "keyframe") return
    const k = body.value
    if (k.feature !== feature || (last && k.atUs < last.atUs)) throw new Error("stale")
    if (!last) {
      status(k.historyGap ? "Resynced" : "Live")
      for (const command of pending.values()) send({case:"command", value:command})
    }
    for (const event of k.events) if (event.id > lastEvent) status(event.kind)
    lastEvent = k.lastEvent
    last = k
    const view = fromBinary(RelayViewSchema, k.payload)
    options.onSnapshot({
      energy:view.units, capacity:view.capacity, active:view.remainingUs > 0n,
      remainingMs:Number(view.remainingUs) / 1000, atUs:k.atUs.toString(),
      owner:k.lease ? "self" : view.occupied ? "other" : "none"
    })
  }
  function reconnect() {
    if (stopped) return
    last = undefined
    status("Offline")
    retry = window.setTimeout(connect, 2500)
  }
  async function connect() {
    try {
      const res = await fetch("http://" + address + "/grant/" + options.actor,
        {method:"POST", cache:"no-store", signal:AbortSignal.timeout(3000)})
      if (!res.ok) throw new Error("grant denied")
      const grant = await res.text()
      if (stopped) return
      session = ""; seq = lastSeq = 0n
      const ws = socket = new WebSocket("ws://" + address + "/ws")
      ws.binaryType = "arraybuffer"
      ws.onopen = () => send({case:"join", value:create(JoinSchema,
        {minMajor:1, maxMajor:1, grant, feature, lastEvent})})
      ws.onmessage = e => {
        if (stopped) return
        try { read(e.data) } catch { ws.close() }
      }
      ws.onclose = reconnect
    } catch { reconnect() }
  }
  void connect()
  return {
    act(verb: RelayVerb) {
      if (!last || !session || stopped) { status("Offline"); return }
      if (pending.size >= 8) { status("Busy"); return }
      const command = create(CommandSchema, {
        id:crypto.randomUUID(), feature, lease:last.lease, ownerEpoch:last.ownerEpoch,
        expiresUs:last.atUs + 2_000_000n,
        payload:toBinary(RelayActionSchema, create(RelayActionSchema, {verb:verbs[verb]}))
      })
      pending.set(command.id,command)
      status("Pending")
      send({case:"command", value:command})
    },
    disconnect() { stopped = true; window.clearTimeout(retry); socket?.close(); pending.clear() }
  }
}
