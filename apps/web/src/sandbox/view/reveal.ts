import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { reserveSurfaces } from '../../gpu/surfaces.ts'
import { substancesReady } from '../light/substance'
import { drawsCopies, readyAsCopies } from './rehearse'
import { advance, wait, type Slices } from './slices'

/** Milliseconds of main-thread work after a frame. A slow draw must never
 * entitle the builder to a longer turn. The last indivisible piece can overrun. */
const simultaneous = 3,
  assembling = 32,
  visible = 8,
  loading = 16,
  firstPicture = 2

/** One part of the scenery. Parts are built and shown in order. While one
 * waits for its shaders or tries itself out, later ones can be built. */
export type Part = {
  /** Must also ask for an earlier part to be on screen if building needs that. */
  when?: () => boolean
  work: () => Slices<void>
  /** May advance an already-started, hidden build in idle time between
   * frames. Trials and visibility changes always stay at the frame boundary. */
  idle?: boolean
  /** Queried once the ground is in place, to include tiles arriving during
   * construction. By default use meshes made while building this group. */
  meshes?: () => readonly AbstractMesh[]
  /** Tries one piece in each frame, when all of the part can be drawn. */
  trial?: () => Slices<void>
  /** Without this, the part appears with a later one. */
  show?: () => void
}

/** What is still built out of sight doesn't count, unlike in scene.isReady.
 * Ask every visible mesh so shader compilations can proceed in parallel. */
export function drawable(scene: Scene) {
  let all = !scene.getWaitingItemsCount()
  for (const mesh of scene.meshes)
    if (mesh.isEnabled() && mesh.isVisible && mesh.subMeshes?.length && !mesh.isReady(true)) all = false
  return all
}

const variant = (mesh: AbstractMesh) => mesh.material?.uniqueId + ' ' + drawsCopies(mesh)
function ready(mesh: AbstractMesh) {
  if (mesh.isDisposed() || !mesh.subMeshes?.length) return true
  // A builder and its first sweep can share a turn. Babylon's new-mesh
  // observer has not necessarily attached askForCopies yet.
  return !mesh.hasThinInstances && drawsCopies(mesh)
    ? readyAsCopies(mesh as Mesh, true) : mesh.isReady(true)
}

/** Start every shader, then poll only those still compiling. A successful
 * sweep must cover the entire finished part, never an in-progress build. */
function* check(scene: Scene, snapshot: () => readonly AbstractMesh[], shaders: Set<string>, trial: boolean): Slices<void> {
  const preflight = scene.getEngine().getRenderingCanvas()?.dataset.launch === 'preparing'
  const meshes = snapshot()
  // Walking a large settlement subtree counts against this same turn.
  yield
  let pending = meshes
  for (;;) {
    const missing: AbstractMesh[] = []
    for (let i = 0; i < pending.length; i++) {
      if (i) yield
      const mesh = pending[i]
      // Bound new shader compilations across preparation and final validation.
      // Poll only unfinished meshes. Starts for the same instancing variant share a slot.
      while (shaders.size >= (preflight ? 16 : simultaneous)) yield wait
      if (ready(mesh)) {
        if (preflight && trial) reserveSurfaces(scene, mesh)
        continue
      }
      shaders.add(variant(mesh))
      // A terminal compile error must reach the caller rather than strand the
      // loading screen or force a partial reveal on an arbitrary timeout.
      for (const sub of mesh.subMeshes) {
        const effect = sub.effect ?? mesh.material?.getEffect()
        if (effect?.allFallbacksProcessed() && effect.getCompilationError())
          throw Error(mesh.name + ': ' + effect.getCompilationError())
      }
      missing.push(mesh)
    }
    if (missing.length) {
      pending = missing
      yield wait
    } else {
      if (pending === meshes && substancesReady(scene)) {
        // Leave the handoff for the next frame if the last probe overran.
        yield
        return
      }
      while (!substancesReady(scene)) yield wait
      pending = meshes
      yield
    }
  }
}

type Stage = { part: Part; snapshot?: () => readonly AbstractMesh[] }

/** Keep drawing the live view, including its stand-ins, until the complete
 * replacement can take over between frames. No readback or frozen overlay. */
export function reveal(
  scene: Scene,
  standing: () => boolean,
  veiled: () => boolean,
  parts: Part[],
  fail: (e: unknown) => void,
) {
  const engine = scene.getEngine(),
    canvas = engine.getRenderingCanvas()
  const shaders = new Set<string>()
  const prepared = new Map<NonNullable<AbstractMesh['material']>, number>()
  const coming: Stage[] = parts.map((part) => ({ part }))
  let stopped = false,
    tried = false,
    start: number | undefined,
    warm = scene.meshes.length
  let work: Slices<void> | undefined,
    checking: Slices<void> | undefined,
    trying: Slices<void> | undefined

  let idle: number | undefined
  let timer: ReturnType<typeof setTimeout> | undefined
  let lastFrame = 0, spareUntil = 0, left = 0
  let waiting = false
  const pause = () => { waiting = true }
  function cancelIdle() {
    if (idle !== undefined) cancelIdleCallback(idle)
    if (timer !== undefined) clearTimeout(timer)
    idle = timer = undefined
    left = 0
  }
  function reset() {
    cancelIdle()
    trying?.return()
    trying = checking = undefined
    tried = false
  }
  function stop() {
    if (stopped) return
    stopped = true
    scene.onAfterRenderObservable.remove(after)
    scene.onDisposeObservable.remove(dispose)
    engine.onContextLostObservable.remove(lost)
    try {
      reset()
    } finally {
      work?.return()
      coming.length = 0
    }
  }

  /** A trial holds temporary visibility changes for exactly one rendered
   * frame. Restore them first, even if there is no building time left. */
  function present(seen: boolean, until: number) {
    const head = coming[0]
    if (!head?.snapshot) return
    if (trying) {
      if (!trying.next().done) return
      trying = undefined
      tried = true
    }
    const left = until - performance.now()
    if (left <= 0) return
    checking ??= check(scene, head.snapshot, shaders, !!head.part.trial)
    if (!advance(checking, left) || stopped) return
    checking = undefined
    if (seen && !tried && head.part.trial) {
      trying = head.part.trial()
      if (!trying.next().done) return
      trying = undefined
    }
    head.part.show!()
    coming.shift()
    tried = false
  }

  /** Start shaders on newly appended meshes while their builders are still
   * working. Removals can reorder this list, so these hints never decide when
   * to show anything. Only the finished snapshot above gets that vote. */
  function prepare(until: number) {
    prepared.clear()
    warm = Math.min(warm, scene.meshes.length)
    const limit = canvas?.dataset.launch === 'preparing' ? 16 : simultaneous
    while (warm < scene.meshes.length && shaders.size < limit && performance.now() < until) {
      const mesh = scene.meshes[warm++]
      if (!mesh.material || !mesh.subMeshes?.length || mesh.isDisposed()) continue
      // A row of buildings often shares one material. Start its shader on
      // one representative this frame. The final check still asks every mesh.
      const flags = prepared.get(mesh.material) ?? 0
      const kind = drawsCopies(mesh) ? 2 : 1
      if (flags & kind) continue
      prepared.set(mesh.material, flags | kind)
      if (!ready(mesh)) shaders.add(variant(mesh))
    }
  }

  function build(until: number, presenting: boolean, spare = false) {
    while (!stopped && performance.now() < until) {
      const next = coming.find((stage) => !stage.snapshot)
      if (!next) return
      const { part } = next
      // A callback cannot start a stage or cross the final whole marker.
      if (spare && (!work || !part.idle)) return
      // A final marker (such as "whole") must never run ahead of a reveal.
      if (!part.show && next !== coming[0]) return
      if (!work && part.when && !part.when()) return
      const since = (start ??= scene.getUniqueId())
      work ??= part.work()
      // Only an actual worker reply can end a wait before the next frame.
      if (!advance(work, until - performance.now(), pause, resume) || stopped) return
      work = undefined
      if (!part.show) {
        coming.shift()
        continue
      }
      if (part.meshes) {
        const meshes = part.meshes
        next.snapshot = () => meshes().slice()
      } else {
        // Capture before the next builder starts. No swapping scene.meshes,
        // even temporarily, and no references to future uploads.
        const meshes = scene.meshes.filter((mesh) => mesh.uniqueId > since)
        next.snapshot = () => meshes
      }
      start = undefined
      if (presenting && next === coming[0]) warm = scene.meshes.length
    }
  }

  // An idle callback may never run with a continuously submitted frame.
  // If the last presentation took more than a refresh, release the event
  // loop and use at most three short tasks. A new frame owns the queue,
  // cancels outstanding tasks and re-evaluates its own budget.
  function resume() {
    if (!waiting || stopped) return
    waiting = false
    borrow()
  }
  function borrow() {
    if (!left || !work || waiting || trying || stopped || idle !== undefined || timer !== undefined ||
        !coming.find(stage => !stage.snapshot)?.part.idle) return
    const preparing = canvas?.dataset.launch === 'preparing'
    const task = (spare: number) => {
      idle = timer = undefined
      if (spare < 1 || stopped || !work || !left || waiting || !standing()) return
      if (typeof document !== 'undefined' && document.hidden) return
      left--
      try {
        build(performance.now() + spare, false, true)
        borrow()
      } catch (e) {
        stop()
        fail(e)
      }
    }
    if (preparing) {
      // Geometry workers may reply hundreds of times while the initial
      // scene is hidden. Resume on the reply instead of making every
      // batch wait for an expensive render. Each task still yields.
      timer = setTimeout(() => task(10), 0)
    } else if (spareUntil > performance.now() + 2) {
      // Give browser input and worker messages a turn before more assembly.
      timer = setTimeout(() => task(Math.min(4, spareUntil - performance.now())), 0)
    } else if (typeof requestIdleCallback === 'function') {
      idle = requestIdleCallback(d => task(d.didTimeout ? 0 : Math.min(4, d.timeRemaining() - 2)))
    }
  }

  const lost = engine.onContextLostObservable.add(reset)
  const dispose = scene.onDisposeObservable.add(stop)
  function frame() {
    if (stopped) return
    try {
      cancelIdle()
      waiting = false
      shaders.clear()
      const stands = standing(),
        seen = !canvas || canvas.dataset.state === 'ready'
      // Let the first visible picture through before a trial or handoff.
      // There is no preview or rehearsal to show under the initial panel.
      // Keep shader checks and ordered visibility commits running there too.
      const preparing = !seen && canvas?.dataset.launch === 'preparing'
      const lifting = !seen && !preparing && stands && !veiled()
      const budget = seen ? visible : preparing ? assembling : lifting ? firstPicture : loading
      const startFrame = performance.now()
      const interval = lastFrame ? startFrame - lastFrame : 0
      lastFrame = startFrame
      if (stands && !lifting) {
        // Building gets half the turn when it can make progress. Once it
        // reaches a marker or runs out of work, give continued validation
        // the remainder. A new subtree walk still gets the shorter turn.
        const finishing = checking && !coming.find((stage) => !stage.snapshot)?.part.show
        present(seen, startFrame + (finishing ? budget : budget / 2))
      }
      else reset()
      if (!stopped && coming.length) {
        prepare(startFrame + budget / 2)
        build(startFrame + budget, stands && !lifting)
        if (preparing && stands) {
          left = 8
          borrow()
        } else if (seen && stands) {
          const spare = Math.min(15, Math.max(0, interval - 19))
          left = spare > 10 ? 3 : 2
          spareUntil = performance.now() + spare
          borrow()
        }
      }
      if (!coming.length) stop()
    } catch (e) {
      stop()
      fail(e)
    }
  }
  const after = scene.onAfterRenderObservable.add(frame)
  return Object.assign(stop, {
    prepare() {
      if (canvas?.dataset.launch === 'preparing') frame()
    },
  })
}
