import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import { compile } from '../../gpu/shader.ts'
import { rock_patch_glsl } from './rockcache.glsl.ts'
import { finishSide, placeSide } from './rockcache.wgsl.ts'
import { type Air, type Make, sub, weather } from './skin.ts'
import { constants, skin_glsl } from './skin.glsl.ts'
import { type Cell, LARGEST, plan, type Seen, type Tiles } from './patches.ts'

// The surface of rock is too slow to work out for every pixel of every frame.
// Draw the actual triangles once per side, a few thousand texels a frame.
// Patches are published only once the slope and edge dilation are complete.
export { rock_patch_glsl }
export type Stone = {
  first: number
  count: number
  rock: number
  box: readonly [number, number, number]
}
/** Six worker texels per stone. Flight appends a seventh texel for
 * the patch address and packs multiple tiles into the same page. */
export type Tile = {
  vertices: GPUBuffer
  indices: GPUBuffer
  indexFormat?: GPUIndexFormat
  table: GPUTexture
  firstRow?: number
  stones: readonly Stone[]
}
export type RockCache = ReturnType<typeof rockCache>

const maxSides = 32

export function rockCache(
  engine: WebGPUEngine,
  o: {
    rocks: readonly { make: Make; air: Air }[]
    seed: number
    /** Pages of 1536 x 1024 texels, across and down, two or more. */
    pages?: readonly [number, number]
    texels?: number
  },
  compileSkin: typeof compile = compile,
) {
  const device = engine._device
  const [across, down] = o.pages ?? [2, 3]
  const wide = across * 3 * LARGEST,
    high = down * 2 * LARGEST
  let texels = o.texels ?? 39000
  const { TEXTURE_BINDING, COPY_SRC, COPY_DST, STORAGE_BINDING, RENDER_ATTACHMENT } = GPUTextureUsage
  const texture = (
    label: string, format: GPUTextureFormat, usage: GPUTextureUsageFlags,
    width = LARGEST, height = LARGEST, viewFormats?: GPUTextureFormat[],
  ) => device.createTexture({ label, format, size: [width, height], usage, viewFormats })
  const tone = texture('Rock tone', 'rgba8unorm-srgb', TEXTURE_BINDING | COPY_DST, wide, high)
  const form = texture('Rock slope', 'rgba8unorm', TEXTURE_BINDING | STORAGE_BINDING, wide, high)
  const scratchUsage = RENDER_ATTACHMENT | TEXTURE_BINDING
  const rawTone = texture('Stone colour', 'rgba8unorm-srgb', scratchUsage, LARGEST, LARGEST, ['rgba8unorm'])
  const rawForm = texture('Stone height', 'rgba8unorm', scratchUsage)
  const depth = texture('Stone surface', 'depth24plus', RENDER_ATTACHMENT)
  const scratch = [rawTone.createView(), rawForm.createView()]
  const depthView = depth.createView()
  // sRGB is a sampled format. Move its encoded bytes through an ordinary
  // unorm storage view and a compatible copy, without a second gamma pass.
  const rim = texture('Stone colour rim', 'rgba8unorm', STORAGE_BINDING | COPY_SRC)

  // A separate dynamic offset for each side. Queue writes to one shared
  // address would change every previously encoded draw in this submission.
  const stride = Math.max(32, device.limits.minUniformBufferOffsetAlignment)
  const values = new ArrayBuffer(maxSides * stride)
  const floats = new Float32Array(values)
  const ints = new Int32Array(values)
  const params = device.createBuffer({
    label: 'Rock side parameters', size: values.byteLength,
    usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
  })
  const uniform: GPUBindGroupLayoutEntry = {
    binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: 32 },
  }
  const paramsBinding = { binding: 0, resource: { buffer: params, size: 32 } }
  const placeLayout = device.createBindGroupLayout({
    entries: [uniform, {
      binding: 1, visibility: GPUShaderStage.VERTEX, texture: { sampleType: 'unfilterable-float' },
    }],
  })
  const visibility = GPUShaderStage.COMPUTE
  const finishLayout = device.createBindGroupLayout({
    entries: [
      { ...uniform, visibility },
      { binding: 1, visibility, texture: {} },
      { binding: 2, visibility, texture: {} },
      { binding: 3, visibility, storageTexture: { format: 'rgba8unorm' } },
      { binding: 4, visibility, storageTexture: { format: 'rgba8unorm' } },
    ],
  })
  const finishGroup = device.createBindGroup({
    layout: finishLayout,
    entries: [
      paramsBinding,
      { binding: 1, resource: rawTone.createView({ format: 'rgba8unorm' }) },
      { binding: 2, resource: scratch[1] },
      { binding: 3, resource: rim.createView() },
      { binding: 4, resource: form.createView() },
    ],
  })

  // Wait for complete native pipelines with their real vertex and target
  // formats. This includes backend compilation, without dummy submissions.
  function waitFor<T>(label: string, pending: Promise<T>) {
    let pipeline: T | undefined
    let failure: Error | undefined
    void pending.then(
      value => { pipeline = value },
      error => { failure = new Error(label + ': ' + String(error)) },
    )
    return () => {
      if (failure) throw failure
      return pipeline
    }
  }
  const build = (descriptor: GPURenderPipelineDescriptor) =>
    waitFor(descriptor.label ?? 'Stone surface', device.createRenderPipelineAsync(descriptor))
  const vertex: GPUVertexState = {
    module: device.createShaderModule({ label: 'Place stone side', code: placeSide }),
    entryPoint: 'place',
    buffers: [{ arrayStride: 16, attributes: [
      { shaderLocation: 0, offset: 0, format: 'uint16x4' },
      { shaderLocation: 1, offset: 8, format: 'uint8x4' },
    ] }],
  }
  const layout = device.createPipelineLayout({ bindGroupLayouts: [placeLayout] })
  const targets = [{ format: tone.format }, { format: form.format }]
  const shape = build({
    label: 'Stone depth', layout, vertex,
    depthStencil: { format: depth.format, depthWriteEnabled: true, depthCompare: 'less' },
  })
  const finishModule = device.createShaderModule({ label: 'Rock rim and gradient', code: finishSide })
  const finish = waitFor('Rock atlas', device.createComputePipelineAsync({
    label: 'Rock atlas', layout: device.createPipelineLayout({ bindGroupLayouts: [finishLayout] }),
    compute: { module: finishModule, entryPoint: 'finish' },
  }))
  const skins = o.rocks.map(({ make, air }, i) => {
    const source = '#version 450\n' + skin_glsl + constants(make, weather(air, make)) + skin_side(sub(o.seed, i))
    const label = 'Rock skin ' + i
    return waitFor(label, compileSkin(engine, source, 'fragment').then(code => device.createRenderPipelineAsync({
      label, layout, vertex,
      fragment: { module: device.createShaderModule({ label, code }), targets },
      depthStencil: { format: depth.format, depthWriteEnabled: false, depthCompare: 'equal' },
    })))
  })
  type Kept = Tile & { patches: GPUTexture; group: GPUBindGroup }
  const groups = new WeakMap<GPUTexture, GPUBindGroup>()
  const tiles = new Map<number, Kept>()
  const boxes: Tiles = new Map()
  const row = new Float32Array(4)
  const work = plan(across, down, boxes, h => {
    const t = tiles.get(h.tile)
    if (!t) return
    const p = h.shown
    row.set(p ? [p.x, p.y, p.s, p.ready] : [0, 0, 0, 0])
    const x = t.firstRow === undefined ? 0 : 6
    device.queue.writeTexture({ texture: t.patches, origin: { x, y: (t.firstRow ?? 0) + h.stone } }, row, {}, [1, 1])
  })

  function bake(
    pass: GPURenderPassEncoder, pipeline: GPURenderPipeline, t: Kept, stone: Stone,
    offset: number, s: number, line: number, lines: number,
  ) {
    pass.setPipeline(pipeline)
    pass.setViewport(0, 0, s, s, 0, 1)
    pass.setScissorRect(0, line, s, lines)
    pass.setBindGroup(0, t.group, [offset])
    pass.setVertexBuffer(0, t.vertices)
    pass.setIndexBuffer(t.indices, t.indexFormat ?? 'uint32')
    pass.drawIndexed(stone.count, 1, stone.first)
    pass.end()
  }
  const target = (view: GPUTextureView, clear = false): GPURenderPassColorAttachment => ({
    view, loadOp: clear ? 'clear' : 'load', storeOp: 'store', clearValue: [0, 0, 0, 0],
  })
  let going: { cell: Cell; line: number } | null = null

  return {
    tone,
    form,
    size: [wide, high] as const,
    plan: work,
    set texels(n: number) { texels = n },
    ready: () => [shape, finish, ...skins].every(p => !!p()),
    rehearse(rock: number) {
      return !skins[rock] || !!(shape() && skins[rock]() && finish())
    },
    /** Standalone six-column tables own a separate patch texture. The
     * flight scene supplies a shared page for both records and patches. */
    add(id: number, tile: Tile) {
      if (tiles.has(id)) this.drop(id)
      const patches = tile.firstRow === undefined ?
        texture('Rock patch addresses', 'rgba32float', TEXTURE_BINDING | COPY_DST, 1, Math.max(1, tile.stones.length)) : tile.table
      let group = groups.get(tile.table)
      if (!group) {
        group = device.createBindGroup({
          layout: placeLayout,
          entries: [paramsBinding, { binding: 1, resource: tile.table.createView() }],
        })
        groups.set(tile.table, group)
      }
      tiles.set(id, { ...tile, patches, group })
      boxes.set(id, tile.stones)
      return patches
    },
    /** Geometry and the original table remain owned by the scene. */
    drop(id: number) {
      const t = tiles.get(id)
      if (!t) return
      // A retired row may still have a pending draw. Omit the planner's
      // final clear, the new tenant clears its address after submission.
      tiles.delete(id)
      work.drop(id)
      boxes.delete(id)
      if (t.firstRow === undefined) t.patches.destroy()
    },
    frame(seen: readonly Seen[]) {
      work.look(seen)
      const geometry = shape(), resolve = finish()
      if (!geometry || !resolve) return 0
      let encoder: GPUCommandEncoder | undefined
      let spent = 0, bytes = 0
      for (let sides = 0; spent < texels && sides < maxSides; sides++) {
        if (going && !work.alive(going.cell)) going = null
        if (!going) {
          const cell = work.next(h => !!skins[tiles.get(h.tile)!.stones[h.stone].rock]())
          if (!cell) break
          going = { cell, line: 0 }
        }
        encoder ??= device.createCommandEncoder({ label: 'Rock surfaces' })
        const { cell, line } = going
        const { s } = cell.patch
        const t = tiles.get(cell.stone.tile)!
        const stone = t.stones[cell.stone.stone]
        const a = cell.side >> 1
        const x = cell.patch.x + a * s, y = cell.patch.y + (cell.side & 1) * s
        const offset = bytes, k = offset / 4
        bytes += stride
        ints[k] = cell.side
        floats[k + 1] = s
        ints[k + 2] = x
        ints[k + 3] = y
        floats[k + 4] = (2 * stone.box[(a + 1) % 3]) / (s - 2)
        floats[k + 5] = (2 * stone.box[(a + 2) % 3]) / (s - 2)
        ints[k + 6] = t.firstRow ?? 0
        if (!line) {
          // Compute depth once and keep it across all the strips.
          const pass = encoder.beginRenderPass({
            colorAttachments: [],
            depthStencilAttachment: {
              view: depthView, depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 1,
            },
          })
          bake(pass, geometry, t, stone, offset, s, 0, s)
        }
        const lines = Math.min(s - line, Math.max(1, Math.ceil((texels - spent) / s)))
        const skin = encoder.beginRenderPass({
          colorAttachments: scratch.map(view => target(view, !line)),
          depthStencilAttachment: { view: depthView, depthReadOnly: true },
        })
        bake(skin, skins[stone.rock]()!, t, stone, offset, s, line, lines)
        spent += lines * s
        going.line += lines
        if (going.line < s) break
        const slope = encoder.beginComputePass({ label: 'Finish stone side' })
        slope.setPipeline(resolve)
        slope.setBindGroup(0, finishGroup, [offset])
        slope.dispatchWorkgroups(Math.ceil(s / 8), Math.ceil(s / 8))
        slope.end()
        encoder.copyTextureToTexture({ texture: rim }, { texture: tone, origin: [x, y] }, [s, s])
        work.drawn(cell)
        going = null
      }
      if (encoder) {
        device.queue.writeBuffer(params, 0, values, 0, bytes)
        device.queue.submit([encoder.finish()])
      }
      return spent
    },
    dispose() {
      for (const id of [...tiles.keys()]) this.drop(id)
      for (const t of [tone, form, rawTone, rawForm, depth, rim]) t.destroy()
      params.destroy()
    },
  }
}

/** The skin of one side of a stone, dry. Wet, snow and new dust come later. */
const skin_side = (key: number) => `
layout(location = 0) in vec3 v_at;
layout(location = 1) in vec3 v_normal;
layout(location = 2) flat in vec4 v_turn;
layout(location = 3) flat in vec4 v_name;
layout(location = 4) flat in vec4 v_box;
layout(location = 5) flat in float v_half;
layout(location = 6) flat in float v_height;
layout(std140, set = 0, binding = 0) uniform Params { int side; float cell; };
layout(location = 0) out vec4 tone;
layout(location = 1) out vec4 form_;
vec3 spin(vec4 q, vec3 v) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void main() {
  uint name = uint(v_name.x) | uint(v_name.y) << 16;
  vec3 n = normalize(v_normal), world = spin(v_turn, n), p = v_at * v_box.xyz;
  int a = side >> 1;
  float fine = 2. * max(v_box[(a + 1) % 3], v_box[(a + 2) % 3]) / (cell - 2.);
  ivec3 o = piece(name);
  // Above the ground, in metres. The sky is hidden close to it and below.
  float up = v_height + spin(v_turn, p).y;
  float open = (0.35 + 0.65 * rise(world.y, -0.7, 0.6)) * (0.4 + 0.6 * rise(up, 0., 0.25));
  float dust = 0.002 * (1. - rise(up, 0., 0.4));
  float coarse = clamp(0.16 * v_half, 0.01, 1.1);
  Place at = Place(o, p, p.y + float(o.y), world, open, 25., 0.2, bare(name, n), 0., dust, coarse, fine);
  Form f = form(${key >>> 0}u, rock, weather, at);
  tone = paint(${key >>> 0}u, rock, weather, at, f);
  float h = clamp((f.h + 0.064) / 0.128, 0., 1.) * 65535.;
  form_ = vec4(floor(h / 256.), floor(mod(h, 256.)), f.pit * 255., 255.) / 255.;
}`
