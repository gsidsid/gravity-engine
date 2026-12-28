import { Frustum } from '@babylonjs/core/Maths/math.frustum'
import type { Plane } from '@babylonjs/core/Maths/math.plane'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { coarsen, gather, lump } from '../light/coarse'
import { pipelineOf } from '../light/pipeline'
import { fall } from '../land/curve'
import { webOf } from '../light/web'
import { writeDrive, powered } from '../motorpool/traction'
import { finish, inAdvance, patient } from '../view/slices'
import { shellBaked } from '../vessel/upload'
import { earthContact } from './contact'
import { pitch, type Yard } from './fabrication'
import { Fronts } from './fronts'
import { instanceBounds } from './instanceBounds'
import { Works } from './kit'
import { portPaint } from './sheets'
import { bakeWorks, installWorks, uploadWorks, worksMesh } from './upload'
import { wholeDeck } from './weathering'

// Apart from fabrication.ts, so that a thread which only plans a port does
// not load the renderer.

type Materials = { material: StandardMaterial; apron: StandardMaterial; street: StandardMaterial }

// Fixed parts share one immutable table across the close, ordinary and
// simplified draws. Select offsets in yard order. Only pack a draw once it
// can be submitted (a close mesh may still be waiting for its program).
function selection(source: Float32Array, matrix: Float32Array, full = false) {
  const from = new Uint32Array(source.buffer, source.byteOffset, source.length)
  const to = new Uint32Array(matrix.buffer, matrix.byteOffset, matrix.length)
  const rows = new Int32Array(matrix.length / 16)
  const packed = new Int32Array(rows.length)
  if (full) for (let j = 0; j < rows.length; j++) packed[j] = j * 16
  else packed.fill(-1)
  return {
    rows,
    pack(count: number) {
      let changed = false
      for (let j = 0; j < count; j++) {
        const i = rows[j]
        if (packed[j] === i) continue
        packed[j] = i
        // Two source rows may have identical poses. Compare the actual
        // words in that case too, including signs of zero.
        const at = 16 * j
        let k = 0
        while (k < 16 && from[i + k] === to[at + k]) k++
        if (k === 16) continue
        for (; k < 16; k++) to[at + k] = from[i + k]
        changed = true
      }
      return changed
    },
  }
}

function extent(matrix: Float32Array, i: number) {
  return Math.sqrt(Math.max(
    matrix[i] ** 2 + matrix[i + 1] ** 2 + matrix[i + 2] ** 2,
    matrix[i + 4] ** 2 + matrix[i + 5] ** 2 + matrix[i + 6] ** 2,
    matrix[i + 8] ** 2 + matrix[i + 9] ** 2 + matrix[i + 10] ** 2,
  ))
}

/** Each draw owns these arrays. Culling can repack them at the same simulation
 * time, and wheel and lamp commands can change without a change of pose. */
function placements(mesh: Mesh, matrix: Float32Array, phase?: Float32Array, demand?: Float32Array,
  fixed?: ReturnType<typeof selection>) {
  function stream(kind: string, data: Float32Array, stride: number, indexed?: typeof fixed) {
    mesh.thinInstanceSetBuffer(kind, data, stride, false)
    const attribute = kind === 'matrix' ? 'world0' : kind
    const words = new Uint32Array(data.buffer, data.byteOffset, data.length)
    // Creation uploads the entire array. After context loss a rebuilt GPU
    // buffer may instead be empty until its first visible draw.
    const last = indexed ? undefined : words.slice()
    let allocation = mesh.getVertexBuffer(attribute, true)?.getBuffer()
    let valid = allocation ? words.length : 0
    return (count: number) => {
      const current = mesh.getVertexBuffer(attribute, true)?.getBuffer()
      if (allocation !== current) {
        allocation = current
        valid = 0
      }
      const used = count * stride
      if (indexed) {
        if (!indexed.pack(count) && current && used <= valid) return false
      } else if (last && current && used <= valid) {
        let i = 0
        while (i < used && last[i] === words[i]) i++
        if (i === used) return false
      }
      mesh.thinInstanceBufferUpdated(kind)
      // Babylon writes a matrix prefix and whole motor attributes. Retain
      // only bytes actually submitted so a later count increase is safe.
      const sent = kind === 'matrix' ? used : words.length
      if (last) {
        if (sent === words.length) last.set(words)
        else for (let i = 0; i < sent; i++) last[i] = words[i]
      }
      valid = Math.max(valid, sent)
      return true
    }
  }
  const pose = stream('matrix', matrix, 16, fixed)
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
  *raise(root: TransformNode, materials: Materials) {
    if (this.yard.lively || pipelineOf(root.getScene())) this.detailRoot = root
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
      const mesh = part.prepared
        ? installWorks(part.prepared, surface, root, name)
        : yield* worksMesh(g, surface, root, name, pavement || road)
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
      const arrange = (seconds: number, initial: boolean) => {
        let k = 0,
          index = first
        for (let i = 0; i < poses.length; i++) {
          const pose = tracks ? tracks[i](seconds) : poses[i]
          if (drive && tracks) writeDrive(tracks[i], seconds, pose, drive, i * 4, demand)
          pitch(pose, buffer, k)
          k += 16
          if (!g.lamps.length) continue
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
      const crowd = !!web && poses.length > 3
      if (!tracks && !detail && !crowd) mesh.thinInstanceSetBuffer('matrix', buffer, 16, true)
      else {
        const fixed = tracks ? undefined : buffer.slice()
        const base = fixed && selection(fixed, buffer, true)
        const scales = fixed && new Float64Array(poses.length)
        if (fixed && scales) {
          for (let j = 0; j < poses.length; j++) scales[j] = extent(fixed, 16 * j)
        }
        const upload = placements(mesh, buffer, drive, demand, base)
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
        // The lit terminal never draws these static shells into the
        // reflection cube. Rays have their own immutable placements and
        // tall casters have a separate outline. Keep moving machinery,
        // shutters and the apron on the wider capture bounds.
        const shell = !!web && !!fixed && !pavement && !road && !mesh.metadata.movingRoof
        const close = detail ? new Float32Array(buffer.length) : undefined
        const fitted = fixed && close && selection(fixed, close)
        const closeDrive = drive && detail ? new Float32Array(drive.length) : undefined
        const closeDemand = demand && detail ? new Float32Array(demand.length) : undefined
        // Seen from afar a tractor covers a few pixels, so a few hundred
        // triangles stand in for its several thousand, and then a few dozen.
        const steps = crowd ? yield* ladder(mesh, girth, buffer.length, !!drive, fixed) : []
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
        this.timers.push((seconds) => {
          if (!fixed) {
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
            const lensOnly = shell && this.focal > 0
            const bend = lensOnly ? fall(1) : 0
            const approach = !hero && detail?.approach
            const range2 = detail ? detail.radius ** 2 : 0
            const source = fixed ?? buffer
            let nearest = Infinity
            if (!detail && !crop) {
              far = source.length
              if (base) for (let j = 0; j < base.rows.length; j++) base.rows[j] = 16 * j
            }
            instances: for (let i = far; i < source.length; i += 16) {
              const x = source[i + 12],
                y = source[i + 13],
                z = source[i + 14]
              const dx = world[0] * x + world[4] * y + world[8] * z + world[12] - p.x
              const dy = world[1] * x + world[5] * y + world[9] * z + world[13] - p.y
              const dz = world[2] * x + world[6] * y + world[10] * z + world[14] - p.z
              const distance2 = dx * dx + dy * dy + dz * dz
              if (approach && distance2 < nearest) nearest = distance2
              if (close && distance2 < range2) {
                if (drive && closeDrive && demand && closeDemand)
                  for (let j = 0; j < 4; j++) {
                    closeDrive[near / 4 + j] = drive[i / 4 + j]
                    closeDemand[near / 4 + j] = demand[i / 4 + j]
                  }
                if (fitted) fitted.rows[near / 16] = i
                else for (let k = 0; k < 16; k++) close[near + k] = buffer[i + k]
                near += 16
              } else {
                if (crop && distance2 > 160 ** 2) {
                  const xx = dx + p.x,
                    yy = dy + p.y,
                    zz = dz + p.z
                  const stretch = this.unitScale * (scales ? scales[i / 16] : extent(buffer, i))
                  const radius = modelRange * stretch
                  const lens = this.focal ? this.focal / Math.sqrt(distance2) : 0
                  if (this.focal && radius * lens < 0.8) continue instances
                  const keep = lensOnly ? 160 : Math.max(160, 24 * radius)
                  if (xx * xx + yy * yy + zz * zz > keep * keep) {
                    // The shell shader bends with its planet. Cover the
                    // full change in height at either edge of this sphere.
                    const across = xx * xx + zz * zz
                    const height = yy - bend * across
                    const margin = radius + 8 + (bend ? bend * radius * (2 * Math.sqrt(across) + radius) : 0)
                    for (let j = 0; j < crop.length; j++) {
                      const plane = crop[j]
                      const n = plane.normal
                      if (n.x * xx + n.y * height + n.z * zz + plane.d < -margin) continue instances
                    }
                  }
                  if (this.focal && steps.length) {
                    const pixels = girth * stretch * lens
                    for (let j = 0; j < steps.length; j++) {
                      const step = steps[j]
                      if (!(pixels < step.below)) continue
                      const at = step.used
                      if (drive && demand && step.phase && step.demand)
                        for (let j = 0; j < 4; j++) {
                          step.phase[at / 4 + j] = drive[i / 4 + j]
                          step.demand[at / 4 + j] = demand[i / 4 + j]
                        }
                      if (step.selected) step.selected.rows[at / 16] = i
                      else for (let k = 0; k < 16; k++) step.matrix[at + k] = buffer[i + k]
                      step.used += 16
                      continue instances
                    }
                  }
                }
                if (drive && demand && far !== i)
                  for (let j = 0; j < 4; j++) {
                    drive[far / 4 + j] = drive[i / 4 + j]
                    demand[far / 4 + j] = demand[i / 4 + j]
                  }
                if (base) base.rows[far / 16] = i
                else if (far !== i) for (let k = 0; k < 16; k++) buffer[far + k] = buffer[i + k]
                far += 16
              }
            }
            mesh.isVisible = far > 0
            mesh.thinInstanceCount = far / 16
            for (const { mesh: simple, used, upload } of steps) {
              simple.isVisible = used > 0
              simple.thinInstanceCount = used / 16
              if (used) upload()
            }
            const ready = approach && approach(nearest, near > 0)
            if (near && !hero && detail && close) {
              if (ready) hero = installWorks(ready, surface, root, name + ' • close')
              else {
                const high = new Works()
                detail.create(high)
                hero = uploadWorks(high, surface, root, name + ' • close', pavement || road)
              }
              hero.metadata = { gravityMobile:true, movingRoof:mesh.metadata.movingRoof }
              hero.alwaysSelectAsActiveMesh = true
              fitted?.pack(near / 16)
              uploadClose = placements(hero, close, closeDrive, closeDemand, fitted)
            }
            if (hero) {
              // A newly visited part can require a shader permutation the
              // driver hasn't linked yet. Until it can actually draw, keep
              // the full set on the ordinary prototype. This also works if
              // several active vehicles exit the close radius mid-compile.
              if (!compiled && near) {
                compiled = !surface || surface.isReadyForSubMesh(hero, hero.subMeshes[0], true)
                if (!compiled) {
                  if (base && fitted) base.rows.set(fitted.rows.subarray(0, near / 16), far / 16)
                  else buffer.set(close!.subarray(0,near),far)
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
              if (near) uploadClose!()
            }
          } else if (base && mesh.isVisible) {
            // With no camera the original draw keeps its last count but
            // presents the corresponding prefix in unculled yard order.
            for (let j = 0; j < mesh.thinInstanceCount; j++) base.rows[j] = 16 * j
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
function* ladder(mesh: Mesh, girth: number, room: number, driven: boolean, fixed?: Float32Array) {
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
    const selected = fixed && selection(fixed, step.matrix)
    const upload = placements(simple, step.matrix, step.phase, step.demand, selected)
    steps.unshift({ ...step, upload, selected })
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
