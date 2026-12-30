import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight.js'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight.js'
import { RawCubeTexture } from '@babylonjs/core/Materials/Textures/rawCubeTexture.js'
import { architecture } from '../src/sandbox/port/sheets.ts'
import { Works, tile } from '../src/sandbox/port/kit.ts'
import { uploadWorks } from '../src/sandbox/port/upload.ts'
import { pad } from '../src/sandbox/terrain/pad.ts'
import { range } from '../src/sandbox/terrain/range.ts'
import { trial } from '../src/sandbox/terrain/site.ts'

export async function inspect(fixture, { size = 112, preview } = {}) {
  const { engine, scene, read, FreeCamera, Vector3, Matrix } = fixture
  scene.useRightHandedSystem = true
  const camera = (scene.activeCamera = new FreeCamera('inspection', new Vector3(0, 0, -3.72), scene))
  camera.fov = 0.742
  camera.minZ = 0.08
  camera.maxZ = 32000
  const sky = new HemisphericLight('ambient', new Vector3(0, 1, 0), scene)
  const lamp = new DirectionalLight('Sun', new Vector3(-0.21, -0.72, 0.71).normalize(), scene)
  const target = engine.createRenderTargetTexture(size, {
    generateMipMaps: false,
    generateDepthBuffer: true,
  })
  engine.asynchronousPipelineCreation = false
  const root = new TransformNode('port', scene)
  const field = { time: 11, climate: 0, site: trial }
  const kit = architecture(scene, field)
  const material = kit.material
  const stats = {},
    frames = {},
    programs = {}
  const wall = (id, half = 2.5, relief = false) => {
    const g = new Works()
    g.sheet(
      id,
      0xd6deda,
      [
        [half, half, 0],
        [-half, half, 0],
        [-half, -half, 0],
        [half, -half, 0],
      ],
      [0, 0, -1],
    )
    if (relief) {
      g.relief = { width: 5, height: 5, bottom: -0.2, top: 0.4 }
      for (let i = 0; i < 8; i++)
        g.box(
          i % 2 ? 0x6b7989 : 0xa48459,
          [0.081 * i - 0.317, 0.08, -0.056],
          [0.057, 0.25, 0.12],
          0.009,
        )
    }
    const mesh = uploadWorks(g, material, root, 'workshop')
    if (!relief) mesh.thinInstanceSetBuffer('matrix', Float32Array.from(Matrix.Identity().m), 16, true)
    return mesh
  }
  const sign = wall(tile.terminal)
  const room = wall(tile.glazing, 1.276)
  const steel = wall(tile.rib, 2.5, true)
  const offices = wall(tile.windows, 12)
  async function shot(name, mesh, z, { night = false, x = 0, y = 0, light = false, climate = 0 } = {}) {
    field.climate = climate
    lamp.direction.set(-0.21, night ? 0.56 : -0.72, 0.71).normalize()
    lamp.intensity = night ? 0 : 0.84
    sky.intensity = night ? 0.046 : 0.64
    camera.position.set(x, y, -z)
    camera.setTarget(Vector3.Zero())
    field.local = {
      eye: camera.position,
      lights: light
        ? [{ lamp: { at: [0.41, 0.37, -1.5], size: 3, color: 0xff9f41, mode: -1.94 }, strength: 1 }]
        : [],
    }
    scene.setTransformMatrix(camera.getViewMatrix(), camera.getProjectionMatrix())
    mesh.computeWorldMatrix(true)
    scene.incrementRenderId()
    scene.resetCachedMaterial()
    const m = mesh.material,
      part = mesh.subMeshes[0]
    for (let i = 0; i < 205 && !m.isReadyForSubMesh(mesh, part, mesh.hasThinInstances); i++)
      await new Promise((r) => setTimeout(r, 15))
    if (!part.effect?.isReady()) throw Error('No program for ' + m.name)
    programs[name] = [m.shaderLanguage, part.effect.fragmentSourceCode.length]
    engine.beginFrame()
    engine.bindFramebuffer(target)
    engine.clear({ r: 0, g: 0, b: 0, a: 0 }, true, true, true)
    engine.setDepthFunctionToLessOrEqual()
    mesh.render(part, false)
    engine.unBindFramebuffer(target)
    engine.endFrame()
    const pixels = await read(target.texture)
    frames[name] = pixels
    const tones = new Set()
    let count = 0,
      r = 0,
      g = 0,
      b = 0,
      min = 255,
      max = 0
    for (let i = 0; i < pixels.length; i += 4) {
      if (!pixels[i + 3]) continue
      count++
      r += pixels[i]
      g += pixels[i + 1]
      b += pixels[i + 2]
      tones.add(pixels[i])
      min = Math.min(min, pixels[i])
      max = Math.max(max, pixels[i])
    }
    stats[name] = { count, r, g, b, min, max, tones: tones.size }
  }
  await shot('sign', sign, 6.48)
  await shot('steel', steel, 1.3)
  await shot('bay', room, 3.21)
  await shot('across', room, 3.21, { x: 0.78 })
  const cube = new RawCubeTexture(
    scene,
    Array.from({ length: 6 }, () => new Uint8Array([255, 142, 52, 255])),
    1,
  )
  scene.metadata = {
    gravityRadianceTarget: 'vessel',
    gravityRadianceOrigin: Vector3.Zero(),
    gravityRadiance: cube,
  }
  await shot('reflected', room, 3.21)
  scene.metadata.portCapture = true
  await shot('capture', room, 3.21)
  cube.dispose()
  scene.metadata = null
  await shot('offices', offices, 27)
  await shot('night', offices, 27, { night: true })
  await shot('closed', sign, 6.48, { night: true })
  await shot('lamp', sign, 6.48, { night: true, light: true })
  await shot('deposit', steel, 1.3, { climate: 1 })
  const deck = pad(scene, root, field)
  await shot('launch', scene.meshes.at(-1), -0.07, { y: 75 })
  const soil = range(scene, root, field)
  await shot(
    'soil',
    scene.meshes.find((mesh) => mesh.material === soil),
    225,
    { y: 180 },
  )
  const difference = (a, b) => a.reduce((sum, c, i) => sum + Math.abs(c - b[i]), 0) / a.length
  const turn = difference(frames.bay, frames.across)
  const reflection = difference(frames.bay, frames.reflected)
  const capture = difference(frames.bay, frames.capture)
  const spill = difference(frames.closed, frames.lamp)
  root.dispose()
  kit.dispose()
  deck.dispose()
  soil.dispose()
  target.dispose()
  return { size, stats, programs, turn, spill, reflection, capture, frames: preview?.(frames, size) }
}
