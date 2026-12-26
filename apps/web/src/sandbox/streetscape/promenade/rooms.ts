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
import type { Parts, Piece } from './workshop'
import type { Climate, Venue } from './pavilion'
import { pavilionVertex, pavilionFragment } from './medium'
import type { Feature } from './survey'

type Room = { feature: Feature; distance: number; mesh?: Mesh; bar?: Mesh }
type Template = { mesh: Mesh; shell: Parts }
export function rooms(
  root: TransformNode,
  weather: Climate,
  guide: BaseTexture | undefined,
  defines: string[],
  host?: Feature,
) {
  const scene = root.getScene()
  const source = new Map<Piece, Template>(),
    active = new Map<Feature, Room>()
  const shade = lightMap(scene),
    reflection = sceneReflection(scene)
  const pending = new Map<Piece, Parts>()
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
        if (!disposed && !pending.has(venue) && !source.has(venue))
          pending.set(venue, fabricate(venue, weather))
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
    studio.onmessage = ({ data }: MessageEvent<Parts | LightPage>) => {
      if (disposed) return
      if ('pixels' in data) shade.receive(data)
      else pending.set(data.venue, data)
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
  function room(set: Room, venue: Piece = set.feature.use) {
    const { feature } = set
    let frame = source.get(venue)
    if (!frame) {
      const shell = pending.get(venue)
      if (!shell) return
      pending.delete(venue)
      const mesh = new Mesh('Street • ' + venue + ' master', scene)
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
      source.set(venue, frame)
    }
    const m = frame.mesh.clone('Street • ' + venue + ' ' + feature.tile, root, true)
    m.position.copyFromFloats(...feature.position)
    m.rotation.y = feature.turn
    m.setEnabled(true)
    if (venue === 'bar') set.bar = m
    else set.mesh = m
  }
  return {
    warm,
    hit(feature: Feature, eye: V) {
      const [x, y, z] = feature.position
      const distance = Math.hypot(x - eye[0], y - eye[1], z - eye[2])
      if (distance > 172) return
      const set = active.get(feature)
      if (set) set.distance = distance
      else active.set(feature, { feature, distance })
    },
    update(eye: V, sun: Vector3, wind: readonly number[], time: number, receiver?: ShaderMaterial) {
      let add: Room | undefined, nearest: Room | undefined
      for (const [feature, set] of active) {
        if (set.distance > 172) {
          set.bar?.dispose()
          set.mesh?.dispose()
          active.delete(feature)
          continue
        }
        if (feature === host && set.mesh && !set.bar) room(set, 'bar')
        if (!set.mesh && (!add || add.distance > set.distance)) add = set
        if (!nearest || nearest.distance > set.distance) nearest = set
      }
      if (add) room(add)
      const anchor = nearest?.feature,
        stock = anchor ? source.get(anchor.use) : undefined
      const bar = anchor === host ? source.get('bar') : undefined
      const ready = stock && nearest?.mesh?.isReady(true)
      shade.set(
        ready ? anchor : undefined,
        ready ? (bar && nearest?.bar?.isReady(true) ? [stock.shell, bar.shell] : [stock.shell]) : [],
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
        set.bar?.dispose()
        set.mesh?.dispose()
      }
      for (const t of surfaces) t.dispose()
      for (const m of source.values()) m.mesh.dispose()
      kit?.dispose()
      shade.dispose()
    },
  }
}
