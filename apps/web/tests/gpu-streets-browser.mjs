import { stage } from './gpu-flight-overlay.mjs'
import { createStreetscape } from '../src/sandbox/streetscape/index.ts'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { kerbVertex, kerbFragment } from '../src/sandbox/streetscape/promenade/finish.ts'
import { rooms } from '../src/sandbox/streetscape/promenade/rooms.ts'
import { project } from '../src/sandbox/streetscape/promenade/raster.ts'

// A shader that links still fails at draw time if its worker has not
// supplied a resource. Keep the pavement visible before any venue exists.
export async function exercise({ scene, engine, ShaderLanguage, FreeCamera, Vector3, RawTexture, RawCubeTexture, Constants }) {
  const eye = [0, 3, 4], sun = new Vector3(0, 1, 0)
  scene.useRightHandedSystem = true
  scene.activeCamera = new FreeCamera('observer', new Vector3(...eye), scene)
  scene.activeCamera.setTarget(Vector3.Zero())
  scene.clearColor.set(0, 0, 0, 1)
  const guide = new RawTexture(null, 256, 256, Constants.TEXTUREFORMAT_RGBA, scene,
    false, false, 1, Constants.TEXTURETYPE_FLOAT)
  const faces = Array.from({ length: 6 }, () => new Uint8Array([32, 42, 52, 255]))
  const probe = new RawCubeTexture(scene, faces, 1, Constants.TEXTUREFORMAT_RGBA, 0, false, false, 1)
  scene.metadata = { gravityRadianceTarget: 'vessel', gravityRadiance: probe }
  const host = { use: 'garden', position: [0, 0, 0], tile: 0, turn: 0, c: 1, s: 0 }
  const street = rooms(new TransformNode('block', scene), 'alpine', guide, ['#define STREETS', '#define SUMMIT'], host)
  const update = () => street.update(eye, sun, [0, 0, 0], 0, receiver)
  const pavement = new Mesh('footway', scene)
  const repeat = (...values) => new Float32Array([...values, ...values, ...values])
  const parts = {
    venue: 'garden', pos: new Float32Array([-4, 0, -4, 4, 0, -4, 0, 0, 4]), idx: new Uint32Array([0, 1, 2]),
    norm: repeat(0, 1, 0), color: repeat(.5, .5, .5, 1), uv: repeat(.5, .5), uv2: repeat(.6, 0),
  }
  pavement.setVerticesData('position', parts.pos)
  pavement.setVerticesData('normal', parts.norm)
  pavement.setVerticesData('color', parts.color)
  pavement.setIndices(parts.idx)
  const receiver = pavement.material = new ShaderMaterial('pavement', scene, {
    vertexSource: kerbVertex, fragmentSource: kerbFragment,
  }, {
    shaderLanguage: ShaderLanguage.WGSL,
    attributes: ['position', 'normal', 'color'], defines: ['#define STREETS'],
    uniforms: ['world', 'viewProjection', 'projection', 'cameraPosition', 'sun', 'chartEye', 'mist', 'density', 'streetCut'],
    samplers: ['guideways', 'castPage'],
  })
  receiver.setTexture('guideways', guide).setVector3('chartEye', new Vector3(...eye)).setVector3('sun', sun)
  receiver.backFaceCulling = false
  let pavilion
  async function draw(footway) {
    pavement.setEnabled(footway)
    pavilion?.setEnabled(!footway)
    await scene.whenReadyAsync()
    engine.beginFrame()
    scene.render()
    const pixels = engine.readPixels(engine.getRenderWidth() >> 1, engine.getRenderHeight() >> 1, 1, 1)
    engine.endFrame()
    return Array.from(await pixels).slice(0, 3)
  }

  update()
  const before = await draw(true)
  // Deliver one simple mesh through the production material and clone
  // path. Hold its shadow until both receivers have actually been drawn.
  let studio, request
  const original = window.Worker
  try {
    window.Worker = class {
      constructor() { studio = this }
      postMessage(job) { if ('dx' in job) request = job }
      terminate() {}
    }
    street.hit(host, eye)
    update()
  } finally { window.Worker = original }
  studio.onmessage({ data: { parts, form: 0 } })
  const until = performance.now() + 30000
  while (!request) {
    if (performance.now() > until) throw Error('No projection requested')
    update()
    await new Promise(done => setTimeout(done, 10))
  }
  for (let i = 0; i < 8; i++) update()
  pavilion = scene.meshes.find(m => m !== pavement && m.isEnabled())
  if (!pavilion) throw Error('No active seating mesh')
  const pending = [await draw(true), await draw(false)]
  const bindings = Object.keys(pavilion.subMeshes[0].effect.getPipelineContext().shaderProcessingContext.availableTextures)
  const roof = { ...parts, pos: parts.pos.map((v, i) => i % 3 === 1 ? 1 : v) }
  studio.onmessage({ data: { request, pixels: project([roof], request.dx, request.dz, false) } })
  update()
  const shaded = [await draw(true), await draw(false)]
  street.dispose()
  return { before, pending, shaded, bindings }
}

export async function street(fixture) {
  const { scene, Vector3, RawCubeTexture, Constants } = fixture
  const { root, shot, finish } = stage(fixture)
  const site = {
    x: 0, z: 0, kind: 'habitat', seed: 70417, base: 0, openGround: true, halfX: 125,
    halfZ: 158, hub: [32, -29], stop: [0, 0], pad: 32, core: 0,
    uses: ['habitat', 'habitat', 'habitat', 'habitat', 'yards', 'plant'],
    blocks: [[0,82,45,25,72], [-82,76,21,25,46], [-61,-41,31,34,113],
      [84,-96,14,21,51], [-21,-123,28,15,26], [93,89,19,46,41]],
  }
  const platform = [0,26,52,78].map(x => ({
    block: [x,0,7.26,4.18,5.438], base: 0, tile: 0, tint: .811, turn: 0,
  }))
  const live = createStreetscape(scene, root, { theme: 'ice', port: true, seed: 7 }, [site], {
    fronts: { platform, lobby: [], service: [] },
    outlets: [{ position: [0,0,0], radius: 5.32, kind: 'power', district: 0, seed: 41709 }],
  })
  const draw = (view, subject, eye, focus) =>
    shot(view, scene.meshes.find(m => m.name === 'Street • ' + subject), eye, focus)
  const sun = new Vector3(.279,.951,.12)
  live.update(2,[0,2,0],sun,[0,0,0])
  const art = scene.textures.find(t => t.name === 'Argent • local campaign')
  if (!art.isReady()) await new Promise(resolve => art.onLoadObservable.addOnce(resolve))
  await draw('reader','Waiting traveller',[-4,1.5,-1],[-4,1.2,.96])
  await draw('queue','Local resident',[4,1.35,.7],[5,1.2,-2])
  await draw('boots','Boot contacts',[4.2,2,-2],[5,0,-2])
  await draw('campaign','Travel print',[-4.6,2.7,-3],[-4.6,2.7,1.5])
  await draw('spill','Light on paving',[-4.3,1.5,-4],[-4.6,0,-1])
  await draw('guide','Guide projection',[5,2.6,-2],[4.52,2.19,-.8])
  await draw('insideSteam','Forced draught',[0,7,-1],[0,15,0])
  await draw('steam','Forced draught',[0,6,-40],[0,14,0])
  const faces = Array.from({ length: 6 }, () => new Uint8Array([32,42,52,255]))
  const probe = new RawCubeTexture(scene,faces,1,Constants.TEXTUREFORMAT_RGBA,0,false,false,1)
  scene.metadata = { gravityRadianceTarget: 'vessel', gravityRadiance: probe }
  live.update(9,[0,2,0],sun,[8,0,2])
  await draw('visor','Waiting traveller',[-4,1.5,-1],[-4,1.2,.96])
  await draw('lamp','Fan service warning',[5.7,.48,-1.6],[5.727,.18,0])
  await draw('wind','Forced draught',[0,6,-40],[12,14,0])
  await draw('distantSteam','Forced draught',[0,20,-162],[23,13,0])
  live.dispose()
  probe.dispose()
  return finish()
}

// Real venue stock covers every finish, including the bar, heaters, water,
// cloth and backlit menus. Drive the production upload and arrival logic with
// deterministic deliveries, independent of network or worker scheduling.
export async function promenade(fixture) {
  const { fabricate } = await import('../src/sandbox/streetscape/promenade/workshop.ts')
  const { scene, Vector3 } = fixture
  const { root, shot, finish } = stage(fixture)
  const sun = new Vector3(.279,.951,.12)
  for (const [weather, climate] of [['alpine','SUMMIT'],['ice','ICE'],['badlands','COPPER']]) {
    const host = { use: 'garden', position: [0,0,0], tile: 0, turn: 0, c: 1, s: 0 }
    const summit = climate === 'SUMMIT'
    const street = rooms(root, weather, undefined, ['#define ' + climate], summit ? host : undefined)
    const site = [0,4.5,-15]
    const update = eye => street.update(eye,sun,[8,0,2],9)
    const original = window.Worker
    let studio, request
    try {
      window.Worker = class {
        constructor() { studio = this }
        postMessage(job) { if ('dx' in job) request = job }
        terminate() {}
      }
      street.hit(host,site)
      update(site)
    } finally { window.Worker = original }
    const pieces = summit ? ['garden','bar'] : ['garden']
    const layers = pieces.map(piece => fabricate(piece,weather))
    for (const parts of layers) studio.onmessage({ data: { parts, form: 0 } })
    const until = performance.now()+30000
    const mesh = piece => scene.meshes.find(m => m.isEnabled() && m.name.includes(piece+' 0 '))
    while (!request || !pieces.every(piece => mesh(piece)?.isReady(true))) {
      if (performance.now()>until) throw Error('Venue did not arrive for '+weather)
      update(site)
      await new Promise(done => setTimeout(done,10))
    }
    studio.onmessage({ data: { request, pixels: project(layers,request.dx,request.dz,false) } })
    for (let i=0; i<12; i++) update(site)
    await shot(weather+'Garden',mesh('garden'),site,[-3,1,0])
    const near = [-4,1.8,-2]
    update(near)
    await shot(weather+'Timber',mesh('garden'),near,[-6.18,1,-2.2])
    if (summit) await shot('summitStaff',mesh('bar'),near,[-7.8,1.3,0])
    const night = [0,4.2,-4.5]
    street.update(night,new Vector3(.4,-.916,.02),[0,0,1],23)
    await shot(weather+'Night',mesh('garden'),night,[6.4,.48,-4.7])
    street.dispose()
  }
  return finish()
}
