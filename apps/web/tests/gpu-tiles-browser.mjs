import { ActiveTiles, publishTiles, readTiles } from '../src/gpu/activeTiles.ts'
import { afterDraws } from '../src/gpu/commands.ts'

const publish = publishTiles + `
@group(0) @binding(0) var<storage,read> occupied: array<u32>;

@compute @workgroup_size(1)
fn main(@builtin(num_workgroups) size: vec3u, @builtin(workgroup_id) id: vec3u) {
  if (occupied[id.y * size.x + id.x] != 0u) { publishTile(id.xy, size.x); }
}`

// Read through dispatchWorkgroupsIndirect, including the last partially
// occupied row. A stale command for an empty view must still leave a trace.
const inspect = readTiles + `
struct Probe {
  width: u32, height: u32, level: u32, count: u32, columns: u32,
  errors: atomic<u32>, padding: atomic<u32>, hits: array<atomic<u32>>,
}
@group(0) @binding(0) var<storage,read_write> probe: Probe;

@compute @workgroup_size(1)
fn main(@builtin(num_workgroups) size: vec3u, @builtin(workgroup_id) id: vec3u) {
  let phases = 1u << (2u * probe.level);
  let rows = (probe.count + probe.columns - 1u) / probe.columns;
  let tile = tileAt(id, size, probe.level);
  if (any(size != vec3u(rows, probe.columns, phases))) {
    atomicAdd(&probe.errors, 1u);
    return;
  }
  if (id.x * size.y + id.y >= probe.count) {
    if (any(tile != vec2u(65535u))) { atomicAdd(&probe.errors, 1u); }
    atomicAdd(&probe.padding, 1u);
    return;
  }
  if (any(tile >= vec2u(probe.width, probe.height))) {
    atomicAdd(&probe.errors, 1u);
    return;
  }
  atomicAdd(&probe.hits[(tile.y * probe.width + tile.x) * phases + id.z], 1u);
}`

// A CPU reference independent of atomic publication order. Every active
// parent owns a complete set of phases, even along a clipped image edge.
function expected(mask, width, height, level, columns) {
  const step = 2 ** level, phases = step ** 2
  const w = Math.ceil(width / step), h = Math.ceil(height / step)
  const parents = new Set()
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++)
    if (mask[y * width + x]) parents.add(w * Math.floor(y / step) + Math.floor(x / step))
  const result = new Uint32Array(7 + w * h * phases)
  result.set([w, h, level, parents.size, columns, 0, phases * (Math.ceil(parents.size / columns) * columns - parents.size)])
  for (const i of parents) result.fill(1, 7 + i * phases, 7 + (i + 1) * phases)
  return result
}

export async function exercise({ device, engine }) {
  const [producer, consumer] = await Promise.all([publish, inspect].map(async code => {
    const module = device.createShaderModule({ code })
    const errors = (await module.getCompilationInfo()).messages.filter(m => m.type === 'error')
    if (errors.length) throw Error(errors.map(m => m.lineNum + ' ' + m.message).join('\n'))
    return device.createComputePipelineAsync({ layout: 'auto', compute: { module, entryPoint: 'main' } })
  }))
  const tiles = new ActiveTiles(engine, 'Tile publication test')
  const rows = []
  let capacity = 1
  async function submit(views) {
    const encoder = afterDraws(engine)
    const probes = []
    let bytes = 0
    function bind(pass, pipeline, label, words, initial = words) {
      const buffer = device.createBuffer({
        label, size: words.byteLength, mappedAtCreation: true, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC,
      })
      new Uint32Array(buffer.getMappedRange()).set(initial)
      buffer.unmap()
      pass.setBindGroup(0, device.createBindGroup({ layout: pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer } }] }))
      probes.push({ buffer, label, words, offset: bytes })
      bytes += words.byteLength
    }
    for (const [label, w, h, visible] of views) {
      const mask = Uint32Array.from({ length: w * h }, (_, i) => Number(visible(i % w, Math.floor(i / w))))
      while (capacity < mask.length) capacity *= 2
      tiles.reset(encoder, w, h)
      const pass = encoder.beginComputePass({ label })
      bind(pass, producer, label + ' input', mask)
      tiles.publish(pass, producer, w, h)
      const row = { label, counts: [], phases: 0, padding: 0 }
      for (let level = 0; level < 4; level++) {
        const result = expected(mask, w, h, level, Math.ceil(capacity / 65535))
        // Only populate the immutable dimensions. A missed dispatch leaves zeroes.
        bind(pass, consumer, label + ' level ' + level, result, result.subarray(0, 5))
        tiles.dispatch(pass, consumer, level)
        row.counts.push(result[3])
        row.phases += result[3] * 4 ** level
        row.padding += result[6]
      }
      pass.end()
      rows.push(row)
    }
    const staging = device.createBuffer({ size: bytes, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
    for (const { buffer, offset, words } of probes)
      encoder.copyBufferToBuffer(buffer, 0, staging, offset, words.byteLength)
    engine.flushFramebuffer()
    await staging.mapAsync(GPUMapMode.READ)
    const actual = new Uint32Array(staging.getMappedRange())
    for (const { buffer, offset, label, words } of probes) {
      for (let i = 0; i < words.length; i++) {
        const value = actual[offset / 4 + i]
        if (value !== words[i]) throw Error(label + ' word ' + i + ' expected ' + words[i] + ' saw ' + value)
      }
      buffer.destroy()
    }
    staging.unmap()
    staging.destroy()
  }
  const full = () => true, empty = () => false
  const diagonal = (x, y) => (x + 2 * y) % 7 === 3
  await submit([
    ['single', 1, 1, full], ['odd', 17, 11, diagonal], ['repeat', 17, 11, diagonal],
    ['wide', 257, 257, full], ['empty', 257, 257, empty], ['corners', 9, 31, (x, y) => x % 8 === 0 && y % 30 === 0],
  ])
  await submit([
    ['shrink', 31, 9, diagonal], ['column', 1, 13, full], ['row', 13, 1, full], ['end', 1, 1, empty],
  ])
  tiles.dispose()
  return rows
}
