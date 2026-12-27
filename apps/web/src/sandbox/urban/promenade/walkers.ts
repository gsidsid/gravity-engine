import { portPaint } from '../../port/sheets'
import { worksMesh } from '../../port/upload'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../../berths/reserve'
import type { Eye, Facilities } from '../../metropolis/intercity'
import { Works } from '../../port/kit'
import { webOf } from '../../light/web'
import type { Streets } from '../batches'
import type { Capital } from '../chart'
import { type Seats, type Trip, survey } from './survey'
import { type Part, type Pose, type Submit, parts, pose, locate, origin } from './motion'
import { garment } from './wardrobe'

type Person = { trip: Trip; p: Pose }
const capacity = 24
const range = 104

// Only derive itineraries for wards reached on foot. A street can leave
// the cache and return to the same positions at the same simulation time.
export function population(city: Capital, streets: Pick<Streets, 'visible'>) {
  const cache = new Map<number, Person[]>()
  const near: Person[] = []
  const visible: Person[] = []
  function visit(i: number, eye: Eye, seats: Seats) {
    const w = city.wards[i],
      [x, z, u, v, y, , c, s] = w
    const a = eye.x - x,
      b = eye.z - z
    if (
      Math.abs(eye.y - y) > 51 ||
      Math.abs(a * c - b * s) > u + range + 9 ||
      Math.abs(a * s + b * c) > v + range + 9
    )
      return
    let people = cache.get(i)
    if (!people) {
      people = survey(city, w, seats).map((trip) => ({ trip, p: origin() }))
      if (cache.size === 24) cache.delete(cache.keys().next().value!)
      cache.set(i, people)
    }
    for (const r of people) {
      const t = r.trip
      const d = Math.max(0, Math.min(t.length, (eye.x - t.x) * t.dx + (eye.z - t.z) * t.dz))
      if ((t.x + t.dx * d - eye.x) ** 2 + (t.z + t.dz * d - eye.z) ** 2 < (range + 9) ** 2) near.push(r)
    }
  }
  function crowd(time: number, eye: Eye) {
    visible.length = 0
    for (const r of near) {
      const p = r.p
      locate(r.trip, time, eye, p)
      if (
        p.range > range * range ||
        (eye.y - p.y < 2.13 && (p.x - eye.x) ** 2 + (p.z - eye.z) ** 2 < 0.74 * 0.74) ||
        !streets.visible(p.x, p.y + 0.95, p.z, 1.2)
      )
        continue
      visible.push(r)
    }
    visible.sort((a, b) => a.p.range - b.p.range)
    if (visible.length > capacity) visible.length = capacity
    return visible
  }
  const begin = () => {
    near.length = 0
  }
  const dispose = () => {
    begin()
    cache.clear()
    visible.length = 0
  }
  return { begin, visit, crowd, dispose }
}

// One draw per garment, not per person. Run the same matrices through
// the shadow survey for just the nearest few walkers. A body never has
// separate clocks for its visible and shadow-casting poses.
function* prepare(
  root: TransformNode,
  room: TransformNode,
  theme: PortTheme,
  hardware: Facilities,
  name: Part,
) {
  const g = new Works()
  garment(g, name, theme)
  const mesh = yield* worksMesh(g, hardware.material, room, 'Urban • walker ' + name)
  mesh.metadata = { gravityMobile: true, skipRadiance: true, city: true }
  mesh.alwaysSelectAsActiveMesh = true
  mesh.doNotSyncBoundingInfo = true
  mesh.isVisible = false
  mesh.parent = root
  const matrices = new Float32Array(2 * capacity * 16)
  mesh.thinInstanceSetBuffer('matrix', matrices, 16, false)
  const web = webOf(root.getScene())
  let count = 0,
    casts = 0
  if (web) mesh.onDisposeObservable.addOnce(web.follow(mesh, matrices, () => casts, portPaint(mesh)))
  function begin() {
    count = casts = 0
  }
  function commit() {
    mesh.isVisible = count > 0
    mesh.thinInstanceCount = count
    if (count) mesh.thinInstanceBufferUpdated('matrix')
  }
  function set(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    sx: number,
    sy: number,
    sz: number,
    cast: boolean,
    roll = 0,
  ) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      a = Math.cos(pitch),
      b = Math.sin(pitch)
    const k = count++ * 16
    if (cast) casts = count
    // Yaw × pitch × roll, shared with the joint endpoints in pose().
    // Always refresh entry 1, even when a previously raised arm drops.
    const u = roll ? Math.cos(roll) : 1,
      v = roll ? Math.sin(roll) : 0
    matrices[k] = sx * (c * u - s * b * v)
    matrices[k + 1] = sx * a * v
    matrices[k + 2] = -sx * (s * u + c * b * v)
    matrices[k + 4] = -sy * (c * v + s * b * u)
    matrices[k + 5] = sy * a * u
    matrices[k + 6] = sy * (s * v - c * b * u)
    matrices[k + 8] = sz * s * a
    matrices[k + 9] = sz * b
    matrices[k + 10] = sz * c * a
    matrices[k + 12] = x
    matrices[k + 13] = y
    matrices[k + 14] = z
    matrices[k + 15] = 1
  }
  return {
    begin,
    commit,
    set,
    dispose() {
      mesh.dispose(false, false)
    },
  }
}

export function* promenade(
  root: TransformNode,
  city: Capital,
  theme: PortTheme,
  hardware: Facilities,
  streets: Streets,
) {
  const walks = population(city, streets)
  const room = new TransformNode('Urban • wardrobe', root.getScene())
  room.parent = root
  room.setEnabled(false)
  type Batch = ReturnType<typeof prepare> extends Generator<unknown, infer T, unknown> ? T : never
  const batches = {} as Record<Part, Batch>
  for (const key of parts) batches[key] = yield* prepare(root, room, theme, hardware, key)
  room.dispose()
  let cast = false,
    shown = false
  const submit: Submit = (name, x, y, z, yaw, pitch, a, b, c, roll) =>
    batches[name].set(x, y, z, yaw, pitch, a, b, c, cast, roll)
  return {
    begin: walks.begin,
    visit: walks.visit,
    update(time: number, eye: Eye) {
      const people = walks.crowd(time, eye)
      if (!shown && !people.length) return
      shown = people.length > 0
      for (const key of parts) batches[key].begin()
      for (let i = 0; i < people.length; i++) {
        const { trip, p } = people[i]
        cast = i < 4 && p.range < 31 * 31
        pose(trip, p, time, submit)
      }
      for (const key of parts) batches[key].commit()
    },
    dispose() {
      walks.dispose()
      for (const key of parts) batches[key].dispose()
    },
  }
}
