import { Constants } from '@babylonjs/core/Engines/constants'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import { sceneReflection } from './reflections'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration'
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex'
import type { Fronts, Outlet } from '../districts'
import type { District } from '../simulation/sites'
import type { WorldKey } from '../simulation/worlds'
import { Shell, Y, type V } from '../vessel/geometry'
import { uploadShell } from '../vessel/upload'
import { projectionVertex, projectionFragment, model } from './projection'
import { venues, rosterFor, type Attendant, type Spot } from './placement'
import { roadbed } from '../districts/roadbed'
import { createPromenade } from './promenade/index'
import { release, emitters, column, obstructionLights } from './emissions'
import { campaignCase, projectionHead } from './installations'
import { suit } from './suits'
import { vertex, fragment, contactVertex, contactFragment, spreadVertex, spreadFragment } from './light'

type Roster = { fronts: Fronts; outlets: readonly Outlet[] }

function batch(
  root: TransformNode,
  label: string,
  sites: Spot[],
  range: number,
  draw: () => Shell,
  material: () => ShaderMaterial,
  envelope?: readonly [width: number, height: number],
) {
  let radius = 0.13,
    lo = -0.18,
    hi = 0.3
  const minimum = new Vector3(),
    maximum = new Vector3()
  const maps = new Float32Array(sites.length * 16)
  const phase = new Float32Array(sites.length * 4)
  const inside = new Uint8Array(sites.length)
  let mesh: Mesh | undefined
  let clearance = 0,
    x = 0,
    y = 0,
    z = 0
  return (eye: V) => {
    if (!sites.length || (eye[0] - x) ** 2 + (eye[1] - y) ** 2 + (eye[2] - z) ** 2 < clearance) return
    ;[x, y, z] = eye
    let nearest = Infinity,
      changed = false
    for (let i = 0; i < sites.length; i++) {
      const p = sites[i].position
      const delta = Math.sqrt((p[0] - x) ** 2 + (p[1] - y) ** 2 + (p[2] - z) ** 2) - range
      nearest = Math.min(nearest, Math.abs(delta))
      const active = Number(delta < 0)
      if (active !== inside[i]) {
        inside[i] = active
        changed = true
      }
    }
    clearance = nearest * nearest
    if (!changed) return
    let n = 0
    for (let i = 0; i < sites.length; i++)
      if (inside[i]) {
        const {
          position: [a, b, c],
          turn,
          phase: t,
        } = sites[i]
        const u = Math.cos(turn),
          v = Math.sin(turn)
        maps.set([u, 0, -v, 0, 0, 1, 0, 0, v, 0, u, 0, a, b, c, 1], n * 16)
        phase[n * 4] = t
        const site = sites[i]
        if (draw === column && 'radius' in site && typeof site.radius === 'number')
          phase[4 * n + 1] = site.radius
        if ('role' in sites[i]) {
          const actor = sites[i] as Attendant
          phase[n * 4 + 1] = actor.role
          phase[n * 4 + 2] = actor.x
          phase[n * 4 + 3] = actor.z
        }
        n++
      }
    if (!mesh) {
      const body = draw()
      // Babylon can bound the instance transforms, but the pressure suits
      // also move in the shader, and the plume proxy expands in the wind.
      // Expand just to the silhouette of the current group, then let the
      // scene frustum reject groups entirely outside the camera.
      if (envelope) {
        radius = envelope[0]
        hi = envelope[1]
      } else
        for (let j = 0; j < body.pos.length; j += 3) {
          radius = Math.max(radius, 0.132 + Math.hypot(body.pos[j], body.pos[j + 2]))
          lo = Math.min(lo, body.pos[j + 1] - 0.124)
          hi = Math.max(hi, body.pos[j + 1] + 0.28)
        }
      // Resolve fingers, shoe soles and helmet seals in the existing
      // visibility baker's 30 m raster without creating another texture.
      const close = sites.length > 0 && 'role' in sites[0] && label !== 'Boot contacts'
      if (close) for (let i = 0; i < body.pos.length; i++) body.pos[i] *= 6
      mesh = uploadShell(body, 'Street • ' + label, root, root.getScene(), material())
      if (close) {
        const vertices = new Float32Array(body.pos.length)
        for (let i = 0; i < body.pos.length; i++) vertices[i] = body.pos[i] / 6
        mesh.setVerticesData('position', vertices)
      }
      mesh.metadata = { skipRadiance: true }
      mesh.isPickable = false
      // A rebasing camera changes the parent every frame. Babylon's
      // default thin-instance refresh would silently rebuild from the
      // unposed model on each rebase, erasing the offsets and shears.
      const tracked = mesh
      tracked.doNotSyncBoundingInfo = true
      tracked.onAfterWorldMatrixUpdateObservable.add(() => {
        tracked.getBoundingInfo().update(tracked.worldMatrixFromCache)
      })
      mesh.thinInstanceSetBuffer('matrix', maps, 16, false)
      mesh.thinInstanceSetBuffer('duty', phase, 4, false)
    } else if (n) {
      mesh.thinInstanceBufferUpdated('matrix')
      mesh.thinInstanceBufferUpdated('duty')
    }
    mesh.thinInstanceCount = n
    if (n) {
      minimum.copyFromFloats(Infinity, Infinity, Infinity)
      maximum.copyFromFloats(-Infinity, -Infinity, -Infinity)
      for (let j = 0; j < n; j++) {
        const k = j * 16
        const a = maps[k + 12] + maps[k] * phase[4 * j + 2] + maps[k + 8] * phase[4 * j + 3]
        const b = maps[k + 13]
        const c = maps[k + 14] + maps[k + 2] * phase[4 * j + 2] + maps[k + 10] * phase[4 * j + 3]
        minimum.minimizeInPlaceFromFloats(a - radius, b + lo, c - radius)
        maximum.maximizeInPlaceFromFloats(a + radius, b + hi, c + radius)
      }
      mesh.getBoundingInfo().reConstruct(minimum, maximum, mesh.getWorldMatrix())
    }
    mesh.setEnabled(n > 0)
  }
}

function reflectedPoster() {
  const g = new Shell()
  g.face(
    [
      [-7.08, 0.173, -3.331],
      [-2.31, 0.173, -3.331],
      [-2.31, 0.173, 1.477],
      [-7.08, 0.173, 1.477],
    ],
    [0, 0.6, 1],
    Y,
  )
  return g
}

export function createStreetscape(
  scene: Scene,
  parent: TransformNode,
  world: WorldKey,
  districts: District[],
  roster: Roster,
) {
  const root = new TransformNode('Street life', scene)
  root.parent = parent
  const ground = roadbed(scene)
  const promenade =
    ground?.districts === districts ? createPromenade(root, ground, roster.fronts) : undefined
  const schedule = venues(districts, roster.fronts)
  const occupancy = rosterFor(schedule)
  const vapour = release(scene, world)
  const outlets = emitters(roster.outlets)
  const arctic = world.theme === 'ice',
    copper = world.theme === 'badlands'
  const tint = arctic
    ? new Vector3(0.206, 0.747, 0.891)
    : copper
      ? new Vector3(0.979, 0.418, 0.255)
      : new Vector3(0.891, 0.689, 0.412)
  let print: Texture | undefined, opaque: ShaderMaterial | undefined, light: ShaderMaterial | undefined
  function poster() {
    if (!print) {
      const url = arctic
        ? new URL('./art/frost.webp', import.meta.url)
        : copper
          ? new URL('./art/copper.webp', import.meta.url)
          : new URL('./art/range.webp', import.meta.url)
      print = new Texture(url.href, scene, false, false, Texture.TRILINEAR_SAMPLINGMODE)
      print.name = 'Argent • local campaign'
      print.wrapU = print.wrapV = Texture.CLAMP_ADDRESSMODE
      print.anisotropicFilteringLevel = 4
    }
    return print
  }
  function coating(additive = false, people = false) {
    const mat = new ShaderMaterial(
      additive ? 'Deck spill' : 'Interchange',
      scene,
      {
        vertexSource: additive ? spreadVertex : vertex,
        fragmentSource: additive ? spreadFragment : fragment,
      },
      {
        attributes: ['position', 'normal', 'color', 'uv', 'uv2', 'duty'],
        uniforms: [
          'world',
          'viewProjection',
          'projection',
          'cameraPosition',
          'sun',
          'mist',
          'seconds',
          'density',
          'campaignTint',
          'probeMip',
        ],
        defines: people ? [] : ['#define POSTER'],
        samplers: people ? ['probe'] : ['art', 'probe'],
        needAlphaBlending: additive,
      },
    )
    if (additive) {
      mat.alphaMode = Constants.ALPHA_ADD
      mat.disableDepthWrite = true
    }
    mat.setVector3('campaignTint', tint)
    if (!people) mat.setTexture('art', poster())
    return mat
  }
  let hologram: ShaderMaterial | undefined
  function projector() {
    if (hologram) return hologram
    hologram = new ShaderMaterial(
      'Boarding guide',
      scene,
      { vertexSource: projectionVertex, fragmentSource: projectionFragment },
      {
        attributes: ['position', 'normal', 'color', 'uv', 'uv2', 'duty'],
        uniforms: [
          'world',
          'viewProjection',
          'projection',
          'cameraPosition',
          'sun',
          'mist',
          'seconds',
          'density',
        ],
        needAlphaBlending: true,
      },
    )
    hologram.alphaMode = Constants.ALPHA_ADD
    hologram.disableDepthWrite = true
    hologram.backFaceCulling = false
    return hologram
  }
  let fabric: ShaderMaterial | undefined, shadow: ShaderMaterial | undefined
  function patches() {
    if (shadow) return shadow
    shadow = new ShaderMaterial(
      'Tread shadows',
      scene,
      { vertexSource: contactVertex, fragmentSource: contactFragment },
      {
        attributes: ['position', 'duty'],
        uniforms: ['world', 'viewProjection', 'projection', 'cameraPosition'],
        needAlphaBlending: true,
      },
    )
    shadow.alphaMode = Constants.ALPHA_COMBINE
    shadow.disableDepthWrite = true
    return shadow
  }
  const crew = () => (fabric ??= coating(false, true))
  const physical = () => (opaque ??= coating())
  const updateNearby = [
    batch(root, 'Forced draught', outlets.power, 1420, column, vapour.material, [107, 46]),
    batch(root, 'Rooftop condensate', outlets.cooling, 644, column, vapour.material, [34, 15]),
    batch(root, 'Fan service warning', outlets.power, 242, obstructionLights, crew),
    batch(root, 'Waiting traveller', occupancy.readers, 62, () => suit('reader'), crew),
    batch(root, 'Local resident', occupancy.queue, 62, () => suit('passenger'), crew),
    batch(root, 'Flight line crew', occupancy.porter, 62, () => suit('porter'), crew),
    batch(
      root,
      'Boot contacts',
      occupancy.actors,
      62,
      () => {
        const g = new Shell()
        g.face(
          [
            [-0.593, 0.0017, -0.944],
            [0.593, 0.0017, -0.944],
            [0.593, 0.0017, 0.443],
            [-0.593, 0.0017, 0.443],
          ],
          [0, 0.6, 1],
          Y,
        )
        return g
      },
      patches,
    ),
    batch(root, 'Travel print', schedule.campaign, 234, campaignCase, physical),
    batch(
      root,
      'Projection loom',
      schedule.centre ? [schedule.centre.spot] : [],
      82,
      projectionHead,
      physical,
    ),
    batch(
      root,
      'Guide projection',
      schedule.centre ? [schedule.centre.spot] : [],
      82,
      () => model(schedule.centre!.site),
      projector,
      [7.2, 4],
    ),
    batch(
      root,
      'Light on paving',
      schedule.campaign,
      43,
      reflectedPoster,
      () => (light ??= coating(true)),
    ),
  ]
  const reflection = sceneReflection(scene)
  function tune(mat: ShaderMaterial, time: number, sun: Vector3) {
    mat
      .setVector3('sun', sun)
      .setFloat('seconds', time)
      .setColor3('mist', scene.fogColor)
      .setFloat('density', scene.fogDensity)
  }
  return {
    update(time: number, eye: V, sun: Vector3, wind: readonly number[]) {
      promenade?.update(eye, sun, time, wind)
      for (const nearby of updateNearby) nearby(eye)
      vapour.update(time, sun, wind)
      if (opaque) {
        reflection(opaque)
        tune(opaque, time, sun)
      }
      if (light) tune(light, time, sun)
      if (fabric) {
        reflection(fabric)
        tune(fabric, time, sun)
      }
      if (hologram) tune(hologram, time, sun)
    },
    dispose() {
      vapour.dispose()
      promenade?.dispose()
      root.dispose()
      opaque?.dispose()
      hologram?.dispose()
      light?.dispose()
      fabric?.dispose()
      shadow?.dispose()
      print?.dispose()
    },
  }
}
