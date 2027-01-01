import { flightDetail, type DetailTier } from '../renderer/motionDetail.ts'
import { apronWork } from './apronWork'
import { Frustum } from '@babylonjs/core/Maths/math.frustum'
import type { Plane } from '@babylonjs/core/Maths/math.plane'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { coarsen, gather, lump } from '../light/coarse'
import { inheritGlazing } from '../light/glass'
import { pipelineOf } from '../light/pipeline'
import { fall } from '../land/curve'
import { webOf } from '../light/web'
import { writeDrive, powered } from '../motorpool/traction'
import { finish, inAdvance, patient } from '../view/slices'
import { shellBaked } from '../vessel/upload'
import { chartBounds, rigidFootprint } from '../visibility/charts'
import { prepareWorks } from './prepared'
import { earthContact } from './contact'
import { Shell } from './exterior/series'
import { pitch, type Yard } from './fabrication'
import { Fronts } from './fronts'
import { fixedBatch } from './fixedBatch'
import { instanceBounds } from './instanceBounds'
import { Blocks, Flyby, outside, stretch, travel } from './blocks'
import { Works } from './kit'
import { portPaint } from './sheets'
import { skyline } from './projected'
import { bakeWorks, installWorks, uploadWorks, type ShellMaterial } from './upload'
import { wholeDeck } from './weathering'

// Apart from fabrication.ts, so that a thread which only plans a port does
// not load the renderer.

type Materials = { material: ShellMaterial; apron: ShellMaterial; street: ShellMaterial }

/** Each draw owns these arrays. Culling can repack them at the same simulation
 * time, and wheel and lamp commands can change without a change of pose. */
function placements(mesh: Mesh, matrix: Float32Array, phase?: Float32Array, demand?: Float32Array) {
  function stream(kind: string, data: Float32Array, stride: number) {
    mesh.thinInstanceSetBuffer(kind, data, stride, false)
    const attribute = kind === 'matrix' ? 'world0' : kind
    const words = new Uint32Array(data.buffer, data.byteOffset, data.length)
    // Creation uploads the entire array. After context loss a rebuilt GPU
    // buffer may instead be empty until its first visible draw.
    const last = words.slice()
    let allocation = mesh.getVertexBuffer(attribute, true)?.getBuffer()
    let valid = allocation ? words.length : 0
    return (count: number) => {
      const current = mesh.getVertexBuffer(attribute, true)?.getBuffer()
      if (allocation !== current) {
        allocation = current
        valid = 0
      }
      const used = count * stride
      if (current && used <= valid) {
        let i = 0
        while (i < used && last[i] === words[i]) i++
        if (i === used) return false
      }
      mesh.thinInstanceBufferUpdated(kind)
      // Babylon writes a matrix prefix and whole motor attributes. Retain
      // only bytes actually submitted so a later count increase is safe.
      const sent = kind === 'matrix' ? used : words.length
      if (sent === words.length) last.set(words)
      else for (let i = 0; i < sent; i++) last[i] = words[i]
      valid = Math.max(valid, sent)
      return true
    }
  }
  const pose = stream('matrix', matrix, 16)
  const bounds = instanceBounds(mesh)
  const wheels = phase && stream('motorPhase', phase, 4)
  const lamps = demand && stream('motorDemand', demand, 4)
  return () => {
    const count = mesh.thinInstanceCount
    if (!count) return
    bounds(pose(count))
    wheels?.(count)
    lamps?.(count)
  }
}

/** Build what a yard has planned. */
export function raiseAtOnce(...input: Parameters<typeof raise>) {
  return finish(raise(...input))
}

/** The same, with a pause between parts. */
export function* raise(yard: Yard, root: TransformNode, materials: Materials) {
  const site = new Raised(yard)
  yield* site.raise(root, materials)
  return site
}

class Raised {
  private readonly blocks = new Blocks()
  private readonly flyby = new Flyby()
  private recording?: Flyby['current']
  private detailRoot?: TransformNode
  private planes?: Plane[]
  private culling = false
  private unitScale = 1
  /** Pixels per metre at one metre, and whether small things may be left out. */
  private focal = 0
  private tier: DetailTier = 0
  private preparing: DetailTier = 0
  // Retain recently seen large close-ups only. A player flying around an
  // entire port should not pin every high-resolution tractor in the fleet.
  // Visible models always win, even when a dense yard needs more than eight.
  private readonly resident = new Map<Mesh, () => void>()
  private readonly timers: ((seconds: number) => void)[] = []
  private readonly yard: Yard
  constructor(yard: Yard) {
    this.yard = yard
  }
  // Single-pilot views may trim far instances outside the active lens.
  // Inspection, recording and simultaneous views retain the full draw list.
  update(seconds: number, singleObserver = false) {
    const root = this.detailRoot
    const world = root?.computeWorldMatrix(true).m
    const scene = root?.getScene(),
      camera = scene?.activeCamera
    // Poses and optics advance in absolute time even when the pilot
    // can keep distant fixed draw lists from a previous survey.
    this.culling = false
    this.recording = undefined
    const detail = scene && singleObserver && camera && !camera.cameraRigMode && !scene.activeCameras?.length
      ? flightDetail(scene) : undefined
    const tier = detail?.tier ?? 0, preparing = detail?.preparing ?? 0
    if (this.tier !== tier || this.preparing !== preparing) this.flyby.current = undefined
    this.tier = tier
    this.preparing = preparing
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
      if (this.focal > 0) {
        const last = this.flyby.current
        const pass = this.flyby.update(seconds, world, camera.globalPosition, this.planes, this.focal, fall(1))
        if (!pass || pass !== last) {
          this.recording = pass
          this.blocks.select(world, camera.globalPosition, this.planes, this.unitScale, fall(1), pass)
        }
      }
    }
    if (!this.culling || !(this.focal > 0)) this.flyby.current = undefined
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
  *raise(root: TransformNode, materials: Materials) {
    if (this.yard.lively || pipelineOf(root.getScene())) this.detailRoot = root
    const restored = root.getScene().getEngine().onContextRestoredObservable.add(() => { this.flyby.current = undefined })
    root.onDisposeObservable.addOnce(() => restored.remove())
    const facade=new Fronts()
    facade.collect(this.yard.lights.faces)
    const source = this.yard.parts()
    // The next parts bake on other threads while this one is built.
    const next = inAdvance(
      () => {
        const { value, done } = source.next()
        if (done) return
        if (patient() && !value.prepared) bakeWorks(value.g)
        return value
      },
      (part) => shellBaked(part.g.g),
    )
    for (;;) {
      const part = yield* next()
      if (!part) break
      const { name, g, poses, tracks, detail } = part
      const pavement = name === 'Lower apron' || name === 'Deck plates'
      const road =
        name === 'District streets' || name === 'Quay • stands' || name.startsWith('Surface • service lanes')
      const surface = pavement ? materials.apron : road ? materials.street : materials.material
      yield
      const ready = part.prepared ?? (yield* prepareWorks(g, pavement || road))
      const mesh = installWorks(ready, surface, root, name)
      if (ready.rigid && !tracks && !pavement && !road) rigidFootprint(mesh)
      // The source bound is still local here, before the first array of
      // transforms expands it to cover every placement across the site.
      const sphere = mesh.getBoundingInfo().boundingSphere
      const modelRange = sphere.center.length() + sphere.radius + 1
      const girth = sphere.radius
      const buffer = new Float32Array(poses.length * 16)
      const drive = tracks?.some(powered) ? new Float32Array(poses.length * 4) : undefined
      const demand = drive ? new Float32Array(drive.length) : undefined
      const target = tracks ? this.yard.movingLights : this.yard.lights
      const first = target.lamps.length
      const position = (i: number, seconds: number, initial: boolean) => {
        const pose = tracks ? tracks[i](seconds) : poses[i]
        const k = i * 16
        pitch(pose, buffer, k)
        if (!g.lamps.length) return pose
        let index = first + i * g.lamps.length
        const [x, y, z, turn = 0, sx = 1, sy = 1, sz = 1] = pose
        const a = (turn * Math.PI) / 2,
          c = Math.cos(a),
          s = Math.sin(a)
        const right = pose[7] || pose[8]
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
          p[0] = x + buffer[k] * u + buffer[k + 4] * h + buffer[k + 8] * v
          p[1] = y + buffer[k + 1] * u + buffer[k + 5] * h + buffer[k + 9] * v
          p[2] = z + buffer[k + 2] * u + buffer[k + 6] * h + buffer[k + 10] * v
        }
        return pose
      }
      const arrange = (seconds: number, initial: boolean) => {
        for (let i = 0; i < poses.length; i++) {
          const pose = position(i, seconds, initial)
          if (tracks && drive) writeDrive(tracks[i], seconds, pose, drive, i * 4, demand)
        }
      }
      arrange(0, true)
      if(!tracks&&!pavement&&!road)facade.collect(g.faces,buffer)
      // Rays and sun surveys share the complete set of placements, even
      // when the visible batch below is cropped to a single camera.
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
      const crowd = !!web && poses.length > 3
      if (!tracks && !detail && !crowd) mesh.thinInstanceSetBuffer('matrix', buffer, 16, true)
      else {
        // Dynamic bounds cannot be inferred from the first frame alone.
        mesh.alwaysSelectAsActiveMesh = true
        mesh.metadata = { gravityMobile:true, movingRoof: name.endsWith(' • nested shutters') }
        const scene = root.getScene()
        const fixed = tracks ? undefined : buffer.slice()
        const sourceRows = fixed && poses.length >= 8 ? fixed : undefined
        const batch = sourceRows && fixedBatch(mesh, sourceRows, buffer, true)
        const upload = batch?.upload ?? placements(mesh, buffer, drive, demand)
        // The lit terminal never draws these static shells into the
        // reflection cube. Keep moving machinery,
        // shutters and the apron on the wider capture bounds.
        const shell = !!web && !!fixed && !pavement && !road && !mesh.metadata.movingRoof
        // An approach hook needs the nearest distance even behind us.
        const stock = detail?.model
        const workshop = stock && apronWork(scene)
        if (workshop && stock) mesh.onDisposeObservable.addOnce(() => workshop.forget(stock))
        const staticSite = shell && fixed && poses.length >= 32 && !detail?.approach && !stock
          ? this.blocks.register(fixed, modelRange, detail?.radius ?? 0)
          : undefined
        const close = detail ? new Float32Array(buffer.length) : undefined
        // The ordinary draw can carry a close row until its pipeline is ready.
        const closeRows = batch && detail ? new Uint32Array(poses.length) : undefined
        const closeDrive = drive && detail ? new Float32Array(drive.length) : undefined
        const closeDemand = demand && detail ? new Float32Array(demand.length) : undefined
        // Seen from afar a tractor covers a few pixels, so a few hundred
        // triangles stand in for its several thousand, and then a few dozen.
        const building = ready.rigid && !tracks && this.yard.skyline.has(name)
        const steps = crowd ? yield* ladder(mesh, girth, buffer.length, !!drive, building, sourceRows) : []
        let hero: typeof mesh | undefined
        let uploadClose: (() => void) | undefined
        let active = false, compiled = false
        const release = () => {
          hero?.dispose(false, false)
          hero = undefined
          uploadClose = undefined
          compiled = false
          active = false
        }
        let retained: Flyby['current']
        this.timers.push((seconds) => {
          if (retained && retained === this.flyby.current) return
          retained = undefined
          if (!scene.activeCamera) {
            if (batch) {
              for (let i = 0; i < buffer.length; i += 16) batch.put(i, i)
            } else if (fixed) buffer.set(fixed)
            else {
              arrange(seconds, false)
              everywhere?.set(buffer)
            }
          } else {
            const p = scene.activeCamera.globalPosition
            const world = root.getWorldMatrix().m
            let near = 0,
              far = 0
            for (const step of steps) step.used = 0
            const crop = this.culling ? this.planes : undefined
            const lensOnly = shell && this.focal > 0
            const pass = staticSite ? this.recording : undefined
            const lead = pass ? travel : 0
            const cells = crop && lensOnly ? staticSite?.cells : undefined
            const source = fixed ?? buffer
            const bend = lensOnly ? fall(1) : 0
            const approach = !hero && detail?.approach
            // Inspections and simultaneous views still construct the
            // requested mesh immediately, outside the live flight path.
            const waiting = !hero && this.culling && this.focal > 0 && stock
            // Keep the complete ordinary prototype for near fly-bys. Do
            // not synchronously construct a detailed cabin for a fraction
            // of a second. Moving poses and lights still use absolute time.
            const promote = !this.tier && detail
            const quality = this.tier === 2 ? .38 : this.tier ? .67 : 1
            let nearest = Infinity
            instances: for (let i = 0; i < buffer.length; i += 16) {
              if (cells && !cells[i / 16].visible) continue
              // A pose can contribute lamps and snow even behind the camera.
              // Only a visible draw needs steering, belts and brake lights.
              // Write those directly into the chosen level at absolute time.
              const pose = tracks && position(i / 16, seconds, false)
              if (everywhere) for (let j = i; j < i + 16; j++) everywhere[j] = buffer[j]
              const x = source[i + 12],
                y = source[i + 13],
                z = source[i + 14]
              const dx = world[0] * x + world[4] * y + world[8] * z + world[12] - p.x
              const dy = world[1] * x + world[5] * y + world[9] * z + world[13] - p.y
              const dz = world[2] * x + world[6] * y + world[10] * z + world[14] - p.z
              const distance2 = dx * dx + dy * dy + dz * dz
              if ((approach || waiting || pass) && distance2 < nearest) nearest = distance2
              if (promote && close && distance2 < promote.radius ** 2) {
                if (tracks && pose && closeDrive)
                  writeDrive(tracks[i / 16], seconds, pose, closeDrive, near / 4, closeDemand)
                if (closeRows && !compiled) closeRows[near / 16] = i
                for (let k = i; k < i + 16; k++) close[near++] = source[k]
              } else {
                if (crop && distance2 > 160 ** 2) {
                  const xx = dx + p.x,
                    yy = dy + p.y,
                    zz = dz + p.z
                  const scale = this.unitScale * (staticSite ? staticSite.scales[i / 16] : stretch(source, i))
                  const radius = modelRange * scale
                  const keep = lensOnly ? 160 + lead : Math.max(160, 24 * radius)
                  if (xx * xx + yy * yy + zz * zz > keep * keep && outside(crop, xx, yy, zz, radius, bend, pass))
                    continue instances
                  if (this.focal) {
                    const distance = Math.sqrt(distance2)
                    const lens = this.focal / distance
                    if (radius * this.focal < 0.8 * (distance - lead)) continue instances
                    const pixels = girth * scale * lens * quality
                    const step = steps.find((s) => pixels < s.below)
                    if (step) {
                      const at = step.used
                      if (tracks && pose && step.phase)
                        writeDrive(tracks[i / 16], seconds, pose, step.phase, at / 4, step.demand)
                      if (step.batch) step.batch.put(at, i)
                      else for (let k = 0; k < 16; k++) step.matrix[at + k] = source[i + k]
                      step.used += 16
                      continue instances
                    }
                  }
                }
                if (tracks && pose && drive)
                  writeDrive(tracks[i / 16], seconds, pose, drive, far / 4, demand)
                if (batch) batch.put(far, i)
                else if (far !== i || fixed)
                  for (let k = 0; k < 16; k++) buffer[far + k] = source[i + k]
                far += 16
              }
            }
            // Stay outside every high-detail approach. On the simplified
            // tiers size at the retained centre can grow by at most 1/9.
            if (pass && nearest > Math.max(10 * travel, (detail?.radius ?? 0) + travel) ** 2) retained = pass
            mesh.isVisible = far > 0
            mesh.thinInstanceCount = far / 16
            for (const { mesh: simple, used, upload } of steps) {
              simple.isVisible = used > 0
              simple.thinInstanceCount = used / 16
              if (used) upload()
            }
            const distance = this.preparing && !near ? Infinity : nearest
            const ready = waiting && workshop && detail
              ? workshop.approach(waiting, detail.radius, distance, near > 0, scene.getFrameId())
              : approach && approach(distance, near > 0)
            if (near && !hero && detail && close && (!waiting || ready !== undefined)) {
              if (ready) hero = installWorks(ready, surface, root, name + ' • close')
              else {
                const high = new Works()
                detail.create(high)
                hero = uploadWorks(high, surface, root, name + ' • close', pavement || road)
              }
              hero.metadata = { gravityMobile:true, movingRoof:mesh.metadata.movingRoof }
              hero.alwaysSelectAsActiveMesh = true
              uploadClose = placements(hero, close, closeDrive, closeDemand)
            }
            // Until both geometry and its pipeline are ready, return
            // every nearby instance to the road draw in its current pose.
            if (hero && !compiled && near)
              compiled = !surface || surface.isReadyForSubMesh(hero, hero.subMeshes[0], true)
            if (near && !compiled) {
              if (batch && closeRows) {
                for (let j = 0; j < near; j += 16) batch.put(far + j, closeRows[j / 16])
              } else {
                buffer.set(close!.subarray(0, near), far)
              }
              if (drive && closeDrive) drive.set(closeDrive.subarray(0, near / 4), far / 4)
              if (demand && closeDemand) demand.set(closeDemand.subarray(0, near / 4), far / 4)
              mesh.thinInstanceCount = (far + near) / 16
              mesh.isVisible = true
              near = 0
            }
            if (hero) {
              if (near && !active && hero.getTotalVertices() > 18600) {
                this.resident.delete(hero)
                this.resident.set(hero, release)
              }
              active = near > 0
              hero.receiveShadows = mesh.receiveShadows
              hero.isVisible = near > 0
              hero.thinInstanceCount = near / 16
              if (near) uploadClose!()
            }
          }
          if (mesh.isVisible) upload()
        })
      }
      yield
    }
    const dress=facade.build(root,materials.material)
    if(dress)this.timers.push(dress)
    earthContact(root, this.yard.imprints)
    // Group tyre patches by lift. Use the same simulated extension as
    // the landing surface and keep one draw for all the marks on a lift.
    for (const {marks,height} of this.yard.liftedImprints) {
      if(!marks.length)continue
      const deck=new TransformNode('Lift • contacts',root.getScene())
      deck.parent=root
      earthContact(deck,marks)
      const sync=()=>{deck.position.y=height()}
      sync()
      this.timers.push(sync)
    }
    this.yard.clear()
  }
}

/** Simpler copies of a crowded mesh, the coarsest first. `below` is the radius
 * in pixels under which a copy may stand in: its cells then span about 2.5. */
function* ladder(mesh: Mesh, girth: number, room: number, driven: boolean, building: boolean, source?: Float32Array) {
  let least = mesh.getTotalIndices()
  const steps = []
  for (const [below, cells, loose] of [
    [30, 11, false],
    [13, 5, true],
    [5, 2, true],
  ] as const) {
    if (least < 120) break
    yield
    const simple = standIn(mesh, girth / cells, least * 0.67, loose, building)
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
    const batch = source && fixedBatch(simple, source, step.matrix, false)
    const upload = batch?.upload ?? placements(simple, step.matrix, step.phase, step.demand)
    steps.unshift({ ...step, batch, upload })
  }
  return steps
}

function standIn(mesh: Mesh, cell: number, most: number, loose: boolean, building: boolean) {
  const position = mesh.getVerticesData('position')!,
    normal = mesh.getVerticesData('normal')!,
    uv = mesh.getVerticesData('uv')
  const triangles = mesh.getIndices()!
  const form = loose ? lump(position, normal, triangles, cell) : undefined
  const lumped = building ? skyline(position, triangles, cell, form) ?? form : form
  const { index, source } =
    lumped ??
    coarsen(position, normal, triangles, cell, (i) =>
      uv ? Math.round(uv[i * 2] * 8) * 4096 + Math.round(uv[i * 2 + 1] * 8) : 0,
    )
  if (!index.length || index.length > most) return
  // Carry the source's eligibility through simplification. A lump has its
  // own local bounds, measured before the first placement expands them.
  const rigid = mesh instanceof Shell && chartBounds.has(mesh)
  const far = new (rigid ? Shell : Mesh)(mesh.name + ' • far', mesh.getScene())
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
  if (building) {
    // Material and room anchors follow the surviving triangle even where
    // a coarse corner takes its position from a neighbouring surface.
    const stock = mesh.getVerticesData('portFace')
    if (stock) far.setVerticesData('portFace',gather(stock,4,source),false,4)
    inheritGlazing(mesh,far,source)
  }
  far.parent = mesh.parent
  far.material = mesh.material
  far.isPickable = false
  far.alwaysSelectAsActiveMesh = true
  far.metadata = { gravityMobile: true }
  // Flight shells receive light in the deferred pass. A per-bind callback
  // would unnecessarily split every run of matching terminal surfaces.
  if (rigid) rigidFootprint(far)
  else far.onBeforeBindObservable.add(() => (far.receiveShadows = mesh.receiveShadows))
  return far
}
