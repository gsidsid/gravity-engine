import { wholeDeck } from './weathering'
import {Fronts} from './fenestration'
import { Frustum } from '@babylonjs/core/Maths/math.frustum'
import { coarsen, gather, lump } from '../light/coarse'
import type { Plane } from '@babylonjs/core/Maths/math.plane'
import { finish, patient } from '../view/slices'
import { fixedAlternatives } from '../visibility/facing'
import { writeDrive, powered } from '../motorpool/traction'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { earthContact, type Imprint } from './contact'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { type V, add, mul, sub, along } from '../vessel/geometry'
import { webOf } from '../light/web'
import { pipelineOf } from '../light/pipeline'
import { Works, portPaint, coat, tile, carbon, steel, aluminium, safety, blue } from './kit'
import { districts, type Footprint } from './layout'

export type Motion = (seconds: number) => Pose
export type Pose = [
  x: number,
  y: number,
  z: number,
  turn?: number,
  sx?: number,
  sy?: number,
  sz?: number,
  // Road slope in the vehicle frame, metres up per horizontal metre.
  crossfall?: number,
  grade?: number,
]
type Part = (g: Works) => void
type Order = { create: Part; poses: Pose[] }
export const terraces = [...districts.westTerraces, ...districts.eastTerraces]
export const dawn = 0xffae5b,
  running = 0xffe1ac,
  marker = 0xff4022,
  arc = 0x8bd6ed
export const zinc = 0x89857a,
  armour = 0x6d6c62,
  deck = 0x686762,
  shale = 0x494a48

export function elevation(x: number, z: number) {
  return terraces.reduce(
    (max, [a, b, u, v, h]) => (Math.abs(a - x) < u && Math.abs(b - z) < v ? Math.max(max, h - 5) : max),
    0,
  )
}

export function place([x, z, rx, rz, h]: Footprint, u: number, v: number, y: number, turn = 0): Pose {
  const base = elevation(x, z)
  return [x, base, z, turn, rx / u, (h - base) / y, rz / v]
}

/** Write the matrix of a pose at `k`. */
function pitch(pose: Pose, buffer: Float32Array, k: number) {
  const [x, y, z, turn = 0, sx = 1, sy = 1, sz = 1] = pose
  const a = (turn * Math.PI) / 2,
    c = Math.cos(a),
    s = Math.sin(a)
  // Forward follows the road tangent. Up is normal to the
  // measured contact plane. Their cross product gives an
  // orthonormal axle direction on a banked hillside.
  const fall = pose[7] ?? 0,
    grade = pose[8] ?? 0
  const right = fall || grade
  const upScale = right ? 1 / Math.sqrt(1 + fall * fall + grade * grade) : 1
  const forward = grade ? 1 / Math.sqrt(1 + grade * grade) : 1
  const ux = -(c * fall + s * grade) * upScale
  const uz = (s * fall - c * grade) * upScale
  buffer[k] = (upScale * c - uz * grade) * forward * sx
  buffer[k + 1] = (uz * s - ux * c) * forward * sx
  buffer[k + 2] = (ux * grade - upScale * s) * forward * sx
  buffer[k + 4] = ux * sy
  buffer[k + 5] = upScale * sy
  buffer[k + 6] = uz * sy
  buffer[k + 8] = s * forward * sz
  buffer[k + 9] = grade * forward * sz
  buffer[k + 10] = c * forward * sz
  buffer[k + 12] = x
  buffer[k + 13] = y
  buffer[k + 14] = z
  buffer[k + 15] = 1
}
/** Matrices of several poses. */
export function stand(poses: Pose[]) {
  const buffer = new Float32Array(16 * poses.length)
  poses.forEach((pose, i) => pitch(pose, buffer, 16 * i))
  return buffer
}

/** Parts whose light is baked ahead of the one that is built. */
const lookahead = 6

// The yard repacks every frame, even when a parked vehicle or a static fitting
// stays in the same draw. Compare exact words per GPU allocation so context
// recovery and a newly built close variant always get their first upload.
const submitted = new WeakMap<object, { source: Uint32Array; last: Uint32Array; valid: number }>()
function updateStream(mesh: Mesh, kind: string, data: Float32Array) {
  const matrix = kind === 'matrix'
  const gpu = mesh.getVertexBuffer(matrix ? 'world0' : kind)?.getBuffer()
  if (!gpu) return mesh.thinInstanceBufferUpdated(kind)
  let saved = submitted.get(gpu)
  if (!saved || saved.source.buffer !== data.buffer ||
      saved.source.byteOffset !== data.byteOffset || saved.source.length !== data.length) {
    const source = new Uint32Array(data.buffer, data.byteOffset, data.length)
    saved = { source, last: new Uint32Array(data.length), valid: 0 }
    submitted.set(gpu, saved)
  }
  // Babylon uploads the live prefix of matrices, but the whole motor attribute.
  const n = matrix && mesh.thinInstanceCount ? mesh.thinInstanceCount * 16 : data.length
  const { source, last } = saved
  if (n <= saved.valid) {
    let i = 0
    while (i < n && source[i] === last[i]) i++
    if (i === n) return
  }
  mesh.thinInstanceBufferUpdated(kind)
  if (n === source.length) last.set(source)
  else for (let i = 0; i < n; i++) last[i] = source[i]
  saved.valid = Math.max(n, saved.valid)
}

function updatePlacements(mesh: Mesh, matrix: Float32Array, phase?: Float32Array, demand?: Float32Array) {
  updateStream(mesh, 'matrix', matrix)
  if (phase) updateStream(mesh, 'motorPhase', phase)
  if (demand) updateStream(mesh, 'motorDemand', demand)
}

// The coarse collision volumes and all structure positions are in metres.
// Geometry is shared per manufactured part, not per district. This also
// keeps shadow draws bounded as more floors and launch arms are fitted.
export class Yard {
  readonly imprints: Imprint[] = []
  readonly liftedImprints: { marks: Imprint[], height: () => number }[] = []
  private readonly orders = new Map<string, Order>()
  private readonly paths = new Map<string, Motion[]>()
  private readonly levels = new Map<string, { create: Part; radius: number }>()
  private detailRoot?: TransformNode
  private planes?: Plane[]
  private culling = false
  private unitScale = 1
  /** Pixels per metre at one metre, and whether small things may be left out. */
  private focal = 0
  // Retain recently seen large close-ups only. A player flying around an
  // entire port should not pin every high-resolution tractor in the fleet.
  // Visible models always win, even when a dense yard needs more than eight.
  private readonly resident = new Map<Mesh, () => void>()
  private readonly timers: ((seconds: number) => void)[] = []
  // Absolute-time tracks make machinery reversible through replay seeks.
  // Only these prototypes need a writeable transform buffer or moving optics.
  readonly movingLights = new Works()
  readonly lights: Works
  constructor(lights: Works) {
    this.lights = lights
  }
  /** Supply a more detailed prototype for individual nearby instances.
   * The original lamps remain authoritative so the lighting does not pop. */
  detail(name: string, create: Part, radius = 150) {
    if (!this.orders.has(name) || radius <= 0 || !Number.isFinite(radius))
      throw new Error('Invalid yard detail range ' + name)
    this.levels.set(name, { create, radius })
  }
  motion(name: string, create: Part, ...tracks: Motion[]) {
    // Multiple branches of a timetable may share the same prototype.
    // Its track index must remain aligned with each appended placement.
    const existing = this.paths.get(name)
    if (existing) existing.push(...tracks)
    else this.paths.set(name, tracks)
    this.order(name, create, ...tracks.map((f) => f(0)))
  }
  // Single-pilot views may trim far instances outside the active lens.
  // Inspection, recording and simultaneous views retain the full draw list.
  update(seconds: number, singleObserver = false) {
    const root = this.detailRoot
    const world = root?.computeWorldMatrix(true).m
    const scene = root?.getScene(),
      camera = scene?.activeCamera
    // All poses and optics still advance in absolute time. Only the
    // draw buffers of small dynamic instances depend on the viewing
    // frustum, with a guard for the close shadow map and reflection cube.
    this.culling = false
    if (
      singleObserver &&
      world &&
      camera &&
      scene &&
      !camera.cameraRigMode &&
      !scene.activeCameras?.length
    ) {
      camera.getViewMatrix()
      camera.getProjectionMatrix()
      const clip = camera.getTransformationMatrix()
      const halfZ = scene.getEngine().isNDCHalfZRange
      if (!this.planes) this.planes = Frustum.GetPlanes(clip, halfZ)
      else Frustum.GetPlanesToRef(clip, this.planes, halfZ)
      this.unitScale = Math.max(
        Math.hypot(world[0], world[1], world[2]),
        Math.hypot(world[4], world[5], world[6]),
        Math.hypot(world[8], world[9], world[10]),
      )
      this.culling = true
      this.focal = pipelineOf(scene)
        ? camera.getProjectionMatrix().m[5] * scene.getEngine().getRenderHeight() * 0.5
        : 0
    }
    for (const refresh of this.timers) refresh(seconds)
    if (this.resident.size > 8) {
      for (const [model, release] of this.resident) {
        if (model.isVisible) continue
        release()
        this.resident.delete(model)
        if (this.resident.size <= 8) break
      }
    }
  }
  order(name: string, create: Part, ...poses: Pose[]) {
    let batch = this.orders.get(name)
    if (!batch) {
      batch = { create, poses: [] }
      this.orders.set(name, batch)
    }
    batch.poses.push(...poses)
  }
  *parts() {
    for (const [name, { create, poses }] of this.orders) {
      if (!poses.length) continue
      const g = new Works()
      create(g)
      yield { name, g, poses, tracks: this.paths.get(name), detail: this.levels.get(name) }
    }
  }
  build(...input: Parameters<Yard['raise']>) {
    finish(this.raise(...input))
  }
  /** The same, with a pause between parts. */
  *raise(
    root: TransformNode,
    materials: { material: StandardMaterial; apron: StandardMaterial; street: StandardMaterial },
  ) {
    if (this.levels.size || this.paths.size || pipelineOf(root.getScene())) this.detailRoot = root
    const facade=new Fronts()
    facade.collect(this.lights.faces)
    const source = this.parts(),
      line = []
    for (let more = true; ; ) {
      // The next few parts bake on other threads while this one is built.
      while (more && line.length <= (patient() ? lookahead : 0)) {
        const { value, done } = source.next()
        if (done) more = false
        else {
          if (patient()) value.g.bake()
          line.push(value)
          yield
        }
      }
      const part = line.shift()
      if (!part) break
      const { name, g, poses, tracks, detail } = part
      const pavement = name === 'Lower apron' || name === 'Deck plates'
      const road =
        name === 'District streets' || name === 'Quay • stands' || name.startsWith('Surface • service lanes')
      const surface = pavement ? materials.apron : road ? materials.street : materials.material
      yield
      const mesh = yield* g.build(surface, root, name, pavement || road)
      // The source bound is still local here, before the first array of
      // transforms expands it to cover every placement across the site.
      const sphere = mesh.getBoundingInfo().boundingSphere
      const modelRange = sphere.center.length() + sphere.radius + 1
      const girth = sphere.radius
      const buffer = new Float32Array(poses.length * 16)
      const drive = tracks?.some(powered) ? new Float32Array(poses.length * 4) : undefined
      const demand = drive ? new Float32Array(drive.length) : undefined
      const target = tracks ? this.movingLights : this.lights
      const first = target.lamps.length
      const arrange = (seconds: number, initial: boolean) => {
        let k = 0,
          index = first
        for (let i = 0; i < poses.length; i++) {
          const pose = tracks ? tracks[i](seconds) : poses[i]
          if (drive && tracks) writeDrive(tracks[i], seconds, pose, drive, i * 4, demand)
          const [x, y, z, turn = 0, sx = 1, sy = 1, sz = 1] = pose
          const a = (turn * Math.PI) / 2,
            c = Math.cos(a),
            s = Math.sin(a)
          const right = pose[7] || pose[8]
          pitch(pose, buffer, k)
          k += 16
          for (const {
            at: [u, h, v],
            color,
            size,
            mode,
          } of g.lamps) {
            if (initial) target.lamp([0, 0, 0], color, size, mode)
            const p = target.lamps[index++].at
            if (!right) {
              p[0] = x + c * u * sx + s * v * sz
              p[1] = y + h * sy
              p[2] = z - s * u * sx + c * v * sz
              continue
            }
            p[0] = x + buffer[k - 16] * u + buffer[k - 12] * h + buffer[k - 8] * v
            p[1] = y + buffer[k - 15] * u + buffer[k - 11] * h + buffer[k - 7] * v
            p[2] = z + buffer[k - 14] * u + buffer[k - 10] * h + buffer[k - 6] * v
          }
        }
      }
      arrange(0, true)
      if(!tracks&&!pavement&&!road)facade.collect(g.faces,buffer)
      // Rays need every placement, including those the lens crops below.
      const web = webOf(root.getScene())
      let everywhere: Float32Array | undefined
      if (web && tracks) {
        everywhere = buffer.slice()
        const n = poses.length
        mesh.onDisposeObservable.addOnce(web.follow(mesh, everywhere, () => n, portPaint(mesh)))
      } else if (web) {
        const solid =
          name === 'Lower apron'
            ? Float32Array.from(
                poses.flatMap(([x, , z, , sx = 1, , sz = 1], i) =>
                  wholeDeck(x, z, sx * 50, sz * 50) ? [...buffer.subarray(i * 16, i * 16 + 16)] : [],
                ),
              )
            : buffer
        web.fix(mesh, solid, portPaint(mesh))
      }
      mesh.thinInstanceSetBuffer('matrix', buffer, 16, !tracks && !detail && !(web && poses.length > 3))
      if (drive) mesh.thinInstanceSetBuffer('motorPhase', drive, 4, false)
      if (demand) mesh.thinInstanceSetBuffer('motorDemand', demand, 4, false)
      const crowd = !!web && poses.length > 3
      if (tracks || detail || crowd) {
        // Dynamic bounds cannot be inferred from the first frame alone.
        mesh.alwaysSelectAsActiveMesh = true
        // A static building with finer fittings still casts a permanent
        // skyline. Retain its immutable poses for the sun pass, before
        // view culling and close/long-range instance selection.
        mesh.metadata = { gravityMobile:true, movingRoof: name.endsWith(' • nested shutters') }
        if (!tracks && modelRange>19 && !road && !pavement) {
          // Geometry owns the thin-instance attributes too. A separate
          // shadow-only draw prevents tall off-screen towers disappearing
          // from the sun pass when a player turns their head.
          const outline = mesh.clone(name+' • outline • launch facilities',root,true)
          outline.makeGeometryUnique()
          outline.layerMask=0
          outline.metadata={shadowOnly:true,skipRadiance:true}
          outline.thinInstanceSetBuffer('matrix',buffer.slice(),16,true)
        }
        const scene = root.getScene()
        const fixed = tracks ? undefined : buffer.slice()
        if (fixed) fixedAlternatives.set(mesh, fixed)
        const close = detail ? new Float32Array(buffer.length) : undefined
        const closeDrive = drive && detail ? new Float32Array(drive.length) : undefined
        const closeDemand = demand && detail ? new Float32Array(demand.length) : undefined
        // Seen from afar a tractor covers a few pixels, so a few hundred
        // triangles stand in for its several thousand, and then a few dozen.
        const steps = crowd ? yield* ladder(mesh, girth, buffer.length, !!drive) : []
        let hero: typeof mesh | undefined
        let active = false, compiled = false
        const release = () => {
          hero?.dispose(false, false)
          hero = undefined
          compiled = false
          active = false
        }
        this.timers.push((seconds) => {
          if (fixed) buffer.set(fixed)
          else {
            arrange(seconds, false)
            everywhere?.set(buffer)
          }
          if (scene.activeCamera) {
            const p = scene.activeCamera.globalPosition
            const world = root.getWorldMatrix().m
            let near = 0,
              far = 0
            for (const step of steps) step.used = 0
            const crop = this.culling ? this.planes : undefined
            instances: for (let i = 0; i < buffer.length; i += 16) {
              const x = buffer[i + 12],
                y = buffer[i + 13],
                z = buffer[i + 14]
              const dx = world[0] * x + world[4] * y + world[8] * z + world[12] - p.x
              const dy = world[1] * x + world[5] * y + world[9] * z + world[13] - p.y
              const dz = world[2] * x + world[6] * y + world[10] * z + world[14] - p.z
              const distance2 = dx * dx + dy * dy + dz * dz
              if (detail && close && distance2 < detail.radius ** 2) {
                if (drive && closeDrive && demand && closeDemand)
                  for (let j = 0; j < 4; j++) {
                    closeDrive[near / 4 + j] = drive[i / 4 + j]
                    closeDemand[near / 4 + j] = demand[i / 4 + j]
                  }
                for (let k = i; k < i + 16; k++) close[near++] = buffer[k]
              } else {
                if (crop && distance2 > 160 ** 2) {
                  const xx = dx + p.x,
                    yy = dy + p.y,
                    zz = dz + p.z
                  const stretch =
                    this.unitScale *
                    Math.sqrt(
                      Math.max(
                        buffer[i] ** 2 + buffer[i + 1] ** 2 + buffer[i + 2] ** 2,
                        buffer[i + 4] ** 2 + buffer[i + 5] ** 2 + buffer[i + 6] ** 2,
                        buffer[i + 8] ** 2 + buffer[i + 9] ** 2 + buffer[i + 10] ** 2,
                      ),
                    )
                  const radius = modelRange * stretch
                  // Nearby objects can reflect in the hull even when
                  // the observer is following a vehicle elsewhere.
                  const keep = Math.max(160, 24 * radius)
                  if (xx * xx + yy * yy + zz * zz > keep * keep) {
                    for (const plane of crop) {
                      const n = plane.normal
                      if (n.x * xx + n.y * yy + n.z * zz + plane.d < -radius - 8) continue instances
                    }
                  }
                  if (this.focal) {
                    const lens = this.focal / Math.sqrt(distance2)
                    if (radius * lens < 0.8) continue instances
                    const pixels = girth * stretch * lens
                    const step = steps.find((s) => pixels < s.below)
                    if (step) {
                      const at = step.used
                      if (drive && demand && step.phase && step.demand)
                        for (let j = 0; j < 4; j++) {
                          step.phase[at / 4 + j] = drive[i / 4 + j]
                          step.demand[at / 4 + j] = demand[i / 4 + j]
                        }
                      for (let k = 0; k < 16; k++) step.matrix[at + k] = buffer[i + k]
                      step.used += 16
                      continue instances
                    }
                  }
                }
                if (drive && demand)
                  for (let j = 0; j < 4; j++) {
                    drive[far / 4 + j] = drive[i / 4 + j]
                    demand[far / 4 + j] = demand[i / 4 + j]
                  }
                for (let k = i; k < i + 16; k++) buffer[far++] = buffer[k]
              }
            }
            mesh.isVisible = far > 0
            mesh.thinInstanceCount = far / 16
            for (const { mesh: simple, used, matrix, phase, demand } of steps) {
              simple.isVisible = used > 0
              simple.thinInstanceCount = used / 16
              if (used) updatePlacements(simple, matrix, phase, demand)
            }
            if (near && !hero && detail && close) {
              const high = new Works()
              detail.create(high)
              hero = high.upload(surface, root, name + ' • close', pavement || road)
              hero.metadata = { gravityMobile:true, movingRoof:mesh.metadata.movingRoof }
              hero.alwaysSelectAsActiveMesh = true
              hero.thinInstanceSetBuffer('matrix', close, 16, false)
              if (fixed) fixedAlternatives.set(hero, fixed)
              if (closeDrive) hero.thinInstanceSetBuffer('motorPhase', closeDrive, 4, false)
              if (closeDemand) hero.thinInstanceSetBuffer('motorDemand', closeDemand, 4, false)
            }
            if (hero) {
              // A newly visited part can require a shader permutation the
              // driver hasn't linked yet. Until it can actually draw, keep
              // the full set on the ordinary prototype. This also works if
              // several active vehicles exit the close radius mid-compile.
              if (!compiled && near) {
                compiled = !surface || surface.isReadyForSubMesh(hero, hero.subMeshes[0], true)
                if (!compiled) {
                  buffer.set(close!.subarray(0,near),far)
                  if (drive && closeDrive) drive.set(closeDrive.subarray(0,near/4),far/4)
                  if (demand && closeDemand) demand.set(closeDemand.subarray(0,near/4),far/4)
                  mesh.thinInstanceCount = (far+near)/16
                  mesh.isVisible = true
                  near = 0
                }
              }
              if (near && !active && hero.getTotalVertices() > 18600) {
                this.resident.delete(hero)
                this.resident.set(hero, release)
              }
              active = near > 0
              hero.receiveShadows = mesh.receiveShadows
              hero.isVisible = near > 0
              hero.thinInstanceCount = near / 16
              if (near && close) updatePlacements(hero, close, closeDrive, closeDemand)
            }
          }
          if (mesh.isVisible) updatePlacements(mesh, buffer, drive, demand)
        })
      }
      yield
    }
    const dress=facade.build(root,materials.material)
    if(dress)this.timers.push(dress)
    earthContact(root, this.imprints)
    // Group tyre patches by lift. Use the same simulated extension as
    // the landing surface and keep one draw for all the marks on a lift.
    for (const {marks,height} of this.liftedImprints) {
      if(!marks.length)continue
      const deck=new TransformNode('Lift • contacts',root.getScene())
      deck.parent=root
      earthContact(deck,marks)
      const sync=()=>{deck.position.y=height()}
      sync()
      this.timers.push(sync)
    }
    this.imprints.length = 0
    this.levels.clear()
    this.paths.clear()
    this.orders.clear()
  }
}

/** Simpler copies of a crowded mesh, the coarsest first. `below` is the radius
 * in pixels under which a copy may stand in: its cells then span about 2.5. */
function* ladder(mesh: Mesh, girth: number, room: number, driven: boolean) {
  let least = mesh.getTotalIndices()
  const steps = []
  for (const [below, cells, loose] of [
    [30, 11, false],
    [13, 5, true],
    [5, 2, true],
  ] as const) {
    if (least < 120) break
    yield
    const simple = standIn(mesh, girth / cells, least * 0.67, loose)
    if (!simple) continue
    least = simple.getTotalIndices()
    const step = {
      mesh: simple,
      below,
      used: 0,
      matrix: new Float32Array(room),
      phase: driven ? new Float32Array(room / 4) : undefined,
      demand: driven ? new Float32Array(room / 4) : undefined,
    }
    simple.thinInstanceSetBuffer('matrix', step.matrix, 16, false)
    if (step.phase) simple.thinInstanceSetBuffer('motorPhase', step.phase, 4, false)
    if (step.demand) simple.thinInstanceSetBuffer('motorDemand', step.demand, 4, false)
    steps.unshift(step)
  }
  return steps
}

function standIn(mesh: Mesh, cell: number, most: number, loose: boolean) {
  const position = mesh.getVerticesData('position')!,
    normal = mesh.getVerticesData('normal')!,
    uv = mesh.getVerticesData('uv')
  const lumped = loose ? lump(position, normal, mesh.getIndices()!, cell) : undefined
  const { index, source } =
    lumped ??
    coarsen(position, normal, mesh.getIndices()!, cell, (i) =>
      uv ? Math.round(uv[i * 2] * 8) * 4096 + Math.round(uv[i * 2 + 1] * 8) : 0,
    )
  if (!index.length || index.length > most) return
  const far = new Mesh(mesh.name + ' • far', mesh.getScene())
  for (const [kind, size] of [
    ['position', 3],
    ['normal', 3],
    ['uv', 2],
    ['uv2', 2],
    ['color', 4],
  ] as const) {
    const data = mesh.getVerticesData(kind)
    if (data) far.setVerticesData(kind, gather(data, size, (kind === 'position' && lumped?.place) || source))
  }
  far.setIndices(index)
  far.parent = mesh.parent
  far.material = mesh.material
  far.isPickable = false
  far.alwaysSelectAsActiveMesh = true
  far.metadata = { gravityMobile: true }
  far.onBeforeBindObservable.add(() => (far.receiveShadows = mesh.receiveShadows))
  return far
}

// Horizontal octagonal terrace profiles. The offset of the centre changes
// between courses for cantilevers and leaning towers.
export type Course = [h: number, halfX: number, halfZ: number, chamfer: number, x?: number, z?: number]
export function course(g: Works, m: number, center: V, ...rows: Course[]) {
  g.g.loft(coat(m), rows, center, [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, -1],
  ])
}
export function slab(g: Works, m: number, p: V, size: V, k: number) {
  const [u, h, v] = mul(size, 0.5)
  course(g, m, p, [-h, u, v, k], [h, u, v, k])
}

export function facade(
  g: Works,
  id: number,
  at: V,
  span: number,
  h: number,
  axis: 'x' | 'z',
  s: number,
  tint = 0xffffff,
) {
  const [x, y, z] = at
  if (axis === 'x') {
    g.face(id, x, y, z, span, h, s, tint)
    return
  }
  const w = span * 0.5 * s,
    t = h * 0.5
  g.sheet(
    id,
    tint,
    [
      [x - w, y + t, z],
      [x + w, y + t, z],
      [x + w, y - t, z],
      [x - w, y - t, z],
    ],
    [0, 0, s],
  )
}

export function strip(g: Works, id: number, a: V, b: V, h: number, out: V) {
  const k: V = [0, h * 0.5, 0]
  g.sheet(id, 0xffffff, [add(a, k), add(b, k), sub(b, k), sub(a, k)], out)
}

export function truss(g: Works, a: V, b: V, rise: V, panels: number, thickness: number, color = steel) {
  const step = mul(sub(b, a), 1 / panels)
  g.beam(color, a, b, thickness)
  g.beam(color, add(a, rise), add(b, rise), thickness)
  for (let i = 0; i < panels; i++) {
    const p = add(a, mul(step, i))
    g.beam(color, p, add(p, rise), thickness * 0.63)
    g.beam(
      i % 5 ? color : aluminium,
      i % 2 ? add(p, rise) : p,
      i % 2 ? add(p, step) : add(add(p, rise), step),
      thickness * 0.69,
    )
  }
}

export function handrail(g: Works, a: V, b: V, n: number) {
  const top: V = [0, 1.196, 0]
  g.beam(steel, a, b, 0.199, 0.327)
  g.beam(safety, add(a, top), add(b, top), 0.119)
  for (let i = 0; i <= n; i++) {
    const p = add(a, mul(sub(b, a), i / n))
    g.beam(steel, p, add(p, top), 0.111)
  }
}
export function aerial(g: Works, p: V, h: number) {
  g.pipe(steel, p, add(p, [0, h, 0]), Math.min(0.81, h * 0.029), 7, 0.129)
  g.pipe(
    aluminium,
    add(p, [0, h * 0.673, 0]),
    add(p, [0, h * 0.799, 0]),
    Math.min(0.48, h * 0.021),
    7,
    0.291,
  )
  g.lamp(add(p, [0, h + 0.14, 0]), marker, 5.68, 1)
}
export function fan(g: Works, x: number, y: number, z: number, r: number) {
  g.box(steel, [x, y + 0.31 * r, z], [r * 2.193, r * 0.622, r * 2.17])
  g.roof(tile.turbine, x, y + 0.63 * r, z, 2 * r, 2 * r)
  g.box(blue, [x, y + 0.176 * r, z], [r * 2.287, r * 0.38, r * 2.264])
}
export function conduit(g: Works, points: V[], r: number, colour: number) {
  for (let j = 1; j < points.length; j++) {
    const a = points[j - 1],
      b = points[j],
      axis = along(a, b)
    const length = Math.hypot(...sub(a, b))
    g.g.turn(
      coat(colour),
      a,
      [
        [-0.43 * r, r],
        [length + 0.43 * r, r],
      ],
      10,
      axis,
    )
    for (const u of [r * 1.1, length - 0.92 * r])
      g.g.band(coat(carbon), a, u, u + 0.48 * r, r * 1.146, r * 0.933, 0, 10, axis)
  }
}
