import { sightlines, wall as record } from '../src/sandbox/citykit/nightfall/windows.ts'
import { cameraStream } from '../src/sandbox/visibility/stream.ts'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { surfaceOrder, surfaceTarget } from '../src/gpu/surfaces.ts'
import { fall } from '../src/sandbox/land/curve.ts'
import { inkTextures } from '../src/sandbox/light/marks.ts'
import { openWeb } from '../src/sandbox/light/web.ts'
import { surfaceFixture, layers } from '../src/sandbox/light/substance.ts'
import { TerminalMaterial } from '../src/sandbox/port/exterior/material.ts'
import { Yard } from '../src/sandbox/port/fabrication.ts'
import { raiseAtOnce } from '../src/sandbox/port/raise.ts'
import { Works, tile } from '../src/sandbox/port/kit.ts'
import { sheets } from '../src/sandbox/port/sheets.ts'
import { uploadWorks } from '../src/sandbox/port/upload.ts'
import { elevationFace } from '../src/sandbox/urban/daylight/elevations.ts'
import { mapRoofs, roofStudy } from '../src/sandbox/urban/daylight/relief.ts'
import { album, pages, size as widthOfPlan, survey as measure } from '../src/sandbox/urban/daylight/roofs.ts'
import { flightSharpness } from '../src/sandbox/view/detail.ts'
import { finish } from '../src/sandbox/view/slices.ts'

export async function terminal(fixture, { size = 96, preview } = {}) {
  const { scene, engine, RawTexture, Constants, FreeCamera, Matrix, Vector3, read } = fixture
  scene.useRightHandedSystem = true
  const camera = (scene.activeCamera = new FreeCamera('terminal', new Vector3(0, 0, -3.74), scene))
  const target = engine.createMultipleRenderTarget(
    { width: size, height: size },
    {
      textureCount: 4,
      types: [2, 0, 0, 0],
      formats: [5, 5, 5, 5],
      samplingModes: [1, 1, 1, 1],
      generateDepthBuffer: true,
      generateMipMaps: false,
    },
    true,
  )
  const masks = surfaceTarget(engine, target)
  engine.asynchronousPipelineCreation = false
  const root = new TransformNode('terminal', scene)
  const field = { time: 12, climate: 0 }
  const light = {
    portShare: 1,
    frame: { sunward: new Vector3(), weather: { time: 1, wet: 0, rain: 0 } },
  }
  const kit = finish(sheets(scene))
  const ink = inkTextures(scene, kit.marking)
  const span = 128
  const { maps, generator } = surfaceFixture(scene, 0, span, 'flight')
  while (!generator.ready()) await new Promise((done) => setTimeout(done, 10))
  const count = Object.keys(layers).length
  engine.beginFrame()
  for (let i = 0; i < count; i++) generator.draw(i, 0, span)
  engine.endFrame()
  const material = new TerminalMaterial(scene, field, light, {
    map: kit.map,
    ink,
    scale: kit.marking.ink.bounds.slice(2),
    grain: maps[0],
    finish: maps[1],
  })
  // The occlusion atlas holds the identical decimetre encoding to the GPU
  // survey. Fully enclosed passages attenuate sun and sky independently.
  const wells = new RawTexture(
    new Uint8Array([32, 0, 0, 0]),
    1,
    1,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    false,
    false,
    1,
  )
  const survey = {
    closed: false,
    bind(e, skyline) {
      for (const key of [
        'terminalOrigin',
        'projectionA',
        'projectionB',
        'projectionC',
        'canopyMid',
        'canopyFar',
      ])
        if (!skyline || key.startsWith('canopy')) e.setFloat4(key, 0, 0, 0, 0)
      const m = root.getWorldMatrix().m
      e.setFloat4('cityFrame', m[0], m[2], m[8], m[10])
      e.setFloat('cityGain', 1)
      if (!skyline) e.setFloat('cityPixel', this.plan ? 2*Math.tan(camera.fov/2)/(size*flightSharpness) : 1/1012)
      e.setFloat4('canopyNear', 0, 0, this.near ? 1 / 96 : this.closed ? 0.0001 : 0, 3)
      e.setTexture('citySurvey', this.near ?? wells)
      e.setTexture('cityRoofs', this.plan ?? kit.map)
      if (!skyline) e.setTexture('cityPosters', kit.map)
    },
  }
  function wall(id, width, height, options = {}) {
    const works = new Works()
    const build = () =>
      works.sheet(
        id,
        0xd6deda,
        [
          [-width, height, 0],
          [width, height, 0],
          [width, -height, 0],
          [-width, -height, 0],
        ],
        [0, 0, -1],
      )
    if (options.heated) works.heatedFloor(() => works.roof(id, 0, 0, 0, width * 2, height * 2))
    else build()
    const mesh = uploadWorks(works, material, root, options.profile ? 'Urban • profile 1' : 'Terminal')
    if (options.heated) mesh.rotation.x = -Math.PI / 2
    mesh.metadata = options.urban ? { streetInstances: true, daylight: survey } : {}
    if (!options.fixed)
      mesh.thinInstanceSetBuffer('matrix', Float32Array.from(Matrix.Identity().m), 16, true)
    return mesh
  }
  const sign = wall(tile.terminal, 2.5, 2.5, { fixed: true })
  const bay = wall(tile.glazing, 1.32, 1.28)
  const tower = wall(tile.windows, 12, 12, { profile: true, urban: true })
  const steel = wall(tile.metal, 2.5, 2.5)
  const apron = wall(tile.deck, 2.5, 2.5, { heated: true })
  const engineState = { language: material.shaderLanguage }
  const programs = {}
  async function shot(
    mesh,
    z,
    { x = 0, shift = 0, climate = 0, night = false, share = 1, zoom = 1, next } = {},
  ) {
    camera.fov = 2 * Math.atan(Math.tan(0.33) / zoom)
    light.portShare = share
    field.climate = climate
    root.position.z = shift
    const yaw = root.rotation.y
    camera.position.set(x - z*Math.sin(yaw), -fall(shift), shift - z*Math.cos(yaw))
    camera.setTarget(new Vector3(0, -fall(shift), shift))
    light.frame.sunward.set(0.08, night ? -0.3 : 0.84, -0.52).normalize()
    scene.setTransformMatrix(camera.getViewMatrix(), camera.getProjectionMatrix())
    root.computeWorldMatrix(true)
    mesh.computeWorldMatrix(true)
    scene.incrementRenderId()
    scene.resetCachedMaterial()
    const part = mesh.subMeshes[0]
    material.isReadyForSubMesh(mesh, part, mesh.hasThinInstances)
    await part.effect.whenCompiledAsync()
    programs[part.effect.defines] = [surfaceOrder(part), part.effect.fragmentSourceCode.length]
    engine.beginFrame()
    engine.bindFramebuffer(target)
    engine.clearAttachments({ r: 0, g: 0, b: 0, a: 0 }, masks.all, true, true)
    engine.setDepthFunctionToLessOrEqual()
    mesh.render(part, false)
    if (next) next.render(next.subMeshes[0], false)
    engine.unBindFramebuffer(target)
    engine.endFrame()
    const [emission, normal, base, meta] = await Promise.all(
      target.textures.slice(0, 4).map((image) => read(image)),
    )
    return { emission, normal, base, meta }
  }

  const samples = {
    near: await shot(bay, 3.74),
    rebased: await shot(bay, 3.74, { shift: 8000 }),
    angled: await shot(bay, 3.74, { x: 0.8 }),
    close: await shot(tower, 12),
    middle: await shot(tower, 38),
    tele: await shot(tower, 152, { zoom: 4 }),
    approach: await shot(tower, 38, { x: 14 }),
    night: await shot(tower, 38, { night: true }),
    sign: await shot(sign, 7.2),
    steel: await shot(steel, 7.2),
    ice: await shot(steel, 7.2, { climate: 1 }),
    dust: await shot(steel, 7.2, { climate: 2 }),
    partial: await shot(bay, 3.74, { share: 0.5 }),
    gone: await shot(bay, 3.74, { share: 0 }),
    owned: await shot(tower, 38, { share: 0 }),
    heated: await shot(apron, 7.2),
  }
  survey.closed = true
  samples.occluded = await shot(tower, 38)
  survey.closed = false
  tower.metadata.cityEntry = { share: 0.5 }
  samples.arrival = await shot(tower, 38)
  tower.metadata.cityEntry.share = 0
  samples.hidden = await shot(tower, 38)
  delete tower.metadata.cityEntry
  samples.again = await shot(tower, 38)
  // A 36 m building stands north of the test panel in survey space.
  // Only its south-facing wall is open. Exercise the real fourth-page
  // addressing, oriented sightline and night gate independently of sun.
  const width = 32, stride = 4*width*width
  const atlas = new Uint8Array(4*stride)
  const windows = new DataView(atlas.buffer, 3*stride)
  const receiver = wall(tile.metal, 2.5, 2.5, { urban: true })
  for (let x=0; x<width; x++) {
    const k = (11*width+x)*4
    atlas.set([20,240,0,0],k) // decimetre roof height + 512 m
    windows.setUint32(k,record(63<<18,36))
  }
  finish(sightlines(atlas.subarray(3*stride),width))
  survey.near = new RawTexture(atlas,width,width*4,Constants.TEXTUREFORMAT_RGBA,scene,false,false,1)
  samples.lit = await shot(receiver,7.2,{ night:true })
  root.rotation.y = Math.PI/2
  samples.turned = await shot(receiver,7.2,{ night:true })
  root.rotation.y = 0
  samples.sunlit = await shot(receiver,7.2)
  atlas.fill(0,3*stride)
  survey.near.update(atlas)
  samples.shut = await shot(receiver,7.2,{ night:true })
  samples.noon = await shot(receiver,7.2)
  survey.near.dispose()
  delete survey.near

  // Same optical mounting. Only its relay code changes.
  for (const code of [70,71]) {
    const rail = wall(tile.metal, 2.5, 2.5, { urban: true })
    rail.setVerticesData('portFace', Float32Array.from([
      238.68,-150,code,.2, 239.32,-150,code,.2,
      239.32,-152,code,.2, 238.68,-152,code,.2,
    ]),false,4)
    samples[code===70?'relayOn':'relayOff'] = await shot(rail,7.2,{ night:true })
  }
  const driving = wall(tile.light, 2.5, 2.5, { urban: true })
  driving.thinInstanceSetBuffer('motorPhase', new Float32Array(4), 4, true)
  driving.thinInstanceSetBuffer('motorDemand', new Float32Array([0, 0, 1, 1]), 4, true)
  samples.vehicle = await shot(driving, 7.2)
  // The courier has a bowed windscreen assembled from eight strips.
  // Reuse its actual traffic mesh across the lighting and zoom changes.
  const { roadModel } = await import('../src/sandbox/urban/fleet.ts')
  const { roadDemand, roadLot } = await import('../src/sandbox/citykit/mobility/trafficPaint.ts')
  const courier = new Works()
  roadModel(courier, { theme: 'badlands', vehicle: 6, level: 2 })
  const car = uploadWorks(courier, material, root, 'Urban • traffic 6/2')
  car.metadata = { gravityMobile: true, skipRadiance: true, city: true }
  const pose = Matrix.RotationY(Math.PI).setTranslationFromFloats(0, -1.25, 0)
  car.thinInstanceSetBuffer('matrix', Float32Array.from(pose.m), 16, true)
  car.thinInstanceSetBuffer('motorPhase', new Float32Array(4), 4, true)
  car.thinInstanceSetBuffer('motorSpeed', new Float32Array(1), 1, true)
  for (const [key, status] of [['running', 1], ['parked', 3], ['showroom', 4]]) {
    const demand = [0, 0, status, roadDemand(roadLot('badlands', 1), 29, 0)]
    car.thinInstanceSetBuffer('motorDemand', new Float32Array(demand), 4, true)
    samples[key] = await shot(car, 7.5, { night: true })
    if (status === 3) samples.zoomed = await shot(car, 7.5, { night: true, zoom: 1.5 })
  }
  car.dispose()
  const horizon = wall(tile.rib, 2.5, 2.5, { urban: true })
  const coordinates = horizon.getVerticesData('position')
  horizon.setVerticesData(
    'portFace',
    Float32Array.from({ length: 16 }, (_, i) => [0, 0, 72, 0.55][i % 4]),
    false,
    4,
  )
  const data = new Float32Array(180 * 4)
  for (let i = 0; i < 4; i++) {
    data.set(coordinates.slice(3 * i, 3 * i + 3), 8 * i)
    data.set(
      [-1.46 + (i === 1 || i === 2 ? 0.43 : 0), 0.3, 0.3, 0.3, -34 - (i < 2 ? 0.04 : 0.18)],
      8 * i + 3,
    )
  }
  horizon.metadata.cityShapes = new RawTexture(
    data,
    180,
    1,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    false,
    false,
    1,
    Constants.TEXTURETYPE_FLOAT,
  )
  horizon.thinInstanceSetBuffer('cityDrawing', new Float32Array([0]), 1, true)
  samples.skyline = await shot(horizon, 7.2)
  samples.dusk = await shot(horizon, 7.2, { night: true })
  // Measure an actual window sheet and force each side of the skyline
  // handoff through the same camera. A zoom at the same distance must
  // still resolve the original bays rather than enlarging their survey.
  const study = roofStudy(3,0,12,6,24)
  const corners = [[-12,24,-6],[12,24,-6],[12,0,-6],[-12,0,-6]]
  const sheet = () => {
    const g = new Works()
    g.sheet(tile.windows,0xd6deda,corners,[0,0,-1])
    return g
  }
  const paper = album()
  const windowsOnStreet = sheet()
  measure(paper,windowsOnStreet,study)
  survey.plan = RawTexture.CreateRGBATexture(paper,widthOfPlan,widthOfPlan*pages,scene,true,false,3)
  mapRoofs(windowsOnStreet,study,1)
  const wallMesh = (g) => {
    const mesh = uploadWorks(g,material,root,'Urban • profile 1')
    mesh.metadata = { streetInstances:true, daylight:survey }
    mesh.thinInstanceSetBuffer('matrix',Float32Array.from(Matrix.Translation(0,-12,6).m),16,true)
    return mesh
  }
  const measured = wallMesh(windowsOnStreet), untouched = wallMesh(sheet())
  const drawing = new Works()
  elevationFace(drawing,corners,[0,0,-1],0,[0xb04b14,.6,74],study)
  const farFace = wallMesh(drawing)
  const points = farFace.getVerticesData('position')
  const uv = farFace.getVerticesData('uv')
  const shape = new Float32Array(180*4)
  for (let i=0; i<4; i++) {
    shape.set(points.slice(3*i,3*i+3),8*i)
    shape.set([uv[2*i],.85,.2,.12,uv[2*i+1]],8*i+3)
  }
  const image = new RawTexture(shape,180,1,Constants.TEXTUREFORMAT_RGBA,scene,false,false,1,Constants.TEXTURETYPE_FLOAT)
  farFace.metadata.cityShapes = image
  farFace.thinInstanceSetBuffer('cityDrawing',new Float32Array([0]),1,true)
  for (const [name,view] of [['Day',{}],['Night',{ night:true,x:29 }]]) {
    samples['survey'+name] = await shot(farFace,96,view)
    samples['street'+name] = await shot(measured,96,view)
  }
  samples.streetZoom = await shot(measured,96,{ zoom:6 })
  samples.originalZoom = await shot(untouched,96,{ zoom:6 })
  for (const mesh of [measured,untouched,farFace]) mesh.dispose()
  image.dispose()
  survey.plan.dispose()
  delete survey.plan
  // Two different prototypes use one view and material. The second
  // receives a camera-selected list with shared and close-only indices.
  const left = wall(tile.metal, .52, 1.2), right = wall(tile.metal, .51, 1)
  left.thinInstanceSetBuffer('matrix', Float32Array.from(Matrix.Translation(-1, 0, 0).m), 16, true)
  right.thinInstanceSetBuffer('matrix', Float32Array.from(Matrix.Translation(20, 0, 0).m), 16, true)
  const selection = cameraStream(right, engine, ['world0', 'world1', 'world2', 'world3'])
  const poses = selection.reserve(2)
  poses.set(Matrix.Translation(.2, 0, 0).m, 0)
  poses.set(Matrix.Translation(1.3, 0, 0).m, 16)
  const oldPass = engine.currentRenderPassId
  engine.currentRenderPassId = camera.renderPassId
  let direct = 0
  const original = material.series.draw
  material.series.draw = function (...args) {
    const used = original.apply(this, args)
    if (used) direct++
    return used
  }
  const half = right.subMeshes[0]
  async function pair(separate) {
    scene.metadata = { portCapture: separate }
    right.computeWorldMatrix(true)
    material.isReadyForSubMesh(right, half, true)
    await half.effect.whenCompiledAsync()
    half.indexStart = 3
    half.indexCount = 3
    selection.bind(2, true, 3)
    return shot(left, 6, { next: right })
  }
  const both = await pair(false), reference = await pair(true)
  if (direct !== 1) throw Error('Expected one streamed terminal neighbour, got ' + direct)
  for (const name of Object.keys(reference))
    if (!both[name].every((value, i) => value === reference[name][i]))
      throw Error('Terminal series changed ' + name)
  if (!both.meta.some((value, i) => i % 4 === 3 && (i >> 2) % size > .75 * size && value))
    throw Error('No far placement in the reference')
  const observed = right.onBeforeDrawObservable.add(() => { engineState.observed = true })
  await pair(false)
  observed.remove()
  right.position.y = 1
  await pair(false)
  if (!engineState.observed || direct !== 1) throw Error('Missed an observer or change of coordinate system')
  // A simplified prototype must keep its lighting and pass attachments.
  // Force an ordinary submission for the reference with a real bind observer.
  const yard = new Yard(new Works())
  yard.order('Columns', g => {
    for (let i = 0; i < 32; i++) g.box(0x777777, [i / 32, 0, 0], [1 / 32, 1, .5])
  }, [0, 0, 0], [1, 0, 0], [2, 0, 0], [3, 0, 0])
  openWeb(scene).hide(root)
  raiseAtOnce(yard, root, { material })
  const far = root.getChildMeshes().find(m => m.name.startsWith('Columns') && m.name.endsWith(' • far'))
  far.thinInstanceSetBuffer('matrix', Float32Array.from(Matrix.Translation(.5, 0, 0).m), 16, true)
  far.computeWorldMatrix(true)
  material.isReadyForSubMesh(far, far.subMeshes[0], true)
  await far.subMeshes[0].effect.whenCompiledAsync()
  const streamed = await shot(left, 6, { next: far })
  let callbacks = 0
  far.onBeforeBindObservable.add(() => callbacks++)
  const individual = await shot(left, 6, { next: far })
  if (callbacks !== 1) throw Error('Missed a far bind callback')
  if (!individual.meta.some((v, i) => i % 4 === 3 && (i >> 2) % size > .6 * size && v))
    throw Error('Missing simplified geometry')
  for (const name of Object.keys(individual))
    if (!streamed[name].every((value, i) => value === individual[name][i]))
      throw Error('Far stream changed ' + name)
  // Select the second triangle from a different buffer in both the
  // first submission and its streamed neighbour. The reference binds
  // the same triangles as ordinary subranges of the original walls.
  scene.metadata = {}
  const wings = [left, wall(tile.metal, .52, 1.2)]
  const sibling = wings[1], before = direct
  sibling.thinInstanceSetBuffer('matrix', Float32Array.from(Matrix.Translation(1, 0, 0).m), 16, true)
  sibling.computeWorldMatrix(true)
  material.isReadyForSubMesh(sibling, sibling.subMeshes[0], true)
  await sibling.subMeshes[0].effect.whenCompiledAsync()
  const full = await shot(left, 6, { next: sibling })
  let selections = 0
  const levels = wings.map(mesh => {
    const buffer = engine.createIndexBuffer(Uint32Array.from(mesh.getIndices().slice(3, 6)))
    mesh.approach = { select() { selections++; return { buffer, count: 3 } } }
    return buffer
  })
  const approach = await shot(left, 6, { next: sibling })
  if (direct !== before + 2 || selections !== 2) throw Error('Missed a streamed terminal detail level')
  scene.metadata = { portCapture: true }
  const intact = await shot(left, 6, { next: sibling })
  if (selections !== 2) throw Error('Terminal detail leaked into the survey')
  for (const mesh of wings) {
    const part = mesh.subMeshes[0]
    if (part.indexStart || part.indexCount !== 6) throw Error('Lost original terminal index range')
    part.indexStart = part.indexCount = 3
  }
  const reduced = await shot(left, 6, { next: sibling })
  for (const name of Object.keys(reduced)) {
    if (!approach[name].every((v, i) => v === reduced[name][i]))
      throw Error('Wrong terminal index buffer for ' + name)
    if (!intact[name].every((v, i) => v === full[name][i]))
      throw Error('Terminal survey lost full detail for ' + name)
  }
  for (const side of [false, true])
    if (!full.meta.some((v, i) => i % 4 === 3 && ((i >> 2) % size >= size / 2) === side && v && !approach.meta[i]))
      throw Error('Missing change on one side of the terminal')
  for (const [i, mesh] of wings.entries()) {
    mesh.approach = undefined
    mesh.subMeshes[0].indexStart = 0
    mesh.subMeshes[0].indexCount = 6
    engine._releaseBuffer(levels[i])
  }
  scene.metadata = {}
  material.series.draw = original
  selection.dispose()
  engine.currentRenderPassId = oldPass
  engineState.direct = direct
  generator.dispose()
  for (const map of maps) map.dispose()
  target.dispose()
  material.dispose()
  const stats = {}
  for (const [name, { emission, normal, base, meta }] of Object.entries(samples)) {
    const road = ['running', 'parked', 'zoomed'].includes(name)
    const paints = new Set()
    const luminance = new Set()
    let lit = 0,
      solid = 0,
      glass = 0,
      glow = 0,
      colour = 0,
      sun = 0,
      sky = 0,
      toward = 0
    for (let i = 0; i < meta.length; i += 4) {
      if (meta[i + 3] === 1) solid++
      else if (meta[i + 3] === 2 || (road && meta[i + 3] === 250)) glass++
      else if ([7, 249].includes(meta[i + 3]) || (name === 'showroom' && meta[i + 3] === 255)) solid++
      else if (meta[i + 3] !== 0) throw Error('Invalid surface code ' + meta[i + 3])
      else continue
      const nx = Math.abs((2 * (256 * normal[i] + normal[i + 2])) / 65535 - 1)
      const ny = Math.abs((2 * (256 * normal[i + 1] + normal[i + 3])) / 65535 - 1)
      if (1 - nx - ny < -0.99) toward++
      paints.add(base[i])
      luminance.add(Math.round(emission[i] * 255))
      sun += meta[i + 1]
      sky += meta[i + 2]
      colour += base[i] + base[i + 1] + base[i + 2]
      glow += emission[i] + emission[i + 1] + emission[i + 2]
      if (Math.max(emission[i], emission[i + 1], emission[i + 2]) > .4) lit++
    }
    if (!emission.every(Number.isFinite)) throw Error('Non-finite emission')
    stats[name] = {
      solid,
      glass,
      glow,
      lit,
      colour,
      paints: paints.size,
      codes: [...new Set(meta.filter((_, i) => i % 4 === 3))],
      levels: luminance.size,
      sun,
      sky,
      toward,
    }
  }
  function difference(first, second) {
    const a = samples[first].emission,
      b = samples[second].emission
    return a.reduce((sum, v, i) => sum + Math.abs(v - b[i]), 0) / a.length
  }
  function wallDifference(name) {
    const a = samples['street'+name], b = samples['survey'+name]
    const errors = {}
    for (const key of ['base','emission','meta']) {
      let sum = 0, pixels = 0
      for (let i=0; i<a.meta.length; i+=4) {
        if (!a.meta[i+3] && !b.meta[i+3]) continue
        for (let j=i;j<i+4;j++) sum += Math.abs(a[key][j]-b[key][j])
        pixels++
      }
      errors[key] = sum/(4*pixels)
    }
    return errors
  }

  return {
    engineState,
    programs,
    stats,
    walls: [wallDifference('Day'),wallDifference('Night')],
    shift: difference('near', 'rebased'),
    turn: difference('near', 'angled'),
    frames: preview?.(samples, size),
  }
}
