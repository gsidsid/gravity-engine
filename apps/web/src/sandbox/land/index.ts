import { inheritLanding, landingReady, prepareLanding } from '../renderer/landing'
import { cloudCoverOf } from '../sky/cloudscape'
import type { Felled } from '../simulation/schema'
import { Constants } from '@babylonjs/core/Engines/constants'
import { routeMapName } from '../districts/streets'
import { routes, bins } from '../districts/routes'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { PlanetWeather } from '../view/planet'
import { prevailing } from '../simulation/weather'
import { roofSize, seasons, tints } from '../genesis/forest'
import { castShadows, clamp, elevation, portSite, smooth, triangle, type LandData } from './field'
import { refine, spareDetail, type LandDetail } from './detail'
import { contactWindow } from './contact'
import { alpineContact, sandContact } from './contactClimate'
import { contactInset } from './contactRim'
import { contactFaces, faceHeight } from './contactFaces'
import { locate } from './detail'
import { createTiles } from './tiles'
import { follow, grain } from '../view/detail'
import { patchHeight, rimWidth } from './morph'
import { createDeadwood } from './deadwood'
import { bend } from './curve'
import { createBoulders } from './boulders'
import { bedTexels, litterMetres, litterTexels, mapMetres, mapTexels, strew } from './gravel'
import type { RubbleData, RubbleKey } from './rubble'
import type { Rocks } from './rockface'
import { bindSurface, type Cut } from '../berths/foundations'
import { surveyAxis } from './footing'
import { footings } from './footings'
import { cell, quads, tileUV, type TileData, type TileKey } from './tile'
import { lawned, stands } from './stands'
import type { Built } from '../view/slices'
import { coverExtent, type Patch } from './scatter'
import { seasonOf } from './sere'
import { maskExtent } from './groundcover'
import { bedSize } from './duff'
import { prepare, reliefSize, wooded, type Groundwork } from './groundwork'
import { sharedSurvey } from './shared'
import * as groundSource from './ground'
import { climateDefines, launchClimate, type Climate } from './climate.ts'
import { pipelineOf } from '../light/pipeline'
import { ground } from '../light/ground'
import { homes, numberOf } from '../simulation/stations'

export type { LandDetail } from './detail'
export type { LandData } from './field'
export { portHalfExtents } from './field'
const colors = {
  alpine: [0.63, 0.687, 0.698],
  dune: [0.806, 0.606, 0.432],
  ice: [0.729, 0.814, 0.865],
  meadow: [0.71, 0.746, 0.713],
  badlands: [0.66, 0.48, 0.365],
  marsh: [0.511, 0.607, 0.539],
}

/** With `ask`, the ground is drawn from fine tiles that follow the camera.
 * Without it, the survey mesh itself is drawn. Nothing is drawn inside `dug`,
 * where a port has built below the ground. `loose` asks for loose rock.
 * `made` is what another thread has prepared of it. */
/** Mean of a value of the ground within 3 km of the middle of a chart. */
function typical(values: Float32Array, position: Float32Array, wide: number) {
  const sum = new Array<number>(wide).fill(0)
  let all = 0
  for (let k = 0; 3 * k < position.length; k++) {
    if (Math.hypot(position[3 * k], position[3 * k + 2]) > 3000) continue
    all++
    for (let c = 0; c < wide; c++) sum[c] += values[wide * k + c]
  }
  return sum.map((v) => v / Math.max(1, all))
}

type Terrain = {
  owner: TransformNode
  generalUsed?: boolean
  program?: { climate: Climate; used: boolean }
  ledger: ReturnType<typeof footings>
  tiles: ReturnType<typeof createTiles>
}

export function createLand(
  scene: Scene,
  data: LandData,
  ask?: (key: TileKey) => void,
  loose?: (key: RubbleKey) => void,
  dug?: Cut[],
  small?: (x: number, z: number) => void,
  made = prepare(data),
  settlement?: { guide?: RawTexture },
  previous?: Terrain,
) {
  const { geometry, paint } = made
  const root = new TransformNode('Basin • ' + data.theme, scene)
  const surface = new Mesh('Geological surface', scene)
  surface.parent = root
  surface.isPickable = false
  const patch = new Mesh('Contact surface', scene)
  patch.parent = root
  patch.isPickable = false
  patch.setEnabled(false)
  if (ask) surface.setEnabled(false)
  else bindSurface(surface, geometry, dug)
  const n = data.axis.length
  const exp = RawTexture.CreateRGBATexture(
    geometry.illumination,
    n,
    n,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  exp.name = 'Basin • skylight'
  exp.wrapU = exp.wrapV = Texture.CLAMP_ADDRESSMODE
  const pipeline = pipelineOf(scene)
  const rays = !!pipeline
  const leased = acquirePaint(scene,paint,data.seed)
  const {skinMap,crags,crowns,kinds,tile,duff,gravel} = leased.value
  // The light stage shades every pixel under a cloud. Without it the ground does so.
  const cover = pipelineOf(scene) ? undefined : cloudCoverOf(scene)
  const defines: string[] = [bend()]
  if (cover) defines.push('#define CLOUDS')
  if (data.globe) defines.push('#define GLOBE')
  if (data.theme === 'ice') defines.push('#define GLACIAL')
  if (data.theme === 'dune' || data.theme === 'badlands') defines.push('#define DESERT')
  if (data.theme === 'alpine' || data.theme === 'meadow') defines.push('#define WOODLAND')
  if (data.theme === 'meadow') defines.push('#define MEADOW')
  if (data.theme === 'badlands') defines.push('#define BADLANDS')
  if (data.theme === 'marsh') defines.push('#define MARSH')
  if (data.sea !== undefined) defines.push('#define SHORE ' + data.sea.toFixed(3))
  if (data.biomes) defines.push('#define ECOTONE')
  const site = data.port ? portSite(data.theme) : undefined
  if (site) defines.push('#define GRADED_SITE')
  if (site?.yard) defines.push('#define YARD_EDGE')
  if (site?.rounded) defines.push('#define ROUNDED_APRON')
  const forestFloor = wooded(data.theme)
  const common = {
    defines,
    uniforms: [
      'world',
      'worldViewProjection',
      'cameraPosition',
      'sun',
      'mist',
      'direction',
      'prevailing',
      'tick',
      'climateAir',
      'viewDistance',
      ...(cover ? ['cloudBody', 'cloudStyle', 'cloudKind'] : []),
      'glimpse',
      ...(forestFloor ? ['crownFrame'] : []),
    ],
    samplers: ['exposure', ...(cover ? ['cloudMap'] : []), ...(forestFloor ? ['crownLight'] : [])],
  }
  // A city outlives each of the landscape windows. District shadows,
  // walkways and both sides of a rebase sample exactly the same texture.
  let guide = site ? settlement?.guide : undefined
  if (!guide && site && data.districts?.length && scene.getEngine().getCaps().textureFloat) {
    const { pixels, rows } = routes(data).packing()
    guide = RawTexture.CreateRGBATexture(
      pixels,
      bins,
      rows,
      scene,
      false,
      false,
      Texture.NEAREST_SAMPLINGMODE,
      Constants.TEXTURETYPE_FLOAT,
    )
    guide.name = routeMapName
    guide.metadata = { districts: data.districts }
    if (settlement) settlement.guide = guide
  }
  const axis = ask ? surveyAxis(data.axis, data.south) : undefined
  // Reuse is only offered by the same physical chart and site. Survey
  // coordinates may translate but every knot must keep its spacing.
  const oldAxis = previous?.ledger.axis
  const reuse = axis && oldAxis && previous?.tiles.movable && oldAxis.extent === axis.extent &&
    oldAxis.values.every((u,i) => u === axis.values[i]) ? previous : undefined
  const ledger = reuse?.ledger ?? (ask ? footings(scene, data.port, axis) : undefined)
  const moving = ledger ? contactWindow() : undefined
  /** Plants and stones, once the page has time for them. */
  let growth: Built<typeof stands> | undefined
  /** Stumps and logs in still water. */
  let sunken: Built<typeof createDeadwood> | undefined
  let hidden: AbstractMesh[] = []
  // Ground without plants has no shade of theirs.
  const open = RawTexture.CreateRGBATexture(new Uint8Array(4), 1, 1, scene, false)
  const nowhere = new Vector4(0, 0, maskExtent, 0)
  const sheet = new Vector3(...(data.at ?? [0, 0]), coverExtent)
  const chips = new Uint8Array(litterTexels * litterTexels * 2)
  const strewn = new RawTexture(
    chips,
    litterTexels,
    litterTexels,
    Constants.TEXTUREFORMAT_RG,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  strewn.name = 'Basin • litter of loose rock'
  strewn.wrapU = strewn.wrapV = Texture.CLAMP_ADDRESSMODE
  /** Centre, width in metres, and one once stones are there. */
  const strewnFrame = new Vector4(1e6, 0, litterMetres, 0)
  const pebbled = RawTexture.CreateRGBATexture(
    new Uint8Array(4 * mapTexels ** 2),
    mapTexels,
    mapTexels,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  pebbled.name = 'Basin • share of gravel'
  pebbled.wrapU = pebbled.wrapV = Texture.CLAMP_ADDRESSMODE
  /** Centre, width in metres, and one once the map is there. */
  const pebbledFrame = new Vector4(0, 0, mapTexels * mapMetres, 0)
  let fine: ReturnType<typeof refine> | undefined
  let spare: ReturnType<typeof spareDetail>
  let limits: number[] = []
  let inset = 0
  let faces: ReturnType<typeof contactFaces> | undefined
  let contactShare = 0
  const aperture = new Vector4()
  // The lit ocean has the full survey, even when its wide outer strips
  // have given way to a settled, finer grid. Share the live footprint.
  const contactBand = rays && data.theme !== 'ice' && data.sea !== undefined ? new Vector4() : undefined
  const charted = lawned(scene, geometry.climate, data.theme)
  const around = homes(data.place, data.at ?? [0, 0])
  const stations = Array.from(
    { length: 8 },
    (_, i) => around[i]?.slice(0, 4) ?? [1e9, 1e9, 1, 0],
  ).flat()
  const numbers = Array.from({ length: 8 }, (_, i) => around[i]?.[4] ?? 0)
  const depth = rays && ledger && data.globe && !data.port && !data.town &&
    !dug?.length && data.theme === 'alpine' && charted && duff ? pipeline.contactDepth : undefined
  /** `cut`: leaves a hole for the finer piece around the craft. Tiles sink there. */
  function geology(name: string, tiled = false, cut = false, climate?: Climate) {
    const prime = depth && !tiled
    const uniforms = [
      ...common.uniforms,
      'extent',
      'aperture',
      'focus',
      'detailGrain',
      'mantle',
      'lay',
      'season',
      'homes',
      'numbers',
      'landed',
      ...(prime ? ['contactDepthOnly'] : []),
      'strewnFrame',
      'pebbledFrame',
      'smallest',
      ...(tiled ? ['tileAt', 'eased', 'surfaceAt'] : ledger ? ['contactBounds', 'contactShare'] : []),
      ...(tiled && axis ? ['surveyGrid'] : []),
      ...(charted ? ['chartAt'] : []),
    ]
    if (site) uniforms.push('apronBounds', 'apronCorner')
    const slopes = new ShaderMaterial(
      name,
      scene,
      rays
        ? ground(groundSource)
        : { vertexSource: groundSource.vertexSource, fragmentSource: groundSource.fragmentSource },
      {
        ...common,
        defines: [
          ...defines,
          ...climateDefines(climate),
          ...(prime ? ['#define PRIME_CONTACT'] : []),
          ...(tiled ? ['#define TILED'] : ledger ? ['#define CONTACT_GROUND'] : []),
          ...(tiled && axis ? ['#define SURVEY_AXIS'] : []),
          ...(cut ? ['#define CUT'] : []),
          ...(charted ? [rays ? '#define CHARTED' : '#define FORWARD_CHART'] : []),
          ...(duff ? ['#define FOREST_FLOOR'] : []),
          ...(guide ? ['#define STREETS'] : []),
        ],
        attributes: [
          ...['position', 'normal', 'climate', ...(tiled && axis ? [] : ['uv']), 'pasture', 'arid', 'earth', 'state', 'burnt'],
          ...(tiled ? ['farNormal', 'farPasture', 'farArid', 'farState', 'shape'] : []),
        ],
        uniforms,
        samplers: [
          ...common.samplers,
          ...(ledger ? ['terrain'] : []),
          'skin',
          'crags',
          ...(charted ? ['chart'] : []),
          'cover',
          'forest',
          'forestKinds',
          'shadows',
          'gravel',
          'strewn',
          'pebbled',
          ...(duff ? ['litter', 'loam'] : []),
          ...(guide ? ['guideways'] : []),
        ],
      },
    )
    if (site) {
      const [x, z, width, depth] = site.apron
      slopes
        .setVector4('apronBounds', new Vector4(x, z, width, depth))
        .setFloat('apronCorner', site.corner)
    }
    if (guide) slopes.setTexture('guideways', guide)
    if (duff) slopes.setTexture('litter', duff.litter).setTexture('loam', duff.loam)
    if (ledger) slopes.setTexture('terrain', ledger.texture)
    if (tiled && axis) slopes.setVector3('surveyGrid', new Vector3(axis.x, axis.z, axis.extent))
    slopes.backFaceCulling = false
    slopes.setVector2('lay', new Vector2(...prevailing(data)))
    slopes.setVector2('season', new Vector2(...seasonOf(data)))
    slopes.setArray4('homes', stations).setArray4('numbers', numbers)
    slopes.setInt('landed', numberOf(data.place))
    slopes.setTexture('crags', crags)
    slopes.setTexture('skin', skinMap).setTexture('cover', open).setVector3('extent', sheet)
    slopes.setTexture('forest', crowns).setTexture('forestKinds', kinds)
    slopes.setTexture('shadows', open).setVector4('focus', nowhere)
    slopes
      .setTexture('gravel', gravel)
      .setTexture('strewn', strewn)
      .setVector4('strewnFrame', strewnFrame)
    slopes
      .setTexture('pebbled', pebbled)
      .setVector4('pebbledFrame', pebbledFrame)
      .setFloat('smallest', 0.015)
    // No cover is charted until the plants are there.
    if (charted) slopes.setTexture('chart', open).setVector4('chartAt', Vector4.Zero())
    if (pipeline) slopes.onBindObservable.add(() => slopes.getEffect()?.setFloat4('mantle', ...pipeline.mantle))
    // A cube texel spans many display pixels. The relief search must
    // follow the lens drawing this surface without moving any live LOD.
    // Each grid program owns its full set of attributes and defines.
    // Cache readiness per submesh and render pass. Babylon still binds
    // the survey texture, tile address, exposure and changing uniforms.
    if (tiled) slopes.freeze()
    return follow(slopes, () => scene.metadata?.reflectionGrain || grain())
  }
  const slopes = geology('Mountain ecology', !!ask, !ask)
  // At most one shorter version of the tiled shader per chart. The
  // central climate only chooses which one to compile. The complete
  // vertex arrays, including parent covers, decide where it is safe.
  let program = reuse?.program
  if (!reuse && rays && ask && data.globe && data.soils &&
      scene.getEngine().getRenderingCanvas()?.dataset.launch === 'preparing') {
    const woodland = !dug?.length && data.biomes && axis && charted && duff
    program = { climate: launchClimate(geometry, woodland ? data : undefined), used: false }
  }
  const variant = program
  const alternate = variant && {
    climate: variant.climate,
    material: geology('Mountain ecology', true, false, variant.climate),
    // Never ask for an unseen shader after control has been released.
    available: () => variant.used || scene.getEngine().getRenderingCanvas()?.dataset.launch === 'preparing',
  }
  if (alternate && variant) alternate.material.onBindObservable.addOnce(() => { variant.used = true })
  const tileMaterials = alternate ? [slopes, alternate.material] : [slopes]
  const contact = geology('Contact ecology')
  const replacing = !!(previous && ledger && rays)
  // At most one alternate, owned by this initial chart. A recentered
  // survey may borrow the tile ledger but never a contact certificate.
  const first = ledger && rays && !previous && data.globe && data.biomes && !data.port && !dug?.length &&
      scene.getEngine().getRenderingCanvas()?.dataset.launch === 'preparing'
  const forest = first && variant?.climate === 'ALPINE_TILE' && data.theme === 'alpine' && !data.town
  const climate = forest ? 'ALPINE_TILE' :
    first && variant?.climate === 'DUNE_TILE' && data.theme === 'dune' ? 'DUNE_TILE' : undefined
  const local = climate ? geology('Contact ecology', false, false, climate) : undefined
  const accepts = forest ? alpineContact : sandContact
  const contacts = local ? [contact, local] : [contact]
  depth?.track(patch, contacts)
  const surfaces = [...tileMaterials, ...contacts]
  let eligible = false
  function chooseContact() {
    if (!local) return
    const next = eligible && landingReady(local) ? local : contact
    if (patch.material !== next) patch.material = next
  }
  // Prefer the fine surface at coplanar overlap without displacing any
  // sampled height. This keeps the outer 4m cells free of depth stripes.
  for (const material of contacts) {
    material.zOffsetUnits = -2
    material.setVector4('aperture', new Vector4())
  }
  for (const material of tileMaterials) {
    material.setVector4('aperture', aperture)
    material.metadata = { ...material.metadata, aperture }
  }
  surface.material = slopes
  patch.material = contact
  if (ledger && rays) prepareLanding(root, contact, local, forest ? {
    // High departures and unqualified patches keep just the original trial.
    needed: () => eligible,
    reset() {
      eligible = false
      if (!patch.isDisposed()) chooseContact()
    },
  } : undefined)
  /** Where the survey's own pictures hold a coordinate of one of its axes. */
  const along = (axis: Float64Array) => (v: number) => {
    const i = locate(axis, v)
    return (i + clamp((v - axis[i]) / (axis[i + 1] - axis[i])) + 0.5) / n
  }
  const coordinate = [along(data.axis), along(data.south ?? data.axis)] as const
  const tiles = reuse?.tiles ?? (ask &&
    createTiles(scene, root, slopes, (position) => tileUV(position, coordinate), ask, dug, ledger, data, geometry, grain, alternate))
  const terrain: Terrain | undefined = reuse ?? (tiles && ledger ? { owner: root, tiles, ledger, program } : undefined)
  if (terrain && !terrain.generalUsed)
    slopes.onBindObservable.addOnce(() => { terrain.generalUsed = true })
  function takeTerrain() {
    if (!terrain || terrain.owner === root) return
    // Reassigning mesh.material in recenter can release the final submesh
    // using one of these programs. Preserve only layouts drawn on this chart.
    if (rays && terrain.generalUsed) inheritLanding(slopes, surface)
    if (rays && alternate && variant?.used) inheritLanding(alternate.material, surface)
    terrain.tiles.recenter(root, slopes, data, geometry, alternate)
    root.metadata = { ...root.metadata, inheritedTileRoot: terrain.owner.uniqueId }
    terrain.owner = root
    if (growth) terrain.tiles.settled(growth.settle)
  }
  const stoneOptions = ledger
    ? {
        ...common,
        defines: [...common.defines, '#define DRAWN_GROUND'],
        samplers: [...common.samplers, 'terrain'],
      }
    : common
  const boulders =
    loose &&
    createBoulders(
      root,
      stoneOptions,
      aperture,
      coordinate,
      (x, z, allowCoarse) => !!tiles?.fine(x, z) || (!!ledger && allowCoarse && tiles?.displayedHeight(x, z) !== undefined),
      loose,
      (x, z) => tiles?.height(x, z) ?? elevation(data, x, z),
      data,
    )
  // Loose rock came off the rock around: what the middle of the chart is made of.
  const loam = typical(geometry.earth, geometry.position, 4),
    parched = typical(geometry.mineral, geometry.position, 4)
  for (const material of boulders?.materials ?? []) {
    if (ledger) material.setTexture('terrain', ledger.texture)
    material.setVector4('soil', Vector4.FromArray(loam)).setFloat('arid', parched[1])
    material.setTexture('cover', open).setTexture('grit', skinMap).setVector3('extent', sheet)
  }
  /** The latest piece around the craft, and the one that is drawn. */
  let latest: LandDetail | undefined, laid: LandDetail | undefined
  if (tiles) patch.metadata = {
    ...patch.metadata,
    get probeBelow() {
      return laid && terrain?.owner === root && patch.material === contact &&
        contactShare >= 0 && contactShare <= 1 ? tiles.offshore : undefined
    },
  }
  /** Whether the finest tiles stand below a piece. Its rim takes their heights,
   * and only they sink away below it. A coarser tile would cover it. */
  const carried = ({ east, south }: LandDetail) =>
    !tiles ||
    [east[0], east[east.length - 1]].every((x) =>
      [south[0], south[south.length - 1]].every((z) => tiles.fine(x, z)),
    )
  function setDetail(input?: LandDetail, share?: number) {
    latest = input
    fit()
    if (fine && share !== undefined) {
      contactShare = share
      if (contactBand) contactBand.w = share
      for (const material of contacts) material.setFloat('contactShare', contactShare)
    }
  }
  /** Draw the latest piece as soon as its tiles stand, and none without them.
   * Tells whether that changed the drawn one. */
  function fit() {
    const next = [latest, latest && laid].find((piece) => piece && carried(piece))
    if (next === laid) {
      // Restore the full survey if backing recedes. Never shrink a
      // stationary patch merely because a later tile became available.
      if (fine && inset) rim(fine)
      return false
    }
    lay((laid = next))
    return true
  }
  function clipped(high: ReturnType<typeof refine>) {
    const { east, south } = high
    let start = 0
    if (ledger && tiles && data.globe && !data.port && !data.town && !dug?.length) {
      // Without the live depth path, retain the dry-shelf guard.
      if (contactBand || data.sea === undefined || patch.getBoundingInfo().boundingBox.minimum.y > data.sea + 40)
        start = contactInset(high, tiles.finestVisible)
      if (start && !contactBand && data.sea !== undefined && !tiles.above(east[128], south[128], 128, data.sea + 40)) start = 0
    }
    return start
  }
  function upload(high: ReturnType<typeof refine>, changed: boolean) {
    const shared = changed && patch.getIndices() === high.indices
    // The dry-ridge stitch borrows border vertices and edits all their
    // attributes. A constant-field proof covers only an unmodified grid.
    if (faces?.active) moving?.invalidate(high)
    bindSurface(patch, high, dug, true, changed ? undefined : moving?.keep)
    // The shared CPU array already contains the updated faces for context
    // restoration. Do not clone or replace it when refreshing the GPU.
    if (shared) patch.updateIndices(high.indices, 0, true)
  }
  function rim(high: ReturnType<typeof refine>, moved = false, start = clipped(high)) {
    if (!moved && start === inset) return
    if (!moved && faces?.restore(high)) upload(high, true)
    const { east, south } = high
    inset = start
    const end = east.length - 1 - start
    const width = east[east.length - 1] - east[0]
    contactBand?.set(east[0], south[0], high.nested ? width / (east[end] - east[start]) : 0, contactShare)
    if (ledger) {
      limits = [east[start], south[start], east[end], south[end]]
      ledger.placeWater(east[start], south[start])
      const bounds = Vector4.FromArray(limits)
      for (const material of contacts) material.setVector4('contactBounds', bounds)
    }
    // Retain only a narrow overlap at the shared, undisplaced edge.
    const overlap = Math.min(0.19, (east[start + 1] - east[start]) * 0.5)
    aperture.set(east[start] + overlap, south[start] + overlap, east[end] - overlap, south[end] - overlap)
    growth?.footprint.set(east[start], south[start], east[end], south[end])
  }
  function lay(input?: LandDetail) {
    if (!input) {
      ledger?.placeWater()
      if (patch.metadata) delete patch.metadata.contactRows
      eligible = false
      chooseContact()
      spare = spareDetail(fine, patch.getIndices())
      fine = undefined
      contactShare = 0
      contactBand?.setAll(0)
      growth?.place()
      patch.setEnabled(false)
      aperture.setAll(0)
      return
    }
    const high = (fine = refine(data, geometry, input, tiles?.contactSampler(), fine ?? spare, moving))
    spare = undefined
    // The dry-shelf guard needs freshly bound mesh bounds. Only the
    // live coast path can choose the narrower aperture before binding.
    const start = contactBand ? clipped(high) : undefined
    if (start === 12) faces ??= contactFaces()
    upload(high, faces?.write(high, start === 12 ? data.sea : undefined) ?? false)
    const { east, south } = input
    const end = east.length - 1
    // A cut or a replacement topology must retain its complete draw.
    patch.metadata ??= {}
    if (ledger && !faces?.active && high.nested && east[end]-east[0] === 256 && south[end]-south[0] === 256 &&
        patch.getIndices() === high.indices && patch.isVertexBufferUpdatable('position')) {
      patch.metadata.contactRows = { east, south, position: high.position, indices: high.indices,
        shore: data.sea !== undefined, range: (x: number, z: number) =>
          contactShare >= 0 && contactShare <= 1 ? ledger.contactRange(x, z) : undefined }
    } else delete patch.metadata.contactRows
    eligible = !!(local && patch.metadata.contactRows &&
      (landingReady(local) || scene.getEngine().getRenderingCanvas()?.dataset.launch === 'preparing') &&
      accepts(high, moving?.keep))
    chooseContact()
    growth?.place(high)
    rim(high, true, start)
    patch.setEnabled(true)
  }

  const sky = Vector3.FromArray(colors[data.theme]),
    air = new Vector3(),
    wind = new Vector4(),
    direction = new Vector2()
  const materials: ShaderMaterial[] = []
  function light(material: ShaderMaterial) {
    materials.push(material)
    material.setTexture('exposure', exp).setVector3('mist', sky)
    if (cover)
      material
        .setTexture('cloudMap', cover.map)
        .setVector4('cloudBody', cover.body)
        .setVector4('cloudStyle', cover.style)
        .setVector4('cloudKind', cover.kind)
    if (forestFloor) material.setTexture('crownLight', open).setVector4('crownFrame', new Vector4())
  }
  for (const material of surfaces) light(material)
  boulders?.materials.forEach(light)
  // The moving contact window first arrives high above the ground. Bring
  // its relief up from the same drawn triangles, with full survey heights
  // by landing distance, even on a late packet. Keep the same share when
  // the window advances so an overlapping patch never starts from zero.
  function followDetail() {
    if (!ledger || !tiles || !fine) return
    const x = -root.position.x, z = -root.position.z
    const ground = tiles.height(x, z) ?? elevation(data, x, z)
    const clearance = -root.position.y - ground
    const weight = 1 - smooth((clearance - 22) / (185 - 22))
    contactShare = Math.min(weight, Math.max(contactShare + 0.1, 1 - smooth((clearance - 22) / 48)))
    if (contactBand) contactBand.w = contactShare
    for (const material of contacts) material.setFloat('contactShare', contactShare)
    // Launch or context recovery may finish without another packet.
    chooseContact()
  }
  // Refined patches feather into the resident triangles along their
  // boundary. Sample the blended mesh here, leaving radar and contact
  // tied to the simulation's raw survey.
  function displayedHeight(x: number, z: number) {
    if (fine && x >= aperture.x && x <= aperture.z && z >= aperture.y && z <= aperture.w) {
      const { east, south, heights } = fine
      const i = locate(east, x),
        j = locate(south, z)
      const u = (x - east[i]) / (east[i + 1] - east[i])
      const v = (z - south[j]) / (south[j + 1] - south[j])
      if (tiles && ledger) {
        if (faces?.active) {
          const y = faceHeight(fine, i, j, u, v, tiles.displayedHeight, limits, contactShare)
          if (y !== undefined) return y
        }
        const [west, north, right, bottom] = limits
        const a = rimWidth * (right - west),
          b = rimWidth * (bottom - north)
        if (
          contactShare < 1 ||
          east[i] < west + a ||
          east[i + 1] > right - a ||
          south[j] < north + b ||
          south[j + 1] > bottom - b
        ) {
          const positions = fine.position
          const at = (i: number, j: number) =>
            patchHeight(
              positions[3 * (j * east.length + i) + 1],
              tiles.displayedHeight,
              east[i],
              south[j],
              limits,
              contactShare,
            )
          const e = at(i + 1, j),
            s = at(i, j + 1)
          return u + v <= 1
            ? at(i, j) * (1 - u - v) + e * u + s * v
            : at(i + 1, j + 1) * (u + v - 1) + e * (1 - v) + s * (1 - u)
        }
      }
      return triangle(heights, east.length, j * east.length + i, u, v, 0, 1)
    }
    return tiles?.displayedHeight(x, z)
  }

  /** Build the plants out of sight, piece by piece. The heights under them join the survey. */
  function* plant(seat: LandData['seat'], inherited?: readonly Patch[]) {
    data.seat = seat
    const before = new Set(root.getChildMeshes())
    const sun = last.lengthSquared() ? { x: last.x, y: last.y, z: last.z } : undefined
    const grown = yield* stands(root, data, geometry.climate, tile, common, ledger?.texture, sun, inherited)
    // Do not expose a half-planted stand through growth during these
    // slices. It is still ours to release if the survey is abandoned.
    let complete = false
    try {
      yield
      if (seat?.cover && data.globe) sunken = yield* createDeadwood(root, data, common, skinMap, coordinate, rays, terrain)
      yield
      complete = true
    } finally {
      if (!complete) {
        grown.dispose()
        for (const m of grown.materials) if (!grown.turf?.materials.includes(m)) m.dispose()
        sunken?.material.dispose()
      }
    }
    hidden = root.getChildMeshes().filter((m) => !before.has(m))
    if (sunken) for (const mesh of hidden) if (mesh.material === sunken.material) mesh.isVisible = false
    growth = grown
    if (growth.turf) growth.turf.drawn.height = displayedHeight
    tiles?.settled(grown.settle)
    growth.materials.forEach(light)
    if (sunken) light(sunken.material)
    growth.place(fine)
    if (fine && inset) growth.footprint.set(limits[0], limits[1], limits[2], limits[3])
    if (growth.fastLight)
      for (const material of growth.materials)
        material.setTexture('crownLight', growth.fastLight).setVector4('crownFrame', growth.shadowFrame)
    if (last.lengthSquared()) yield* growth.shading(last.x, last.y, last.z)
  }
  /** Show them, with the shade they cast on the ground. */
  function unveil() {
    if (!growth) return
    for (const mesh of hidden) mesh.isVisible = true
    hidden = []
    for (const material of surfaces) {
      material.setTexture('shadows', growth.shadows)
      material.setVector4('focus', growth.focus)
      if (growth.turf)
        material.setTexture('chart', growth.turf.chart).setVector4('chartAt', growth.turf.chartAt)
    }
    for (const material of [...surfaces, ...(boulders?.materials ?? [])]) {
      material.setTexture('cover', growth.cover)
      if (growth.fastLight)
        material.setTexture('crownLight', growth.fastLight).setVector4('crownFrame', growth.shadowFrame)
    }
    if (replacing) inheritLanding(contact, patch)
  }
  let asked = '',
    waiting = false
  /** Ask for the gravel around the camera, again after every 48 m. */
  function pebble(eye: Vector3) {
    if (boulders) for (const m of surfaces) m.setFloat('smallest', boulders.smallest)
    const step = 16 * mapMetres
    const x = Math.round(eye.x / step) * 16,
      z = Math.round(eye.z / step) * 16
    // From high up the ground's own colour is all there is to see.
    const high = eye.y - (tiles?.height(eye.x, eye.z) ?? -Infinity) > 300
    if (!small || waiting || high || asked === x + ' ' + z || Math.max(Math.abs(x), Math.abs(z)) > (data.port ? 43592 : 6400))
      return
    asked = x + ' ' + z
    waiting = true
    small(x, z)
  }
  function receiveGravel(x: number, z: number, pixels: Uint8Array) {
    waiting = false
    pebbled.update(pixels)
    pebbledFrame.set(x * mapMetres, z * mapMetres, mapTexels * mapMetres, 1)
  }
  let litterOf = -1,
    litterAt = -Infinity
  /** Redraw the litter when the camera has moved on or other stones show. */
  function litter(eye: Vector3) {
    if (!boulders) return
    const moved = Math.max(Math.abs(eye.x - strewnFrame.x), Math.abs(eye.z - strewnFrame.y))
    if (moved < 12 && litterOf === boulders.change) return
    // Complete the contact shadow under a moving ship even while the
    // outer ring of boulders keeps asking for later packets.
    const now = performance.now()
    if (boulders.busy && now - litterAt < 180 && moved < 24) return
    litterAt = now
    litterOf = boulders.change
    strewnFrame.set(8 * Math.round(eye.x / 8), 8 * Math.round(eye.z / 8), litterMetres, 1)
    strew(
      chips,
      boulders.around(strewnFrame.x, strewnFrame.y, litterMetres / 2),
      strewnFrame.x,
      strewnFrame.y,
    )
    strewn.update(chips)
  }
  const last = new Vector3()
  if (import.meta.env.DEV)
    Object.assign(globalThis, {
      __tiles: () => tiles?.stats,
      __ground: (x: number, z: number) => tiles?.height(x, z),
      __stones: () => boulders && { ...boulders.stats, gravel: pebbledFrame.w },
    })
  function update(time: number, weather: PlanetWeather, sun: Vector3, viewDistanceMetres = 20000) {
    if (Vector3.DistanceSquared(last, sun) > 0.00004) {
      castShadows(data, geometry.illumination, sun.x, sun.y, sun.z)
      exp.update(geometry.illumination)
      growth?.shade(sun.x, sun.y, sun.z)
      last.copyFrom(sun)
    }
    growth?.update()
    const [east, , south] = weather.wind_m_s
    wind.set(
      weather.transport_m?.[0] ?? east * weather.seconds,
      weather.transport_m?.[2] ?? south * weather.seconds,
      time,
      Math.hypot(east, south),
    )
    direction.set(east, south).normalize()
    air.set(weather.cloud, weather.precipitation, weather.visibility_m * 0.001)
    for (const material of materials)
      material
        .setVector2('direction', direction)
        .setVector3('sun', sun)
        .setVector4('prevailing', wind)
        // Counts pictures, not time: a paused world still gets its smooth edges.
        .setFloat('tick', scene.getFrameId() % 64)
        .setVector3('climateAir', air)
        .setFloat('viewDistance', Math.max(1, viewDistanceMetres))
  }
  return {
    root,
    data,
    update,
    setDetail,
    displayedHeight,
    terrain,
    takeTerrain,
    plant,
    unveil,
    /** Warm ground while an orbital view still hides the local scenery. */
    warm(eye: Vector3, velocity: Vector3) {
      if (terrain?.owner === root) terrain.tiles.update(eye, velocity)
    },
    /** Choose tiles for a camera in site metres, and for where it will be soon.
     * `pixel` is the angle of one. Tells whether another piece lies around the
     * craft now, whose triangles still cover the pits of a port. */
    follow(eye: Vector3, pixel = 0.001, velocity?: Vector3) {
      if (terrain?.owner === root) terrain.tiles.update(eye, velocity)
      growth?.course(velocity)
      const relaid = fit()
      followDetail()
      boulders?.update(eye, pixel)
      litter(eye)
      pebble(eye)
      sunken?.update(eye)
      return relaid
    },
    receive(key: TileKey, tile: TileData) {
      const height = tiles?.receive(key, tile)
      const size = quads * cell
      if (height) growth?.settle(key.x * size, key.z * size, size, height)
    },
    /** Trees that ships broke, at a time of the flight. */
    fell: (list: readonly Felled[], time_s: number) => growth?.fell(list, time_s),
    receiveRubble: (key: RubbleKey, d: RubbleData) => boulders?.receive(key, d),
    receiveRocks: (rocks: Rocks) => boulders?.setRocks(rocks, data.seed),
    /** Records of the plants that stand here, once they are planted. */
    get plants() {
      return growth?.patches ?? []
    },
    receiveGravel,
    get rubbleDone() {
      return boulders?.complete
    },
    get rubble() {
      return boulders?.stats
    },
    /** Heights of the drawn tiles, for whatever meets the ground. */
    heights: ledger?.texture,
    above: tiles?.above,
    seabed: ledger && tiles && rays && data.globe && data.theme !== 'ice' &&
      data.sea !== undefined && !data.port && !data.town && !dug?.length
      ? {
          root, level: data.sea, below: tiles.below, showing: tiles.showing,
          bottom: tiles.bottom, offshore: tiles.offshore, contactBand,
          // A replacement survey can reach the water before this grid
          // has its supporting tiles. Only the currently laid grid counts.
          showingDetail: (mesh: Mesh, survey: LandDetail) =>
            terrain?.owner === root && mesh === patch && patch.material === contact &&
            laid === survey && contactShare >= 0 && contactShare <= 1 &&
            patch.position.x === 0 && patch.position.y === 0 && patch.position.z === 0,
        } : undefined,
    handoff: tiles?.handoff,
    get contactShare() { return contactShare },
    get tiles() {
      return tiles?.stats
    },
    dispose() {
      if (terrain?.owner === root) terrain.tiles.dispose()
      boulders?.dispose()
      root.dispose()
      for (const material of materials) material.dispose()
      exp.dispose()
      if (!settlement) guide?.dispose()
      leased.release()
      strewn.dispose()
      pebbled.dispose()
      growth?.dispose()
      sunken?.dispose()
      if (terrain?.owner === root) terrain.ledger.texture.dispose()
      open.dispose()
    },
  }
}


// The worker makes a planet's material maps only once. Carry those same
// GPU textures through overlapping and cancelled ground surveys as well.
const acquirePaint = sharedSurvey((scene:Scene, paint:Groundwork['paint']) => {
  const size = reliefSize
  const skinMap = RawTexture.CreateRGBATexture(
    paint.skin,
    size,
    size,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  skinMap.name = 'Basin • mineral skin'
  skinMap.wrapU = skinMap.wrapV = Texture.WRAP_ADDRESSMODE
  skinMap.anisotropicFilteringLevel = 4
  // Broken rock and its beds share one sampler, of which the ground has few.
  const crags = new RawTexture2DArray(
    paint.crags,
    size,
    size,
    2,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  crags.name = 'Basin • broken rock'
  crags.wrapU = crags.wrapV = Texture.WRAP_ADDRESSMODE
  crags.anisotropicFilteringLevel = 4
  // The roof of far woods, and what they are made of in each climate.
  const crowns = RawTexture.CreateRGBATexture(
    paint.roof,
    roofSize,
    roofSize,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  crowns.name = 'Basin • forest roof'
  crowns.wrapU = crowns.wrapV = Texture.WRAP_ADDRESSMODE
  crowns.anisotropicFilteringLevel = 4
  const kinds = RawTexture.CreateRGBATexture(
    paint.climates,
    2 * seasons * tints,
    tints,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  kinds.name = 'Basin • forest kinds'
  kinds.wrapU = kinds.wrapV = Texture.CLAMP_ADDRESSMODE
  const tile = RawTexture.CreateRGBATexture(
    paint.veins,
    size,
    size,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  tile.name = 'Basin • mineral relief'
  tile.wrapU = tile.wrapV = Texture.WRAP_ADDRESSMODE
  tile.anisotropicFilteringLevel = 4
  function substrate(maps: NonNullable<typeof paint.soil>) {
    const load = (name: string, pixels: Uint8Array) => {
      const t = RawTexture.CreateRGBATexture(
        pixels,
        bedSize,
        bedSize,
        scene,
        true,
        false,
        Texture.TRILINEAR_SAMPLINGMODE,
      )
      t.name = name
      t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE
      t.anisotropicFilteringLevel = 4
      return t
    }
    return { litter: load('Windfall', maps.surface), loam: load('Soil relief', maps.slope) }
  }
  const duff = paint.soil && substrate(paint.soil)
  const gravel = RawTexture.CreateRGBATexture(
    paint.gravel,
    bedTexels,
    bedTexels,
    scene,
    true,
    false,
    Texture.TRILINEAR_SAMPLINGMODE,
  )
  gravel.name = 'Basin • gravel'
  gravel.wrapU = gravel.wrapV = Texture.WRAP_ADDRESSMODE
  gravel.anisotropicFilteringLevel = 4
  return {skinMap, crags, crowns, kinds, tile, duff, gravel,
    dispose() {
      tile.dispose()
      duff?.litter.dispose()
      duff?.loam.dispose()
      skinMap.dispose()
      crowns.dispose()
      kinds.dispose()
      gravel.dispose()
      crags.dispose()
    },
  }
})
