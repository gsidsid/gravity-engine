import { bakeShell, shellBaked, shellMesh } from '../vessel/upload'
import { railworks } from './railworks/index'
import { mechanical } from './mechanical'
import { coolingVents } from './rooftops'
import { districtFinish, markReturns } from './materials/index.ts'
import { parts, fittings, units, type Unit } from './hardware'
import { castBuildings } from '../settlementLight/casters'
import type { LandData } from '../land/field'
import { registerRoadbed } from './roadbed'
import { Constants } from '@babylonjs/core/Engines/constants'
import '@babylonjs/core/Meshes/thinInstanceMesh'
import '@babylonjs/core/Shaders/ShadersInclude/instancesDeclaration'
import '@babylonjs/core/Shaders/ShadersInclude/instancesVertex'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Vector2, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import type { Scene } from '@babylonjs/core/scene'
import type { District } from '../simulation/sites'
import type { WorldKey } from '../simulation/worlds'
import { orders, platformMap, place, tileSize, type Lot, type Batch } from './survey'
import { catalog, radius, shape, region } from './works'
import { routeMapName } from './streets'
import { chartedPad } from './routes'
import { vertex, fragment } from './cladding'
import { pipelineOf } from '../light/pipeline'
import { bend } from '../land/curve'
import { settlements } from '../light/settlements'
import { finish, inAdvance, type Slices } from '../view/slices'
import { wallsOf } from '../light/facades'
import { chain, fading, grain, reach, stays } from '../view/detail'
import { distant } from './distant'

type Position = [east: number, altitude: number, south: number]
/** Installed fan throat in the land chart, before camera rebasing.
 * Position is [east, altitude above sea level, south] in metres, radius
 * is the unobstructed discharge radius in metres. District indexes the
 * original plan. Seed is stable per fan. These never follow camera LOD. */
export type Outlet = {
  position: Position
  radius: number
  district: number
  kind: 'cooling' | 'power'
  seed: number
}

function vents(batch: Batch, outlets: Outlet[]) {
  if (batch.family !== 'equipment') return
  const part = parts[batch.alt]
  if (part !== fittings.roof && part !== fittings.fan) return
  for (const lot of batch.lots) {
    const [x, z] = lot.block
    const seed =
      (Math.imul(Math.floor(x * 100), 0x7feb352d) ^ Math.imul(Math.floor(z * 100), 0x846ca68b)) >>> 0
    if (part === fittings.fan) {
      outlets.push({
        position: [x, lot.base + 1.205, z],
        radius: 5.32,
        district: lot.tile,
        kind: 'power',
        seed,
      })
      continue
    }
    const c = Math.cos(lot.turn),
      s = Math.sin(lot.turn)
    for (const dx of coolingVents)
      outlets.push({
        position: [x + c * dx, lot.base + 2.136, z - s * dx],
        radius: 1.094,
        district: lot.tile,
        kind: 'cooling',
        seed: (seed ^ (dx < 0 ? 0x9e3779b9 : 0)) >>> 0,
      })
  }
}

/** Anchors of the installed entrances. Lot.block[0,1] is the east,
 * south centre in chart metres. Local +Z points indoors, and local +X
 * maps to (cos(turn), -sin(turn)) in the chart. Owned by this plan. */
export type Fronts = { platform: Lot[]; lobby: Lot[]; service: Lot[] }

type Refresh = (time: number, eye: Position) => void

// The signed piece ID belongs to the material. A parked tender also
// affects the reflections in the lock and the shadows on its pavement.
// Size is what the eye would miss, in metres: the height of a whole object, or
// for fittings of something that stays, the width of what stands out on it. A
// whole object shrinks away at the end instead of vanishing.
type Treatment = {
  size?: number
  whole?: Chain
  /** Its own form in the chain. The one after it is made from its mesh. */
  form?: number
  piece?: number
  occupied?: number
  edges?: true
}
type Chain = ReturnType<typeof chain>
const nothing = 'nothing, it has shrunk away'
const tenders = chain(
  'Tender',
  [
    { name: 'mechanisms and trim', until: 16 },
    { name: 'bodywork', until: 6 },
    { name: 'boxes', until: 2 },
  ],
  nothing,
)
const hall = chain(
  'Entrance',
  [
    { name: 'frame', until: 6 },
    { name: 'boxes', until: 2 },
  ],
  nothing,
)
const single = chain('Small object', [{ name: 'itself', until: 2 }], nothing)
const transfer: Treatment = { piece: -5, occupied: -9, edges: true }
const stand: Treatment = { piece: -7, occupied: -8, edges: true }
const tender: Treatment = { piece: -6, edges: true, size: 2.5, whole: tenders }
const treatments: Partial<Record<Unit, Treatment>> = {
  service: transfer,
  locks: { ...transfer, size: 0.31 },
  ID: { size: 0.32, edges: true },
  freight: { piece: -14, size: 6.7, whole: hall, edges: true },
  stall: stand,
  approach: { ...stand, size: 0.23 },
  van: { ...tender, form: 0 },
  distantVan: { ...tender, form: 1 },
  roof: { edges: true },
  filters: { size: 0.79, edges: true },
  racking: { size: 1.54 },
  wiring: { size: 0.18, piece: -15, edges: true },
  controls: { size: 0.67, piece: -16, edges: true },
  lobby: { size: 5.4, whole: hall, piece: -17, edges: true },
  concierge: { size: 0.42, piece: -17, edges: true },
  platform: { size: 5.4, whole: hall, piece: -18, edges: true },
  dispatch: { size: 0.42, piece: -18, edges: true },
  fan: { size: 8.2 },
  grating: { size: 0.73, edges: true },
  climb: { size: 1, whole: single, edges: true },
  rung: { size: 0.8, whole: single, edges: true },
  aerial: { size: 0.73, edges: true },
  powerCart: { piece: -19, size: 1.8, whole: hall, edges: true },
  powerDetail: { piece: -19, size: 0.4, edges: true },
  guideLight: { piece: -20, size: 1.1, whole: single, edges: true },
  guideDetail: { piece: -20, size: 0.21, edges: true },
}
/** Reach of the fittings of whole buildings was judged by eye, through a lens
 * that showed one metre two pixels wide from here. */
const judged = 213

// All copies of a manufactured part share a mesh, visibility bake and
// material. Repack the fittings only when a building crosses the LOD limit.
// Freezing the full batch bounds also avoids a spatial scan per moving part.
function* assemble(
  root: TransformNode,
  material: ShaderMaterial,
  side: number,
  batch: Batch,
  shell: ReturnType<typeof shape>,
  world: WorldKey,
  collect: ReturnType<typeof castBuildings>['collect'],
): Slices<Refresh | undefined> {
  const { family, alt, stage, lots } = batch
  const mobile = stage === 'motion'
  const close = stage === 'services'
  const unit = family === 'equipment' ? units[alt] : undefined
  const treatment = unit ? treatments[unit] : undefined
  const fine = stage === 'fittings' || close || unit === 'fan'
  const apronUV = (tileSize - 2) / (tileSize * (radius * 2) * side)
  const piece =
    treatment?.piece ??
    (family === 'apron' && alt === 0
      ? apronUV
      : family === 'habitat'
        ? -1
        : family === 'cargo' || family === 'yards'
          ? -2
          : -3)
  const title =
    family === 'equipment'
      ? ' • ' + parts[alt].name
      : family === 'apron' || mobile || close
        ? ''
        : ' • ' + catalog(world)[family][alt].name
  const mesh = yield* shellMesh(
    shell,
    'District ' + family + ' ' + alt + ' ' + stage + title,
    root,
    root.getScene(),
    material,
  )
  if (pipelineOf(root.getScene())) {
    const walls = wallsOf(shell, radius / 10)
    mesh.setVerticesData('wallSpan', walls.span, false, 3)
    mesh.setVerticesData('wallAt', walls.at, false, 2)
  }
  if (treatment?.edges || family === 'yards') markReturns(mesh)
  mesh.isPickable = false
  mesh.metadata = { skipRadiance: true }
  const matrices = new Float32Array(lots.length * 16),
    marks = new Float32Array(lots.length * 4)
  function stamp(i: number, slot: number, into = marks) {
    const lot = lots[i]
    into[slot * 4] = ((lot.tile % side) + 0.5) / side
    into[slot * 4 + 1] = (Math.floor(lot.tile / side) + 0.5) / side
    // The extra integer identifies isolated sites without another
    // instance buffer. The fractional part still selects the finish.
    into[slot * 4 + 2] = lot.tint + (lot.outpost ? 2 : 0)
    into[slot * 4 + 3] = lot.parked ? (treatment?.occupied ?? piece) : piece
  }
  for (let i = 0; i < lots.length; i++) {
    place(matrices, i * 16, lots[i], mobile ? family : undefined, 0)
    stamp(i, i)
  }
  collect(batch, mesh, matrices)
  mesh.thinInstanceSetBuffer('matrix', matrices, 16, !fine && !mobile)
  mesh.thinInstanceSetBuffer('stamp', marks, 4, !fine)
  if (mobile && !fine) {
    mesh.alwaysSelectAsActiveMesh = true
    let previous = 0
    return (time) => {
      if (time === previous) return
      previous = time
      for (let i = 0; i < lots.length; i++) place(matrices, i * 16, lots[i], family, time)
      mesh.thinInstanceBufferUpdated('matrix')
    }
  }
  if (!fine) return
  const size = treatment?.size,
    whole = treatment?.whole,
    form = treatment?.form ?? 0
  const show = fit(mesh, lots, whole && size, (lot) => {
    if (whole && size) return whole.span(form, size)
    if (size) return [0, reach(size)]
    if ((family === 'cargo' || family === 'yards') && !close) return [0, 641 * (reach(1) / judged)]
    // Only the silhouette, folded roof and glazed mezzanine matter once
    // a loading aperture occupies a few pixels.
    const [, , u, v, h] = lot.block
    const range = close
      ? 427 + Math.min(667, Math.max(u, v) * 4.18)
      : 1080 + Math.min(2140, Math.max(u, v, h) * 5.91)
    return [0, range * (reach(1) / judged)]
  })
  if (!whole || !size || form !== whole.forms.length - 2) return show
  // The last form of a whole object: a few boxes in place of its parts.
  const [{ block, dimensions, embedded }] = lots
  const far = yield* distant(
    mesh,
    [
      dimensions?.[0] ?? block[2],
      (block[4] + (embedded ? 3.42 : 0)) / 2,
      dimensions?.[1] ?? block[3],
    ].map((v) => v / radius),
    size / 8,
  )
  far.thinInstanceSetBuffer('matrix', matrices.slice(), 16, false)
  far.thinInstanceSetBuffer('stamp', marks.slice(), 4, false)
  const beyond = fit(far, lots, size, () => whole.span(form + 1, size))
  return (time, eye) => {
    show(time, eye)
    beyond(time, eye)
  }

  /** Draw a mesh for the lots within a span of distances from the eye. With a
   * size, each shrinks onto its footing before it is too small to see. */
  function fit(
    mesh: Mesh,
    lots: Lot[],
    size: number | undefined,
    span: (lot: Lot) => [from: number, to: number],
  ): Refresh {
    const matrices = mesh._thinInstanceDataStorage.matrixData as Float32Array,
      visible = new Float32Array(lots.length),
      from = new Float64Array(lots.length),
      to = new Float64Array(lots.length)
    // Never submit all detailed vehicles before the first camera update.
    mesh.setEnabled(false)
    mesh.thinInstanceCount = 0
    // Only currently visible rotors require new transforms. Restore
    // their phase from absolute time, even after a long orbit or pause.
    const moving = mobile ? new Uint32Array(lots.length) : undefined
    let lastTime = 0
    function advance(time: number) {
      if (!moving || time === lastTime) return
      const n = mesh.thinInstanceCount
      if (!n) return
      lastTime = time
      for (let i = 0; i < n; i++) place(matrices, i * 16, lots[moving[i]], family, time)
      mesh.thinInstanceBufferUpdated('matrix')
    }
    let lastX = 0,
      lastY = 0,
      lastZ = 0,
      clearance = 0,
      lens = 0
    return (time, eye) => {
      // Distances follow the lens and the setting for detail.
      if (Math.abs(grain() / lens - 1) > 0.02 || !lens) {
        lens = grain()
        clearance = 0
        for (let i = 0; i < lots.length; i++) [from[i], to[i]] = span(lots[i])
      }
      if ((lastX - eye[0]) ** 2 + (lastY - eye[1]) ** 2 + (lastZ - eye[2]) ** 2 < clearance)
        return advance(time)
      lastX = eye[0]
      lastY = eye[1]
      lastZ = eye[2]
      let changed = false,
        margin = Infinity
      for (let i = 0; i < lots.length; i++) {
        const {
          block: [x, z, , , h],
          base,
        } = lots[i]
        const distance = Math.hypot(x - lastX, base + h * 0.5 - lastY, z - lastZ)
        const share =
          distance >= from[i] && distance < to[i]
            ? size
              ? Math.max(0.01, stays(size, distance))
              : 1
            : 0
        margin = Math.min(margin, Math.abs(distance - to[i]))
        if (from[i]) margin = Math.min(margin, Math.abs(distance - from[i]))
        // While it shrinks, a step of a hundredth of the way is not seen.
        if (size && share && share < 1) margin = Math.min(margin, 0.01 * distance)
        else if (size && share) margin = Math.min(margin, reach(size, fading.from) - distance)
        if (visible[i] !== share) {
          visible[i] = share
          changed = true
        }
      }
      // No camera closer than this margin can change a single assignment.
      clearance = Math.max(0, margin) ** 2
      if (!changed) return advance(time)
      lastTime = time
      let j = 0
      for (let i = 0; i < lots.length; i++)
        if (visible[i]) {
          if (moving) moving[j] = i
          const k = j * 16
          place(matrices, k, lots[i], moving ? family : undefined, time)
          if (visible[i] < 1) {
            for (let a = 0; a < 11; a++) matrices[k + a] *= visible[i]
            matrices[k + 13] = lots[i].base + (matrices[k + 13] - lots[i].base) * visible[i]
          }
          stamp(i, j++, mesh._userThinInstanceBuffersStorage.data.stamp as Float32Array<ArrayBuffer>)
        }
      mesh.setEnabled(j > 0)
      mesh.thinInstanceCount = j
      if (j) {
        mesh.thinInstanceBufferUpdated('matrix')
        mesh.thinInstanceBufferUpdated('stamp')
        // Or the new places are left out as outside the view, until the root moves.
        mesh.thinInstanceRefreshBoundingInfo()
      }
    }
  }
}

/** Everything remains in the chart's local metres. The land parent owns
 * camera rebasing. Position selects visual detail only. */
export function createDistricts(...input: Parameters<typeof buildDistricts>) {
  return finish(buildDistricts(...input))
}
/** The same in pieces. */
export function* buildDistricts(
  scene: Scene,
  world: WorldKey,
  plan: District[],
  data?: LandData,
  parent: TransformNode | null = null,
) {
  const batches = orders(world, plan)
  const outlets: Outlet[] = []
  const fronts: Fronts = { platform: [], lobby: [], service: [] }
  const root = new TransformNode('Industrial belt', scene)
  root.parent = parent
  if (!plan.length)
    return {
      root,
      outlets,
      fronts,
      update(_time: number, _eye: Position) {},
      dispose() {
        root.dispose()
      },
    }
  const ice = world.theme === 'ice',
    rust = world.theme === 'badlands'
  const main = scene.getLightByName('Sun') as DirectionalLight | null
  const source = ice
    ? new Vector3(0.31, 0.27, -0.89)
    : rust
      ? new Vector3(-0.72, 0.225, -0.63)
      : new Vector3(-0.29, 0.34, -0.91)
  const sun = main?.direction?.negate().normalize() ?? source.normalize()
  const incoming = new Vector3()
  const side = Math.ceil(Math.sqrt(plan.length)),
    legacy = plan.some((d) => !d.openGround),
    width = legacy ? tileSize * side : 1
  yield
  // Joined structures stand directly on the ground. They share the
  // receiver used by the terrain, with no separate shadow surface.
  const neutral = new Uint8Array([255, 255])
  const lightMap = legacy ? platformMap(plan, side) : () => neutral
  const atlas = new RawTexture(
    lightMap(sun),
    width,
    width,
    Constants.TEXTUREFORMAT_RG,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
    Constants.TEXTURETYPE_UNSIGNED_BYTE,
  )
  atlas.name = 'District insolation'
  atlas.wrapU = atlas.wrapV = Texture.CLAMP_ADDRESSMODE
  // Borrow the route survey bound to this chart only. The land renderer
  // retains ownership and the district still works as a standalone module.
  const guide = scene.textures.find((t) => t.name === routeMapName && t.metadata?.districts === plan)
  const material = new ShaderMaterial(
    'Industrial finishes',
    scene,
    pipelineOf(scene)
      ? settlements({ vertexSource: vertex, fragmentSource: fragment })
      : { vertexSource: vertex, fragmentSource: fragment },
    {
      defines: [
        bend(),
        '#define PROTOTYPE_RADIUS ' + radius.toFixed(4),
        ...(guide ? ['#define STREETS'] : []),
      ],
      attributes: [
        'position',
        'normal',
        'color',
        'uv',
        'uv2',
        'stamp',
        ...(pipelineOf(scene) ? ['wallSpan', 'wallAt'] : []),
      ],
      uniforms: [
        'world',
        'viewProjection',
        'projection',
        'cameraPosition',
        'mist',
        'visibility',
        'sun',
        'clockSeconds',
        'portShare',
        'signalPaint',
        'season',
      ],
      samplers: ['contact', ...(guide ? ['guideways'] : [])],
    },
  )
  const light = pipelineOf(scene)
  if (light) material.onBindObservable.add(() => material.getEffect()?.setFloat('portShare', light.portShare))
  const finishMaterials = districtFinish(scene, material, plan)
  const relight = castBuildings(guide, plan)
  const unregister =
    guide && data?.districts === plan && data.theme === world.theme
      ? registerRoadbed(guide, data)
      : undefined
  if (guide) material.setTexture('guideways', guide)
  material
    .setTexture('contact', atlas)
    .setVector3('sun', sun)
    .setVector3(
      'signalPaint',
      ice
        ? new Vector3(0.869, 0.377, 0.163)
        : rust
          ? new Vector3(0.689, 0.279, 0.124)
          : new Vector3(0.874, 0.581, 0.191),
    )
    .setVector2('season', new Vector2(+ice, +rust))
  const refresh: Refresh[] = []
  const finish = plan.some((d) => d.openGround) ? mechanical(root, material, region(world)) : undefined
  const rails = finish && railworks(root, material, region(world), relight.collect)
  const collect: typeof relight.collect = (batch, mesh, matrix) => {
    relight.collect(batch, mesh, matrix)
    finish?.collect(batch, mesh, matrix)
  }
  const waiting = batches[Symbol.iterator]()
  // Shapes bake on other threads before their turn comes.
  const next = inAdvance(
    () => {
      for (let step = waiting.next(); !step.done; step = waiting.next()) {
        const batch = step.value
        // Terrain paints the actual surveyed stand with the roads. Drawing
        // the fallback plate as well causes severe flicker from the cockpit.
        if (
          guide &&
          scene.getEngine().version > 1 &&
          batch.family === 'equipment' &&
          parts[batch.alt] === fittings.pad
        ) {
          batch.lots = batch.lots.filter((lot) => !chartedPad(plan[lot.tile]))
          if (!batch.lots.length) continue
        }
        if (batch.family === 'equipment') {
          const part = parts[batch.alt]
          if (part === fittings.lobby) fronts.lobby = batch.lots
          if (part === fittings.platform) fronts.platform = batch.lots
          if (part === fittings.service) fronts.service = batch.lots
        }
        if (rails?.collect(batch)) continue
        vents(batch, outlets)
        const shell = shape(batch.family, batch.alt, batch.stage, world)
        bakeShell(shell)
        return { batch, shell }
      }
    },
    ({ shell }) => shellBaked(shell),
  )
  for (;;) {
    const item = yield* next()
    if (!item) break
    const update = yield* assemble(root, material, side, item.batch, item.shell, world, collect)
    yield
    if (update) refresh.push(update)
  }
  rails?.install()
  relight(sun)
  return {
    root,
    outlets,
    fronts,
    update(time: number, position: Position) {
      // The asynchronous survey may complete in a different lighting mode.
      // Advancing time never requires rebuilding a static foundation map.
      if (main?.direction) {
        incoming.copyFrom(main.direction).normalize().negateInPlace()
        if (Vector3.DistanceSquared(incoming, sun) > 0.0004) {
          sun.copyFrom(incoming)
          atlas.update(lightMap(sun))
          relight(sun)
          material.setVector3('sun', sun)
        }
      }
      finishMaterials.update(position)
      relight.focus(position)
      finish?.update(position)
      rails?.update(time, position)
      material
        .setFloat('clockSeconds', time)
        .setColor3('mist', scene.fogColor)
        .setFloat('visibility', Math.min(0.85, Math.max(0.04, scene.fogDensity * 964)))
      for (const step of refresh) step(time, position)
    },
    dispose() {
      root.dispose()
      unregister?.()
      finishMaterials.dispose()
      material.dispose()
      atlas.dispose()
    },
  }
}
