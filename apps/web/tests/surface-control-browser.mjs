// A scalar raster control for the visual laboratory. Read three independent
// recipe evaluations per fragment rather than sharing adjacent compute lanes.
// Babylon renders every mip in each layer after the last strip.
import { afterDraws } from '../src/gpu/commands.ts'
import { surfaceLayers } from '../src/sandbox/light/substance.ts'
import { packMaterial } from '../src/sandbox/light/surfaceCompute.ts'
import { surfaceRecipe } from '../src/sandbox/light/surface.wgsl.ts'

const scalar = /* wgsl */ `
fn random(p: vec2i, key: i32) -> f32 {
  var v = vec3u(vec2u(p + 4096), u32(key + 77)) * 1664525u + 1013904223u;
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  v ^= v >> vec3u(16);
  v.x += v.y * v.z;
  v.y += v.z * v.x;
  v.z += v.x * v.y;
  return f32((v.x ^ v.z) >> 8u) / 16777216.;
}
fn random4(p: vec2i, keys: vec4i) -> vec4f {
  return vec4f(random(p,keys.x),random(p,keys.y),random(p,keys.z),random(p,keys.w));
}
`
const render = /* wgsl */ `
@vertex fn corner(@builtin(vertex_index) index: u32) -> @builtin(position) vec4f {
  return vec4f(4.*f32(index&1u)-1.,2.*f32(index&2u)-1.,0.,1.);
}
struct Sample { @location(0) grain: vec4f, @location(1) finish: vec4f }
@fragment fn bake(@builtin(position) pixel: vec4f) -> Sample {
  var taps: array<Surface,3>;
  for (var i = 0u; i < 3u; i++) {
    let q = pixel.xy + vec2f(f32(i & 1u),f32(i >> 1u));
    taps[i] = surface(q/m.size);
  }
  let s = taps[0];
  let h = vec2f(taps[1].height,taps[2].height);
  let z = vec2f(taps[1].displacement,taps[2].displacement);
  let tilt = -(h-s.height)*s.relief*14. - (z-s.displacement)*m.size;
  let tint = select(s.tint*.5,sqrt(s.tint),ground);
  return Sample(vec4f(saturate(tint),saturate(s.height)),
    vec4f(saturate(tilt/m.range*.5+.5),clamp(s.rough,.02,1.),saturate(s.metal)));
}
`

function control(original) {
  const source = surfaceRecipe.replace(/fn random4\([\s\S]*?(?=fn seeds\()/, scalar)
  if (source === surfaceRecipe) throw Error('Unable to install the scalar material control')
  if (!original) return source + render
  // The original hard border selects exactly one stone, even at equal height.
  const coarse = source.replace('let rim = smoothstep(r - halfPixel, r + halfPixel, c.x);',
    'let rim = select(1., 0., dome > 0.);')
  const hard = coarse.replace(/let a = gravel\(p, 30,[\s\S]*?let id = mix\(c.y, pigment,.*;/, `
      let a = cells(p,vec2i(30),101,.95);
      let b = cells(p,vec2i(64),104,.95);
      let c = cells(p,vec2i(130),107,.95);
      let ha = sqrt(max(0.,1.-a.x*a.x*1.9))*step(.35,a.z);
      let hb = .62*sqrt(max(0.,1.-b.x*b.x*1.9));
      let hc = .36*sqrt(max(0.,1.-c.x*c.x*1.9));
      s.height = max(ha*(.6+.4*a.z),max(hb,hc));
      let id = select(select(a.z,b.z,s.height==hb),c.z,s.height==hc);`)
  if (source === coarse || coarse === hard) throw Error('Missing stone coverage control')
  return hard + render
}

export function rasterLibrary({ device, Constants, engine }, ground, size, mode) {
  const layers = surfaceLayers(ground, mode !== 'flight')
  const maps = [0,1].map(() => engine.createRawTexture2DArray(null,size,size,layers.length,
    Constants.TEXTUREFORMAT_RGBA,true,false,Constants.TEXTURE_TRILINEAR_SAMPLINGMODE,null,
    Constants.TEXTURETYPE_UNSIGNED_BYTE))
  const module = device.createShaderModule({ label: 'Material control', code: control(mode === 'original') })
  let pipeline, failed
  device.createRenderPipelineAsync({
    label: 'Material control', layout: 'auto',
    vertex: { module, entryPoint: 'corner' },
    fragment: { module, entryPoint: 'bake', constants: { ground: Number(!!ground) },
      targets: maps.map(() => ({ format: 'rgba8unorm' })) },
  }).then(result => { pipeline = result }, error => { failed = error })
  const records = layers.map((layer, i) => {
    const data = packMaterial(size, ground, i, layer)
    const buffer = device.createBuffer({ size: data.byteLength+16, usage: GPUBufferUsage.UNIFORM, mappedAtCreation: true })
    new Float32Array(buffer.getMappedRange(),16).set(data)
    buffer.unmap()
    const colorAttachments = maps.map(m => ({
      view: m._hardwareTexture.underlyingResource.createView({
        dimension: '2d', baseMipLevel: 0, mipLevelCount: 1, baseArrayLayer: i, arrayLayerCount: 1,
      }),
      loadOp: 'load', storeOp: 'store',
    }))
    return { buffer, colorAttachments }
  })
  const generator = {
    ready() {
      if (failed) throw failed
      return !!pipeline
    },
    draw(i, from, rows, last) {
      const r = records[i]
      r.group ??= device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: r.buffer } }],
      })
      const encoder = afterDraws(engine)
      const pass = encoder.beginRenderPass({ colorAttachments: r.colorAttachments })
      pass.setPipeline(pipeline)
      pass.setBindGroup(0,r.group)
      pass.setScissorRect(0,from,size,rows)
      pass.draw(3)
      pass.end()
      if (last) for (const map of maps) engine._generateMipmaps(map, encoder)
    },
    dispose() {
      for (const r of records) r.buffer.destroy()
    },
  }
  return { maps, generator }
}
