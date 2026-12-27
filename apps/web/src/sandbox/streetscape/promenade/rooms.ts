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
import { furniture, reduce, tall, type Delivery } from './forms'
import type { Parts, Piece } from './workshop'
import { stays } from '../../view/detail'
import type { Climate, Venue } from './pavilion'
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
  function warm(first: Venue) {
    if (started) return
    started = true
    // Fetch the material as the first pieces are cut in the worker.
    // Starting this on mesh arrival left a shadow on empty pavement.
    stock()
    const fallback = async () => {
      studio?.terminate()
      studio = undefined
      const { fabricate } = await import('./workshop')
      const queue: Piece[] = [first, first === 'garden' ? 'porch' : 'garden']
      if (host) queue.push('bar')
      for (const venue of queue)
        if (!disposed && !pending.has(named(venue)) && !source.has(named(venue))) {
          const parts = fabricate(venue, weather)
          pending.set(named(venue), parts)
          for (let form = 1; form < furniture.forms.length; form++)
            pending.set(named(venue, form), reduce(parts, form))
        }
    }
    if (typeof Worker === 'undefined') {
      void fallback()
      return
    }
    try {
      studio = new Worker(new URL('./workshop.worker.ts', import.meta.url), { type: 'module' })
    } catch {
      void fallback()
      return
    }
    studio.onmessage = ({ data }: MessageEvent<Delivery | LightPage>) => {
      if (disposed) return
      if ('pixels' in data) shade.receive(data)
      else pending.set(named(data.parts.venue, data.form), data.parts)
    }
    studio.onerror = () => {
      void fallback()
    }
    studio.postMessage({ first, weather, staffed: !!host })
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
        attributes: ['position', 'normal', 'color', 'uv', 'uv2'],
        uniforms: [
          'world',
          'viewProjection',
          'projection',
          'cameraPosition',
          'sun',
          'mist',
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
    m.position.copyFromFloats(...feature.position)
    m.rotation.y = feature.turn
    m.setEnabled(false)
    set.drawn.set(name, m)
  }
  const arrived = (venue: Piece, form: number) =>
    source.has(named(venue, form)) || pending.has(named(venue, form))
  /** Show the form that fits the distance, or the closest one that is there. */
  function show(set: Room, venue: Piece) {
    const wanted = furniture.at(tall[venue], set.distance)
    const order = furniture.forms
      .map((_, k) => k)
      .sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted))
    const form = order.find((k) => set.drawn.has(named(venue, k)))
    const size = stays(tall[venue], set.distance)
    for (const k of order) {
      const mesh = set.drawn.get(named(venue, k))
      if (!mesh) continue
      mesh.setEnabled(k === form && size > 0)
      if (k === form && size > 0) mesh.scaling.setAll(size)
    }
    const next = order.find((k) => arrived(venue, k))
    return next !== undefined && next !== form ? next : undefined
  }
  const beyond = (feature: Feature, distance: number) =>
    distance > furniture.span(furniture.forms.length - 1, tall[feature.use])[1]
  return {
    hit(feature: Feature, eye: V) {
      const [x, y, z] = feature.position
      const distance = Math.hypot(x - eye[0], y - eye[1], z - eye[2])
      if (beyond(feature, distance)) return
      const set = active.get(feature)
      if (set) set.distance = distance
      else active.set(feature, { feature, distance, drawn: new Map() })
    },
    update(eye: V, sun: Vector3, wind: readonly number[], time: number, receiver?: ShaderMaterial) {
      let add: { set: Room; venue: Piece; form: number } | undefined, nearest: Room | undefined
      for (const [feature, set] of active) {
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
      if (nearest) warm(nearest.feature.use)
      if (add) {
        room(add.set, add.venue, add.form)
        show(add.set, add.venue)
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
        if (receiver) shade.tune(receiver)
      }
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
