import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import type { V } from '../../vessel/geometry'
import { sceneReflection } from '../reflections'
import type { LightPage } from './raster'
import { lightMap } from './shadow'
import { furniture, tall, type Delivery } from './forms'
import type { Parts, Piece } from './workshop'
import { arrival, drawStreet, streetMaterial } from './dissolve'
import type { Climate } from './pavilion'
import { stockKey, type Order } from './stock'
import released from './release'
import { pavilionVertex, pavilionFragment } from './medium'
import type { Feature } from './survey'

type Room = { feature: Feature; distance: number; drawn: Map<string, Mesh> }
type Template = { mesh: Mesh; shell: Parts }
export function rooms(
  root: TransformNode,
  weather: Climate,
  guide: BaseTexture | undefined,
  defines: string[],
  host?: Feature,
) {
  const scene = root.getScene()
  const source = new Map<string, Template>(),
    active = new Map<Feature, Room>()
  const shade = lightMap(scene),
    reflection = sceneReflection(scene)
  const pending = new Map<string, Parts>()
  const named = (venue: Piece, form = 0) => venue + ' ' + form
  let studio: Worker | undefined,
    started = false,
    disposed = false
  const requested = new Set<string>()
  const open = () => import('./workshop').then(({ workshop }) => workshop())
  let local: ReturnType<typeof open> | undefined
  function warm() {
    started = true
    // Fetch the material alongside the first requested piece so a shadow
    // doesn't appear before its terrace.
    stock()
    if (typeof Worker === 'undefined') return
    try {
      studio = new Worker(new URL('./workshop.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      return
    }
    studio.onmessage = ({ data }: MessageEvent<Delivery | LightPage>) => {
      if (disposed) return
      if ('pixels' in data) shade.receive(data)
      else pending.set(named(data.parts.venue, data.form), data.parts)
    }
    studio.onerror = () => {
      studio?.terminate()
      studio = undefined
      requested.clear()
    }
  }
  function request(piece: Piece, form: number) {
    const name = named(piece, form)
    if (requested.has(name) || pending.has(name) || source.has(name)) return
    if (!started) warm()
    requested.add(name)
    const order: Order = { piece, weather, form, url: released[stockKey(piece, weather, form)] }
    if (studio) studio.postMessage(order)
    else void (local ??= open()).then(async (supply) => {
      if (disposed) return
      const parts = await supply(order)
      if (!disposed) pending.set(name, parts)
    })
  }
  const chart = new Vector3(),
    gust = new Vector3()
  let kit: ShaderMaterial | undefined
  const surfaces: Texture[] = []
  function tex(url: URL, wrap = true) {
    const t = new Texture(url.href, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE)
    if (!wrap) t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE
    t.anisotropicFilteringLevel = 4
    surfaces.push(t)
    return t
  }
  function stock() {
    if (kit) return kit
    kit = new ShaderMaterial(
      'Pavilion • mineral and grain',
      scene,
      { vertexSource: pavilionVertex, fragmentSource: pavilionFragment },
      {
        shaderLanguage: ShaderLanguage.WGSL,
        attributes: ['position', 'normal', 'color', 'uv', 'uv2'],
        uniforms: [
          'world',
          'viewProjection',
          'projection',
          'cameraPosition',
          'sun',
          'mist',
          'streetCut',
          'chartEye',
          'seconds',
          'density',
          'centre',
          'axes',
          'slope',
          'wind',
          'probeMip',
          'host',
        ],
        defines,
        samplers: ['guideways', 'castPage', 'timber', 'mineral', 'board', 'probe', 'instruments'],
      },
    )
    streetMaterial(kit)
    kit.backFaceCulling = false
    reflection(kit)
    if (guide) kit.setTexture('guideways', guide)
    kit.setTexture('timber', tex(new URL('../art/oiled-ash.webp', import.meta.url)))
    kit.setTexture('mineral', tex(new URL('../art/riverstone.webp', import.meta.url)))
    if (host)
      kit
        .setTexture('instruments', tex(new URL('../art/aster.webp', import.meta.url), false))
        .setVector3('host', new Vector3(...host.position))
        .setTexture('board', tex(new URL('../art/summit.webp', import.meta.url), false))
    return kit
  }
  /** Put a form of a piece in its place, once the worker has sent it. */
  function room(set: Room, venue: Piece, form: number) {
    const { feature } = set,
      name = named(venue, form)
    let frame = source.get(name)
    if (!frame) {
      const shell = pending.get(name)
      if (!shell) return
      pending.delete(name)
      const mesh = new Mesh('Street • ' + name + ' master', scene)
      mesh.parent = root
      mesh.setVerticesData('position', shell.pos)
      mesh.setVerticesData('normal', shell.norm)
      mesh.setVerticesData('color', shell.color)
      mesh.setVerticesData('uv', shell.uv)
      mesh.setVerticesData('uv2', shell.uv2)
      mesh.setIndices(shell.idx)
      mesh.material = stock()
      mesh.metadata = { skipRadiance: true }
      mesh.isPickable = false
      mesh.setEnabled(false)
      frame = { shell, mesh }
      source.set(name, frame)
    }
    const m = frame.mesh.clone('Street • ' + name + ' ' + feature.tile, root, true)
    m.metadata = { skipRadiance: true }
    m.position.copyFromFloats(...feature.position)
    m.rotation.y = feature.turn
    m.setEnabled(false)
    set.drawn.set(name, m)
  }
  const arrived = (venue: Piece, form: number) =>
    source.has(named(venue, form)) || pending.has(named(venue, form))
  const n = furniture.forms.length
  const available = new Array<Mesh | undefined>(n)
  const ready = new Float32Array(n), weight = new Float32Array(n)
  function show(set: Room, venue: Piece) {
    const size = tall[venue], distance = set.distance
    weight.fill(0)
    for (let k = 0; k < n; k++) {
      const mesh = available[k] = set.drawn.get(named(venue, k))
      ready[k] = mesh ? arrival(mesh) : 0
    }
    let next: number | undefined, best = 0
    for (let k = 0; k < n; k++) {
      const need = furniture.share(k, size, distance)
      // Start one transition ahead on approach, using the actual lens.
      // Repeated views, reversals and duplicate sites share a single order.
      if (need > 0 || (k < n - 1 && furniture.share(k, size, distance / 1.5) > 0))
        request(venue, k)
      if (need <= 0) continue
      if (!available[k] && need > best && arrived(venue, k)) {
        best = need
        next = k
      }
      weight[k] += need * ready[k]
      // Transfer any missing share to the closest resident version.
      if (ready[k] < 1) {
        let fallback = -1
        for (let j = 0; j < n; j++) {
          if (j === k || !ready[j]) continue
          if (fallback < 0 || Math.abs(j - k) < Math.abs(fallback - k)) fallback = j
        }
        if (fallback >= 0) weight[fallback] += need * (1 - ready[k]) * ready[fallback]
      }
    }
    let low = 0
    for (let k = 0; k < n; k++) {
      const mesh = available[k]
      if (!mesh) continue
      const high = Math.min(1, low + weight[k])
      drawStreet(mesh, low, high)
      low = high
    }
    return next
  }
  const beyond = (feature: Feature, distance: number) =>
    distance > furniture.span(furniture.forms.length - 1, tall[feature.use])[1]
  return {
    hit(feature: Feature, eye: V) {
      const [x, y, z] = feature.position
      const distance = Math.hypot(x - eye[0], y - eye[1], z - eye[2])
      const set = active.get(feature)
      if (!set && beyond(feature, distance)) return
      if (set) set.distance = distance
      else active.set(feature, { feature, distance, drawn: new Map() })
    },
    update(eye: V, sun: Vector3, wind: readonly number[], time: number, receiver?: ShaderMaterial) {
      let add: { set: Room; venue: Piece; form: number } | undefined, nearest: Room | undefined
      for (const [feature, set] of active) {
        // Pavement work can pause hit() after a large turn. Recheck the
        // actual lens position before retaining a room.
        const [x,y,z] = feature.position
        set.distance = Math.hypot(x - eye[0], y - eye[1], z - eye[2])
        if (beyond(feature, set.distance)) {
          for (const mesh of set.drawn.values()) mesh.dispose()
          active.delete(feature)
          continue
        }
        for (const venue of feature === host ? ([feature.use, 'bar'] as const) : [feature.use]) {
          const form = show(set, venue)
          if (form !== undefined && (!add || add.set.distance > set.distance))
            add = { set, venue, form }
        }
        if (!nearest || nearest.distance > set.distance) nearest = set
      }
      if (add) {
        room(add.set, add.venue, add.form)
      }
      const anchor = nearest?.feature,
        stock = anchor ? source.get(named(anchor.use)) : undefined
      const bar = anchor === host ? source.get(named('bar')) : undefined
      const seen = (venue: Piece) => nearest?.drawn.get(named(venue))?.isReady(true)
      const ready = stock && anchor && seen(anchor.use)
      shade.set(
        ready ? anchor : undefined,
        ready ? (bar && seen('bar') ? [stock.shell, bar.shell] : [stock.shell]) : [],
        sun,
        studio,
      )
      if (kit) {
        kit
          .setVector3('sun', sun)
          .setFloat('seconds', time)
          .setColor3('mist', scene.fogColor)
          .setFloat('density', scene.fogDensity)
          .setVector3('chartEye', chart.copyFromFloats(...eye))
          .setVector3('wind', gust.copyFromFloats(wind[0] || 0, 0, wind[2] || 0))
        reflection(kit)
        shade.tune(kit)
      }
      // Footways appear farther away and can outlive every seating group.
      if (receiver) shade.tune(receiver)
      for (const set of active.values()) set.distance = Infinity
    },
    dispose() {
      disposed = true
      studio?.terminate()
      pending.clear()
      for (const set of active.values()) {
        for (const mesh of set.drawn.values()) mesh.dispose()
      }
      for (const t of surfaces) t.dispose()
      for (const m of source.values()) m.mesh.dispose()
      kit?.dispose()
      shade.dispose()
    },
  }
}
