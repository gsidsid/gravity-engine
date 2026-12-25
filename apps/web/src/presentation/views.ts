import type { Quat, Vec3 } from './space.ts'

// This data boundary is downstream of authorization. It has no transport,
// clock driver, game objects, scene references or hidden simulation fields.
export type Source = 'live' | 'forecast' | 'replay' | 'draft'
export type Entity = Readonly<{
  id: string
  epoch: bigint
  positionM: Vec3
  attitude?: Quat
  uncertaintyM?: number
  elements?: readonly string[]
  fields?: Readonly<Record<string, { version: number; value: unknown }>>
}>
export type Snapshot = Readonly<{
  source: Source
  generation: bigint
  sequence: bigint
  revision: string
  frame: string
  atUs: bigint
  validUntilUs: bigint
  entities: readonly Entity[]
}>
export type Reading = Readonly<{ snapshot: Snapshot; ageUs: bigint; stale: boolean; cut: boolean }>
export type Selection = Readonly<{
  id: string
  epoch: bigint
  component?: string
  element?: string
}>
export type Receipt = Readonly<{
  status: 'pending' | 'accepted' | 'applied' | 'rejected'
  detail?: string
}>
type Submit<I> = (intent: I, snapshot: Snapshot) => Promise<Receipt>
type Origin<I> = {
  generation: bigint
  revision?: string
} & ({ source: 'live'; submit?: Submit<I> } | { source: Exclude<Source, 'live'>; submit?: never })

function immutable(value: unknown, depth = 0) {
  if (!value || typeof value !== 'object') return
  if (depth > 32 || ![Object.prototype, Array.prototype, null].includes(Object.getPrototypeOf(value)))
    throw Error('Expected bounded plain observation data')
  for (const item of Object.values(value)) immutable(item, depth + 1)
  Object.freeze(value)
}

function copySnapshot(snapshot: Snapshot) {
  const data = structuredClone(snapshot)
  if (
    !data.frame ||
    !data.revision ||
    typeof data.sequence !== 'bigint' ||
    data.sequence < 0n ||
    typeof data.atUs !== 'bigint' ||
    typeof data.validUntilUs !== 'bigint' ||
    data.validUntilUs < data.atUs
  )
    throw Error('Invalid source revision, frame or validity')
  const handles = new Set<string>()
  for (const e of data.entities) {
    if (
      !e.id ||
      handles.has(e.id) ||
      typeof e.epoch !== 'bigint' ||
      e.epoch < 0n ||
      e.positionM.length !== 3 ||
      !e.positionM.every(Number.isFinite) ||
      (e.attitude &&
        (e.attitude.length !== 4 ||
          !e.attitude.every(Number.isFinite) ||
          Math.abs(Math.hypot(...e.attitude) - 1) > 1e-5)) ||
      (e.uncertaintyM !== undefined && (!Number.isFinite(e.uncertaintyM) || e.uncertaintyM < 0))
    )
      throw Error('Invalid or duplicate entity ' + e.id)
    handles.add(e.id)
  }
  immutable(data)
  return data
}

function resolve(reading: Reading, handle?: Selection) {
  if (!handle) return
  return reading.snapshot.entities.find(
    (e) =>
      e.id === handle.id &&
      e.epoch === handle.epoch &&
      (handle.component === undefined || Object.hasOwn(e.fields ?? {}, handle.component)) &&
      (handle.element === undefined || e.elements?.includes(handle.element)),
  )
}

export class Observations<I = never> {
  readonly origin: Readonly<Pick<Origin<I>, 'generation' | 'source' | 'revision'>>
  private readonly sink?: Submit<I>
  private listeners = new Set<(r: Reading) => void>()
  private state?: Reading
  private failed = false
  constructor(origin: Origin<I>) {
    if (origin.source !== 'live' && origin.submit !== undefined) throw Error('Read-only source')
    const { submit, ...metadata } = origin
    this.sink = submit
    this.origin = Object.freeze(metadata)
  }
  get current() {
    return this.state
  }
  get writable() {
    return this.sink !== undefined
  }
  async submit(intent: I, expected: Snapshot): Promise<Receipt> {
    if (!this.sink || !this.state || this.state.stale || expected !== this.state.snapshot)
      return { status: 'rejected', detail: 'Read-only, expired or superseded observation' }
    return this.sink(intent, expected)
  }
  get observers() {
    return this.listeners.size
  }
  subscribe(update: (r: Reading) => void) {
    this.listeners.add(update)
    try {
      if (this.state) update(this.state)
    } catch (error) {
      this.listeners.delete(update)
      throw error
    }
    return () => this.listeners.delete(update)
  }
  private bind(snapshot: Snapshot, nowUs: bigint, cut: boolean) {
    const stale = this.failed || nowUs < snapshot.atUs || nowUs > snapshot.validUntilUs
    const state = (this.state = Object.freeze({ snapshot, ageUs: nowUs - snapshot.atUs, stale, cut }))
    const errors = []
    for (const update of [...this.listeners])
      if (this.listeners.has(update)) {
        try {
          update(state)
        } catch (error) {
          errors.push(error)
        }
      }
    if (errors.length) throw new AggregateError(errors, 'View update failed')
  }
  // sequence is an ordered publication cursor, distinct from simulation time.
  // Replay seeks can move the sample time backwards without admitting old jobs.
  publish(snapshot: Snapshot, nowUs = snapshot.atUs, discontinuous = false) {
    if (
      typeof nowUs !== 'bigint' ||
      typeof snapshot.atUs !== 'bigint' ||
      typeof snapshot.sequence !== 'bigint'
    )
      throw Error('Invalid publication time or sequence')
    const previous = this.state?.snapshot,
      source = this.origin
    if (
      this.failed ||
      snapshot.generation !== source.generation ||
      snapshot.source !== source.source ||
      (source.revision !== undefined && snapshot.revision !== source.revision) ||
      (previous &&
        (snapshot.sequence <= previous.sequence ||
          (source.source === 'live' && snapshot.atUs < previous.atUs)))
    )
      return false
    if (this.state && source.source === 'live') {
      const known = this.state.snapshot.atUs + this.state.ageUs
      if (nowUs < known) nowUs = known
    }
    this.bind(
      copySnapshot(snapshot),
      nowUs,
      discontinuous || !previous || snapshot.atUs < previous.atUs || snapshot.frame !== previous.frame,
    )
    return true
  }
  // Only the source advances this epoch. Rendering never advances a live clock.
  observeTime(nowUs: bigint) {
    const r = this.state
    if (r && nowUs >= r.snapshot.atUs + r.ageUs) this.bind(r.snapshot, nowUs, false)
  }
  // Keep telemetry. A reconciled session starts a fresh feed and generation.
  disconnect() {
    this.failed = true
    const r = this.state
    if (r) this.bind(r.snapshot, r.snapshot.atUs + r.ageUs, true)
  }
}

export type Frame = Reading & { readonly selection?: Selection }
export type ViewContext<I> = {
  readonly signal: AbortSignal
  select(handle?: Selection): boolean
  readonly submit?: (intent: I, expected: Snapshot) => Promise<Receipt>
}
export type Tool<Host, I = never> = {
  id: string
  mount(
    host: Host,
    context: ViewContext<I>,
  ): {
    update(frame: Frame): void
    suspend?(): void
    dispose?(): void
  }
}

export function tools<Host, I = never>(...plugins: Tool<Host, I>[]) {
  const registry = new Map(plugins.map((p) => [p.id, p]))
  if (registry.size !== plugins.length || registry.has('')) throw Error('Invalid or duplicate tool')
  return {
    names: [...registry.keys()],
    open(id: string, host: Host, source: Observations<I>) {
      const plugin = registry.get(id)
      if (!plugin) throw Error('Missing tool ' + id)
      let active = true,
        disposed = false,
        mounted = false,
        selection: Selection | undefined
      const life = new AbortController()
      const select = (handle?: Selection) => {
        const frame = source.current
        if (!active || !frame || (handle && !resolve(frame, handle))) return false
        selection = handle && Object.freeze({ ...handle })
        if (mounted) update({ ...frame, cut: false })
        return true
      }
      const submit = source.writable
        ? async (intent: I, expected: Snapshot): Promise<Receipt> => {
            if (!active) return { status: 'rejected', detail: 'Inactive view' }
            return source.submit(intent, expected)
          }
        : undefined
      let view: ReturnType<typeof plugin.mount>
      try {
        view = plugin.mount(host, { signal: life.signal, select, submit })
      } catch (error) {
        life.abort()
        throw error
      }
      mounted = true
      let resumed = true
      function update(r: Reading) {
        if (!active) return
        if (selection && !resolve(r, selection)) selection = undefined
        const cut = resumed || r.cut
        resumed = false
        view.update({ ...r, cut, selection })
      }
      let off: (() => void) | undefined
      function suspend() {
        if (!active) return
        off?.()
        // Let a tool issue its neutral command against the last valid cut.
        // A disconnected or superseded source still rejects the attempt.
        try {
          view.suspend?.()
        } finally {
          active = false
        }
      }
      function dispose() {
        if (disposed) return
        disposed = true
        try {
          suspend()
        } finally {
          selection = undefined
          life.abort()
          view.dispose?.()
        }
      }
      function attach() {
        try {
          off = source.subscribe(update)
        } catch (error) {
          dispose()
          throw error
        }
      }
      attach()
      return {
        get selection() {
          return selection
        },
        select,
        suspend,
        dispose,
        resume() {
          if (active || disposed) return
          active = true
          resumed = true
          attach()
        },
      }
    },
  }
}

export type Component<T> = {
  namespace: string
  version: number
  validate(value: unknown): value is T
  migrate?(old: unknown, version: number): unknown
}

// A tool can interpret one optional domain field without introducing that
// domain to the renderer. Only trusted build-time modules supply validators.
export function field<T>(entity: Entity, component: Component<T>): T | undefined {
  if (!entity.fields || !Object.hasOwn(entity.fields, component.namespace)) return
  const data = entity.fields[component.namespace]
  if (data.version > component.version || !Number.isInteger(data.version) || data.version < 1)
    throw Error('Unsupported ' + component.namespace + ' version')
  const value =
    data.version === component.version
      ? data.value
      : component.migrate?.(structuredClone(data.value), data.version)
  if (!component.validate(value)) throw Error('Invalid ' + component.namespace + ' field')
  return value
}

export type Effect<T> = { generation: bigint; cursor: bigint; id: string; atUs: bigint; value: T }
// Confirmed events are a separate, ordered stream. Late cursors and duplicate
// event IDs in the reconciliation window never retrigger transient feedback.
export function effects<T>(generation: bigint, present: (effect: Effect<T>) => void) {
  let latest = -1n
  const seen = new Set<string>()
  return (event: Effect<T>) => {
    if (event.generation !== generation || !event.id || event.cursor <= latest) return false
    latest = event.cursor
    if (seen.has(event.id)) return false
    if (seen.size === 512) seen.delete(seen.values().next().value!)
    seen.add(event.id)
    present(event)
    return true
  }
}
