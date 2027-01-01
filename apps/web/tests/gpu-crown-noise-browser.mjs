import { crownLattice } from '../src/sandbox/genesis/crowns.wgsl.ts'

// Match the old individual hashes for every direction around a trunk,
// including the seam, negative rows and the high key bits of 3D noise.
export async function checkCrownNoise({ device }) {
  const count = 8192, size = count * 4
  const module = device.createShaderModule({ code: /* wgsl */ `
${crownLattice}
@group(0) @binding(0) var<storage, read_write> matches: array<u32>;

fn single(p: vec2i, key: u32) -> f32 {
  var h = (u32(p.x)*0x9E3779B1u) ^ (u32(p.y)*0x85EBCA77u) ^ (key*0xC2B2AE3Du);
  h ^= h >> 15u;
  h *= 0x2C1B3C6Du;
  h ^= h >> 12u;
  h *= 0x297A2D39u;
  h ^= h >> 15u;
  return f32(h >> 8u)/8388607.5 - 1.;
}
fn individual(a: vec2i, b: vec2i, key: u32) -> vec4f {
  return vec4f(single(a,key),single(vec2i(b.x,a.y),key),
    single(vec2i(a.x,b.y),key),single(b,key));
}
@compute @workgroup_size(64)
fn compare(@builtin(global_invocation_id) id: vec3u) {
  let i = id.x;
  let key = i*0x6C8E9CF5u + 40503u;
  let turns = array<i32,8>(3,5,7,8,9,13,14,7)[i/1024u];
  let turn = 1.5*f32(i%256u)/255. - .5;
  let y = i32((i/256u)%4u)*31 - 4;
  let q = vec2i(i32(floor(turn*f32(turns))),y);
  let a = vec2i((q.x % turns + turns) % turns,y);
  let b = vec2i((a.x + 1) % turns,y + 1);
  if (any(seeds(around(q,turns),key) != individual(a,b,key))) { return; }
  let cells = lattice(q,q+1);
  if (any(seeds(cells,key) != individual(q,q+1,key))) { return; }
  matches[i] = i+1u;
}` })
  const { messages } = await module.getCompilationInfo()
  for (const m of messages) if (m.type === 'error') throw Error(m.lineNum + ' ' + m.message)
  const pipeline = await device.createComputePipelineAsync({ layout:'auto', compute:{ module, entryPoint:'compare' } })
  const flags = GPUBufferUsage
  const values = device.createBuffer({ size, usage:flags.STORAGE|flags.COPY_SRC })
  const read = device.createBuffer({ size, usage:flags.COPY_DST|flags.MAP_READ })
  try {
    const encoder = device.createCommandEncoder()
    const pass = encoder.beginComputePass()
    pass.setPipeline(pipeline)
    pass.setBindGroup(0,device.createBindGroup({
      layout:pipeline.getBindGroupLayout(0), entries:[{ binding:0, resource:{ buffer:values } }],
    }))
    pass.dispatchWorkgroups(count/64)
    pass.end()
    encoder.copyBufferToBuffer(values,0,read,0,size)
    device.queue.submit([encoder.finish()])
    await read.mapAsync(GPUMapMode.READ)
    return new Uint32Array(read.getMappedRange()).findIndex((value,i) => value !== i+1)
  } finally {
    read.destroy()
    values.destroy()
  }
}
