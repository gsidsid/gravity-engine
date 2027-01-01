import { seatOf } from '../simulation/stations.ts'
import { prepareLanding } from '../renderer/landing'
import { airUniforms } from '../renderer/terrainAir'
import { cloudCoverOf } from '../sky/cloudscape'
import type { Felled } from '../simulation/schema'
import { bodyOf } from '../simulation/body'
import { Constants } from '@babylonjs/core/Engines/constants'
import { routeMapName } from '../districts/streets'
import { routes, bins } from '../districts/routes'
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { surfaceMaterial } from '../../gpu/surfaces.ts'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { RawTexture2DArray } from '@babylonjs/core/Materials/Textures/rawTexture2DArray'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import type { Scene } from '@babylonjs/core/scene'
import type { PlanetWeather } from '../view/planet'
import { prevailing } from '../simulation/weather'
import { roofSize, seasons, surveyTint, tints } from '../genesis/forest'
import { castShadows, clamp, elevation, portSite, triangle, type LandData } from './field'
import { refine, spareDetail, type LandDetail } from './detail'
import { contactFeed } from './contactGPU'
import { contactInset, contactView, contactWeight } from './contactRim'
import { contactFaces, faceHeight } from './contactFaces'
import { locate } from './detail'
import { createTiles } from './tiles'
import type { LensPath } from './lensPath'
import { follow, grain } from '../view/detail'
import { patchHeight, rimWidth } from './morph'
import { createDeadwood } from './deadwood'
import { fall } from './curve'
import { createBoulders } from './boulders'
import { bedTexels, litterMetres, litterTexels, mapMetres, mapTexels, strew } from './gravel'
import type { RubbleData, RubbleKey } from './rubble'
import type { Rocks } from './rockface'
import { bindSurface, type Cut } from '../berths/foundations'
import { surveyAxis } from './footing'
import { footings } from './footings'
import { cell, quads, tileUV, type TileData, type TileKey } from './tile'
import { stands } from './stands'
import type { Built } from '../view/slices'
import { coverExtent, type Patch } from './scatter'
import { meadowFrame } from './meadow.ts'
import { seasonOf } from './sere'
import { maskExtent } from './groundcover'
import { bedSize } from './duff'
import { prepare, reliefSize, wooded, type Groundwork } from './groundwork'
import { sharedSurvey } from './shared'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { vertexSource } from './surface.wgsl.ts'
import { fragmentSource } from './appearance.wgsl.ts'
import { waterPeriod } from './inland.wgsl.ts'
import { poolFrame, type PoolFrame } from './poolFrame.ts'
import { pipelineOf } from '../light/pipeline'

export type { LandDetail } from './detail'
export type { LandData } from './field'
export { portHalfExtents } from './field'
// Same datum as planet/globe.rs SEA_M. A dry survey omits its local wave
// model, but orbital chart_sample still measures heights above the sea.
const globeSea = 12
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

/** Tiles and gravel use fixed chart coordinates. A new vegetation survey
 * on that chart keeps the same pixels and the same worker return address. */
function gravelMap(scene: Scene, ask?: (x: number, z: number) => void) {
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
  return { pebbled, pebbledFrame, ask, waiting: false, x: NaN, z: NaN }
}

type Terrain = {
  pebbles: ReturnType<typeof gravelMap>
  owner: TransformNode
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
  const defines: string[] = []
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
      'curvature',
      'cameraPosition',
      'sun',
      'mist',
      'direction',
      'prevailing',
      'tick',
      'climateAir',
      'moisture',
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
  const ledger = reuse?.ledger ?? (ask ? footings(scene, data.port, axis, !!pipeline) : undefined)
  let feed: ReturnType<typeof contactFeed> | undefined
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
  const pebbles = reuse?.pebbles ?? gravelMap(scene, small)
  const { pebbled, pebbledFrame } = pebbles
  let fine: ReturnType<typeof refine> | undefined
  let spare: ReturnType<typeof spareDetail>
  let limits: number[] = []
  let inset = 0
  let faces: ReturnType<typeof contactFaces> | undefined
  let contactShare = 0
  let lastClearance: number | undefined
  const aperture = new Vector4()
  const inland = !!(data.globe && ledger)
  const localWaves = poolFrame(prevailing(data))
  let waves = localWaves
  const poolAxis = new Vector4(), poolPhase = new Vector4(), surfaceWind = new Vector4()
  function setWaves(frame: PoolFrame = localWaves) {
    waves = frame
    poolAxis.set(...frame.axis,...frame.origin)
    poolPhase.set(...frame.swell,...frame.chop)
    surfaceWind.x = frame.grain[0]
    surfaceWind.y = frame.grain[1]
  }
  setWaves()
  const poolAtlas = new Vector3(), poolBlast = new Vector4()
  let poolWake: RawTexture | undefined
  // The lit ocean has the full survey, even when its wide outer strips
  // have given way to a settled, finer grid. Share the live footprint.
  const contactBand = rays && data.theme !== 'ice' && data.sea !== undefined ? new Vector4() : undefined
  /** `cut`: leaves a hole for the finer piece around the craft. Tiles sink there. */
  function geology(name: string, tiled = false, cut = false) {
    const openCountry = tiled && data.globe && !cut && data.theme !== 'ice' && !site && !guide
    const uniforms = [
      ...common.uniforms,
      'extent',
      'aperture',
      'focus',
      'detailGrain',
      'mantle',
      'snowLine',
      'shoreLevel',
      ...(openCountry ? airUniforms : []),
      'waterLimits',
      ...(inland ? ['poolAtlas','poolBlast'] : []),
      'shelterAt',
      'lay',
      'poolAxis',
      'poolPhase',
      'season',
      'fieldNorthPole',
      'fieldSouthPole',
      'fieldEast',
      'fieldSouth',
      'strewnFrame',
      'pebbledFrame',
      'smallest',
      ...(tiled ? ['tileAt', 'eased', 'surfaceAt'] : ledger ? ['contactBounds', 'contactShare'] : []),
      ...(tiled && axis ? ['surveyGrid'] : []),
    ]
    if (site) uniforms.push('apronBounds', 'apronCorner')
    const slopes = new ShaderMaterial(
      name,
      scene,
      { vertexSource, fragmentSource },
      {
        shaderLanguage: ShaderLanguage.WGSL,
        ...common,
        defines: [
          ...defines,
          ...(tiled ? ['#define TILED'] : ledger ? ['#define CONTACT_GROUND'] : []),
          ...(tiled && axis ? ['#define SURVEY_AXIS'] : []),
          ...(tiled && axis && pipeline ? ['#define TILE_STREAM'] : []),
          ...(cut ? ['#define CUT'] : []),
          ...(openCountry ? ['#define TERRAIN_AIR'] : []),
          ...(inland ? ['#define POOL_WASH'] : []),
          ...(duff ? ['#define FOREST_FLOOR'] : []),
          ...(guide ? ['#define STREETS'] : []),
        ],
        attributes: [
          // Babylon coalesces only consecutive attributes from the same
          // WebGPU buffer. Keep tile and parent channels grouped by stride.
          'position', ...(tiled && axis ? [] : ['uv']),
          'normal', 'climate', 'pasture', 'arid', 'earth', 'state', 'burnt',
          ...(tiled ? ['shape', 'farNormal', 'farPasture', 'farArid', 'farState'] : []),
        ],
        uniforms,
        samplers: [
          ...common.samplers,
          ...(ledger ? ['terrain'] : []),
          'skin',
          'crags',
          'cover',
          'forest',
          'forestKinds',
          'shadows',
          'gravel',
          'strewn',
          'pebbled',
          ...(inland ? ['poolWake'] : []),
          ...(duff ? ['litter', 'loam'] : []),
          ...(guide ? ['guideways'] : []),
        ],
      },
    )
    surfaceMaterial(slopes, 'ground')
    slopes.setFloat('shoreLevel', data.sea ?? 0)
    if (inland) slopes.setTexture('poolWake',open).setVector3('poolAtlas',poolAtlas).setVector4('poolBlast',poolBlast)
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
    slopes.setVector4('poolAxis',poolAxis).setVector4('poolPhase',poolPhase)
    slopes.setVector2('season', new Vector2(...seasonOf(data)))
    for (const [name, value] of Object.entries(meadowFrame(data.place, data.northSummer)))
      slopes.setVector4(name, Vector4.FromArray(value))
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
    if (pipeline) slopes.onBindObservable.add(() => {
      const effect = slopes.getEffect()
      if (!effect) return
      pipeline.bindGroundSnow(effect)
      if (openCountry) pipeline.bindTerrainAir(effect)
      pipeline.bindGroundRain(effect, true)
    })
    // A cube texel spans many display pixels. The relief search must
    // follow the lens drawing this surface without moving any live LOD.
    // Each grid program owns its full set of attributes and defines.
    // Cache readiness per submesh and render pass. Babylon still binds
    // the survey texture, tile address, exposure and changing uniforms.
    if (tiled) slopes.freeze()
    return follow(slopes, () => scene.metadata?.reflectionGrain || grain())
  }
  const slopes = geology('Mountain ecology', !!ask, !ask)
  const contact = geology('Contact ecology')
  const tileMaterials = [slopes]
  const contacts = [contact]
  function setPoolWake(map?:RawTexture, x=0, z=0, scale=0, blast?:Vector4) {
    if (!inland) return
    poolAtlas.set(x,z,scale)
    if (blast) poolBlast.copyFrom(blast)
    else poolBlast.setAll(0)
    if (poolWake === map) return
    poolWake = map
    slopes.setTexture('poolWake',map ?? open)
    contact.setTexture('poolWake',map ?? open)
  }
  // Prefer the fine surface at coplanar overlap without displacing any
  // sampled height. This keeps the outer 4m cells free of depth stripes.
  for (const material of contacts) {
    material.zOffsetUnits = -2
    material.setVector4('aperture', new Vector4())
  }
  for (const material of tileMaterials) {
    material.setVector4('aperture', aperture)
    material.metadata = { ...material.metadata, aperture, tileStream: !!(axis && pipeline) }
  }
  surface.material = slopes
  patch.material = contact
  // Prime the moving grid even while above the sampling ceiling.
  if (ledger && rays) prepareLanding(root, contact)
  /** Where the survey's own pictures hold a coordinate of one of its axes. */
  const along = (axis: Float64Array) => (v: number) => {
    const i = locate(axis, v)
    return (i + clamp((v - axis[i]) / (axis[i + 1] - axis[i])) + 0.5) / n
  }
  const coordinate = [along(data.axis), along(data.south ?? data.axis)] as const
  const tiles = reuse?.tiles ?? (ask &&
    createTiles(scene, root, slopes, (position) => tileUV(position, coordinate), ask, dug, ledger, data, geometry, grain))
  const terrain: Terrain | undefined = reuse ?? (tiles && ledger ? { owner: root, tiles, ledger, pebbles } : undefined)
  // Keep the surveyed grid available to a high lens even when the
  // local scene graph is hidden. The land still owns both textures.
  const basis = data.globe && data.place ? seatOf(data.place) : undefined
  const basin = ledger && axis && basis ? {
    heights: ledger.texture, light: exp, sea: data.sea ?? globeSea,
    tint: surveyTint(geometry, paint.climates, seasonOf(data)[1]),
    grid: new Vector3(axis.x, axis.z, axis.extent),
    axes: [...basis.east, ...basis.up, ...basis.north.map(v => -v)],
  } : undefined
  function takeTerrain() {
    if (!terrain || terrain.owner === root) return
    terrain.tiles.recenter(root, slopes, data, geometry)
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
      contact.setFloat('contactShare', contactShare)
    }
  }
  /** Draw the latest piece as soon as its tiles stand, and none without them.
   * Tells whether that changed the drawn one. */
  function fit(retire = false) {
    const next = retire ? undefined : [latest, latest && laid].find((piece) => piece && carried(piece))
    if (next === laid) {
      // Restore the full survey if backing recedes. Never shrink a
      // stationary patch merely because a later tile became available.
      if (fine && inset) rim(fine)
      return false
    }
    if (next && !(feed ??= contactFeed(patch, geometry, dug)).ready()) return false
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
    feed!.upload(high, changed, faces?.splits)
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
      spare = spareDetail(fine, patch.getIndices())
      fine = undefined
      contactShare = 0
      lastClearance = undefined
      contactBand?.setAll(0)
      growth?.place()
      patch.setEnabled(false)
      aperture.setAll(0)
      return
    }
    const high = (fine = refine(data, input, tiles?.contactSampler(), fine ?? spare, !!ledger))
    spare = undefined
    // The dry-shelf guard needs freshly bound mesh bounds. Only the
    // live coast path can choose the narrower aperture before binding.
    const start = contactBand ? clipped(high) : undefined
    if (start === 12) faces ??= contactFaces()
    upload(high, faces?.write(high, start === 12 ? data.sea : undefined) ?? false)
    growth?.place(high)
    rim(high, true, start)
    patch.setEnabled(true)
  }

  const sky = Vector3.FromArray(colors[data.theme]),
    air = new Vector3(),
    wind = new Vector4(),
    direction = new Vector2()
  const materials: ShaderMaterial[] = []
  const curvature = fall(1, bodyOf(data).radius_m)
  function light(material: ShaderMaterial) {
    materials.push(material)
    material.setFloat('curvature', curvature)
    material.setTexture('exposure', exp).setVector3('mist', sky)
    if (cover)
      material
        .setTexture('cloudMap', cover.map)
        .setVector4('cloudBody', cover.body)
        .setVector4('cloudStyle', cover.style)
        .setVector4('cloudKind', cover.kind)
    if (forestFloor) material.setTexture('crownLight', open).setVector4('crownFrame', new Vector4())
  }
  for (const material of tileMaterials) light(material)
  for (const material of contacts) light(material)
  boulders?.materials.forEach(light)
  // The moving contact window first arrives high above the ground. Bring
  // its relief up from the same drawn triangles, with full survey heights
  // by landing distance, even on a late packet. Keep the same share when
  // the window advances so an overlapping patch never starts from zero.
  function followDetail(view: number, verticalSpeed = 0) {
    if (!ledger || !tiles || !fine) return
    const x = -root.position.x, z = -root.position.z
    const ground = tiles.height(x, z) ?? elevation(data, x, z)
    const clearance = -root.position.y - ground
    // After the first draw, actual closure includes any rising ridge.
    const drop = lastClearance === undefined
      ? -verticalSpeed * scene.getEngine().getDeltaTime() / 1000
      : lastClearance - clearance
    lastClearance = clearance
    contactShare = contactWeight(contactShare, clearance, drop, view)
    if (contactBand) contactBand.w = contactShare
    contact.setFloat('contactShare', contactShare)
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
    yield
    if (seat?.cover && data.globe) sunken = yield* createDeadwood(root, data, defines, skinMap, coordinate, terrain)
    yield
    hidden = root.getChildMeshes().filter((m) => !before.has(m))
    if (sunken) for (const mesh of hidden) if (mesh.material === sunken.material) mesh.isVisible = false
    growth = grown
    growth.adopt()
    if (growth.turf) growth.turf.drawn.height = displayedHeight
    tiles?.settled(grown.settle)
    for (const plant of growth.materials) {
      light(plant)
      if (pipeline) plant.onBindObservable.add(() => pipeline.bindGroundRain(plant.getEffect(), false))
    }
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
    for (const material of [...tileMaterials, ...contacts]) {
      material.setTexture('shadows', growth.shadows)
      material.setVector4('focus', growth.focus)
    }
    for (const material of [...tileMaterials, ...contacts, ...(boulders?.materials ?? [])]) {
      material.setTexture('cover', growth.cover)
      if (growth.fastLight)
        material.setTexture('crownLight', growth.fastLight).setVector4('crownFrame', growth.shadowFrame)
    }
  }
  /** Ask for the gravel around the camera, again after every 48 m. */
  function pebble(eye: Vector3) {
    if (boulders) for (const m of [...tileMaterials, ...contacts]) m.setFloat('smallest', boulders.smallest)
    if (terrain && terrain.owner !== root) return
    const step = 16 * mapMetres
    const x = Math.round(eye.x / step) * 16,
      z = Math.round(eye.z / step) * 16
    // From high up the ground's own colour is all there is to see.
    const high = eye.y - (tiles?.height(eye.x, eye.z) ?? -Infinity) > 300
    if (!pebbles.ask || pebbles.waiting || high || (pebbles.x === x && pebbles.z === z)) return
    if (Math.max(Math.abs(x), Math.abs(z)) > (data.port ? 43592 : 6400)) return
    pebbles.x = x
    pebbles.z = z
    pebbles.waiting = true
    pebbles.ask(x, z)
  }
  function receiveGravel(x: number, z: number, pixels: Uint8Array) {
    pebbles.waiting = false
    pebbled.update(pixels)
    pebbledFrame.set(x * mapMetres, z * mapMetres, mapTexels * mapMetres, 1)
  }
  let litterOf = -1,
    litterAt = -Infinity,
    hasLitter = false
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
    const marked = strew(
      chips,
      boulders.around(strewnFrame.x, strewnFrame.y, litterMetres / 2),
      strewnFrame.x,
      strewnFrame.y,
    )
    // The initial texture is blank. Clear the last marks once when leaving rock.
    if (marked || hasLitter) strewn.update(chips)
    hasLitter = marked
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
    // Fold the scrolling phase before converting to 32-bit shader time.
    // Leaves and blowing snow use their original, continuous clock.
    surfaceWind.z = time % waterPeriod
    surfaceWind.w = wind.w
    direction.set(east, south).normalize()
    air.set(weather.cloud, weather.precipitation, weather.visibility_m * 0.001)
    for (const material of materials)
      material
        .setVector2('direction', direction)
        .setVector3('sun', sun)
        .setVector4('prevailing', material === slopes || material === contact ? surfaceWind : wind)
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
    follow(eye: Vector3, pixel = 0.001, velocity?: Vector3, path?: LensPath) {
      if (terrain?.owner === root) terrain.tiles.update(eye, velocity, undefined, path)
      growth?.course(velocity)
      // Chart rebasing puts the craft at -root.position. Only the visual
      // patch retires. Keep the raw survey for sounding and a quick return.
      const origin = root.position
      const view = latest && ledger
        ? contactView(Math.hypot(eye.x + origin.x, eye.y + origin.y, eye.z + origin.z)) : 1
      const relaid = fit(view === 0 && contactShare === 0)
      followDetail(view, velocity?.y)
      boulders?.update(eye, pixel)
      litter(eye)
      pebble(eye)
      sunken?.update(eye, velocity)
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
    get grass() {
      return growth?.turf?.overlap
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
    hasPool: ledger?.hasPool,
    liquidAt: ledger?.liquidAt,
    get waves() { return inland ? waves : undefined },
    setWaves,
    setPoolWake,
    // Start the orbital fade only after the atlas has a displayed grid.
    get basin() { return terrain?.owner === root && terrain.tiles.handoff.shown.size ? basin : undefined },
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
      feed?.dispose()
      root.dispose()
      for (const material of materials) material.dispose()
      exp.dispose()
      if (!settlement) guide?.dispose()
      leased.release()
      strewn.dispose()
      if (!terrain || terrain.owner === root) pebbled.dispose()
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
