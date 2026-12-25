import '@babylonjs/core/Materials/standardMaterial'
import '@babylonjs/core/Materials/PBR/pbrMaterial'
import '@babylonjs/loaders/glTF/glTFFileLoader'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import { LoadAssetContainerAsync } from '@babylonjs/core/Loading/sceneLoader'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { AssetContainer, InstantiatedEntries } from '@babylonjs/core/assetContainer'
import type { Scene } from '@babylonjs/core/scene'
import { checkEnvelope, MAX_GLB, MAX_RESIDENT, MiB } from './glb.ts'
import type { Vec3, Quat } from './space.ts'

type Digest = { sha256: string; bytes: number }
type Reference = Digest & { location: string }
type Entry = Reference & { id: string; schema: string; requires: string[] }
type Pose = {
  node: string
  position: Vec3
  at_m: Vec3
  rotation_xyzw: Quat
  outward: Vec3
  up: Vec3
}
type Model = {
  format: 1
  unit: 'm'
  model: Reference
  poses: Pose[]
  stats: ReturnType<typeof checkEnvelope> & { resident_bytes: number }
}
type Loaded = { container: AssetContainer; model: Model }
type Resident = {
  ready: Promise<Loaded>
  controller: AbortController
  refs: number
  bytes: number
  loaded?: Loaded
}

export type Instance = {
  readonly requested: string
  readonly asset: string
  readonly failures: readonly string[]
  readonly model: Readonly<Model>
  readonly root: TransformNode
  readonly entries: InstantiatedEntries
  readonly sockets: ReadonlyMap<string, TransformNode>
  release(): void
}

function valid(name: string, ref: Reference, ext: string, limit: number) {
  if (
    !ref ||
    !/^[a-f0-9]{64}$/.test(ref.sha256) ||
    ref.location !== 'objects/' + ref.sha256 + ext ||
    !Number.isSafeInteger(ref.bytes) ||
    ref.bytes < 1 ||
    ref.bytes > limit
  )
    throw Error('Invalid immutable reference ' + name)
}

// Pin the manifest from the authorized observation. Never follow authored URLs,
// redirects, CDN decoder paths or an unversioned "latest" pointer.
export async function fetchPinned(
  url: URL,
  pin: { sha256: string; bytes?: number },
  limit: number,
  signal?: AbortSignal,
) {
  if (
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    !/^[a-f0-9]{64}$/.test(pin.sha256) ||
    (pin.bytes !== undefined &&
      (!Number.isSafeInteger(pin.bytes) || pin.bytes < 1 || pin.bytes > limit))
  )
    throw Error('Invalid pin or resource limit')
  if (url.origin !== location.origin || !/^https?:$/.test(url.protocol) || url.username || url.password)
    throw Error('Expected same-origin content')
  const response = await fetch(url, { mode: 'same-origin', redirect: 'error', signal })
  if (!response.ok || !response.body || Number(response.headers.get('content-length')) > limit) {
    await response.body?.cancel()
    throw Error('Resource unavailable or oversized ' + url.pathname)
  }
  const stream = response.body.getReader()
  const out = new Uint8Array(pin.bytes ?? limit)
  let size = 0
  for (;;) {
    const { value, done } = await stream.read()
    if (done) break
    if (size + value.byteLength > out.length) {
      await stream.cancel()
      throw Error('Resource size exceeds manifest ' + url.pathname)
    }
    out.set(value, size)
    size += value.byteLength
  }
  if (pin.bytes !== undefined && size !== pin.bytes)
    throw Error('Resource size mismatch ' + url.pathname)
  const bytes = out.subarray(0, size)
  const digest = await crypto.subtle.digest('SHA-256', bytes)
  const actual = Array.from(new Uint8Array(digest), (v) => v.toString(16).padStart(2, '0')).join('')
  if (actual !== pin.sha256) throw Error('Resource digest mismatch ' + url.pathname)
  signal?.throwIfAborted()
  return bytes
}

const parse = (bytes: Uint8Array) => JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))

function publicIndex(bytes: Uint8Array) {
  const manifest = parse(bytes)
  if (
    manifest?.scope !== 'public' ||
    manifest.format !== 1 ||
    !manifest.entries ||
    typeof manifest.entries !== 'object' ||
    Array.isArray(manifest.entries)
  )
    throw Error('Expected a public manifest')
  const index = new Map<string, Entry>(Object.entries(manifest.entries))
  if (index.size > 128) throw Error('Manifest length exceeds budget')
  for (const [id, e] of index) {
    valid(id, e, '.json', MiB)
    if (
      id !== e.id ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(id) ||
      e.schema !== 'gravity.glb.1' ||
      !Array.isArray(e.requires) ||
      e.requires.length > 1
    )
      throw Error('Unexpected public entry ' + id)
  }
  for (const [id, e] of index) {
    const visited = new Set([id])
    let current = e
    while (current.requires.length) {
      const next = index.get(current.requires[0])
      if (!next || visited.has(next.id) || visited.size >= 8) throw Error('Invalid fallback for ' + id)
      visited.add(next.id)
      current = next
    }
  }
  return index
}

export function openContainer(scene: Scene, bytes: Uint8Array<ArrayBuffer>, expected?: Model['stats']) {
  if (!scene.useRightHandedSystem) throw Error('Expected right-handed scene')
  const stats = checkEnvelope(bytes)
  if (
    expected &&
    ((Object.keys(stats) as (keyof typeof stats)[]).some((k) => stats[k] !== expected[k]) ||
      stats.decoded + bytes.byteLength > expected.resident_bytes)
  )
    throw Error('Geometry differs from import report')
  return LoadAssetContainerAsync(bytes, scene, {
    pluginExtension: '.glb',
    pluginOptions: { gltf: { animationStartMode: 0, createInstances: false } },
  })
}

export class AssetLibrary {
  private slots = new Map<string, Resident>()
  private lifetime = new AbortController()
  private used = 0
  private nodeCount = 0
  private readonly scene: Scene
  private readonly url: URL
  private readonly index: Map<string, Entry>
  private readonly budget: number
  private readonly nodes: number

  private constructor(
    scene: Scene,
    url: URL,
    index: Map<string, Entry>,
    budget: number,
    nodes: number,
  ) {
    this.scene = scene
    this.url = url
    this.index = index
    this.budget = budget
    this.nodes = nodes
    const hook = scene.onDisposeObservable.addOnce(() => this.dispose())
    this.lifetime.signal.addEventListener('abort', () => hook.remove(), { once: true })
  }

  static async open(
    scene: Scene,
    manifest: URL,
    {
      budget = 256 * MiB,
      nodes = 32768,
      signal,
    }: { budget?: number; nodes?: number; signal?: AbortSignal } = {},
  ) {
    const url = new URL(manifest)
    const sha256 = /\/([a-f0-9]{64})\.manifest\.json$/.exec(url.pathname)?.[1]
    if (
      !sha256 ||
      !scene.useRightHandedSystem ||
      !Number.isSafeInteger(budget) ||
      budget < 1 ||
      !Number.isSafeInteger(nodes) ||
      nodes < 1
    )
      throw Error('Expected pinned public manifest, right-handed scene and byte budget')
    const index = publicIndex(await fetchPinned(url, { sha256 }, MiB, signal))
    if (scene.isDisposed) throw Error('Scene disposed')
    return new AssetLibrary(scene, url, index, budget, nodes)
  }

  get residency() {
    return {
      bytes: this.used,
      nodes: this.nodeCount,
      models: this.slots.size,
      consumers: [...this.slots.values()].reduce((n, s) => n + s.refs, 0),
    }
  }

  private async load(e: Entry, slot: Resident): Promise<Loaded> {
    const signal = slot.controller.signal
    const model: Model = parse(await fetchPinned(new URL(e.location, this.url), e, MiB, signal))
    valid(e.id, model.model, '.glb', MAX_GLB)
    const size = model.stats?.resident_bytes
    if (
      model.format !== 1 ||
      model.unit !== 'm' ||
      !Array.isArray(model.poses) ||
      model.poses.length > 128 ||
      !Number.isSafeInteger(size) ||
      size < model.model.bytes ||
      size > MAX_RESIDENT ||
      this.used + size > this.budget
    )
      throw Error('Invalid descriptor or residency budget exceeded')
    signal.throwIfAborted()
    this.used += size
    slot.bytes = size
    const bytes = await fetchPinned(
      new URL(model.model.location, this.url),
      model.model,
      MAX_GLB,
      signal,
    )
    const container = await openContainer(this.scene, bytes, model.stats)
    if (signal.aborted) {
      container.dispose()
      signal.throwIfAborted()
    }
    Object.freeze(model.stats)
    Object.freeze(model.model)
    model.poses.forEach((p) => Object.freeze(p))
    Object.freeze(model.poses)
    return (slot.loaded = { container, model: Object.freeze(model) })
  }

  private async instantiate(
    requested: string,
    e: Entry,
    stableId: string,
    failures: string[],
    signal: AbortSignal,
  ): Promise<Instance> {
    signal.throwIfAborted()
    let resident = this.slots.get(e.sha256)
    if (!resident) {
      const pending = { controller: new AbortController(), refs: 0, bytes: 0 } as Resident
      pending.ready = this.load(e, pending)
      this.slots.set(e.sha256, pending)
      resident = pending
    }
    const slot = resident
    slot.refs++
    let entries: InstantiatedEntries | undefined
    let active = true,
      reserved = 0
    const release = () => {
      if (!active) return
      active = false
      signal.removeEventListener('abort', release)
      this.nodeCount -= reserved
      entries?.dispose()
      if (--slot.refs === 0) {
        this.slots.delete(e.sha256)
        slot.controller.abort()
        this.used -= slot.bytes
        slot.loaded?.container.dispose()
      }
    }
    signal.addEventListener('abort', release, { once: true })
    try {
      const { container, model } = await slot.ready
      signal.throwIfAborted()
      if (this.nodeCount + model.stats.nodes > this.nodes) throw Error('Instance node budget exceeded')
      reserved = model.stats.nodes
      this.nodeCount += reserved
      entries = container.instantiateModelsToScene((name) => name, false)
      const root = entries.rootNodes[0]
      if (entries.rootNodes.length !== 1 || !(root instanceof TransformNode))
        throw Error('Expected a single model root')
      const nodes = [root, ...root.getDescendants()]
      for (const node of nodes) node.metadata = { stableId, asset: e.id }
      const sockets = new Map<string, TransformNode>()
      for (const pose of model.poses) {
        const matches = nodes.filter((n) => n.name === pose.node)
        if (matches.length !== 1 || !(matches[0] instanceof TransformNode))
          throw Error('Missing socket ' + pose.node)
        sockets.set(pose.node, matches[0])
        matches[0].metadata.subElement = pose.node
      }
      return { requested, asset: e.id, model, root, entries, sockets, failures, release }
    } catch (error) {
      release()
      throw error
    }
  }

  async acquire(asset: string, stableId: string, signal?: AbortSignal) {
    if (!stableId) throw Error('Expected a stable entity ID')
    const life = this.lifetime.signal
    const active = signal ? AbortSignal.any([signal, life]) : life
    const failures: string[] = []
    let e = this.index.get(asset)
    if (!e) throw Error('Asset outside authorized manifest ' + asset)
    while (e) {
      try {
        return await this.instantiate(asset, e, stableId, failures, active)
      } catch (error) {
        active.throwIfAborted()
        failures.push(e.id + ' ' + String(error))
        e = this.index.get(e.requires[0])
      }
    }
    throw Error('No usable asset ' + failures.join(', '))
  }
  dispose() {
    this.lifetime.abort()
  }
}
