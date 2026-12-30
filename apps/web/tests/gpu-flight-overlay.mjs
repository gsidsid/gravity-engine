import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'

// Preserve the whole HDR transfer. The same lighting may be used as emission,
// translucent colour or a premultiplied shadow over a non-black background.
export function stage({ engine, scene, read, FreeCamera, Vector3, ShaderLanguage }) {
  scene.useRightHandedSystem = true
  engine.asynchronousPipelineCreation = false
  const camera = scene.activeCamera = new FreeCamera('Optics', new Vector3(), scene)
  const root = new TransformNode('Test city', scene)
  const target = engine.createRenderTargetTexture(128, { type: 2, generateDepthBuffer: true, generateMipMaps: false })
  const rows = {}
  async function shot(name, mesh, eye, focus = [0,0,0], fov = .8) {
    if (!mesh?.isEnabled() || (mesh.material.options?.shaderLanguage ?? mesh.material.shaderLanguage) !== ShaderLanguage.WGSL)
      throw Error('Missing required draw for ' + name)
    console.debug('WebGPU probe ' + name)
    camera.position.set(...eye)
    camera.setTarget(new Vector3(...focus))
    camera.fov = fov
    scene.setTransformMatrix(camera.getViewMatrix(), camera.getProjectionMatrix())
    scene.incrementRenderId()
    scene.resetCachedMaterial()
    mesh.computeWorldMatrix(true)
    const part = mesh.subMeshes[0]
    mesh.material.isReadyForSubMesh(mesh, part, mesh.hasThinInstances)
    await part.effect.whenCompiledAsync()
    if (part.effect.shaderLanguage !== ShaderLanguage.WGSL) throw Error('Expected native WGSL for ' + name)
    engine.beginFrame()
    engine.bindFramebuffer(target)
    engine.clear({ r: .125, g: .125, b: .125, a: 0 }, true, true, true)
    mesh.render(part, true)
    engine.unBindFramebuffer(target)
    engine.endFrame()
    const data = await read(target.texture)
    let pixels = 0, power = 0, packet = ''
    const bytes = new Uint8Array(data.buffer)
    for (let i = 0; i < data.length; i += 4) {
      const light = Math.abs(data[i]-.125)+Math.abs(data[i+1]-.125)+Math.abs(data[i+2]-.125)
      if (light > 0) pixels++
      power += light
    }
    for (let i = 0; i < bytes.length; i += 16384) packet += String.fromCharCode(...bytes.subarray(i,i+16384))
    rows[name] = { pixels, power, data: btoa(packet) }
  }
  return { root, shot, finish() { target.dispose(); root.dispose(); return rows } }
}
