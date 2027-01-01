import { finish } from '../src/sandbox/capsule/finish.ts'
import { entryFlow } from '../src/sandbox/light/shroud.ts'
import { hotSkin } from '../src/sandbox/light/heat.wgsl.ts'
import { plasma } from '../src/sandbox/capsule/flow.wgsl.ts'

// Small body-space sections exercise the actual material and its outputs
// without a flight. Keep both soft depth and hard cutout cases on device.
export async function exercise({ scene, engine, fragment, ShaderLanguage, VertexBuffer, Matrix }, cases = []) {
  const skin = finish(scene)
  const m = skin.material
  const size = { width: 48, height: 32 }
  const indices = engine.createIndexBuffer([0,1,2,0,2,3])
  const corners = [[-1,-1],[1,-1],[1,1],[-1,1]]
  const program = await fragment({
    name: m.name, ...size, source: m.shaderPath.fragmentSource, vertexShader: m.shaderPath.vertexSource,
    shaderLanguage: m.options.shaderLanguage, uniforms: m.options.uniforms, samplers: m.options.samplers,
    attributeNames: m.options.attributes, outputs: ['rgba16float','rgba8unorm','rgba8unorm','rgba8unorm'],
  })
  const gas = await fragment({
    name: 'Bow shock', ...size, source: plasma.fragmentSource, vertexShader: plasma.vertexSource,
    shaderLanguage: ShaderLanguage.WGSL, attributeNames: ['position','normal','color'],
    uniforms: ['world','worldViewProjection','cameraPosition','t','heat','failed','inside'],
    outputs: ['rgba16float'],
  })
  function draw(pipeline, fields, bind) {
    const buffers = {}
    for (const [name, field] of Object.entries(fields)) {
      const data = Float32Array.from(corners.flatMap(([x,y]) => field(x,y)))
      buffers[name] = new VertexBuffer(engine, data, name, false, false, data.length/4)
    }
    pipeline.draw(e => {
      engine.bindBuffers(buffers, indices, e)
      e.setMatrix('world', Matrix.Identity())
      bind(e)
    }, { clear: [0,0,0,0], indexCount: 6 })
    for (const buffer of Object.values(buffers)) buffer.dispose()
  }
  const rows = []
  for (const x of [1, 11]) for (const [kind, heat, reveal] of [[7,0,1],[7,1,1],[2,.8,1],[3,0,1],[4,.3,1],[7,1,0]]) {
    const fields = {
      position: (a,b) => [x + a*.25,b*.25,.13], normal: () => [1,0,0], color: () => [.8,.6,.5,1],
      uv: () => [-1,-1], uv2: () => [.4,kind],
    }
    draw(program, fields, e => {
      e.setMatrix('worldViewProjection', Matrix.Translation(-x,0,0).multiply(Matrix.Scaling(4,4,1)))
      e.setFloat('heat', heat).setFloat('shield', 1-heat*.6).setFloat('failed', 0).setFloat('hullReveal', reveal)
      e.setFloat4('stream',1,0,0,0).setFloat4('skinK',700,600,550,500).setFloat3('entryFilm',0,0,0)
      e.setVector4('inkGrid',m._vectors4.inkGrid).setVector4('inkPlace',m._vectors4.inkPlace)
      for (const [name, texture] of Object.entries(m._textures)) e.setTexture(name,texture)
    })
    const emission = await program.read(0), surface = await program.read(3)
    const tags = new Set()
    for (let i=3; i<surface.length; i+=4) tags.add(surface[i])
    rows.push({ x, kind, heat, reveal, peak: Math.max(...emission), tags: [...tags] })
  }
  const radiance = []
  for (const heat of [0, .9]) {
    draw(gas, {
      position: (x,y) => [x,y,.2], normal: () => [0,0,1], color: (x,y) => [.2,x,.3+.2*y,0],
    }, e => {
      e.setMatrix('worldViewProjection', Matrix.Identity()).setFloat3('cameraPosition',0,0,3)
      e.setFloat('heat',heat).setFloat('inside',0).setFloat('failed',0).setFloat('t',.3)
    })
    const pixels = await gas.read(0)
    radiance.push(pixels.reduce((sum,v,i) => sum + (i%4===3 ? 0 : v),0))
  }
  engine._releaseBuffer(indices)
  gas.dispose()
  program.dispose()
  skin.dispose()
  const heat = await fragment({
    name: 'Entry surface temperatures', width: 4, height: 4, outputs: ['rgba16float'],
    shaderLanguage: ShaderLanguage.WGSL,
    uniforms: ['stream','skinK','entryFilm','toShip'], samplers: [],
    source: `
      varying vUV: vec2f;
      ${hotSkin}
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        let nose = skinHeat(vec3f(11.6,0.,0.), vec3f(1.,0.,0.), .5);
        let roof = skinHeat(vec3f(0.,2.2,0.), vec3f(0.,1.,0.), .5);
        let right = skinHeat(vec3f(1.,.2,3.1), vec3f(0.,0.,1.), .5);
        let tail = skinHeat(vec3f(-9.3,.3,0.), vec3f(-1.,0.,0.), .5);
        fragmentOutputs.color = vec4f(nose,roof,right,tail);
      }
    `,
  })
  const faces = []
  for (const {v, axes, ambient, q, heat: watts} of cases) {
    const flow = entryFlow(0, v, axes, watts, q, ambient)
    heat.draw(e => {
      e.setFloat4('stream', ...flow.ahead, 0).setFloat3('entryFilm', ...flow.film)
      e.setFloat4('skinK',290,290,290,290).setMatrix('toShip',Matrix.Identity())
    })
    faces.push(Array.from((await heat.read()).subarray(0,4)))
  }
  heat.dispose()
  return { rows, radiance, faces }
}
