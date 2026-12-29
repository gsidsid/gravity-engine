// Diagnostic-only. Stringified into one isolated browser page. Inspect the
// indexed requests Babylon sends to the main camera, including extra draws
// from camera streams. Native draws, unindexed work and occlusion are outside
// this estimate. The sample uses the vertex data before shader deformation.
export function installGeometryAudit() {
  let current, clip, draws, ticks = 0
  const commands = new WeakMap(), pending = []
  // Only the diagnostic copies indirect arguments. A queue submission may
  // still be pending when the last camera leaves the route.
  function indirect(engine, rows, done) {
    const selected = rows.filter(row => commands.has(row))
    if (!selected.length) return done()
    const staging = engine._device.createBuffer({
      size: selected.length * 20, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ,
    })
    engine._endCurrentRenderPass()
    selected.forEach((row, i) => {
      const { buffer, offset } = commands.get(row)
      engine._renderEncoder.copyBufferToBuffer(buffer, offset, staging, 20 * i, 20)
    })
    pending.push(new Promise(resolve => engine.onEndFrameObservable.addOnce(resolve)).then(async () => {
      try {
        await staging.mapAsync(GPUMapMode.READ)
        const data = new Uint32Array(staging.getMappedRange())
        selected.forEach((row, i) => {
          row.requested = row.total
          row.instances = data[5 * i + 1]
          row.triangles = data[5 * i] / 3
          row.total = row.triangles * row.instances
          row.start = data[5 * i + 2]
        })
        done()
      } finally { staging.destroy() }
    }))
  }
  const x = [], y = []
  function sample(row, mesh, engine, target) {
    const indices = mesh.getIndices()
    const p = mesh.getVerticesData('position')
    if (!indices || !p || mesh.getVertexBuffer('position')?.getStrideSize() !== 3 ||
        row.start + row.triangles * 3 > indices.length ||
        engine._currentIndexBuffer !== mesh.geometry.getIndexBuffer()) return
    // The shared skyline pulls its vertices from a survey texture. The
    // representative mesh is never a valid source for projected areas.
    if (mesh.metadata?.cityShapes) return
    const override = engine._currentOverrideVertexBuffers?.world0
    const world = override ?? mesh.getVertexBuffer('world0')
    const placement = world?.getData() ?? (!override && mesh._thinInstanceDataStorage?.matrixData)
    const stride = world?.getStrideSize()
    if (world ? !placement || stride < 16 || row.instances * stride > placement.length : row.instances !== 1) return
    mesh.getWorldMatrix().multiplyToRef(mesh.getScene().getTransformMatrix(), clip)
    const m = clip.m
    const n = Math.min(512, row.total)
    let outside = 0, crossing = 0, subpixel = 0, under4 = 0
    for (let i = 0; i < n; i++) {
      const phase = (ticks * .41421356237 + i * .61803398875) % 1
      const t = Math.floor((i + phase) * row.total / n)
      const off = row.start + 3 * (t % row.triangles)
      const j = Math.floor(t / row.triangles) * stride
      let reject = 63, crosses = false
      for (let k = 0; k < 3; k++) {
        const a = indices[off + k] * 3
        let u = p[a], v = p[a + 1], w = p[a + 2]
        if (placement) {
          const d = placement
          const su = u * d[j] + v * d[j + 4] + w * d[j + 8] + d[j + 12]
          const sv = u * d[j + 1] + v * d[j + 5] + w * d[j + 9] + d[j + 13]
          w = u * d[j + 2] + v * d[j + 6] + w * d[j + 10] + d[j + 14]
          u = su
          v = sv
        }
        const X = m[0] * u + m[4] * v + m[8] * w + m[12]
        const Y = m[1] * u + m[5] * v + m[9] * w + m[13]
        const Z = m[2] * u + m[6] * v + m[10] * w + m[14]
        const W = m[3] * u + m[7] * v + m[11] * w + m[15]
        if (!Number.isFinite(X + Y + Z + W)) return
        reject &= (X < -W) | ((X > W) << 1) | ((Y < -W) << 2) | ((Y > W) << 3) |
          ((Z < 0) << 4) | ((Z > W) << 5)
        crosses ||= W <= 0 || Z < 0
        x[k] = X / W
        y[k] = Y / W
      }
      if (reject) { outside++; continue }
      if (crosses) { crossing++; continue }
      const area = Math.abs((x[1] - x[0]) * (y[2] - y[0]) - (y[1] - y[0]) * (x[2] - x[0])) * target.w * target.h / 8
      if (area < 1) subpixel++
      if (area < 4) under4++
    }
    row.sample = { n, outside, crossing, subpixel, under4 }
  }
  function attach({ scene, lumen }) {
    const mesh = scene.meshes.find(m => typeof m._draw === 'function')
    if (!mesh) return
    let proto = Object.getPrototypeOf(mesh)
    while (proto && !Object.hasOwn(proto, '_draw')) proto = Object.getPrototypeOf(proto)
    if (!proto) return
    clip = scene.getTransformMatrix().clone()
    const engine = scene.getEngine()
    const draw = proto._draw, elements = engine.drawElementsType
    proto._draw = function () {
      const previous = current
      current = this
      try { return draw.apply(this, arguments) }
      finally { current = previous }
    }
    engine.drawElementsType = function (mode, start, count, instances = 1) {
      const target = lumen.targets
      if (draws && mode === 0 && count > 0 && current && target && this._currentRenderTarget === target.main) {
        const triangles = count / 3
        const meta = current.metadata
        const row = { name: current.name, id: current.uniqueId, material: current.material?.name,
          start, triangles, instances, total: triangles * instances, source: current.getTotalIndices() / 3,
          mobile: !!meta?.gravityMobile, city: !!meta?.city, placements: current.thinInstanceCount }
        draws.push(row)
        const dc = this._currentDrawContext
        const buffer = dc?._externalIndirectDrawBuffer?.underlyingResource
        if (buffer) commands.set(row, { buffer, offset: dc._externalIndirectDrawByteOffset })
        else if (row.total >= 1000) sample(row, current, this, target)
      }
      return elements.apply(this, arguments)
    }
  }
  function capture(frame) {
    if (!clip) attach(frame)
    const previous = draws
    draws = ticks++ % 4 === 0 ? [] : null
    if (!previous?.length) return
    const result = { requested: previous.reduce((sum, r) => sum + r.total, 0) }
    indirect(frame.scene.getEngine(), previous, () => {
      result.indexed = previous.reduce((sum, r) => sum + r.total, 0)
      result.top = previous.sort((a, b) => b.total - a.total).slice(0, 40)
      result.indirect = previous.filter(row => commands.has(row))
      result.profiles = previous.filter(r => r.name?.startsWith('Urban • profile ')).reduce((s, r) => s + r.total, 0)
      result.skyline = previous.filter(r => /^Urban • distant \d/.test(r.name)).reduce((s, r) => s + r.total, 0)
    })
    return result
  }
  capture.settle = () => Promise.all(pending)
  return capture
}
