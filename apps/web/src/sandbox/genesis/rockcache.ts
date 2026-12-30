import type { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine'
import { rock_patch_glsl } from './rockcache.glsl.ts'
import { finishSide, placeSide, shadeSide } from './rockcache.wgsl.ts'
import { type RockPattern, rockBytes, rockPatterns } from './skin.wgsl.ts'
import { type Cell, type Held, LARGEST, plan, type Seen, type Tiles } from './patches.ts'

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

const toneFormat = 'rgba8unorm-srgb', formFormat = 'rgba8unorm', depthFormat = 'depth24plus'
const programs = new WeakMap<GPUDevice, ReturnType<typeof buildPrograms>>()

// All charts on a device share the same program and readiness. A replacement
// device owns fresh pipelines. Only the texture views and recipe rows vary.
function buildPrograms(device: GPUDevice) {
  const uniform: GPUBindGroupLayoutEntry = {
    binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: 32 },
  }
  const placeLayout = device.createBindGroupLayout({
    entries: [
      uniform,
      { binding: 1, visibility: GPUShaderStage.VERTEX, texture: { sampleType: 'unfilterable-float' } },
      { binding: 2, visibility: GPUShaderStage.FRAGMENT,
        buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: rockBytes } },
    ],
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

  // The backend can still defer work until the first submitted triangle.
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
  const shape = build({
    label: 'Stone depth', layout, vertex,
    depthStencil: { format: depthFormat, depthWriteEnabled: true, depthCompare: 'less' },
  })
  const finishModule = device.createShaderModule({ label: 'Rock rim and gradient', code: finishSide })
  const finish = waitFor('Rock atlas', device.createComputePipelineAsync({
    label: 'Rock atlas', layout: device.createPipelineLayout({ bindGroupLayouts: [finishLayout] }),
    compute: { module: finishModule, entryPoint: 'finish' },
  }))
  const skin = build({
    label: 'Rock skin', layout, vertex,
    fragment: {
      module: device.createShaderModule({ label: 'Rock skin', code: shadeSide }), entryPoint: 'shade',
      targets: [{ format: toneFormat }, { format: formFormat }],
    },
    depthStencil: { format: depthFormat, depthWriteEnabled: false, depthCompare: 'equal' },
  })
  return { placeLayout, finishLayout, shape, skin, finish, submitted: false }
}

export function rockCache(
  engine: WebGPUEngine,
  o: {
    rocks: readonly RockPattern[]
    seed: number
    /** Pages of 1536 x 1024 texels, across and down, two or more. */
    pages?: readonly [number, number]
    texels?: number
  },
) {
  const device = engine._device
  const program = programs.get(device) ?? buildPrograms(device)
  programs.set(device, program)
  const { placeLayout, finishLayout, shape, skin, finish } = program
  const [across, down] = o.pages ?? [2, 3]
  const wide = across * 3 * LARGEST,
    high = down * 2 * LARGEST
  let texels = o.texels ?? 39000
  const { TEXTURE_BINDING, COPY_SRC, COPY_DST, STORAGE_BINDING, RENDER_ATTACHMENT } = GPUTextureUsage
  const texture = (
    label: string, format: GPUTextureFormat, usage: GPUTextureUsageFlags,
    width = LARGEST, height = LARGEST, viewFormats?: GPUTextureFormat[],
  ) => device.createTexture({ label, format, size: [width, height], usage, viewFormats })
  const tone = texture('Rock tone', toneFormat, TEXTURE_BINDING | COPY_DST, wide, high)
  const form = texture('Rock slope', formFormat, TEXTURE_BINDING | STORAGE_BINDING, wide, high)
  const scratchUsage = RENDER_ATTACHMENT | TEXTURE_BINDING
  const rawTone = texture('Stone colour', toneFormat, scratchUsage, LARGEST, LARGEST, ['rgba8unorm'])
  const rawForm = texture('Stone height', formFormat, scratchUsage)
  const depth = texture('Stone surface', depthFormat, RENDER_ATTACHMENT)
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
  const recipes = rockPatterns(device, o.rocks, o.seed)
  const paramsBinding = { binding: 0, resource: { buffer: params, size: 32 } }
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

  type Kept = Tile & { patches: GPUTexture; group: GPUBindGroup }
  const groups = new WeakMap<GPUTexture, GPUBindGroup>()
  const tiles = new Map<number, Kept>()
  const boxes: Tiles = new Map()
  const row = new Float32Array(4)
  const changed = new Set<Held>()
  const work = plan(across, down, boxes, h => { if (tiles.has(h.tile)) changed.add(h) })

  function bake(
    pass: GPURenderPassEncoder, pipeline: GPURenderPipeline, t: Kept, stone: Stone,
    offset: number, s: number, line: number, lines: number,
  ) {
    pass.setPipeline(pipeline)
    pass.setViewport(0, 0, s, s, 0, 1)
    pass.setScissorRect(0, line, s, lines)
    pass.setBindGroup(0, t.group, [offset, stone.rock * recipes.stride])
    pass.setVertexBuffer(0, t.vertices)
    pass.setIndexBuffer(t.indices, t.indexFormat ?? 'uint32')
    pass.drawIndexed(stone.count, 1, stone.first)
    pass.end()
  }
  const target = (view: GPUTextureView, clear = false): GPURenderPassColorAttachment => ({
    view, loadOp: clear ? 'clear' : 'load', storeOp: 'store', clearValue: [0, 0, 0, 0],
  })
  const depthPass = (encoder: GPUCommandEncoder) => encoder.beginRenderPass({
    colorAttachments: [],
    depthStencilAttachment: {
      view: depthView, depthLoadOp: 'clear', depthStoreOp: 'store', depthClearValue: 1,
    },
  })
  const skinPass = (encoder: GPUCommandEncoder, clear: boolean) => encoder.beginRenderPass({
    colorAttachments: scratch.map(view => target(view, clear)),
    depthStencilAttachment: { view: depthView, depthReadOnly: true },
  })
  function gradient(encoder: GPUCommandEncoder, pipeline: GPUComputePipeline, offset: number, size: number) {
    const pass = encoder.beginComputePass({ label: 'Finish stone side' })
    pass.setPipeline(pipeline)
    pass.setBindGroup(0, finishGroup, [offset])
    pass.dispatchWorkgroups(Math.ceil(size / 8), Math.ceil(size / 8))
    pass.end()
  }
  let going: { cell: Cell; line: number } | null = null

  return {
    tone,
    form,
    size: [wide, high] as const,
    plan: work,
    set texels(n: number) { texels = n },
    ready: () => !!(shape() && skin() && finish()),
    rehearse(rock: number) {
      if (program.submitted || rock >= o.rocks.length) return true
      const geometry = shape(), paint = skin(), resolve = finish()
      if (!geometry || !paint || !resolve) return false
      // Before the launch fence, draw one real triangle into scratch. The
      // second parameter record has a zero cell so finish writes no atlas.
      for (const t of tiles.values()) {
        const stone = t.stones.find(s => s.count >= 3 && s.rock < o.rocks.length)
        if (!stone) continue
        const triangle = { ...stone, count: 3 }
        const encoder = device.createCommandEncoder({ label: 'First rock surface' })
        floats[1] = 4
        ints[6] = t.firstRow ?? 0
        bake(depthPass(encoder), geometry, t, triangle, 0, 4, 0, 4)
        bake(skinPass(encoder, true), paint, t, triangle, 0, 4, 0, 4)
        gradient(encoder, resolve, stride, 1)
        device.queue.writeBuffer(params, 0, values, 0, 2 * stride)
        device.queue.submit([encoder.finish()])
        program.submitted = true
        break
      }
      return true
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
          entries: [paramsBinding, { binding: 1, resource: tile.table.createView() }, { binding: 2, resource: recipes.resource }],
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
      const geometry = shape(), paint = skin(), resolve = finish()
      if (!geometry || !paint || !resolve) return 0
      let encoder: GPUCommandEncoder | undefined
      let spent = 0, bytes = 0
      for (let sides = 0; spent < texels && sides < maxSides; sides++) {
        if (going && !work.alive(going.cell)) going = null
        if (!going) {
          const cell = work.next()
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
          bake(depthPass(encoder), geometry, t, stone, offset, s, 0, s)
        }
        const lines = Math.min(s - line, Math.max(1, Math.ceil((texels - spent) / s)))
        bake(skinPass(encoder, !line), paint, t, stone, offset, s, line, lines)
        spent += lines * s
        going.line += lines
        if (going.line < s) break
        gradient(encoder, resolve, offset, s)
        encoder.copyTextureToTexture({ texture: rim }, { texture: tone, origin: [x, y] }, [s, s])
        work.drawn(cell)
        going = null
      }
      if (encoder) {
        device.queue.writeBuffer(params, 0, values, 0, bytes)
        device.queue.submit([encoder.finish()])
        program.submitted = true
      }
      // Publish only the last address and face mask for a stone, after
      // the atlas writes it points to are in the device queue.
      for (const h of changed) {
        const t = tiles.get(h.tile)!
        const p = h.shown
        row.set(p ? [p.x, p.y, p.s, p.ready] : [0, 0, 0, 0])
        const x = t.firstRow === undefined ? 0 : 6
        device.queue.writeTexture({ texture: t.patches, origin: { x, y: (t.firstRow ?? 0) + h.stone } }, row, {}, [1, 1])
      }
      changed.clear()
      return spent
    },
    dispose() {
      for (const id of [...tiles.keys()]) this.drop(id)
      for (const t of [tone, form, rawTone, rawForm, depth, rim]) t.destroy()
      params.destroy()
      recipes.resource.buffer.destroy()
    },
  }
}
