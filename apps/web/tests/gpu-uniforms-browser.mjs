import { Mesh } from '@babylonjs/core/Meshes/mesh.js'

// One pixel per world matrix. The same owners reappear with a second pose
// in one submission, so the two phases must never alias even with caching.
export async function worlds({ engine, scene, fragment, Matrix, ShaderLanguage }) {
  const count = 131
  const meshes = Array.from({ length: count }, (_, i) => new Mesh('block ' + i, scene))
  const effects = await Promise.all([1, -1].map(sign => fragment({
    width: 2 * count,
    outputs: ['rgba32float'],
    shaderLanguage: ShaderLanguage.WGSL,
    vertexShader: `
      attribute position: vec2f;
      @vertex
      fn main(input: VertexInputs) -> FragmentInputs {
        vertexOutputs.position = vec4f(input.position,0.,1.);
      }`,
    source: `
      struct Mesh { world: mat4x4f, visibility: f32 }
      var<uniform> mesh: Mesh;
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        let position = mesh.world[3];
        if (floor(input.position.x) != position.x) { discard; }
        fragmentOutputs.color = vec4f(position.xy, ${sign}.*position.z, mesh.visibility);
      }`,
  })))
  const write = GPUQueue.prototype.writeBuffer
  let uploads = 0, checked = 0
  GPUQueue.prototype.writeBuffer = function (buffer, ...args) {
    if (buffer.label === 'Flight draw uniforms') uploads++
    return write.call(this, buffer, ...args)
  }
  try {
    for (let epoch = 1; epoch <= 3; epoch++) {
      engine.disableCacheBindGroups = epoch === 2
      engine.beginFrame()
      for (let pass = 0; pass < 2; ++pass) {
        for (let i = 0; i < count; ++i) {
          const index = epoch === 2 ? count - 1 - i : i, mesh = meshes[index]
          const block = mesh.getMeshUniformBuffer()
          mesh.visibility = pass ? .375 : .75
          mesh.transferToEffect(Matrix.Translation(i + count * pass, epoch, index + 1))
          for (const effect of effects) {
            effect.draw(() => engine.bindUniformBufferBase(block.getBuffer(), 0, 'Mesh'))
          }
        }
        if (epoch === 2) engine.flushFramebuffer()
      }
      engine.endFrame()
      for (const [i, effect] of effects.entries()) {
        const pixels = await effect.read()
        for (let x = 0; x < 2 * count; ++x) {
          const owner = epoch === 2 ? count - x % count : x % count + 1
          const [col, time, value, visibility] = pixels.subarray(4*x, 4*x + 4)
          if (col !== x || time !== epoch || value !== (i ? -owner : owner) || visibility !== (x < count ? .75 : .375))
            throw Error('Wrong world at ' + [epoch, i, x] + ': ' + [col, time, value, visibility])
          checked++
        }
      }
    }
  } finally {
    GPUQueue.prototype.writeBuffer = write
    effects.forEach(effect => effect.dispose())
    meshes.forEach(mesh => mesh.dispose())
  }
  return { checked, uploads }
}
