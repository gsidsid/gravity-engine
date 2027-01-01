import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { surfaceTarget } from '../src/gpu/surfaces.ts'
import { industrialMaterial } from '../src/sandbox/districts/material.ts'
import { districtFinish } from '../src/sandbox/districts/materials/index.ts'
import { wallStreams } from '../src/sandbox/districts/distant.ts'
import { wallsOf } from '../src/sandbox/light/facades.ts'
import { fall } from '../src/sandbox/land/curve.ts'
import { Shell } from '../src/sandbox/vessel/geometry.ts'
import { uploadShell } from '../src/sandbox/vessel/upload.ts'

export async function facades(fixture, { size = 96, preview, streets = true } = {}) {
  const { scene, engine, RawTexture, Constants, FreeCamera, Matrix, Vector2, Vector3, read } = fixture
  scene.useRightHandedSystem = true
  const camera = (scene.activeCamera = new FreeCamera('facade', new Vector3(0, 0, -3.74), scene))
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
  const root = new TransformNode('districts', scene)
  const light = { portShare: 1 }
  const material = industrialMaterial(scene, light, streets)
  const finish = districtFinish(scene, material, [], true)
  const engineState = {
    language: material.shaderLanguage,
    cube: material.getActiveTextures().some((t) => t.isCube),
  }
  const contact = new RawTexture(
    new Uint8Array([255, 255]),
    1,
    1,
    Constants.TEXTUREFORMAT_RG,
    scene,
    false,
    false,
    1,
  )
  material
    .setTexture('contact', contact)
    .setFloat('clockSeconds', 12)
    .setVector3('signalPaint', new Vector3(0.82, 0.53, 0.17))
    .setVector3('mist', new Vector3(0.69, 0.78, 0.91))
  const atlas = new Float32Array(256 * 256 * 4)
  // A packed tower shadow directly in front of the camera. Alternating
  // 12-bit half records exercise both sides of a bilinear depth test.
  if (streets) {
    for (const x of [127, 128])
      for (const y of [127, 128]) atlas.set([0, 0, 1200, 1], 4 * (y * 256 + x))
    atlas.set([0, 0, 0, 1300], 4 * 1200)
    atlas.set(
      [0, 0, 0, 100, 0.4, 0, 0, 1.5, 0, 0.4, 0, 1.5, 0, 0, -1, 9, 1500, 4, 1600, 4, 0.4, 0.4, 3, 0],
      4 * 1300,
    )
    atlas.fill(4096 * 96 + 32, 4 * 1500, 4 * 1502)
    atlas.fill(4096 * 63 + 62, 4 * 1600, 4 * 1602)
    material.setTexture(
      'guideways',
      new RawTexture(
        atlas,
        256,
        256,
        Constants.TEXTUREFORMAT_RGBA,
        scene,
        false,
        false,
        1,
        Constants.TEXTURETYPE_FLOAT,
      ),
    )
  }

  function plane(type, part, seed, span, scale, tile = -1) {
    const [x, y] = span
    const shell = new Shell(true)
    const stand = type === 18
    const points = stand
      ? [
          [-x, 0, -y],
          [x, 0, -y],
          [x, 0, y],
          [-x, 0, y],
        ]
      : [
          [-x, -y, 0],
          [x, -y, 0],
          [x, y, 0],
          [-x, y, 0],
        ]
    shell.face(
      points,
      [type === 20 ? 0x203039 : 0x8e9ba5, 0.42, type],
      stand ? [0, 1, 0] : [0, 0, -1],
      undefined,
      tile,
    )
    const mesh = uploadShell(shell, 'front', root, scene, material)
    if (stand) mesh.rotation.x = -0.5 * Math.PI
    wallStreams(mesh, wallsOf(shell, 1))
    mesh.thinInstanceSetBuffer(
      'matrix',
      new Float32Array(Matrix.Scaling(scale, scale, stand ? scale : 1).m),
      16,
      true,
    )
    mesh.thinInstanceSetBuffer('stamp', new Float32Array([0, 0, seed, -part]), 4, true)
    return mesh
  }
  const bay = plane(20, 4, 0.832, [1.31, 1.2], 1)
  const tower = plane(1, 1, 0.453, [2.5, 2.5], 6)
  const siding = plane(3, 2, 0.725, [2.5, 2.5], 6)
  const beacon = plane(6, 4, 0.72, [1, 1], 1)
  const pad = plane(18, 7, 0.35, [2.5, 2.5], 4)
  const sign = plane(23, 17, 0.2, [1.6, 0.7], 1, 0)
  async function shot(
    mesh,
    z,
    { x = 0, shift = 0, ice = 0, rust = 0, night = false, share = 1, zoom = 1 } = {},
  ) {
    camera.fov = 2 * Math.atan(Math.tan(0.33) / zoom)
    light.portShare = share
    root.position.z = shift
    camera.position.set(x, -fall(shift), shift - z)
    camera.setTarget(new Vector3(0, -fall(shift), shift))
    scene.setTransformMatrix(camera.getViewMatrix(), camera.getProjectionMatrix())
    mesh.computeWorldMatrix(true)
    scene.incrementRenderId()
    scene.resetCachedMaterial()
    material
      .setVector2('season', new Vector2(ice, rust))
      .setVector3('sun', new Vector3(0.2, night ? -0.35 : 0.52, -0.81).normalize())
    const part = mesh.subMeshes[0]
    material.isReadyForSubMesh(mesh, part, true)
    await part.effect.whenCompiledAsync()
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
    return { emission, normal, base, meta }
  }
  const samples = {
    near: await shot(bay, 3.74),
    rebased: await shot(bay, 3.74, { shift: 8000 }),
    angled: await shot(bay, 3.74, { x: 1.1 }),
    close: await shot(tower, 12),
    middle: await shot(tower, 48),
    tele: await shot(tower, 192, { zoom: 4 }),
    approach: await shot(tower, 48, { x: 16 }),
    night: await shot(tower, 48, { night: true }),
    ice: await shot(tower, 48, { ice: 1 }),
    rust: await shot(tower, 48, { rust: 1 }),
    partial: await shot(tower, 48, { share: 0.5 }),
    gone: await shot(tower, 48, { share: 0 }),
    panels: await shot(siding, 42),
    beacon: await shot(beacon, 2.8),
    sign: await shot(sign, 4),
    pad: await shot(pad, 30),
  }
  tower.thinInstanceSetBuffer('stamp', new Float32Array([128, 0, 0.453, -1]), 4, true)
  const rest = await shot(tower, 48)
  let overlaps = 0,
    gaps = 0,
    misclassified = 0
  for (let i = 3; i < rest.meta.length; i += 4) {
    const a = samples.partial.meta[i],
      b = rest.meta[i],
      c = samples.middle.meta[i]
    if (a && b) overlaps++
    if (c && !a && !b) gaps++
    if ((a || b) !== c) misclassified++
  }
  target.dispose()
  finish.dispose()
  material.dispose()
  const stats = {}
  for (const [name, { emission, normal, base, meta }] of Object.entries(samples)) {
    const paints = new Set()
    const luminance = new Set()
    let solid = 0,
      glass = 0,
      glow = 0,
      colour = 0,
      sun = 0,
      sky = 0,
      toward = 0
    for (let i = 0; i < meta.length; i += 4) {
      if (meta[i + 3] === 1) solid++
      else if (meta[i + 3] === 2) glass++
      else if (meta[i + 3] !== 0) throw Error('Invalid surface code')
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
    }
    if (!emission.every(Number.isFinite)) throw Error('Non-finite emission')
    stats[name] = {
      solid,
      glass,
      glow,
      colour,
      paints: paints.size,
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
  const frames = preview?.(samples, size)
  return {
    stats,
    engineState,
    overlaps,
    gaps,
    misclassified,
    shift: difference('near', 'rebased'),
    turn: difference('near', 'angled'),
    frames,
  }
}
