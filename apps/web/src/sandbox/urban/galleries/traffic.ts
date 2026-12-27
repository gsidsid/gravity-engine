import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { PortTheme } from '../../berths/reserve'
import { webOf } from '../../light/web'
import type { Eye, Facilities } from '../../metropolis/intercity'
import { Works } from '../../port/kit'
import { portPaint } from '../../port/sheets'
import { worksMesh } from '../../port/upload'
import { place } from '../batches'
import { pallet, palletLamps } from './freight'
import type { Section } from './section'
import { lighting } from './traffic/lighting'
import { advance, lane, within, type Shuttle } from './traffic/run'

type Level = 0 | 1 | 2
const limits = [48, 10, 2]
const horizon = 440
const sources = limits[0] + limits[1] + limits[2]

function* batch(
  root: TransformNode,
  garage: TransformNode,
  theme: PortTheme,
  hardware: Facilities,
  kind: Level | 'lamps',
  lod: Level,
) {
  const g = new Works()
  const lamps = kind === 'lamps'
  if (lamps) palletLamps(g, theme)
  else pallet(g, theme, kind, lod, true)
  const mesh = yield* worksMesh(g, hardware.material, garage, 'Urban • pallet ' + kind + '/' + lod)
  mesh.metadata = { gravityMobile: true, skipRadiance: true, city: true }
  mesh.alwaysSelectAsActiveMesh = true
  mesh.doNotSyncBoundingInfo = true
  mesh.isVisible = false
  mesh.parent = root
  const matrix = new Float32Array(16 * (lamps ? sources : limits[lod]))
  mesh.thinInstanceSetBuffer('matrix', matrix, 16, false)
  let count = 0,
    casts = 0
  const web = lod === 0 && !lamps ? webOf(root.getScene()) : undefined
  const shadow = web ? new Float32Array(6 * 16) : undefined
  if (web && shadow)
    mesh.onDisposeObservable.addOnce(web.follow(mesh, shadow, () => casts, portPaint(mesh)))
  return {
    begin() {
      count = casts = 0
    },
    submit(p: Shuttle) {
      const d = lamps ? p.direction : 1
      place(matrix, count++ * 16, p.x, p.y, p.z, d * p.c, d * p.s)
    },
    cast(p: Shuttle) {
      if (shadow && casts < 6) place(shadow, casts++ * 16, p.x, p.y, p.z, p.c, p.s)
    },
    commit() {
      mesh.isVisible = count > 0
      mesh.thinInstanceCount = count
      if (count) mesh.thinInstanceBufferUpdated('matrix')
    },
    dispose() {
      mesh.dispose(false, false)
    },
  }
}

/** Give line() the resolved 12 m cargo slot, including its centre and
 * signed basis. Track runs use Section.u even where the bays are stretched.
 * Only the current district's candidate lines survive between frames. */
export function* deliveries(root: TransformNode, theme: PortTheme, hardware: Facilities) {
  const garage = new TransformNode('Urban • Pallet assembly', root.getScene())
  garage.parent = root
  garage.setEnabled(false)
  const lamps = yield* batch(root, garage, theme, hardware, 'lamps', 0)
  type Batch = typeof lamps
  const models: Batch[][] = []
  for (const kind of [0, 1, 2] as const) {
    const low = yield* batch(root, garage, theme, hardware, kind, 0)
    const street = yield* batch(root, garage, theme, hardware, kind, 1)
    models.push([low, street])
  }
  const glow = lighting(root)
  const routes: Shuttle[] = [],
    visible: Shuttle[] = []
  let loading: ReturnType<typeof batch> | undefined,
    slot: Level = 0
  return {
    begin() {
      routes.length = 0
    },
    line(p: Section, eye: Eye) {
      if (!within(p, eye, horizon + 32)) return
      routes.push(lane(p, -1), lane(p, 1))
    },
    update(time: number, eye: Eye) {
      if (loading) {
        const step = loading.next()
        if (step.done) {
          models[slot].push(step.value)
          loading = undefined
        }
      }
      visible.length = 0
      for (const p of routes) {
        advance(p, time, eye)
        if (p.range <= horizon ** 2) visible.push(p)
      }
      visible.sort((a, b) => a.range - b.range)
      lamps.begin()
      for (const set of models) for (const part of set) part.begin()
      let close = 0,
        mid = 0,
        far = 0
      for (const p of visible) {
        const { kind, range } = p
        const [low, street, fine] = models[kind]
        if (range < 138 ** 2) low.cast(p)
        if (!loading && !fine && range < 75 ** 2) {
          slot = kind
          loading = batch(root, garage, theme, hardware, kind, 2)
        }
        if (fine && range < 52 ** 2 && close < limits[2]) {
          fine.submit(p)
          close++
        } else if (range < 156 ** 2 && mid < limits[1]) {
          street.submit(p)
          mid++
        } else if (far < limits[0]) {
          low.submit(p)
          far++
        } else break
        lamps.submit(p)
      }
      for (const set of models) for (const part of set) part.commit()
      lamps.commit()
      glow?.update(visible)
    },
    dispose() {
      loading = undefined
      garage.dispose(false, false)
      for (const set of models) for (const part of set) part.dispose()
      lamps.dispose()
      glow?.dispose()
    },
  }
}
