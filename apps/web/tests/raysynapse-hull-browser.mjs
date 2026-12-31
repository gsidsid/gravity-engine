// Put an ordinary tube and an exposed strip side by side. Each row pair
// represents a different jitter phase across a one-pixel interval.
export async function compareHull() {
  const { scene, engine, FreeCamera, Vector3, read } = window.fixture
  const { finish, flightPaint } = await import('/src/sandbox/vessel/finish.ts')
  const { skin, trace } = await import('/src/sandbox/vessel/skin.ts')
  const { Shell } = await import('/src/sandbox/vessel/geometry.ts')
  const { uploadPlate } = await import('/src/sandbox/vessel/upload.ts')
  const { pipelines } = await import('/src/sandbox/light/pipelineRegistry.ts')
  const { surfaceTarget } = await import('/src/gpu/surfaces.ts')
  const width = 128, height = 64, radius = .024, pitch = 4 * radius
  scene.useRightHandedSystem = true
  const eye = scene.activeCamera = new FreeCamera('Strip test', new Vector3(0, 0, height * pitch), scene)
  eye.fov = 2 * Math.atan(.5)
  eye.setTarget(Vector3.Zero())
  scene.setTransformMatrix(eye.getViewMatrix(), eye.getProjectionMatrix())
  const coat = finish(scene)
  coat.update(0, 0, 0)
  const g = new Shell()
  for (let i = 0; i < 32; i++) {
    const y = (2 * i - 32 + (i + .5) / 32) * pitch
    trace(g, flightPaint.lamp, t => [-4 + 3 * t, y, 0], radius, 1)
    trace(g, flightPaint.lamp, t => [1 + 3 * t, y, 0], radius, 1, 6, 'exposed')
  }
  const bars = uploadPlate(g, 'phase sweep', null, scene, coat.material)
  const panel = new Shell()
  panel.box(flightPaint.carbon, [0, 0, .03], [10, 7, .002])
  const cover = uploadPlate(panel, 'foreground', null, scene, coat.material)
  const patch = new Shell()
  skin(patch, flightPaint.ice, (u, v) => [5.9 * (u - .5), .73 * (.5 - v), 0],
    [0, 0, 1], 1, 1, { mark: { row: 0 } })
  const sign = uploadPlate(patch, 'nameplate', null, scene, coat.material)
  const surface = scale => engine.createMultipleRenderTarget({ width: width * scale, height: height * scale }, {
    textureCount: 4, types: [2, 0, 0, 0], formats: [5, 5, 5, 5], samplingModes: [1, 1, 1, 1],
    generateDepthBuffer: true, generateMipMaps: false,
  }, true)
  const target = surface(1), display = surface(2)
  engine.asynchronousPipelineCreation = false
  for (const mesh of [bars, cover, sign]) {
    mesh.computeWorldMatrix(true)
    const part = mesh.subMeshes[0]
    coat.material.isReadyForSubMesh(mesh, part, false)
    await part.effect.whenCompiledAsync()
  }
  function draw(frame, main, ...meshes) {
    const masks = surfaceTarget(engine, frame)
    pipelines.set(scene, { opaquePixels: main ? frame.width * frame.height : 0 })
    scene.incrementRenderId()
    scene.resetCachedMaterial()
    engine.beginFrame()
    engine.bindFramebuffer(frame)
    engine.clearAttachments({ r: 0, g: 0, b: 0, a: 0 }, masks.all, true, true)
    for (const mesh of meshes) mesh.render(mesh.subMeshes[0], false)
    engine.unBindFramebuffer(frame)
    engine.endFrame()
  }
  async function strips(main, shield = false) {
    if (shield) draw(target, main, cover, bars)
    else draw(target, main, bars)
    const image = await read(target.textures[0])
    function measure(x) {
      let power = 0, rows = 0
      for (let y = 0; y < height; y++) {
        const radiance = image[4 * (y * width + x) + 1] ** 2.2
        if (radiance > .01) rows++
        power += radiance
      }
      return { power, rows }
    }
    return { left: measure(40), right: measure(88) }
  }
  async function paint() {
    draw(target, false, sign)
    const coarse = await read(target.textures[3])
    draw(target, true, sign)
    const corrected = await read(target.textures[3])
    // Align one sample in each 2x2 native block with the low-resolution
    // centre. The corresponding pixels must see the same paint coverage.
    sign.position.set(-pitch / 4, -pitch / 4, 0)
    sign.computeWorldMatrix(true)
    draw(display, true, sign)
    const native = await read(display.textures[3])
    let before = 0, after = 0, pixels = 0
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x) + 3
      const reference = native[4 * (2 * y * display.width + 2 * x) + 3]
      if (reference) pixels++
      if (reference !== coarse[i]) before++
      if (reference !== corrected[i]) after++
    }
    return { before, after, pixels }
  }
  try {
    return {
      physical: await strips(false), reduced: await strips(true),
      covered: await strips(true, true), reset: await strips(false), paint: await paint(),
    }
  } finally {
    pipelines.delete(scene)
    target.dispose()
    display.dispose()
    coat.dispose()
  }
}
