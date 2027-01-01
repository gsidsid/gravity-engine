// Exercise exactly the same street survey binding and shader as the main
// pipeline. The two rays at either edge of the crease enter different faces.
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { bindStreet, streetMirrors, streetCoat } from '../src/sandbox/citykit/roadlights/streetscape.ts'
import { streetFacing } from '../src/sandbox/citykit/roadlights/streetscape.wgsl.ts'
import { Pipeline } from '../src/sandbox/light/pipeline.ts'
import { Visibility } from '../src/sandbox/light/visibility.ts'
import { sceneRays } from '../src/sandbox/light/rays.ts'
import { flatDepth } from './gpu-depth-browser.mjs'
import { inkTextures } from '../src/sandbox/light/marks.ts'
import { surfaceFixture, layers } from '../src/sandbox/light/substance.ts'
import { TerminalMaterial } from '../src/sandbox/port/exterior/material.ts'
import { Works } from '../src/sandbox/port/kit.ts'
import { sheets } from '../src/sandbox/port/sheets.ts'
import { uploadWorks } from '../src/sandbox/port/upload.ts'
import { finish } from '../src/sandbox/view/slices.ts'
import { roadModel, rolling } from '../src/sandbox/urban/fleet.ts'
import { roadDye } from '../src/sandbox/citykit/mobility/workshop/dyes.ts'
import { chassis } from '../src/sandbox/citykit/mobility/workshop/identity.ts'
import { roadDemand, roadLot } from '../src/sandbox/citykit/mobility/trafficPaint.ts'

// At ten kilometres the chart has dropped almost eight metres. A
// receiver left at its visible height would sit under the shadow map.
export async function curvedReceivers(fixture) {
  const { engine, scene, Matrix, RawTexture, Constants, read } = fixture
  const visibility = new Visibility(engine)
  await visibility.prepared
  const codes = [1, 249, 250, 9, 17]
  const w = codes.length*2
  const flat = flatDepth(fixture, w, 2, .5)
  const guide = engine.createRenderTargetTexture({ width: codes.length, height: 1 }, {
    type: Constants.TEXTURETYPE_HALF_FLOAT, format: Constants.TEXTUREFORMAT_RGBA, generateDepthBuffer: false,
    generateMipMaps: false, creationFlags: Constants.TEXTURE_CREATIONFLAG_STORAGE,
  })
  const tex = pixel => new RawTexture(Uint8Array.from(Array.from({ length: w*2 }, (_, x) =>
    pixel(codes[(x%w)>>1])).flat()), w, 2, Constants.TEXTUREFORMAT_RGBA, scene, false, false, 1).getInternalTexture()
  const zero = tex(() => [0, 0, 0, 0])
  const normal = tex(() => [128, 255, 0, 255])
  const meta = tex(code => [0, 255, 255, code])
  const sun = { across: [1,0,0], up: [0,0,1], toward: [0,1,0], box: [-2,-2,4,4] }
  const rays = sceneRays({ moving: 0 }, Matrix.Translation(-10000, 0, 0), sun.box, 1, sun)
  engine.beginFrame()
  visibility.run({
    observer: Matrix.Translation(10000, -1e8*rays.chartBend, 0),
    siteBefore: Matrix.Identity(), shipBefore: Matrix.Identity(), lens: [.1,.1,0,0], clip: [.1,100],
    pathGrid: [0,0,0,0], full: [w,2], rays, sunward: sun.toward, sunLight: [1,1,1],
    frame: 0, grounded: 1, moving: 0, sparing: 0, reset: 1, kindled: 1, sunSpread: 0, skyMips: 1, shown: 1,
  }, { depth: flat.depthStencilTexture, emission: zero, normal, meta, sun: zero, roof: zero }, guide.texture)
  engine.endFrame()
  const pixels = await read(guide.texture)
  guide.dispose()
  flat.dispose()
  visibility.dispose()
  return codes.map((_, i) => [pixels[i*4+1], pixels[i*4+3]])
}

export async function streetCorners({ scene, Matrix, fragment }) {
  const root = new TransformNode('city', scene)
  const row = [14, 14, 5, 5, 0, 25, 1, 0]
  const behind = [19, 19, 4, 4, 0, 17, 1, 0]
  const survey = streetMirrors(root, 'badlands', () => [behind, row])
  survey.update({ x: 0, y: 1, z: 0 })
  const shot = await fragment({
    uniforms: ['sunward', 'sunLight', 'observer', 'skyMips', 'blockFrame', 'blockField', 'blockShare', 'blockRow'],
    name: 'street corner', width: 8, outputs: ['rgba16float'],
    source: `
      uniform sunward: vec3f;
      uniform sunLight: vec3f;
      uniform observer: mat4x4f;
      uniform skyMips: f32;
      fn skyAt(d: vec3f, level: f32) -> vec3f { return vec3f(.44,.51,.67); }
      ${streetFacing}
      @fragment fn main(input: FragmentInputs) -> FragmentOutputs {
        let i = i32(input.position.x);
        var p = vec3f(0.,2.,0.);
        var d = vec3f(1.,0.,1.);
        if (i==0 || i==2) { d.x += (f32(i)-1.)*.0001; }
        if (i==3) { d = vec3f(9.,0.,19.); } // far edge grazed, no adjoining entry
        if (i==4) { p = vec3f(14.,2.,14.); d = -d; } // inside a building
        if (i==5) { d = vec3f(1.,4.,1.); } // above the roof
        if (i==7) { d = -d; }
        fragmentOutputs.color = streetElevation(p,normalize(d),.12,select(123.,5.,i==6));
      }`,
  })
  shot.draw(e => {
    bindStreet(e, streetCoat(scene, 1), 1)
    e.setFloat3('sunward', -1, .4, 0)
    e.setFloat3('sunLight', 2, 2, 1.6)
    e.setFloat('skyMips', 1)
    e.setMatrix('observer', Matrix.Identity())
  })
  const pixels = await shot.read()
  shot.dispose()
  root.dispose()
  return Array.from({ length: 8 }, (_, i) => Array.from(pixels.slice(4*i,4*i+4)))
}

// A parked production chassis viewed at the same pose on both sides of
// the district gate. Keep projection and visibility sampling identical
// when comparing raw material pixels, before the film pass.
export async function park(fixture, { id = 12, number = 29, eye = [6, 1.6, 4.1], night = false } = {}) {
  const { scene, engine, device, FreeCamera, Vector3, Matrix, RawCubeTexture, Constants, read } = fixture
  scene.useRightHandedSystem = true
  const camera = scene.activeCamera = new FreeCamera('vehicle', new Vector3(...eye), scene)
  camera.minZ = .1
  camera.fov = .64
  camera.setTarget(new Vector3(0, 1.03, 0))
  const root = new TransformNode('city', scene)
  const pipe = new Pipeline(scene, new TransformNode('hull', scene))
  const walls = [[-14, 0, 4, 16, 0, 28, 1, 0], [13, 0, 5, 16, 0, 30, 1, 0],
    [0, -24, 14, 5, 0, 14, 1, 0], [0, 22, 14, 4, 0, 37, 1, 0]]
  const survey = streetMirrors(root, 'badlands', () => walls)
  pipe.frame.running = false
  pipe.frame.sunward.set(-.6, night ? -.2 : .44, .5).normalize()
  pipe.frame.sun.set(...(night ? [0, 0, 0] : [2.8, 2.58, 2.4]))
  pipe.frame.shown = night ? .09 : 1
  const faces = Array.from({ length: 6 }, () => new Uint8Array(night ? [33,51,65,255] : [143,183,207,255]))
  pipe.frame.sky = new RawCubeTexture(scene, faces, 1, Constants.TEXTUREFORMAT_RGBA, 0, false, false, 1)
  const kit = finish(sheets(scene))
  const { maps, generator } = surfaceFixture(scene, 0, 128, 'flight')
  const next = () => new Promise(resolve => setTimeout(resolve, 10))
  while (!generator.ready()) await next()
  engine.beginFrame()
  for (let i = 0; i < Object.keys(layers).length; i++) generator.draw(i, 0, 128)
  engine.endFrame()
  const material = new TerminalMaterial(scene, { time: 12, climate: 0 }, pipe, {
    map: kit.map, ink: inkTextures(scene, kit.marking), scale: kit.marking.ink.bounds.slice(2),
    grain: maps[0], finish: maps[1],
  })
  const body = new Works()
  roadModel(body, { theme: 'badlands', vehicle: id, level: 2 })
  const car = uploadWorks(body, material, root, 'Urban • traffic ' + id + '/2')
  car.metadata = { gravityMobile: true, skipRadiance: true, city: true }
  const gauge = chassis(id)
  const lot = roadLot('badlands', gauge)
  car.thinInstanceSetBuffer('matrix', Float32Array.from(Matrix.Identity().m), 16, true)
  car.thinInstanceSetBuffer('motorPhase', new Float32Array([0, 0, roadDye(id, number), 0]), 4, true)
  car.thinInstanceSetBuffer('motorDemand', new Float32Array([rolling[gauge][1], 0, 3, roadDemand(lot, number, 0)]), 4, true)
  car.thinInstanceSetBuffer('motorSpeed', new Float32Array(1), 1, true)
  if (gauge === 0 || gauge === 4) car.thinInstanceSetBuffer('motorLoad', new Float32Array(1), 1, true)
  while (!pipe.ready() || !material.isReadyForSubMesh(car, car.subMeshes[0], true)) await next()
  const draw = async () => {
    engine.beginFrame()
    pipe.render()
    engine.endFrame()
    await device.queue.onSubmittedWorkDone()
  }
  const canvas = engine.getRenderingCanvas()
  canvas.dataset.launch = 'preparing'
  try {
    for (let i = 0; i < 80 && !pipe.presented; i++) {
      await draw()
      await next()
    }
    if (!pipe.presented) throw Error('Street lighting did not complete the departure fence')
  } finally { delete canvas.dataset.launch }
  await draw()
  const compare = async () => {
    // Redraw the shade pass against the very same completed attachments.
    const t = pipe.targets
    const meta = await read(t.main.textures[3])
    const shot = async () => {
      engine.beginFrame()
      pipe.drawing = true
      pipe.lit = false
      pipe.light()
      pipe.depthTest(false)
      engine.endFrame()
      await device.queue.onSubmittedWorkDone()
      return read(t.lit.texture)
    }
    const a = await shot()
    survey.update(camera.position)
    const sync = device.createRenderPipeline, async = device.createRenderPipelineAsync
    const late = []
    device.createRenderPipeline = function (desc) { late.push(desc.label); return sync.call(this, desc) }
    device.createRenderPipelineAsync = function (desc) { late.push(desc.label); return async.call(this, desc) }
    let b
    try { b = await shot() } finally {
      delete device.createRenderPipeline
      delete device.createRenderPipelineAsync
    }
    if (late.length) throw Error('Late street shader compilation ' + JSON.stringify(late))
    const c = await shot()
    const rows = {}
    let drift = 0
    for (let i = 0; i < a.length; i += 4) {
      const code = meta[i+3]
      const row = rows[code] ??= { count: 0, changed: 0, error: 0, max: 0 }
      row.count++
      for (let j = i; j < i+3; j++) {
        const diff = Math.abs(a[j]-b[j])
        row.max = Math.max(row.max, diff)
        row.error += diff
        if (diff > .004) row.changed++
        drift = Math.max(drift, Math.abs(b[j]-c[j]))
      }
    }
    return { a, b, rows, drift, width: t.w, height: t.h }
  }
  return { draw, compare, survey, camera, pipe, dispose: () => pipe.dispose() }
}
