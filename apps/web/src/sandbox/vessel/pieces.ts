import { Buffer, VertexBuffer } from '@babylonjs/core/Buffers/buffer'
import type { Material } from '@babylonjs/core/Materials/material'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Geometry } from '@babylonjs/core/Meshes/geometry'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { Part } from '../simulation/airframe'
import { cross, rotate } from '../simulation/frames'
import { DEBRIS, type Hardware as Condition, type Quat, type Triple } from '../simulation/schema'
import { finish } from '../view/slices'
import { pipelineOf } from '../light/pipelineRegistry.ts'
import { restless } from '../light/motion.ts'
import { looseFrames } from './reveal.ts'
import { CHUNKS, partAt, cutHull, type Cuts, type Kind, pick, sizes, type Wreck } from './cuts'
import { takeFittings } from './fittings.ts'
import { looseGas } from './looseGas.ts'
import { debrisVelocity, projectDebris, type DebrisView } from './debris.ts'
import { fall, type Ground, type Loose, loose } from './fall'

// What broke off the ship. `hardware.parts` says which parts left and which of them
// still hang together. Everything they need was cut before, so a break only picks
// triangles and lets the pieces go.

/** Chunks of destroyed parts that are drawn at once. Smaller bits are sparks and grit. */
const MOST = 24
/** What a ship that is already down shows at once, in seconds of falling. */
const SETTLED_S = 16
const kinds = Object.keys(sizes) as Kind[]

type Hardware = Pick<Condition, 'parts' | 'marks'>

export type Surroundings = Ground & {
  debris?: DebrisView
  mainOutlets?: readonly number[]
  /** Place of the ship in the metres of the ground. */
  origin_m: Triple
  velocity_m_s: Triple
  /** Angular velocity in the axes of the hull at separation. */
  omega_rad_s?: Triple
  /** The clock jumped, as when a saved flight is opened. */
  restored: boolean
  /** The flight is over and the ship lies on the ground. */
  ended: boolean
  /** The flight is over, but the ship is still in the air. */
  adrift: boolean
  /** Time since the last picture, on the clock that the pieces follow. */
  step_s: number
  /** Speed of the blow. */
  blow_m_s: number
}
export type Shed = (at: Triple, velocity: Triple, size_m: number) => void
/** A mesh of its own that belongs to a part, such as a flap. */
export type Limb = { part: number; mesh: Mesh }
type Assembly = {
  node: TransformNode
  parts: Set<number>
  diameter: number
  frame: number
  gas?: ReturnType<typeof looseGas>
}

type Piece = {
  node: TransformNode
  mesh?: Mesh
  body: Loose
  parts: ReadonlySet<number>
  chunks?: readonly number[]
  age: number
  frame: number
  fresh: boolean
}

const chance = (seed: number) => {
  const s = Math.sin(seed * 91.7 + 3.1) * 43758.5453
  return s - Math.floor(s)
}
const around = (seed: number): Triple => [
  chance(seed) - 0.5,
  chance(seed + 0.3) - 0.5,
  chance(seed + 0.7) - 0.5,
]
const plus = (a: Triple, b: Triple, k = 1): Triple => [
  a[0] + b[0] * k,
  a[1] + b[1] * k,
  a[2] + b[2] * k,
]

export function createPieces(
  scene: Scene,
  root: TransformNode,
  material: Material,
  whole: () => Mesh,
  limbs: () => Limb[],
) {
  let parts: readonly Part[] = []
  let work: ReturnType<typeof cutHull> | undefined
  let worker: Worker | undefined, deadline: ReturnType<typeof setTimeout> | undefined
  let cuts: Cuts | undefined
  let buffers: Partial<Record<Kind, Buffer>> = {}
  let sent = 0
  let key = '',
    seen = false,
    settling = false
  let main: Mesh | undefined, rest: Loose | undefined
  let pieces: Piece[] = []
  let physical = false
  const assemblies = new Map<number, Assembly>()
  let departed: readonly { away?: number }[] | undefined

  function stop() {
    clearTimeout(deadline)
    worker?.terminate()
    worker = undefined
  }
  const disposal = root.onDisposeObservable.addOnce(stop)
  function start(background = false) {
    const mesh = whole()
    const data = Object.fromEntries(
      kinds.map((k) => [k, mesh.getVerticesData(k)!]),
    ) as Record<Kind, Float32Array>
    const index = mesh.getIndices()!
    // Keep the lazy generator available if a saved flight is already damaged,
    // a break precedes the reply, or the host cannot start another thread.
    work = cutHull({ data, index }, parts)
    if (!background || typeof Worker === 'undefined' || (globalThis.navigator?.hardwareConcurrency ?? 4) < 4) return
    try {
      // Only transfer owned snapshots. The live chassis must remain available
      // to drawing, reflections and the immediate damage path.
      const copy = {} as Record<Kind, Float32Array>
      for (const kind of kinds) {
        if (!(data[kind] instanceof Float32Array)) return
        copy[kind] = data[kind].slice()
      }
      const triangles = new Uint32Array(index)
      const task = worker = new Worker(new URL('./cuts.worker.ts', import.meta.url), { type: 'module' })
      const abandon = () => { if (task === worker) stop() }
      task.onmessage = ({ data }: MessageEvent<Cuts>) => {
        if (task !== worker) return
        stop()
        cuts = data
        work = undefined
      }
      task.onmessageerror = abandon
      task.onerror = event => { event.preventDefault(); abandon() }
      // Shader compilation can delay delivery on a cold driver. A missing
      // reply never delays damage, which calls ready() synchronously.
      deadline = setTimeout(abandon, 60_000)
      task.postMessage([{ data: copy, index: triangles }, parts], [triangles.buffer,
        ...kinds.map(k => copy[k].buffer as ArrayBuffer)])
    } catch {
      stop()
    }
  }
  function ready() {
    if (!cuts) {
      stop()
      if (!work) start()
      cuts = finish(work!)
      work = undefined
    }
    while (send(cuts));
    return cuts
  }
  /** Hand one more kind of data to the graphics card. False when it has them all. */
  function send(from: Cuts) {
    if (sent === kinds.length) return false
    const k = kinds[sent]
    buffers[k] = new Buffer(scene.getEngine(), from.data[k], false, sizes[k])
    sent++
    return true
  }
  function draw(name: string, parent: TransformNode, wreck: Wreck) {
    const index = pick(ready(), wreck)
    if (!index.length) return
    const mesh = new Mesh('Kestrel • ' + name, scene)
    const engine = scene.getEngine()
    // All pieces share the corners of the hull, so each brings its own limits.
    const at = cuts!.data.position,
      low = new Vector3(Infinity, Infinity, Infinity),
      high = low.negate()
    for (const i of index) {
      low.minimizeInPlaceFromFloats(at[i * 3], at[i * 3 + 1], at[i * 3 + 2])
      high.maximizeInPlaceFromFloats(at[i * 3], at[i * 3 + 1], at[i * 3 + 2])
    }
    const geometry = new Geometry(mesh.name, scene)
    geometry.useBoundingInfoFromGeometry = true
    geometry._boundingInfo = new BoundingInfo(low, high)
    geometry.applyToMesh(mesh)
    for (const k of kinds)
      geometry.setVerticesBuffer(new VertexBuffer(engine, buffers[k]!, k, false, false, sizes[k]))
    mesh.setIndices(Uint32Array.from(index))
    mesh.material = material
    mesh.parent = parent
    return mesh
  }
  /** Some of the corners of a mesh, in the axes of the ship. */
  function points(meshes: (Mesh | undefined)[]) {
    const out: Triple[] = []
    for (const mesh of meshes) {
      const own = mesh?.geometry?.useBoundingInfoFromGeometry
      const at = own ? cuts!.data.position : mesh?.getVerticesData('position'),
        index = mesh?.getIndices()
      if (!at || !index) continue
      const skip = Math.max(1, Math.floor(index.length / 900))
      for (let i = 0; i < index.length; i += skip)
        out.push([at[index[i] * 3], at[index[i] * 3 + 1], at[index[i] * 3 + 2]])
    }
    return out
  }
  const turned = (): Quat => {
    const q = root.rotationQuaternion ?? Quaternion.Identity()
    return [q.x, q.y, q.z, q.w]
  }

  function release(
    name: string,
    wreck: Wreck,
    own: Limb[],
    seed: number,
    load: number,
    h: Hardware,
    s: Surroundings,
    shed?: Shed,
  ) {
    const node = new TransformNode('Kestrel • ' + name, scene)
    const mesh = draw(name, node, wreck)
    // Follow intact wings, flaps and large sections as rigid bodies.
    // Loose shrapnel should not claim the entire traffic motion table.
    const motion = pipelineOf(scene)?.motion
    const frame = !wreck.chunks && motion ? motion.claim() : 0
    looseFrames.set(node, frame || restless)
    if (frame) node.onDisposeObservable.addOnce(() => motion!.release(frame))
    for (const l of own) l.mesh.parent = node
    const body = loose(points([mesh, ...own.map((l) => l.mesh)]), load)
    body.at = [...s.origin_m]
    body.turn = turned()
    const away = rotate(body.turn, body.center)
    const far = Math.max(0.5, Math.hypot(...away))
    const out = away.map((v) => v / far) as Triple
    const size = Math.sqrt(Math.max(...body.gyration) * 12)
    const bend = [...wreck.parts].map((i) => h.parts?.[i]?.bend).find(Boolean)
    if (s.ended) {
      // A skidding wreck retains tangential speed, but only the
      // closing component can drive a rebound off the struck surface.
      const contact = h.marks?.find(m => wreck.parts.has(m.part))
      const speed = Math.min(60, contact?.speed_m_s ?? Math.min(s.blow_m_s, Math.abs(s.velocity_m_s[1])))
      const normal: Triple = contact ? rotate(body.turn, contact.way) : [0, 1, 0]
      const slide: Triple = [0.35 * s.velocity_m_s[0], 0, 0.35 * s.velocity_m_s[2]]
      const scatter = plus(slide, out, speed * (wreck.chunks ? .13 : .047) * chance(seed))
      body.speed = plus(scatter, normal, speed * (.04 + .09 * chance(seed + 5)))
      body.spin = around(seed).map((v) => (v * speed * .58) / (1 + .4 * size)) as Triple
    } else {
      const ahead: Triple = s.adrift ? [0, 0, 0] : s.velocity_m_s
      // A lost wing initially shares the craft's translation and spin.
      // Unloading a bent root can impart recoil, but an unbent joint
      // alone cannot fling the panel radially away from the craft.
      body.spin = s.omega_rad_s ? rotate(body.turn, s.omega_rad_s) : [0, 0, 0]
      body.speed = plus(ahead, cross(body.spin, away))
      if (bend) body.speed = plus(body.speed, rotate(body.turn, bend), 12)
      if (bend)
        body.spin = plus(
          body.spin,
          rotate(body.turn, [Math.sign(body.center[2]) * -Math.sign(bend[1]) * 1.6, 0, 0]),
        )
    }
    // The body turns about its middle, while `at` is the origin of the ship.
    pieces.push({ node, mesh, body, ...wreck, age: 0, frame, fresh: true })
    shed?.(away, body.speed, Math.min(2, 0.4 * size))
  }

  function retire(a: Assembly) {
    for (const l of limbs()) if (l.mesh.parent === a.node) {
      l.mesh.parent = root
      l.mesh.setEnabled(false)
    }
    a.gas?.dispose()
    if (a.frame) pipelineOf(scene)?.motion.release(a.frame)
    a.node.dispose()
  }

  // Reconcile by assembly, independently of worker ordering. A new
  // impact can remove one wing while an older piece is still falling.
  function follow(view: DebrisView, shed?: Shed) {
    const { rows } = view
    for (const [id, a] of assemblies) {
      const row = rows.find(p => p.id === id)
      if (row && row.parts.length === a.parts.size && row.parts.every(i => a.parts.has(i))) continue
      retire(a)
      assemblies.delete(id)
    }
    if (!rows.length) return
    const place = projectDebris(scene, view)
    const motion = pipelineOf(scene)?.motion
    for (const row of rows) {
      let a = assemblies.get(row.id)
      const fresh = !a
      if (!a) {
        const node = new TransformNode('Kestrel • debris ' + row.id, scene)
        const set = new Set(row.parts)
        draw('piece', node, { parts: set })
        if (row.parts.some(i => !parts[i].lifting)) {
          const where = partAt(parts)
          takeFittings(root,node,(x,y,z) => set.has(where(x,y,z)))
        }
        for (const l of limbs()) if (set.has(l.part)) {
          l.mesh.parent = node
          l.mesh.setEnabled(true)
        }
        let radius = .1
        for (const i of set) for (const p of parts[i].points_m)
          radius = Math.max(radius, Math.hypot(p[0]-row.center_m[0],p[1]-row.center_m[1],p[2]-row.center_m[2]))
        a = { node, parts: set, diameter: radius*2, frame: 0 }
        assemblies.set(row.id, a)
      }
      const burning = row.outlets?.some(o => o.fuel_kg>0 && o.force_n.some(Boolean))
      const visible = place(a.node, row, burning ? Math.max(a.diameter, 64) : a.diameter)
      if (burning && visible) {
        a.gas ??= looseGas(scene,a.node)
        a.gas.update(view,row.outlets!)
      } else if (a.gas) {
        a.gas.dispose()
        a.gas = undefined
      }
      if (!visible) {
        if (a.frame) motion?.release(a.frame)
        a.frame = 0
        continue
      }
      if (!a.frame) {
        a.frame = motion?.claim() ?? 0
        looseFrames.set(a.node, a.frame || restless)
      }
      if (a.frame) motion?.move(a.frame, a.node.computeWorldMatrix(true))
      if (fresh && shed && !row.resting) {
        const at = view.horizon.project(plus(row.at_m,view.reference,-1))
        shed(at, debrisVelocity(view,row), Math.min(2,.4*a.diameter))
      }
    }
  }
  function assembly(part: number) {
    for (const a of assemblies.values()) if (a.parts.has(part) && a.node.isEnabled()) return a.node
  }

  function forget() {
    for (const a of assemblies.values()) retire(a)
    assemblies.clear()
    physical = false
    for (const l of limbs()) l.mesh.parent = root
    for (const p of pieces) {
      p.mesh?.dispose()
      p.node.dispose()
    }
    pieces = []
    departed = undefined
    main?.dispose()
    main = rest = undefined
    whole().isVisible = true
  }

  function part(h: Hardware, before: string, s: Surroundings, shed?: Shed) {
    const levels = h.parts!
    const old = before ? before.split(',').map(Number) : levels.map(() => 0)
    const held = new Set(levels.flatMap((l, i) => (l.away ? [] : [i])))
    main?.dispose()
    main = draw('what is left', root, { parts: held })
    whole().isVisible = false
    if (s.debris) return
    const fresh = levels.flatMap((l, i) => (l.away && !old[i] ? [i] : []))
    // Pieces that left earlier in a restored flight are far behind.
    if (!seen && !s.ended) return
    const own = limbs()
    for (const n of new Set(fresh.map((i) => levels[i].away!))) {
      const group = fresh.filter((i) => levels[i].away === n)
      if (n !== DEBRIS) {
        const set = new Set(group)
        release(
          'piece',
          { parts: set },
          own.filter((l) => set.has(l.part)),
          n * 17 + group[0],
          260,
          h,
          s,
          shed,
        )
        continue
      }
      const each = Math.max(1, Math.min(CHUNKS, Math.floor((MOST - pieces.length) / group.length)))
      for (const i of group) {
        const limb = own.filter((l) => l.part === i)
        if (parts[i].hinge) {
          release('flap', { parts: new Set([i]), chunks: [] }, limb, i, 70, h, s, shed)
          continue
        }
        for (let c = 0; c < each; c++) {
          const chunks = Array.from({ length: CHUNKS }, (_, k) => k).filter((k) => k % each === c)
          if (!chunks.some((k) => cuts!.skin[i][k].length)) continue
          release('chunk', { parts: new Set([i]), chunks }, c ? [] : limb, i * 7 + c, 90, h, s, shed)
        }
      }
    }
  }

  return {
    /** The hull was drawn anew. */
    place(list: readonly Part[]) {
      stop()
      forget()
      parts = list
      cuts = work = undefined
      for (const b of Object.values(buffers)) b.dispose()
      buffers = {}
      sent = 0
      key = ''
    },
    /** Cut the hull while nothing happens, for a small share of each frame. */
    prepare(frame_s: number, hardware?: Hardware) {
      if (cuts) return void send(cuts)
      if (worker) return
      // A restored break needs the pieces in this very update.
      if (!work) return start(!hardware?.parts?.some(part => part.away))
      const until = performance.now() + Math.min(60, Math.max(3, 150 * frame_s))
      while (!cuts && performance.now() < until) {
        const step = work.next()
        if (step.done) cuts = step.value
      }
      if (cuts) work = undefined
    },
    get cuts() {
      return cuts
    },
    get pieces(): readonly Piece[] {
      return pieces
    },
    get main() {
      return main
    },
    /** Node that carries a chunk of a part that broke off, if it is drawn. */
    nodeOf: (i: number, chunk: number) =>
      physical ? assembly(i) : pieces.find((p) => p.parts.has(i) && (!p.chunks || p.chunks.includes(chunk)))?.node,
    /** Node that carries a part now. */
    carrier: (i: number) => !departed?.[i]?.away ? root : physical ? assembly(i) : pieces.find(p => p.parts.has(i))?.node,
    /** Returns true when the ship broke or was made whole. */
    update(h: Hardware | undefined, s: Surroundings | undefined, shed?: Shed) {
      if (s?.restored) seen = false
      const gone = h?.parts?.some((p) => p.away)
      const now = gone ? h!.parts!.map((p) => p.away ?? 0).join() : ''
      let changed = false
      const switchMode = !!now && physical !== !!s?.debris
      if ((now !== key || switchMode || (now && s?.restored)) && (s || !now)) {
        const more =
          !switchMode && !s?.restored && key.split(',').every((v, i) => !Number(v) || v === now.split(',')[i])
        if (!now || !more) forget()
        if (now) {
          part(h!, more ? key : '', s!, seen ? shed : undefined)
          physical = !!s!.debris
          settling = !physical && !seen && s!.ended
        }
        // What left and has no piece any more would show inside the ship.
        for (const l of limbs()) l.mesh.setEnabled(l.mesh.parent !== root || !h?.parts?.[l.part].away)
        departed = h?.parts
        key = now
        changed = true
      }
      if (s?.debris && now) follow(s.debris, seen && changed ? shed : undefined)
      seen = !!h
      if (!s || !now || physical) return changed
      const dt = s.step_s
      const air: Ground = s.adrift
        ? // Ship and pieces fall together, and the thicker air holds the lighter ones back.
          {
            ...s,
            gravity_m_s2: 0,
            wind_m_s: s.velocity_m_s.map((v) => -0.3 * v) as Triple,
            heightAt: () => NaN,
          }
        : s
      const [x, y, z] = s.origin_m
      if (s.ended && !rest && main) {
        rest = loose(
          points([
            main,
            ...limbs()
              .filter((l) => l.mesh.parent === root)
              .map((l) => l.mesh),
          ]),
          900,
        )
        rest.at = [x, y, z]
        rest.turn = turned()
        rest.speed = [0.1 * s.velocity_m_s[0], 0, 0.1 * s.velocity_m_s[2]]
      }
      if (!s.ended) rest = undefined
      // Without the ground there is nothing to fall on yet.
      if (!s.ended || Number.isFinite(s.heightAt(x, z))) {
        for (let t = settling ? SETTLED_S : 0; t > 0; t -= 1 / 60) {
          for (const p of pieces) fall(p.body, 1 / 60, air)
          if (rest) fall(rest, 1 / 60, air)
        }
        settling = false
        // Newly released bodies start at this frame's solved position.
        // Advancing them immediately would teleport them a full flight
        // step ahead, especially visible on a fast wing strike.
        for (const p of pieces) if (!p.fresh) fall(p.body, dt, air)
        if (rest) fall(rest, dt, air)
      }
      pieces = pieces.filter((p) => {
        if (!p.fresh) p.age += dt
        p.fresh = false
        p.node.position.set(p.body.at[0] - x, p.body.at[1] - y, p.body.at[2] - z)
        p.node.rotationQuaternion ??= Quaternion.Identity()
        p.node.rotationQuaternion.set(...p.body.turn)
        const lost = !s.ended && (p.age > 90 || p.node.position.length() > 6000)
        if (lost) {
          for (const l of limbs()) {
            if (l.mesh.parent !== p.node) continue
            l.mesh.parent = root
            l.mesh.setEnabled(false)
          }
          p.mesh?.dispose()
          p.node.dispose()
        }
        if (!lost && p.frame) pipelineOf(scene)?.motion.move(p.frame, p.node.computeWorldMatrix(true))
        return !lost
      })
      if (rest) {
        root.position.set(rest.at[0] - x, rest.at[1] - y, rest.at[2] - z)
        root.rotationQuaternion = new Quaternion(...rest.turn)
      }
      return changed
    },
    dispose() {
      disposal.remove()
      stop()
      forget()
      cuts = work = undefined
      for (const b of Object.values(buffers)) b.dispose()
      buffers = {}
    },
  }
}
