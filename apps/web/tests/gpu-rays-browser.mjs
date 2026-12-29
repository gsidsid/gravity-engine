import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { lightView } from '../src/sandbox/light/dispatch.ts'
import { viewTraversal } from '../src/sandbox/light/trace.ts'
import { shelter } from '../src/sandbox/light/rain.ts'
import { sunLookup } from '../src/sandbox/light/sunmap.ts'
import { openWeb } from '../src/sandbox/light/web.ts'
import { rayFields, viewRays } from '../src/sandbox/light/rays.wgsl.ts'
import { sceneRays, writeRayFields, rayFloats } from '../src/sandbox/light/rays.ts'

const width = 64, height = 16, count = width * height
const reference = `
precision highp float;
precision highp int;
layout(location=0) out vec4 firstOutput;
layout(location=1) out vec4 secondOutput;
${viewTraversal}
${shelter}
${sunLookup}
void main(){
  ivec2 at=ivec2(gl_FragCoord.xy);
  vec2 q=vec2(at.x,at.y%16);
  int row=at.y/16;
  bool above=(at.x&2)==0;
  vec3 p=vec3(q.x*.125-.9375,above?20.:-3.,q.y*.15625-.25);
  vec3 d=vec3((at.x&4)==0?.015625:0.,above?-1.:1.,0.);
  traceStatic=roots.x>=0.&&commissioned(q);
  roofPresent=traceStatic;
  vec3 o=rayOrigin(p,p+vec3(0.,.125,0.),(at.x&1)==0?1:9);
  Hit hit=castRay(o,d,28.);
  if(row==0){
    firstOutput=vec4(hit.t,float(hit.tri),float(hit.solid),float(traceStatic));
    secondOutput=vec4(hit.bary,float(blocked(o,d,17.)),float(blockedByMovers(o,d,28.)));
  }else if(row==1){
    firstOutput=secondOutput=vec4(0.);
    if(hit.solid>=0){
      Matter m=matterAt(hit,d);
      firstOutput=vec4(m.albedo,m.rough);
      secondOutput=vec4(m.normal,m.metal);
    }
  }else if(row==2){
    vec3 glow=vec3(0.);
    if(hit.solid>=0)glow=matterAt(hit,d).glow;
    vec3 site=vec3(p.x,.7,p.z);
    vec3 n=(at.x&7)==0?vec3(0.,-1.,0.):vec3(0.,1.,0.);
    firstOutput=vec4(glow,open(site));
    secondOutput=vec4(sunFromMap(site,n,false),sunFromMap(site,n,true),float(blocked(o,d,4.)),float(commissioned(q)));
  }else{
    firstOutput=vec4(o,1.);
    secondOutput=vec4(0.);
  }
}`

const shader = `
struct Camera { prefix: vec4f, ${rayFields} }
@group(0) @binding(0) var<uniform> camera: Camera;
@group(0) @binding(1) var web: texture_2d<f32>;
@group(0) @binding(2) var roof: texture_2d<f32>;
@group(0) @binding(3) var sunMap: texture_2d<f32>;
@group(0) @binding(4) var<storage, read_write> outRows: array<vec4f>;
${viewRays}

@compute @workgroup_size(8,8)
fn probe(@builtin(global_invocation_id) id: vec3u) {
  let q = vec2f(id.xy);
  let above = (id.x & 2u) == 0u;
  let p = vec3f(q.x * .125 - .9375, select(-3., 20., above), q.y * .15625 - .25);
  let d = vec3f(select(0., .015625, (id.x & 4u) == 0u), select(1., -1., above), 0.);
  let traceStatic = camera.roots.x >= 0. && commissioned(q);
  let o = rayOrigin(p, p + vec3f(0., .125, 0.), select(9, 1, (id.x & 1u) == 0u), traceStatic);
  let hit = castRay(o, d, 28., traceStatic);
  let i = id.x + id.y * 64u;
  var m: Matter;
  if (hit.solid >= 0) { m = matterAt(hit, d); }
  let site = vec3f(p.x, .7, p.z);
  let n = vec3f(0., select(1., -1., (id.x & 7u) == 0u), 0.);
  outRows[i] = vec4f(hit.t, f32(hit.tri), f32(hit.solid), f32(traceStatic));
  outRows[i + 1024u] = vec4f(m.albedo, m.rough);
  outRows[i + 2048u] = vec4f(m.glow, openRoof(site, traceStatic));
  outRows[i + 3072u] = vec4f(o, 1.);
  outRows[i + 4096u] = vec4f(hit.bary, f32(blocked(o, d, 17., traceStatic)), f32(blockedByMovers(o, d, 28.)));
  outRows[i + 5120u] = vec4f(m.normal, m.metal);
  outRows[i + 6144u] = vec4f(sunFromMap(site, n, false), sunFromMap(site, n, true),
    f32(blocked(o, d, 4., traceStatic)), f32(commissioned(q)));
  outRows[i + 7168u] = vec4f(0.);
}
`

export function settlement({ Matrix, scene }) {
  const web = openWeb(scene)
  const city = new TransformNode('town', scene)
  web.aboveSeaLevel(city, 180)
  function plate(x, y, z, owner) {
    const mesh = new TransformNode(owner, scene)
    if (owner === 'town') {
      mesh.parent = city
      y += 180
    }
    mesh.getVerticesData = () => [0, 0, 0, 0, .18, 1.73, 2.51, -.12, .31]
    mesh.getIndices = () => [0, 1, 2]
    const matrix = Matrix.Scaling(1.25, .7, .95).multiply(Matrix.Translation(x, y, z))
    const poses = new Float32Array(matrix.m)
    const paint = (_t, _i, p) => Object.assign(p, {
      r: .5, g: .81, b: .92, glow: 2.25, metal: .5, rough: .33,
    })
    if (owner === 'mover') web.follow(mesh, poses, () => 1, paint)
    else web.fix(mesh, poses, paint)
  }
  plate(.31, 2.5, 0, 'dock')
  plate(1.9, 3.25, .17, 'town')
  plate(1.3, 5.25, -.22, 'dock')
  plate(4.1, 1.15, .41, 'town')
  plate(0, 3.5, 0, 'mover')
  plate(3.4, 1.25, 1, 'mover')
  if (!web.update(Infinity)) throw Error('Failed to pack light fixture')
  return web
}

function compare(name, expected, actual) {
  let error = 0, classification = 0
  for (let i = 0; i < expected.length; i++) {
    const delta = Math.abs(expected[i] - actual[i])
    error = Math.max(error, delta)
    const row = Math.floor(i / (4 * count))
    if (delta > 0 && (row === 6 || (row === 0 && i % 4 > 0) || (row === 4 && i % 4 >= 2))) classification++
  }
  const at = (row, channel, fn) => {
    let n = 0
    for (let i = 0; i < count; i++) n += Number(fn(actual[(row * count + i) * 4 + channel]))
    return n
  }
  return {
    name, error, classification, hits: at(0, 2, x => x >= 0), distance: Math.round(at(0, 0, x => x)),
    static: at(0, 3, Boolean), shadow: at(4, 2, Boolean), moving: at(4, 3, Boolean),
    sheltered: at(2, 3, x => x < .95), glow: at(2, 0, x => x > 0),
    lit: at(6, 0, x => x === 1), dark: at(6, 0, x => x === 0), ambiguous: at(6, 0, x => x < 0),
  }
}

export async function exercise(fixture) {
  const { device, fragment, Matrix, RawTexture, scene, Constants } = fixture
  const web = settlement(fixture)
  const map = value => new RawTexture(Float32Array.from({ length: 256 }, (_, i) => value(i % 16)),
    16, 16, Constants.TEXTUREFORMAT_R, scene, false, false, 1, Constants.TEXTURETYPE_FLOAT)
  const roof = map(x => x < 8 ? 3 : 0), sunMap = map(x => x < 7 ? 0 : x > 8 ? 4 : 1.2)
  const plan = [-1, -1, 8, 4], toSite = Matrix.Translation(.0625, .5, .0625)
  const sun = { across: [1, 0, 0], up: [0, .6, -.8], toward: [0, .8, .6], box: [-1, -2, 8, 4] }
  const fx = await fragment({
    width, height: height * 4, outputs: ['rgba32float', 'rgba32float'], source: reference,
    uniforms: ['toSite', 'plan', 'roots', 'streetRise', 'chartBend', 'terminalLow', 'terminalHigh',
      'portShare', 'sunBox', 'sunAcross', 'sunUp', 'sunToward', 'sunMapped'],
    samplers: ['web', 'sunMap', 'roof'],
  })
  const module = device.createShaderModule({ label: 'Ray equivalence', code: shader })
  const pipeline = await device.createComputePipelineAsync({
    label: 'Ray equivalence', layout: 'auto', compute: { module, entryPoint: 'probe' },
  })
  const data = new Float32Array(rayFloats + 4), size = 8 * 16 * count
  const uniforms = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST })
  const output = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC })
  const copy = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
  const bindings = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
    { binding: 0, resource: { buffer: uniforms } },
    ...[web.texture, roof, sunMap].map((t, i) => ({ binding: i + 1, resource: lightView(t.getInternalTexture()) })),
    { binding: 4, resource: { buffer: output } },
  ] })
  const rows = []
  for (const [name, rise, share] of [
    ['flat', 0, 1], ['dropped', 8, 1], ['incoming', 8, .41], ['movers', 0, 1], ['fixed', 0, 1], ['disabled', 0, 1],
  ]) {
    web.deckHeight = 180 - rise
    const fields = sceneRays(web, toSite, plan, share, name === 'movers' ? undefined : sun)
    fields.chartBend = .03125
    if (name === 'movers') fields.roots[0] = -1
    if (name === 'fixed') fields.roots[2] = 0
    if (name === 'disabled') fields.roots[3] = 0
    fx.draw(e => {
      e.setTexture('web', web.texture)
      e.setTexture('roof', roof)
      e.setTexture('sunMap', sunMap)
      e.setFloat4('plan', ...plan)
      e.setMatrix('toSite', toSite)
      e.setFloat4('roots', ...fields.roots)
      e.setFloat('portShare', share)
      e.setFloat('streetRise', fields.streetRise)
      e.setFloat('chartBend', fields.chartBend)
      e.setFloat3('terminalLow', ...web.terminalBounds.slice(0, 3))
      e.setFloat3('terminalHigh', ...web.terminalBounds.slice(3))
      e.setFloat('sunMapped', Number(!!fields.sun))
      e.setFloat4('sunBox', ...sun.box)
      for (const key of ['across', 'toward', 'up']) e.setFloat3('sun' + key[0].toUpperCase() + key.slice(1), ...sun[key])
    })
    const expected = new Float32Array(size / 4)
    expected.set(await fx.read(0))
    expected.set(await fx.read(1), size / 8)
    writeRayFields(data, 4, fields)
    device.queue.writeBuffer(uniforms, 0, data)
    const command = device.createCommandEncoder()
    const pass = command.beginComputePass()
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, bindings)
    pass.dispatchWorkgroups(width / 8, height / 8)
    pass.end()
    command.copyBufferToBuffer(output, 0, copy, 0, size)
    device.queue.submit([command.finish()])
    await copy.mapAsync(GPUMapMode.READ)
    rows.push(compare(name, expected, new Float32Array(copy.getMappedRange())))
    copy.unmap()
  }
  for (const object of [uniforms, output, copy]) object.destroy()
  for (const object of [web, fx, roof, sunMap]) object.dispose()
  return rows
}
