import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Buffer } from '@babylonjs/core/Buffers/buffer'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Constants } from '@babylonjs/core/Engines/constants'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Scene } from '@babylonjs/core/scene'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { bedSide, castingCrowns, undergrowth, coverExtent, type Patch } from './scatter'
import { established, resolved, settling, standing } from './standing'
import { sow, type Sun } from './sowing'
import { cameraEdges } from '../genesis/sight'
import { passingGround } from './motionDetail'
import { seedAhead, type Ahead } from './seedAhead'
import { betterBeds, staleBeds } from './herbBeds'
import { canopy, shootMap } from './canopy'
import { opacity, crownSize, crownProjection } from './crownLight'
import { clumpReach, vertexSource, fragmentSource } from './foliage'
import { pipelineOf } from '../light/pipeline'
import * as growth from '../light/growth'
import { grow, portraits } from '../light/trees'
import { gardener, grove, type Near } from '../genesis/grove'
import { herbRange, seedHeadTriangle, stock, stocked } from '../genesis/stock'
import { prepareSeedHeads, type LaunchPlant } from '../renderer/landing'
import { prepareGroves, type GroveMeshes } from '../renderer/groveLaunch.ts'
import { approachingLand, branchTriangle, fieldTriangle, limbTriangle } from '../renderer/shore'
import { company, drought, shading } from './company'
import { grown as genes, like, natives, wooded } from '../genesis/natives'
import { shrubReach } from '../genesis/kinds'
import { leaves as foliage } from '../genesis/leafview'
import { draw as drawSprigs, sprigCover } from '../genesis/sprigmap'
import { barkless, sprays } from '../genesis/spray'
import { blocks } from '../genesis/blocks'
import { frost, lawn } from '../genesis/lawn'
import { burden, crowns, limbs, type Source } from '../genesis/farview'
import { growingWoods, studyWoods } from '../genesis/woods'
import { longest, tipped } from '../genesis/fallen'
import type { Felled } from '../simulation/schema'
import { stood } from '../simulation/trees'
import { canopyOf, canopyUniforms } from '../light/canopy'
import { airflowOf, airUniforms } from '../particles/airflow'

import { contacts, maskExtent, maskSize, nursery, type Groundcover } from './groundcover'
import { plantShape, plantVertex, plantFragment } from './botany'
import { advance, finish } from '../view/slices'
import { follow, grain, seen as outputLens } from '../view/detail'
import type { refine } from './detail'
import { alive, elevation as heightOf, floored, smooth, type LandData } from './field'
import { treeShape, treeVertex, treeFragment } from './tree'
import { floorShape, floorVertex, floorFragment } from './bracken'
import { thickets, floorContacts } from './understorey'
import { inView } from './inview'
import { branchLayers, branchStep } from './branchLayers'

// The three crown passes use 0–2,
// grasses and inflorescences use 3–5, trees use 6, finer blades use 7–8,
// and the continuous woodland floor uses 9–15.
function shape(
  layer: number,
  species: number,
  grown: boolean,
): { positions: number[]; indices: number[]; traits?: number[]; normals?: number[] } {
  if (layer >= 9) return floorShape(layer)
  if (layer === 6 && grown) return grow(species)
  if (layer === 6 || layer === 6.5) return treeShape(species, layer === 6.5)
  if (layer >= 3) return plantShape(layer)
  const positions: number[] = [],
    indices: number[] = []
  const faces = layer === 0 ? 1 : layer === 1 ? 3 : 2
  for (let j = 0; j < faces; j++) {
    const a = j * 4
    positions.push(-0.5, 0, j, 0.5, 0, j, 0.5, 1, j, -0.5, 1, j)
    indices.push(a, a + 1, a + 2, a, a + 2, a + 3)
  }
  return { positions, indices }
}

// The two small CPU images are identical in every biome, without scene
// references. Retain only one immutable copy of each across world switches.
let sprayPixels: Uint8Array | undefined
let crownPixels: Uint8Array | undefined
let projected: Uint8Array | undefined
// Somewhere it is warm enough for a blade of grass.
function thaws(climate: Float32Array) {
  for (let k = 2; k < climate.length; k += 4) if (frost(climate[k]) < 0.9) return true
  return false
}

// Check both channels of eight contact texels at a time. Dense ground
// returns as soon as any stamp is present.
function unmarked(words: Uint32Array) {
  for (let i = 0; i < words.length; i += 4)
    if (words[i] | words[i + 1] | words[i + 2] | words[i + 3]) return false
  return true
}

/** Whether grass and litter grow blade by blade here. */
export function lawned(scene: Scene, climate: Float32Array, theme: LandData['theme']) {
  if (!thaws(climate)) return false
  // Forward lighting has no cover chart for the ground of dry sites.
  if (!pipelineOf(scene) && (theme === 'badlands' || theme === 'dune')) return false
  // At most seven vertex samplers for the lawn, and eight fragment plus
  // two vertex samplers when the ground has roads, litter and cloud shadows.
  const engine = scene.getEngine()
  const caps = engine.getCaps()
  return (
    engine.version >= 2 &&
    caps.textureFloat &&
    typeof Worker !== 'undefined' &&
    caps.maxVertexTextureImageUnits >= 7 &&
    caps.maxTexturesImageUnits >= 8 &&
    caps.maxCombinedTexturesImageUnits >= 10
  )
}
export function* stands(
  root: TransformNode,
  data: LandData,
  climate: Float32Array,
  relief: RawTexture,
  common: { defines: string[]; uniforms: string[]; samplers: string[] },
  /** Heights of the drawn tiles, from `footings.ts`. */
  drawn?: RawTexture,
  initial?: Sun,
  inherited?: readonly Patch[],
  pools = false,
) {
  const scene = root.getScene()
  const forest = alive(data), atlasSide = 1536, phyllo = forest ? 512 : 1
  const lively = !!pipelineOf(scene) && forest
  let ready: Ahead | undefined
  const forecast = lively && data.globe && !data.town && !data.port &&
    (globalThis.navigator?.hardwareConcurrency ?? 0) >= 6
  let source = standing(inherited, (scene.activeCamera?.globalPosition.x ?? 0) - root.position.x,
    (scene.activeCamera?.globalPosition.z ?? 0) - root.position.z, scene.getFrameId())
  const crop = yield* sow(
    data, climate, initial, forest && !crownPixels ? atlasSide : 0,
    () => new Worker(new URL('./sowing.worker.ts', import.meta.url), { type: 'module' }),
    (stop) => {
      const observer = root.onDisposeObservable.addOnce(stop)
      return () => root.onDisposeObservable.remove(observer)
    },
    forest && !sprayPixels ? phyllo : 0,
    lively ? () => { void drawSprigs() } : undefined,
    source,
    forecast ? worker => {
      ready = seedAhead(worker)
      root.onDisposeObservable.addOnce(ready.dispose)
    } : undefined,
    pools,
  )
  const { patches, shade, size } = crop
  const site = established(patches, data, source?.window)
  source = undefined
  crownPixels ??= crop.atlas
  sprayPixels ??= crop.shoots
  projected ??= crop.alpha
  const held = shading(data)
  yield
  // A warm station can still have no woody plants. Its grass, flowers,
  // and litter use their own shapes, never the tree cards or their shadows.
  const woodland = patches.length > 0
  // If there were no workers, start the shared sheets here instead.
  // Begin the branch survey while the light and meshes are assembled.
  if (lively && woodland) void drawSprigs()
  const study = lively && woodland ? studyWoods(4101) : undefined
  const stop = study && root.onDisposeObservable.addOnce(study.stop)
  const cover = new RawTexture(
    woodland ? shade : new Uint8Array(4),
    woodland ? size : 1,
    woodland ? size : 1,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  cover.name = 'Basin • canopy shadows'
  cover.wrapU = cover.wrapV = Texture.CLAMP_ADDRESSMODE
  const gaps = crop.gaps && RawTexture.CreateRTexture(
    crop.gaps, size / 8, size / 8, scene, false, false,
    Texture.NEAREST_SAMPLINGMODE, Constants.TEXTURETYPE_UNSIGNED_BYTE,
  )
  if (gaps) gaps.name = 'Basin • clear water between crowns'
  yield
  const traces = new Uint8Array(maskSize * maskSize * 2)
  const words = new Uint32Array(traces.buffer)
  let blank = true
  const shadows = new RawTexture(
    traces,
    maskSize,
    maskSize,
    Constants.TEXTUREFORMAT_RG,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  shadows.name = 'Basin • ground contact'
  shadows.wrapU = shadows.wrapV = Texture.CLAMP_ADDRESSMODE
  const focus = new Vector4(0, 0, maskExtent, 0)
  const trees = forest && woodland
  const atlasSize = trees ? atlasSide : 1
  yield
  const shoots = RawTexture.CreateRGBATexture(
    phyllo > 1 ? (sprayPixels ??= yield* shootMap(phyllo)) : new Uint8Array(8),
    phyllo,
    phyllo * 2,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  yield
  shoots.name = 'Basin • needle and leaf sprays'
  shoots.wrapU = shoots.wrapV = Texture.CLAMP_ADDRESSMODE
  const hire = lively ? gardener() : undefined
  const album = trees && lively && !hire ? portraits(scene, shoots) : undefined
  const atlas = RawTexture.CreateRGBATexture(
    atlasSize > 1 ? (crownPixels ??= yield* canopy(atlasSize)) : new Uint8Array(4),
    atlasSize,
    atlasSize,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  yield
  atlas.name = 'Basin • foliage'
  atlas.wrapU = atlas.wrapV = Texture.CLAMP_ADDRESSMODE
  const shadowFrame = new Vector4()
  const cascade =
    trees && floored(data) && crownPixels
      ? crownProjection(
          data,
          patches,
          (projected ??= opacity({ pixels: crownPixels, size: atlasSize })),
          held,
        )
      : undefined
  const fastLight = cascade
    ? new RawTexture(
        cascade.map,
        crownSize,
        crownSize,
        Constants.TEXTUREFORMAT_RG,
        scene,
        true,
        false,
        Texture.TRILINEAR_SAMPLINGMODE,
      )
    : undefined
  yield
  if (fastLight) {
    fastLight.name = 'Woodland • projected crowns'
    fastLight.wrapU = fastLight.wrapV = Texture.CLAMP_ADDRESSMODE
  }
  function heights(samples: Float32Array, size: number) {
    return RawTexture.CreateRTexture(
      samples,
      size,
      size,
      scene,
      false,
      false,
      Texture.NEAREST_SAMPLINGMODE,
      Constants.TEXTURETYPE_FLOAT,
    )
  }
  let elevation = heights(new Float32Array(1), 1)
  const terrain = drawn ?? heights(new Float32Array(1), 1)
  const bounds = new Vector4()
  const sheet = new Vector3(...(data.at ?? [0, 0]), coverExtent)
  const materials: ShaderMaterial[] = []
  /** Undergrowth that bends with the shared airflow. */
  const windy: ShaderMaterial[] = []
  /** Shapes that carry snow but do not bend with the airflow. */
  const dusted: ShaderMaterial[] = []
  const turf =
    lawned(scene, climate, data.theme)
      ? lawn(root, data, climate, common, cover, sheet, terrain, lively, patches)
      : undefined
  if (turf) materials.push(...turf.materials)
  if (ready && !turf) {
    ready.dispose()
    ready = undefined
  }
  yield
  const streams = new Set<Buffer>()
  let arrival = hire && site && patches.some((p) => p.added !== undefined) ? 0 : 1
  let elapsed = hire && site && patches.some((p) => p.advancing) ? 0 : settling
  const progress = new Vector2(arrival, elapsed)
  let painted: { mesh: Mesh; mat: ShaderMaterial } | undefined
  let branchMaterial: ShaderMaterial | undefined
  const groveMeshes: GroveMeshes = {}
  function layer(name: string, index: number, species = 0) {
    const mesh = new Mesh(name, scene)
    const { positions, indices, traits, normals } = shape(index, species, lively)
    mesh.setVerticesData('position', positions)
    if (traits) mesh.setVerticesData('trait', traits, false, 4)
    if (normals) mesh.setVerticesData('treeNormal', normals, false, 3)
    mesh.setIndices(indices)
    mesh.isPickable = false
    mesh.parent = root
    mesh.alwaysSelectAsActiveMesh = true
    mesh.isVisible = false
    mesh.metadata = { skipRadiance: true }
    const [drawn, lit] =
      index >= 9
        ? ([{ vertexSource: floorVertex, fragmentSource: floorFragment }, growth.undergrowth] as const)
        : index === 6 || index === 6.5
          ? ([{ vertexSource: treeVertex, fragmentSource: treeFragment }, growth.boughs] as const)
          : traits
            ? ([{ vertexSource: plantVertex, fragmentSource: plantFragment }, growth.blades] as const)
            : ([{ vertexSource, fragmentSource }, growth.cards] as const)
    const plain = pipelineOf(scene) ? lit(drawn) : drawn
    const own = index === 0 && hire
    const airy = !own && (index >= 9 || !!traits)
    const snowed = index > 0 && !!pipelineOf(scene)
    const shader = index < 0 && hire ? blocks(plain) : own ? crowns(plain) : snowed ? growth.snowy(plain) : plain
    const mat = new ShaderMaterial(name, scene, shader, {
      ...common,
      attributes: [
        'position',
        ...(own ? ['pick'] : ['origin', 'detail']),
        ...(traits ? ['trait'] : []),
        ...(normals ? ['treeNormal'] : []),
      ],
      uniforms: [...common.uniforms, 'layer', 'planting', 'bounds', 'extent', 'nested', 'focus', ...(own || index >= 9 ? ['detailGrain'] : []), ...(own ? ['plantFrame', 'treeDensity', 'sprigCover', ...canopyUniforms, ...airUniforms] : airy ? airUniforms : []), ...(snowed ? canopyUniforms : [])],
      samplers: [...common.samplers, 'relief', 'atlas', 'heightfield', 'terrain', 'cover', 'shoots', 'shadows', ...(own ? ['bodies', 'habits', 'records', 'plots', 'roots'] : lively ? ['crownTone', 'crownShape'] : [])],
    })
    if (lively && !own) mat.setTexture('crownTone', album?.tone ?? atlas).setTexture('crownShape', album?.shape ?? atlas)
    if (own) painted = { mesh, mat }
    if (index === 1) branchMaterial = mat
    if (index === 6 && lively) groveMeshes.timber ??= mesh
    if (index === 0 || index === 1) mat.setVector2('planting', progress)
    if (airy) windy.push(mat)
    if (snowed) dusted.push(mat)
    if (index >= 9) follow(mat).setTexture('shadows', shadows).setVector4('focus', focus)
    mat.setTexture('shoots', shoots).setTexture('cover', cover).setVector3('extent', sheet)
    mat
      .setFloat('layer', index === 7 || index === 8 ? 3 : index)
      .setTexture('atlas', atlas)
      .setTexture('relief', relief)
    mat.setTexture('heightfield', elevation).setTexture('terrain', terrain).setVector4('bounds', bounds)
    mat.backFaceCulling = false
    mesh.material = mat
    materials.push(mat)
    mesh.setEnabled(false)
    let stream: Buffer | undefined,
      room = 0
    return (items: (Float32Array | number[])[]) => {
      const count = items.reduce((n, list) => n + list.length, 0)
      // The second crown pass is already packed. Keep the last complete
      // upload for context restoration. A restore can shrink the capacity
      // to that upload, so check the actual buffer before reusing it.
      if (stream && index === 1 && count && count * 4 <= (stream.getBuffer()?.capacity ?? 0)) {
        stream.update(items[0] as Float32Array)
        mesh.setEnabled(true)
        mesh.forcedInstanceCount = count / 8
        return
      }
      // The list of clumps in view changes as the camera turns. Its buffer stays.
      if (stream && index === 2 && count && count <= room && items.length === 1) {
        stream.updateDirectly(items[0] as Float32Array, 0, count / 8)
        mesh.setEnabled(true)
        mesh.forcedInstanceCount = count / 8
        return
      }
      if (stream) {
        streams.delete(stream)
        stream.dispose()
        stream = undefined
      }
      mesh.setEnabled(count > 0)
      if (!count) return
      room = index === 2 ? Math.ceil(count / 8 / 4096) * 4096 * 8 : count
      const entries = index === 1 ? items[0] as Float32Array : new Float32Array(room)
      if (index !== 1) {
        let at = 0
        for (const item of items) {
          entries.set(item, at)
          at += item.length
        }
      }
      stream = new Buffer(scene.getEngine(), entries, index === 1 || index === 2, 8, false, true)
      streams.add(stream)
      mesh.setVerticesBuffer(stream.createVertexBuffer('origin', 0, 4, 8, true))
      mesh.setVerticesBuffer(stream.createVertexBuffer('detail', 4, 4, 8, true))
      mesh.forcedInstanceCount = count / 8
    }
  }
  // Unique trees bring their own table of records, in `woods.ts`.
  if (trees) layer('Canopy', 0)(hire ? [] : patches.map((p) => p.trees))
  const branches = trees ? layer('Branch layers', 1) : undefined
  const grass = trees ? layer('Understory', 2) : undefined
  if (trees) yield
  const blades = forest ? layer('Sward', 3) : undefined
  if (blades) yield
  const mantle = forest ? layer('Close tussocks', 8) : undefined
  if (mantle) yield
  const leaves = forest ? layer('Grass blades', 7) : undefined
  if (leaves) yield
  const flowers = forest ? layer('Wildflower colonies', 4) : undefined
  const reeds = forest ? layer('Sedge and sage', 5) : undefined
  const species = ['Spruce', 'Fir', 'Larch', 'Aspen', 'Juniper', 'Sagebrush']
  const timber: ReturnType<typeof layer>[] = []
  if (trees)
    for (const [i, name] of species.entries()) {
      yield
      timber.push(layer(name, 6, i === 5 ? 6 : i))
    }

  // Portraits take over where the near trees end.
  const mediumTrees: typeof timber = []
  if (cascade && !lively)
    for (const [i, name] of species.slice(0, 4).entries()) {
      yield
      mediumTrees.push(layer(name + ' boughs', 6.5, i))
    }
  const sharedBranches = branchLayers(genes, lively)
  let canopyKey = ''
  function approaches(x: number, y: number, z: number) {
    if (!mediumTrees.length) return
    // Select from the cell centre, regardless of our entry heading. Even
    // at a corner, 149 m of visible boughs + 11 sqrt(3) m fits inside 171 m.
    x = Math.round(x / 22) * 22
    y = Math.round(y / 22) * 22
    z = Math.round(z / 22) * 22
    const key = x + ' ' + y + ' ' + z
    if (canopyKey === key) return
    canopyKey = key
    const timber: number[][] = mediumTrees.map(() => [])
    for (const p of patches) {
      if (Math.abs(p.x - x) > 373 || Math.abs(p.z - z) > 373 || y > p.yMax + 171 || y < p.yMin - 171)
        continue
      const t = p.trees
      for (let i = 0; i < t.length; i += 8) {
        if (t[i + 7] > 3 || t[i + 3] < 4.5) continue
        const e = t[i] - x,
          w = t[i + 1] - y,
          s = t[i + 2] - z
        if (e * e + w * w + s * s > 171 ** 2) continue
        const out = timber[t[i + 7]]
        for (let j = 0; j < 8; j++) out.push(t[i + j])
      }
    }
    for (const [i, draw] of mediumTrees.entries()) draw([timber[i]])
  }
  // Near trees with a body of their own. Until they arrive the tree's own
  // branches or crown remain visible, including open species such as palms.
  const laden: ShaderMaterial[] = []
  const dry = drought(data)
  function grown(name: string, attributes: string[], table: string[], change = (s: Source) => s) {
    const source = burden(sprays(growth.boughs({ vertexSource: treeVertex, fragmentSource: treeFragment })))
    const mat = new ShaderMaterial(name, scene, change(source), {
      ...common,
      attributes,
      uniforms: [...common.uniforms, 'layer', 'bounds', 'extent', 'nested', 'focus', 'detailGrain', 'plantFrame', 'treeDensity', 'sprigCover', 'meadowLayer', 'meadowLimit', ...canopyUniforms, ...airUniforms],
      samplers: [...common.samplers, 'heightfield', 'terrain', 'cover', 'roots', ...table],
    })
    mat.setTexture('cover', cover).setVector3('extent', sheet).setFloat('layer', 6)
    mat.setTexture('heightfield', elevation).setTexture('terrain', terrain).setVector4('bounds', bounds)
    mat.backFaceCulling = false
    materials.push(mat)
    laden.push(mat)
    return mat
  }
  /** `leaves`: how many a tree holds, and how many are drawn in all. */
  function own(name: string, slots: number, room: number, fine: boolean, leaves?: readonly [room: number, most: number]) {
    const blank = (name: string) => {
      const mesh = new Mesh(name, scene)
      mesh.isPickable = false
      mesh.parent = root
      mesh.alwaysSelectAsActiveMesh = true
      mesh.metadata = { skipRadiance: true }
      return mesh
    }
    const mesh = blank(name),
      crown = leaves && blank(name + ' • leaves')
    const shown = crown && { mesh: crown, material: grown(crown.name, ['sheaf'], ['leafage', 'sprigs'], foliage(leaves[0])), room: leaves[0], most: leaves[1] }
    const mat = grown(name, ['position', 'own', 'trait', 'treeNormal'], [], leaves ? undefined : barkless)
    const plot = grove(scene, mesh, mat, slots, room, fine, 4101, hire!, dry, shown)
    mesh.material = mat
    if (shown) shown.mesh.material = shown.material
    if (!fine) {
      if (leaves) groveMeshes.trees = mesh
      else groveMeshes.herbs = mesh
    }
    return plot
  }
  type Plot = ReturnType<typeof grove>
  // At most 595,000 triangles when every slot is full: 290 for the leaves of
  // trees, about 110 for their wood, 67 and 44 for the plants below them.
  const slots = { trees: 8, herbs: 14 }
  yield
  const close20 = trees && hire ? own('Grown trees', slots.trees, 6144, true, [32768, 48000]) : undefined
  if (close20) yield
  const close55 = trees && hire ? own('Grown trees further off', 100, 1200, false, [8192, 25000]) : undefined
  if (close55) yield
  const herb10 = trees && hire ? own('Grown plants', slots.herbs, 2400, true) : undefined
  if (herb10) yield
  const herb40 = trees && hire ? own('Grown plants further off', 100, 220, false) : undefined
  if (herb40) yield
  // Every tree beyond them, from its own branches and then its own outline.
  // Flowers, ferns and reeds, including the first tufts before workers answer.
  const friends = hire && company(data)
  const shelf = hire && stock(scene, (mesh) => {
    mesh.parent = root
    return grown('Meadow plants', ['position', 'origin', 'detail', 'plot'], ['stock'], (s) => stocked(barkless(s)))
  }, 4101, hire, dry)
  yield
  const crowd = { plants: [] as (Float32Array | number[])[], reeds: new Set<ArrayLike<number>>(), x: Infinity, y: 0, z: 0 }
  let horizon: Groundcover | undefined
  function gather(x: number, y: number, z: number, fresh = false) {
    if (!shelf || (!fresh && !shelf.refresh && Math.hypot(x - crowd.x, y - crowd.y, z - crowd.z) < 1.5)) return
    Object.assign(crowd, { x, y, z })
    shelf.show(crowd.plants, x, y, z, (species) => natives[species].genome.height_m, crowd.reeds, horizon)
  }
  const wild = hire && painted ? yield* growingWoods(scene, patches, painted.mesh, painted.mat, () => grown('Trees from branches', ['corner', 'plot'], ['limbs', 'sprigs'], limbs), 4101, dry, study, inherited) : undefined
  if (shelf && approachingLand(root, data)) {
    const approach: LaunchPlant[] = []
    if (turf?.field) approach.push({ material: turf.field, triangle: fieldTriangle })
    if (wild) approach.push({ material: wild.material, triangle: limbTriangle })
    if (branchMaterial) approach.push({ material: branchMaterial, triangle: branchTriangle })
    prepareSeedHeads(root, shelf.meshes[3], seedHeadTriangle, approach)
  } else if (shelf && data.theme === 'badlands') prepareSeedHeads(root, shelf.meshes[3], seedHeadTriangle)
  else if (shelf) {
    if (turf) groveMeshes.heads = { source: shelf.meshes[3], triangle: seedHeadTriangle }
    prepareGroves(root, data, patches, groveMeshes)
  }
  inherited = undefined
  if (wild) {
    laden.push(painted!.mat)
    for (const mesh of wild.meshes) mesh.parent = root
    wild.last()
    ;(window as unknown as { __woods: unknown }).__woods = wild.stats
  }
  // Trees that a ship broke. They stay whole and lie where they fell.
  type Down = { of: Felled; end: number; still: boolean }
  const down = new Map<number, Down>()
  /** A lying tree is drawn from this far. */
  const lies = 240
  let broken: readonly Felled[] = [],
    since = 0
  function fell(list: readonly Felled[], time_s: number) {
    const same = list.length === broken.length && list.every((f, i) => f.at[0] === broken[i].at[0] && f.at[1] === broken[i].at[1] && f.time_s === broken[i].time_s)
    if (same && (time_s === since || [...down.values()].every((d) => d.still))) return
    since = time_s
    if (!same) {
      broken = list
      down.clear()
      for (const of of list) {
        const [x, z] = of.at
        for (const [i, p] of patches.entries()) {
          if (Math.abs(p.x - x) > 200 || Math.abs(p.z - z) > 200) continue
          for (let k = 0; k < p.trees.length; k += 8) {
            if (!stood(of, p.trees[k], p.trees[k + 2])) continue
            // The ground along the trunk, and the crown that holds its end up.
            const long = 0.7 * of.height_m
            const rise = heightOf(data, x + of.way[0] * long, z + of.way[1] * long) - heightOf(data, x, z)
            down.set(i * 65536 + k / 8, { of, end: Math.max(0.6, Math.PI / 2 - Math.atan2(rise, long) - 0.06), still: false })
          }
        }
      }
      wild?.hide(down.keys())
      if (focus.w) groves(...last)
    }
    const poses = new Map<number, [number, number, number]>()
    for (const [id, d] of down) {
      const { of } = d
      const seconds = Math.max(0, time_s - of.time_s)
      d.still = seconds > longest
      poses.set(id, [of.way[0], of.way[1], tipped(of.height_m, of.speed_m_s, seconds, d.end)])
    }
    for (const plot of [close20, close55]) if (plot) plot.lean(poses)
  }
  const last: [number, number, number, number | null] = [0, 0, 0, null]
  let planted = new Map<number, number>()
  if (hire) (window as unknown as { __grove: unknown }).__grove = hire.stats
  // Trees that arrive together are taken up together.
  let due = 0
  if (hire)
    hire.onArrival = () => {
      if (due) return
      due = window.setTimeout(() => {
        due = 0
        if (focus.w) {
          groves(...last)
          gather(crowd.x, crowd.y, crowd.z, true)
        }
      }, 60)
    }
  function groves(x: number, y: number, z: number, angle: number | null) {
    if (!timber.length) return
    last.splice(0, 4, x, y, z, angle)
    const near: Near[] = []
    const herbs: Near[] = []
    const trees: number[][] = timber.map(() => [])
    const east = angle === null ? 0 : Math.cos(angle * 0.25),
      south = angle === null ? 0 : Math.sin(angle * 0.25)
    for (const [patch, p] of patches.entries()) {
      if (Math.abs(p.x - x) > 272 || Math.abs(p.z - z) > 272) continue
      for (let i = 0; i < p.trees.length; i += 8) {
        if (p.trees[i + 7] === 7) continue
        if ((arrival < 1 || elapsed < settling) && !resolved(p, i / 8, arrival, elapsed)) continue
        const dx = p.trees[i] - x,
          dy = p.trees[i + 1] - y,
          dz = p.trees[i + 2] - z
        const far = dx * dx + dy * dy + dz * dz
        if (far > 55 * 55 || east * dx + south * dz < -12) continue
        const id = patch * 65536 + i / 8
        if (down.has(id)) continue
        const kind = p.trees[i + 7],
          tall = p.trees[i + 3]
        if (hire && wooded(kind, tall)) {
          near.push({ id, record: p.trees, at: i, far })
          continue
        }
        if (hire && kind >= genes) {
          // The selection centre moves on an 8 m grid. Bring in the next
          // strip before a root crosses the shader's fade interval.
          if (far < (shrubReach(kind, tall) + 8) ** 2) herbs.push({ id, record: p.trees, at: i, far })
          continue
        }
        const bucket = trees[like(kind)]
        for (let k = i; k < i + 8; k++) bucket.push(p.trees[k])
      }
    }
    for (const id of down.keys()) {
      const record = patches[Math.floor(id / 65536)].trees,
        at = (id % 65536) * 8
      const far = Math.hypot(record[at] - x, record[at + 1] - y, record[at + 2] - z)
      // They come before standing trees that far off, which have other forms.
      if (far < lies) near.push({ id, record, at, far: Math.min(far, 22 + far / 8) ** 2 })
    }
    if (close20 && close55) {
      /** The nearest in full, the rest in fewer quads. */
      const share = (list: Near[], fine: Plot, coarse: Plot, to: number, slots: number, small = false) => {
        list.sort((a, b) => a.far - b.far)
        const first = list.filter((n) => n.far < to * to).slice(0, slots)
        fine.want(first)
        const full = new Set(first.filter((n) => fine.has(n.id)).map((n) => n.id))
        const other = list.filter((n) => !full.has(n.id))
        coarse.want(other)
        const live = other.filter((n) => coarse.has(n.id)).map((n) => n.id)
        const ids = [...full, ...live]
        if (small) {
          const frame = scene.getFrameId()
          planted = new Map(ids.map((id) => [id, planted.get(id) ?? frame]))
        }
        fine.show([...full], small ? planted : undefined)
        coarse.show(live, small ? planted : undefined)
        return new Set(ids)
      }
      const grown = share(near, close20, close55, 22, slots.trees)
      if (herb10 && herb40)
        for (const id of share(herbs, herb10, herb40, 12, slots.herbs, true)) grown.add(id)
      if (wild) wild.close(grown, planted)
      else for (const n of near)
        if (!grown.has(n.id) && !down.has(n.id) && natives[n.record[n.at + 7]].form === 'boughs')
          for (let k = 0; k < 8; k++) trees[like(n.record[n.at + 7])].push(n.record[n.at + k])
    }
    timber.forEach((draw, i) => draw([trees[i]]))
  }
  yield
  const groundLayer =
    floored(data) ? thickets(data, patches, hire && ((kind) => wooded(kind, 9)), friends, !!shelf, ready) : undefined
  const brush: typeof timber = []
  if (groundLayer) {
    for (const name of ['Turf and leaves', 'Grassy banks', 'Ferns', 'Root systems', 'Fallen wood', 'Heath', 'Bilberry shoots']) {
      yield
      brush.push(layer(name, brush.length + 9))
    }
  }
  yield
  const local = nursery(data, friends, !turf, ready)
  let outer: ReturnType<typeof extend> | undefined
  let goal = { x: 0, z: 0, range: 0 }
  let centreX = Infinity, centreZ = Infinity, centreRange = 0
  function* extend(x: number, z: number, range: number) {
    horizon = yield* local.horizon(x, z, range)
    centreX = x
    centreZ = z
    centreRange = range
    crowd.x = Infinity
  }
  function distant(x: number, z: number, height: number, range: number) {
    if (!shelf) return
    const next = ready?.arrivals()
    // Start preparing while still above their longest approach, before
    // nearby roots and contact shadows ask for time on the same frame.
    if (height > range + 64) {
      if (horizon) {
        horizon = undefined
        centreRange = 0
        gather(x, here.y, z, true)
      }
      outer = undefined
      return
    }
    const a = Math.round(x / 16) * 16, b = Math.round(z / 16) * 16
    // Discard stale replies on turns or a zoom. A completed patch replaces
    // only a more distant one. The local generator can still finish if the
    // worker is late, a packet fills up or the camera comes to a stop.
    if (next && betterBeds(next, x, z, range, centreX, centreZ, centreRange)) {
      outer = undefined
      horizon = local.receive(next)
      centreX = next.x
      centreZ = next.z
      centreRange = range
      crowd.x = Infinity
      return
    }
    if (outer && staleBeds(goal, x, z, range, centreX, centreZ, centreRange)) outer = undefined
    if (!outer && (a !== centreX || b !== centreZ || range !== centreRange)) {
      // On a cold start publish the central beds first. The next survey
      // keeps these exact objects and adds the rest as time permits.
      goal = { x: a, z: b, range: horizon ? range : 64 }
      outer = extend(a, b, goal.range)
    }
    if (outer && advance(outer, 0.55)) outer = undefined
  }
  const light = initial ? new Vector3(initial.x, initial.y, initial.z) : Vector3.Up(),
    ahead = Vector3.Forward(true)
  let close = '',
    previous = '',
    below = false,
    lightDirty = !!initial
  yield
  const growBed = trees ? undergrowth(data, !hire, !turf) : undefined
  const clumps = growBed ? inView((i, j) => ready?.clumps(i, j) ?? growBed(i, j), bedSide, clumpReach) : undefined
  /** Plants that are on their way, and where the camera is meanwhile. */
  let planting: ReturnType<typeof plant> | undefined
  const here = { x: 0, y: 0, z: 0 }
  const passage = passingGround(data, 0.48 * maskExtent), edges = new Float64Array(12)
  function ground(x: number, y: number, z: number) {
    const h = heightOf(data, x, z)
    const above = Math.abs(y - h)
    const needed = passage.move(x, y, z, cameraEdges(scene.activeCamera, edges))
    wild?.forecast(needed)
    const passed = above > 59 && above <= 87 && !!turf && !!shelf && !down.size && passage.outside()
    // The outer seed heads, tall grass, tree crowns and shrubs keep
    // their own selection and continue even when the inner disk misses.
    const range = shelf ? herbRange() : 0
    if (ready) {
      // A survey can be drawn for the first time many frames after its
      // creation. Put the ring under the live camera before that handoff.
      const live = root.isEnabled()
      ready.move(x, z, live && !passed ? above : Infinity, live && below, above <= range + 64 ? range : 0)
    }
    here.x = x
    here.y = y
    here.z = z
    distant(x, z, above, range)
    if (above > 87 || passed) {
      if (close) {
        blades?.([])
        leaves?.([])
        mantle?.([])
        flowers?.([])
        reeds?.([])
        for (const draw of timber) draw([])
        close20?.show([])
        close55?.show([])
        wild?.close([])
        planted.clear()
        herb10?.show([])
        herb40?.show([])
        crowd.plants = []
        crowd.reeds.clear()
        gather(x, y, z, true)
        for (const draw of brush) draw([])
        close = ''
        planting = undefined
        focus.w = 0
      }
      return
    }
    const a = Math.round(x / 8) * 8,
      b = Math.round(z / 8) * 8
    const camera = scene.activeCamera!
    const gaze = camera.getDirection(ahead)
    const cull =
      Math.abs(gaze.y) < 0.49 && camera.fov < 0.91 && scene.getEngine().getAspectRatio(camera) < 2.15
    const angle = cull ? Math.round(Math.atan2(gaze.z, gaze.x) * 4) : null
    const c = Math.round(y / 8) * 8
    const key = a + ' ' + b + ' ' + angle + ' ' + c
    if (!planting && (key !== close || lightDirty)) {
      lightDirty = false
      planting = plant(a, b, c, angle, Math.abs(c - h) < 52)
      close = key
    }
    // More time the further the camera is from what stands there now.
    const behind = focus.w ? Math.hypot(x - focus.x, z - focus.y) : Infinity
    if (planting && advance(planting, Math.min(8, 1.5 + behind / 6))) planting = undefined
  }
  /** Plants around a place, in pieces. What stood there before stays until
   * all of the new is ready. */
  function* plant(a: number, b: number, c: number, angle: number | null, low: boolean) {
    // Keep the small root stock around a turning camera. The shelf culls
    // geometry against the current lens, including roll, on the draw frame.
    const plants = yield* local(
      a,
      b,
      shelf || angle === null ? 0 : Math.cos(angle * 0.25),
      shelf || angle === null ? 0 : Math.sin(angle * 0.25),
    )
    yield* contacts(traces, plants, a, b, light)
    const floor = groundLayer && (yield* groundLayer(a, c, b, angle, low))
    if (floor) {
      yield* floorContacts(traces, floor, a, b, light)
      yield
      brush[0](turf ? [] : [floor.near])
      brush[1](turf ? [] : [floor.far])
      brush[2](shelf ? [] : [floor.bracken])
      // Grown trees bring their own roots.
      brush[3](hire ? [] : [floor.roots])
      brush[4]([floor.debris])
      // Grown bushes and herbs stand there instead.
      brush[5](shelf ? [] : [floor.heath])
      brush[6](shelf ? [] : [floor.shoots])
    }
    focus.set(a, b, maskExtent, 1)
    // A blank receiver stays blank when only its origin moves.
    const empty = unmarked(words)
    if (!blank || !empty) shadows.update(traces)
    blank = empty
    // Choose the curvature resolution by actual viewer distance. Snap the
    // selection more loosely than the shape to keep silhouettes continuous.
    const long: number[] = [],
      medium: number[] = [],
      fine: number[] = []
    const dx = angle === null ? 0 : Math.cos(angle * 0.25),
      dz = angle === null ? 0 : Math.sin(angle * 0.25)
    const visible = (list: Float32Array[], to: number) => {
      const result: number[] = []
      for (const block of list)
        for (let k = 0; k < block.length; k += 8) {
          const u = block[k] - a,
            v = block[k + 1] - c,
            w = block[k + 2] - b
          const r = u * u + v * v + w * w
          if (r > to * to || u * dx + w * dz < -6) continue
          const bucket = list === plants.grasses ? (r < 42 ? fine : r < 221 ? medium : long) : result
          for (let j = k; j < k + 8; j++) bucket.push(block[j])
        }
      return result
    }
    visible(plants.grasses, 39)
    blades?.([long])
    leaves?.([medium])
    mantle?.([fine])
    if (shelf) {
      crowd.plants = [...plants.flowers, ...plants.reeds, ...(floor ? [floor.bracken] : [])]
      crowd.reeds = new Set(plants.reeds)
      gather(here.x, here.y, here.z, true)
    } else {
      flowers?.([visible(plants.flowers, 39)])
      reeds?.([visible(plants.reeds, 60)])
    }
    yield
    groves(a, c, b, angle)
  }
  // Babylon may have restored the shared bytes partway through a stamp.
  const restored = scene.getEngine().onContextRestoredObservable.add(() => { blank = false })
  const cancelled = root.onDisposeObservable.addOnce(() => restored.remove())
  return {
    materials,
    patches,
    turf,
    cover,
    gaps,
    shadows,
    course: passage.course,
    focus,
    fastLight,
    shadowFrame,
    // Nested addresses use the centre of this rectangle. Adjust the
    // visible rim without uploading the height texture a second time.
    footprint: bounds,
    place(surface?: ReturnType<typeof refine>) {
      if (surface) {
        const { east, south, heights: field } = surface
        const n = east.length
        if (elevation.getSize().width === n) elevation.update(field)
        else {
          elevation.dispose()
          elevation = heights(field, n)
        }
        bounds.set(east[0], south[0], east[n - 1], south[n - 1])
      } else bounds.setAll(0)
      for (const mat of materials)
        mat
          .setTexture('heightfield', elevation)
          .setVector4('bounds', bounds)
          .setFloat('nested', surface?.nested ? 1 : 0)
    },
    /** True heights for the records on a square of ground, for whatever is
     * chosen or shaded by distance. The pictures read the drawn tile. */
    settle(x: number, z: number, size: number, height: (x: number, z: number) => number) {
      for (const p of patches) {
        if (p.x + 192 < x || p.x - 192 > x + size || p.z + 192 < z || p.z - 192 > z + size) continue
        const list = p.trees
        for (let i = 0; i < list.length; i += 8) {
          const u = list[i] - x,
            v = list[i + 2] - z
          if (u >= 0 && v >= 0 && u < size && v < size) list[i + 1] = height(list[i], list[i + 2])
        }
      }
    },
    fell,
    shade(x: number, y: number, z: number) {
      finish(this.shading(x, y, z))
    },
    *shading(x: number, y: number, z: number) {
      if (initial) {
        initial = undefined
        if (light.equalsToFloats(x, y, z)) return
      }
      light.set(x, y, z)
      lightDirty = true
      if (!woodland) return
      yield* castingCrowns(patches, shade, size, x, y, z, data.at, held)
      yield
      cover.update(shade)
    },
    update() {
      const camera = scene.activeCamera?.globalPosition
      if (!camera) return
      const x = camera.x - root.position.x,
        y = camera.y - root.position.y,
        z = camera.z - root.position.z
      if (cascade && fastLight) {
        const cx = x - 0.52 * camera.x,
          cz = z - 0.52 * camera.z
        const local = y - heightOf(data, cx, cz)
        if (cascade.update(cx, cz, light, local < 515)) fastLight.update(cascade.map)
        const p = cascade.origin
        const strength = smooth((515 - local) / 227)
        shadowFrame.set(p.x, p.y, p.z * strength, p.w * strength)
      }
      const lens = scene.activeCamera!
      // Survey work can lead the camera by several seconds. Advance only
      // after this stand is actually unveiled, never during preparation.
      if ((arrival < 1 || elapsed < settling) && site && painted?.mesh.isVisible && root.isEnabled()) {
        const frame = scene.getFrameId()
        site.shown ??= frame
        if (arrival < 1) arrival = Math.min(1, (frame - site.shown) / settling)
        if (elapsed < settling) elapsed = Math.min(settling, frame - (site.sampled ?? frame))
        progress.set(arrival, elapsed)
        if (arrival === 1 && elapsed === settling && focus.w) groves(...last)
      }
      const cone = Math.atan(Math.tan(lens.fov / 2) * Math.hypot(1, scene.getEngine().getAspectRatio(lens)))
      const low = () => {
        if (!below || !clumps) return
        // More time after a jump, when hundreds of squares are missing.
        clumps.advance(x, z, Math.min(6, 1 + clumps.waiting / 60))
        const list = clumps.show(x, y, z, lens.getDirection(ahead), cone)
        if (list) grass?.([list])
      }
      const flow = airflowOf(scene), pending = sprigCover(scene)
      for (const mat of windy) flow.bind(mat)
      for (const mat of dusted) canopyOf(scene).bind(mat)
      for (const mat of laden) {
        mat.setFloat('detailGrain', grain()).setFloat('plantFrame', scene.getFrameId())
          .setFloat('treeDensity', flow.density_kg_m3).setFloat('sprigCover', pending)
        canopyOf(scene).bind(mat)
        flow.bind(mat)
      }
      approaches(x, y, z)
      ground(x, y, z)
      if (close || horizon) gather(x, y, z)
      // Upload the list of live replacements in the same frame as the
      // close meshes, including removals when leaving the ground.
      wild?.update(x, y, z, lens.getDirection(ahead), cone, arrival, elapsed)
      turf?.update(x, y, z, outputLens().pixel)
      if (!branches || !grass || !clumps) return
      const i = Math.round(x / branchStep),
        j = Math.round(z / branchStep),
        h = Math.round(y / branchStep)
      const key = i + ' ' + j + ' ' + h
      const near = key === previous ? undefined : patches.filter(
        (p) => Math.hypot(p.x - x, p.z - z, Math.max(0, y - p.yMax, p.yMin - y)) < 795,
      )
      const batch = sharedBranches(near, i * branchStep, j * branchStep, lens.getDirection(ahead), cone)
      if (batch) branches([batch])
      if (!near) return low()
      previous = key
      const lower = near.some(
        (p) => Math.abs(p.x - x) < 476 && Math.abs(p.z - z) < 476 && y < p.yMax + 242,
      )
      if (!lower && below) {
        grass([])
        clumps.forget()
      }
      below = lower
      low()
    },
    dispose() {
      root.onDisposeObservable.remove(cancelled)
      restored.remove()
      if (stop) root.onDisposeObservable.remove(stop)
      ready?.dispose()
      for (const buffer of streams) buffer.dispose()
      clearTimeout(due)
      hire?.dispose()
      turf?.dispose()
      close20?.dispose()
      close55?.dispose()
      herb10?.dispose()
      herb40?.dispose()
      shelf?.dispose()
      wild?.dispose()
      elevation.dispose()
      if (!drawn) terrain.dispose()
      atlas.dispose()
      album?.dispose()
      shoots.dispose()
      cover.dispose()
      gaps?.dispose()
      shadows.dispose()
      fastLight?.dispose()
    },
  }
}
