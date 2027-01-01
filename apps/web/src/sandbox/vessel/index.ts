import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { DetailMesh } from '../../raysynapse/detailMesh.ts'
import { pipelineOf } from '../light/pipeline'
import { webOf, type Painter } from '../light/web'
import { driveLevels, hinges, registerReveal, setReveal, visibility } from './reveal'
import { attachCoating } from './environment'
import { resolveHull, type HullShape } from './shape'
export { defaultHull, resolveHull, type HullSection, type HullShape } from './shape'
export { chassis } from './hull'
export { moduleShell, type Pod } from './pods'
import { signal } from './navigation'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { Shell } from './geometry'
import { uploadPlate } from './upload'
import { finish } from './finish'
import { flightHull, hullParts } from './hull'
import { stock } from './stock.ts'
import { exhaust } from './plume'
import { driveHeat, drivePower, registerDrive } from './driveHeat.ts'
import { type Pod, moduleShell } from './pods'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Node } from '@babylonjs/core/node'
import type { Triple } from '../simulation/schema'
import { hingeLines } from './foils'
import { createScars, type Wounds } from './scars'
import { partsOf } from '../simulation/airframe'
import { partAt } from './cuts'
import { strip } from './fittings'
import { createFolds } from './folds'
import { createPieces, type Shed, type Surroundings } from './pieces'
export type { Surroundings } from './pieces'
export type { Wounds } from './scars'

/** Right-handed metres, +X nose, +Y dorsal. Time is absolute in seconds.
 * The hull, current payload and all engine volumes use one draw apiece, and
 * so does each elevon and rudder.
 */
export function createVessel(scene: Scene, input?: Partial<HullShape>) {
  const root = new TransformNode('KESTREL', scene)
  const coat = finish(scene)
  attachCoating(root, coat.material)
  registerReveal(root, coat.material)
  let shape = resolveHull(input)
  const scars = createScars(coat.material)
  scars.place(shape)
  const folds = createFolds(coat.material)
  folds.place(partsOf(shape))
  let active: Pod = 'freight'
  // Left and right elevon, then left and right rudder, as the flight reports
  // them. A mesh keeps the axes of the ship and turns about its hinge line.
  let surfaces: { mesh: Mesh; pivot: Vector3; axis: Vector3; angle: number; at?: Triple }[] = []
  let intact = true
  function createChassis() {
    const packed = stock.group(hullParts, shape)
    const [body, ...moving] = packed ?? flightHull(shape)
    const canvas = scene.getEngine().getRenderingCanvas()
    if (canvas?.dataset) canvas.dataset.kestrel = packed ? 'stock' : 'generated'
    const lines = hingeLines(shape)
    const flaps = partsOf(shape).flatMap((part, i) => part.hinge ? [i] : [])
    surfaces = moving.map((shell, i) => {
      const mesh = uploadPlate(shell, hullParts[i + 1], root, scene, coat.material)
      hinges.set(mesh, flaps[i] + 1)
      const [from, to] = lines[i].map((p) => Vector3.FromArray(p))
      expose(mesh)
      return { mesh, pivot: from, axis: to.subtract(from).normalize(), angle: 0 }
    })
    const mesh = uploadPlate(body, hullParts[0], root, scene, coat.material, DetailMesh)
    expose(mesh)
    return mesh
  }
  // Rays meet the ship as one moving solid for the hull and one for its load.
  const solids = new Map<Mesh, { pose: Float32Array; drop: () => void }>()
  function shine(color: ArrayLike<number>, places: ArrayLike<number>, finishes: ArrayLike<number>): Painter {
    return (t, index, out) => {
      const a = index[t * 3],
        kind = Math.abs(finishes[a * 2 + 1])
      out.r = color[a * 4]
      out.g = color[a * 4 + 1]
      out.b = color[a * 4 + 2]
      out.rough = finishes[a * 2]
      out.clear = places[a * 2] >= 0
      out.metal = kind > 1 && kind < 1.5 ? 0 : kind > 1.5 && kind < 2.5 ? 1 : Math.min(1, kind)
      if (kind > 3.5) out.glow = 5
      else if (kind > 2.5) out.metal = 0
    }
  }
  function expose(mesh: Mesh) {
    if (mesh instanceof DetailMesh) mesh.prepareDetail(false, () => intact && visibility(root) > 0)
    const web = webOf(scene)
    if (!web) return
    const color = mesh.getVerticesData('color')!,
      places = mesh.getVerticesData('uv')!,
      finishes = mesh.getVerticesData('uv2')!
    const pose = new Float32Array(16)
    const drop = web.follow(
      mesh,
      pose,
      () => (mesh.isEnabled() ? 1 : 0),
      shine(color, places, finishes),
    )
    solids.set(mesh, { pose, drop })
    reshaped = true
    mesh.onDisposeObservable.addOnce(() => {
      drop()
      solids.delete(mesh)
    })
  }
  let reshaped = false
  const place = scene.onBeforeRenderObservable.add(() => {
    // An initial map or cockpit camera hides the parent, not the hull.
    // Keep the gas volume for the first exterior frame after that view.
    if (reshaped) pipelineOf(scene)?.shape([...solids.keys()].filter((m) => m.isEnabled(false)))
    reshaped = false
    const site = pipelineOf(scene)?.toSolids
    if (!solids.size || !site) return
    const poses = new Map<Node, Matrix>()
    const poseOf = (node: Node) => {
      let pose = poses.get(node)
      if (!pose) {
        const local = node.computeWorldMatrix(true)
        poses.set(node, (pose = site.isIdentity() ? local : local.multiply(site)))
      }
      return pose
    }
    for (const [mesh, solid] of solids) poseOf(mesh.parent ?? root).copyToArray(solid.pose)
    for (const s of splits) if (s.node) (s.bent ? s.bent.multiply(poseOf(s.node)) : poseOf(s.node)).copyToArray(s.pose)
  })
  // Rays meet a part on its own once it bends or leaves.
  type Split = { part: number; chunk: number; pose: Float32Array; node?: Node; bent?: Matrix; drop: () => void }
  let splits: Split[] = [],
    owners: Uint8Array | undefined,
    apart = ''
  function divide() {
    const web = webOf(scene),
      cuts = pieces.cuts
    if (!web || !cuts || splits.length) return
    const paint = shine(cuts.data.color, cuts.data.uv, cuts.data.uv2)
    cuts.skin.forEach((bin, part) =>
      bin.forEach((index, chunk) => {
        if (!index.length) return
        const s: Split = { part, chunk, pose: new Float32Array(16), drop: () => {} }
        s.drop = web.follow(body, s.pose, () => (s.node?.isEnabled() ? 1 : 0), paint, { position: cuts.data.position, index })
        splits.push(s)
      }),
    )
    const at = partAt(partsOf(shape)),
      p = body.getVerticesData('position')!,
      index = body.getIndices()!
    owners = new Uint8Array(index.length / 3)
    for (let t = 0; t < owners.length; t++) {
      const mean = (k: number) => (p[index[t * 3] * 3 + k] + p[index[t * 3 + 1] * 3 + k] + p[index[t * 3 + 2] * 3 + k]) / 3
      owners[t] = at(mean(0), mean(1), mean(2))
    }
  }
  function whole() {
    for (const s of splits) s.drop()
    splits = []
    owners = undefined
    apart = ''
  }
  /** Tell the rays what is no longer where it was built. */
  function sort(hardware?: Wounds['hardware']) {
    if (!splits.length) return
    const parts = hardware?.parts ?? []
    const bent = (i: number) => Math.hypot(...(parts[i]?.bend ?? [0])) > 0.03
    for (const s of splits) {
      const away = parts[s.part]?.away
      s.node = away ? pieces.nodeOf(s.part, s.chunk) : bent(s.part) ? root : undefined
      const fold = bent(s.part) ? folds.turnOf(s.part) : undefined
      if (!fold) s.bent = undefined
      else {
        const [o, u] = [Vector3.FromArray(fold.out), Vector3.FromArray(fold.up)]
        const pivot = Vector3.FromArray(fold.root)
        s.bent = Matrix.Translation(-pivot.x, -pivot.y, -pivot.z)
          .multiply(Matrix.RotationAxis(Vector3.Cross(o, u), fold.angle))
          .multiply(Matrix.Translation(pivot.x, pivot.y, pivot.z))
      }
    }
    const lost = parts.flatMap((p, i) => (p.away || bent(i) ? [i] : []))
    if (lost.join() === apart) return
    apart = lost.join()
    const set = new Set(lost),
      own = owners!
    webOf(scene)?.thin(body, set.size ? (t) => set.has(own[t]) : undefined)
  }
  /** Follow the flight, and swing back when it stops steering with the air. */
  function steer(dt: number, angles?: readonly number[]) {
    surfaces.forEach((s, i) => {
      if (s.mesh.parent !== root) return
      const reach = angles ? 4 * dt : dt
      const angle = s.angle + Math.max(-reach, Math.min(reach, (angles?.[i] ?? 0) - s.angle))
      // The shader bends the flap where it was built, so it turns about the bent hinge.
      const [at, way] = folds.move(s.pivot.asArray() as Triple, s.axis.asArray() as Triple)
      if (angle === s.angle && at.every((v, k) => v === s.at?.[k])) return
      s.angle = angle
      s.at = at
      const pivot = Vector3.FromArray(at)
      const turn = Quaternion.RotationAxis(Vector3.FromArray(way).normalize(), angle)
      s.mesh.rotationQuaternion = turn
      s.mesh.position = pivot.subtract(pivot.applyRotationQuaternion(turn))
    })
  }
  let body = createChassis()
  let plume = exhaust(scene, root, shape)
  const modules = new Map<Pod, Mesh>()
  const pieces = createPieces(scene, root, coat.material, () => body, () => {
    // Hinge order follows the air model. The load sits in the middle.
    const list = partsOf(shape)
    const bay = list.findIndex((p) => Math.max(...p.points_m.map((v) => v[0])) > 0)
    return [
      ...surfaces.map(({ mesh }) => ({ part: hinges.get(mesh)! - 1, mesh })),
      ...[...modules].flatMap(([id, mesh]) => (id === active ? [{ part: bay, mesh }] : [])),
    ]
  })
  pieces.place(partsOf(shape))

  function fit(pod: Pod) {
    reshaped ||= active !== pod
    active = pod
    if (!modules.has(pod)) {
      const shell = stock.part(pod, shape) ?? new Shell(true)
      if (shell instanceof Shell) moduleShell(shell, pod, shape)
      const mesh = uploadPlate(shell, pod, root, scene, coat.material, DetailMesh)
      modules.set(pod, mesh)
      expose(mesh)
    }
    for (const [id, mesh] of modules) {
      if (id !== pod) mesh.parent = root
      mesh.setEnabled(id === pod)
    }
  }

  const fallbackHeat = driveHeat()
  let elapsed = 0,
    flex = 0,
    thrust = 0,
    retained = 0,
    adrift = false
  function update(
    seconds: number,
    throttle: number,
    angles?: readonly number[],
    wounds?: Wounds,
    frame = 0,
    heat?: number,
    around?: Surroundings & { flex: number },
    shed?: Shed,
  ) {
    const dt = seconds - elapsed
    const hardware = wounds?.hardware
    scars.update(wounds)
    flex += ((around?.flex ?? 0) - flex) * Math.min(1, 6 * frame)
    // Elastic wing triangles are pinned at every detail level. Permanent
    // bends or torn parts still need the complete authored geometry.
    intact = !hardware?.parts?.some(p => p.away || p.bend?.some(a => a !== 0))
    const moved = folds.update(hardware?.parts, Math.abs(flex) < 1e-4 ? 0 : flex)
    if (around) pieces.prepare(frame, hardware)
    const broke = pieces.update(hardware, around, shed)
    if (broke) for (const s of surfaces) s.at = undefined
    if (moved || broke) {
      const at = partAt(partsOf(shape))
      const away = (p: readonly [number,number,number]) => !!hardware?.parts?.[at(...p)]?.away
      if (broke) strip(root, (p) => !away(p))
      plume.light((p) => (away(p) ? undefined : folds.move(p, [1, 0, 0])[0]))
    }
    if (!intact) divide()
    sort(hardware)
    steer(dt > 0 && dt < 1 ? dt : 1, angles)
    elapsed = seconds
    // Legacy ships share the stern. Current ships carry per-mount openings.
    const levels = around?.mainOutlets
    if (levels) driveLevels.set(root, levels)
    else driveLevels.delete(root)
    adrift = !levels && !!hardware?.parts?.[0]?.away
    const power = drivePower(adrift ? 0 : throttle)
    thrust = power
    retained =
      heat === undefined
        ? fallbackHeat(seconds, power)
        : Number.isFinite(heat)
          ? Math.min(1, Math.max(0, heat))
          : 0
    coat.update(seconds, power, signal(seconds), retained)
    plume.update(seconds, power, seconds, levels)
  }

  registerDrive(root, (seconds, power, heat) => {
    if (adrift) return
    if (heat !== retained) {
      retained = heat
      coat.material.setFloat('linerHeat', heat)
    }
    // Most frames are cold coast. Touch the volume only if firing or
    // cutting out, keeping the controller's beacon on its original clock.
    if (power === thrust && (!power || seconds === elapsed)) return
    thrust = power
    coat.material.setFloat('power', power)
    plume.update(seconds, power, elapsed, driveLevels.get(root))
  })

  fit('freight')
  update(0, 0)
  return {
    root,
    fit,
    reveal: (value: number) => setReveal(root, value),
    /** Rebuild on design commits, preserving attitude, payload and material. */
    reshape(input?: Partial<HullShape>) {
      const next = resolveHull(input)
      if (JSON.stringify(next) === JSON.stringify(shape)) return
      shape = next
      scars.place(shape)
      folds.place(partsOf(shape))
      whole()
      const list = partsOf(shape)
      pieces.place([])
      body.dispose()
      for (const { mesh } of surfaces) mesh.dispose()
      body = createChassis()
      for (const m of modules.values()) m.dispose()
      modules.clear()
      fit(active)
      pieces.place(list)
      plume.dispose()
      plume = exhaust(scene, root, shape)
      update(elapsed, thrust, undefined, undefined, 0, retained)
    },
    update,
    /** Node that carries a part, on the ship or away from it. */
    carrier: pieces.carrier,
    dispose() {
      place.remove()
      whole()
      pieces.dispose()
      root.dispose()
      modules.clear()
      plume.dispose()
      coat.dispose()
    },
  }
}
