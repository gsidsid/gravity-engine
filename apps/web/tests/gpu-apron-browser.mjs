import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture.js'
import { routeMapName } from '../src/sandbox/districts/streets.ts'
import { surfaceOrder, surfaceTarget } from '../src/gpu/surfaces.ts'
import { surfaceFixture, layers } from '../src/sandbox/light/substance.ts'
import { pipelines } from '../src/sandbox/light/pipelineRegistry.ts'
import { fall } from '../src/sandbox/land/curve.ts'
import { finish } from '../src/sandbox/view/slices.ts'
import { paving } from '../src/sandbox/port/paving.ts'
import { iceSheet, frostFinish } from '../src/sandbox/port/arcticIce.ts'
import { copperSheet, copperFinish } from '../src/sandbox/copper/paving.ts'
import { architecture } from '../src/sandbox/port/sheets.ts'
import { Works, tile } from '../src/sandbox/port/kit.ts'
import { uploadWorks } from '../src/sandbox/port/upload.ts'

export async function aprons(fixture, { size = 112, preview } = {}) {
  const { scene, engine, FreeCamera, Vector3, Matrix, RawTexture3D, Constants, read } = fixture
  scene.useRightHandedSystem = true
  const camera = (scene.activeCamera = new FreeCamera('threshold', new Vector3(0, 120, -1), scene))
  camera.maxZ = 16000
  const root = new TransformNode('chart', scene)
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
  const span = 128
  const { maps, generator } = surfaceFixture(scene, 0, span, 'flight')
  while (!generator.ready()) await new Promise((r) => setTimeout(r, 12))
  const count = Object.keys(layers).length
  engine.beginFrame()
  for (let layer = 0; layer < count; layer++) generator.draw(layer, 0, span)
  engine.endFrame()
  scene.apronLibrary = { grain: maps[0], finish: maps[1] }
  const sunward = new Vector3(0, 1, 0)
  const view = {
    portShare: 1,
    frame: { sunward, weather: { time: 1, wet: 0, rain: 0 } },
  }
  pipelines.set(scene, view)
  const source = new RawTexture3D(
    new Uint8Array([125, 36, 0, 0]),
    1,
    1,
    1,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    false,
    false,
    1,
  )
  const programs = {},
    frames = {},
    stats = {}
  const sites = [
    ['range', paving, undefined, 694],
    ['ice', iceSheet, frostFinish, 1400],
    ['copper', copperSheet, copperFinish, 1214],
  ]
  for (const [label, create, site, threshold] of sites) {
    const field = { site, time: 12, climate: site === frostFinish ? 1 : site ? 2 : 0 }
    const dispose = finish(create(scene, root, field))
    const apron = scene.meshes.at(-1)
    const shot = async (
      name,
      y,
      {
        z = 0,
        x = 0,
        side = 0,
        pitch = 0,
        zoom = 1,
        shift = 0,
        share = 1,
        night = false,
        mesh = apron,
      } = {},
    ) => {
      const material = mesh.material
      field.texture = night ? source : undefined
      view.portShare = share
      sunward.set(0.27, night ? -0.4 : 0.86, -0.5).normalize()
      camera.fov = 2 * Math.atan(Math.tan(0.36) / zoom)
      root.position.z = shift
      const height = -fall(z + shift)
      camera.position.set(x + side, y + height, shift + z - pitch - 0.02)
      camera.setTarget(new Vector3(x, height, z + shift))
      scene.setTransformMatrix(camera.getViewMatrix(), camera.getProjectionMatrix())
      root.computeWorldMatrix(true)
      mesh.computeWorldMatrix(true)
      scene.incrementRenderId()
      scene.resetCachedMaterial()
      const part = mesh.subMeshes[0]
      for (let i = 0; i < 160 && !material.isReadyForSubMesh(mesh, part, mesh.hasThinInstances); i++)
        await new Promise((r) => setTimeout(r, 15))
      if (!part?.effect?.isReady()) throw Error('Not ready ' + material.name)
      programs[material.name] = {
        language: material.shaderLanguage,
        order: surfaceOrder(part),
        chars: part.effect.fragmentSourceCode.length,
      }
      engine.beginFrame()
      engine.bindFramebuffer(target)
      engine.clearAttachments({ r: 0, g: 0, b: 0, a: 0 }, masks.all, true, true)
      engine.setDepthFunctionToLessOrEqual()
      mesh.render(part, false)
      engine.unBindFramebuffer(target)
      engine.endFrame()
      const [emission, normal, base, meta] = await Promise.all(
        target.textures.slice(0, 4).map((image) => read(image)),
      )
      const key = label + name
      frames[key] = { emission, normal, base, meta }
      if (!emission.every(Number.isFinite)) throw Error(key + ' contains nonfinite light')
      let solid = 0,
        hot = 0,
        dark = 0,
        glow = 0,
        red = 0,
        green = 0,
        blue = 0,
        coarse = 0,
        strokes = 0
      const colours = new Set()
      for (let i = 0; i < meta.length; i += 4) {
        if (!meta[i + 3]) continue
        if (meta[i + 3] !== 1 && meta[i + 3] !== 7) throw Error(key + ' invalid surface ' + meta[i + 3])
        solid++
        hot += meta[i + 3] === 7
        red += base[i]
        green += base[i + 1]
        blue += base[i + 2]
        coarse += base[i + 3]
        dark += base[i] < 65
        glow += emission[i] + emission[i + 1] + emission[i + 2]
        colours.add(base[i])
        // Character strokes and broken lines must still be distinguishable
        // inside the central third, even with the landing lights disabled.
        const x = (i / 4) % size,
          y = Math.floor(i / 4 / size)
        if (
          Math.abs(x - size * 0.5) < size / 6 &&
          Math.abs(y - size * 0.5) < size / 6 &&
          Math.abs(base[i] - base[i + 4]) > 15
        )
          strokes++
      }
      stats[key] = { solid, hot, dark, glow, red, green, blue, coarse, tones: colours.size, strokes }
    }
    await shot('Close', 72)
    await shot('Skim', 13, { pitch: 54, side: 7 })
    await shot('Lift', 268, { pitch: 115, side: 95 })
    await shot('Approach', 266, { z: threshold, pitch: 0 })
    await shot('Far', 1320, { pitch: 1000 })
    await shot('Zoom', 288, { zoom: 4 })
    await shot('Rebased', 72, { shift: 4000 })
    await shot('Night', 72, { night: true })
    await shot('Partial', 72, { share: 0.42 })
    await shot('Gone', 72, { share: 0 })
    if (!site) {
      await shot('Bare', 72, { x: 40, z: 1000 })
      const data = new Float32Array(256 * 257 * 4)
      data.set([65536, 1], (140 * 256 + 128) * 4)
      data.set([30, 960, 30, 1040, 7, 0, 7, 0], 65536 * 4)
      const chart = RawTexture.CreateRGBATexture(
        data,
        256,
        257,
        scene,
        false,
        false,
        1,
        Constants.TEXTURETYPE_FLOAT,
      )
      chart.metadata = { districts: [] }
      chart.name = routeMapName
      await shot('Surveyed', 72, { x: 40, z: 1000 })
      chart.dispose()
      await shot('Retired', 72, { x: 40, z: 1000 })
      const sheets = architecture(scene, field)
      if (
        scene.textures.some(
          (t) =>
            t.name === 'Terminal • interior practicals' ||
            t.name === 'Terminal • enamel, steel and glass',
        )
      )
        throw Error('flight built unused inspection textures')
      for (const [kind, key] of [
        ['street', 'Hot'],
        ['street', 'Cold'],
        ['street', 'HotAgain'],
        ['apron', 'Base'],
      ]) {
        const g = new Works()
        const build = () => g.roof(tile.deck, 0, 0.1, 0, 80, 80)
        if (key.startsWith('Hot')) g.heatedFloor(build)
        else build()
        const mesh = uploadWorks(g, sheets[kind], root, kind, true)
        mesh.thinInstanceSetBuffer('matrix', Float32Array.from(Matrix.Identity().m), 16, true)
        await shot(key, 72, { mesh })
        mesh.dispose()
      }
      sheets.dispose()
    }
    apron.dispose()
    dispose()
  }
  const difference = (a, b) => a.reduce((sum, x, i) => sum + Math.abs(x - b[i]), 0) / a.length
  const compare = (name) =>
    sites.map(([label]) => difference(frames[label + 'Close'].base, frames[label + name].base))
  const roads = ['Surveyed', 'Retired'].map((key) =>
    difference(frames.rangeBare.base, frames['range' + key].base),
  )
  source.dispose()
  generator.dispose()
  for (const map of maps) map.dispose()
  target.dispose()
  return {
    stats,
    programs,
    shift: compare('Rebased'),
    zoom: compare('Zoom'),
    roads,
    size,
    frames: preview?.(frames, size),
  }
}
