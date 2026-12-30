// Diagnostic-only. Stringified into one isolated browser page. Inspect the
// indexed requests Babylon sends to the main camera, including extra draws
// from camera, shell and grid streams. Other native draws, unindexed work and occlusion are outside
// this estimate. The sample uses the vertex data before shader deformation.
export function installGeometryAudit() {
  let current, clip, draws, ticks = 0
  const commands = new WeakMap(), pending = []
  const states = new WeakMap(), ids = new WeakMap()
  let next = 1
  function id(value) {
    if (!value) return 0
    if (!ids.has(value)) ids.set(value, next++)
    return ids.get(value)
  }
  function family(name = '') {
    return name.match(/^Urban • (?:street wall|distant street|\w+)|^[^ •/]+/)?.[0] || 'other'
  }
  // Snapshot the draw, not the state of the mesh when indirect reads finish.
  // Matching poses and programs are necessary but insufficient for merging.
  // In particular, distinct index buffers and instance streams still matter.
  function state(mesh, engine, index = engine._currentIndexBuffer) {
    const meta = mesh.metadata, program = id(engine._currentEffect)
    const pose = mesh.getWorldMatrix().m.join(',')
    const key = program && mesh.material ? [program, id(mesh.material), id(meta?.cityShapes),
      id(meta?.daylight), id(meta?.cityEntry), mesh.renderingGroupId, mesh.visibility, pose].join('/') : Symbol()
    // A series reuses one owner for its uniforms and bind groups while
    // retaining distinct vertex streams. Count both at submission time.
    return { mesh: id(mesh), program, pose, key, index: id(index),
      context: id(engine._currentDrawContext) }
  }
  function census(scene, rows) {
    const result = Object.create(null), groups = new Map()
    function group(name) {
      if (!groups.has(name)) {
        const counts = result[name] = { allocated: 0, enabled: 0, hidden: 0, thin: 0, active: 0, drawn: 0,
          calls: 0, small: 0, single: 0, triangles: 0, runs: 0, states: 0, poses: 0, programs: 0, indices: 0, contexts: 0 }
        groups.set(name, { counts, drawn: new Set(), states: new Set(), poses: new Set(), programs: new Set(),
          indices: new Set(), contexts: new Set() })
      }
      return groups.get(name)
    }
    const all = group('*')
    function pair(name) { return [group(family(name)), all] }
    for (const mesh of scene.meshes) {
      for (const { counts } of pair(mesh.name)) {
        counts.allocated++
        if (!mesh.isEnabled()) continue
        counts.enabled++
        if (!mesh.isVisible || !mesh.visibility) counts.hidden++
        if (mesh.hasThinInstances) counts.thin++
      }
    }
    const active = scene.getActiveMeshes()
    for (let i = 0; i < active.length; i++) {
      for (const { counts } of pair(active.data[i].name)) counts.active++
    }
    return () => {
      for (const [i, row] of rows.entries()) {
        const { mesh, program, key, pose, index, context } = states.get(row)
        for (const g of pair(row.name)) {
          const c = g.counts
          c.calls++
          if (row.total < 1000) c.small++
          if (row.instances === 1) c.single++
          c.triangles += row.total
          if (key !== g.key || i !== g.last + 1) c.runs++
          g.key = key
          g.last = i
          c.states = g.states.add(key).size
          c.drawn = g.drawn.add(mesh).size
          c.poses = g.poses.add(pose).size
          if (program) c.programs = g.programs.add(program).size
          if (index) c.indices = g.indices.add(index).size
          if (context) c.contexts = g.contexts.add(context).size
        }
      }
      return result
    }
  }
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
  function sample(row, mesh, target, index, overrides) {
    const indices = mesh.getIndices()
    const p = mesh.getVerticesData('position')
    if (!indices || !p || mesh.getVertexBuffer('position')?.getStrideSize() !== 3 ||
        row.start + row.triangles * 3 > indices.length ||
        index !== mesh.geometry.getIndexBuffer()) return
    // The shared skyline pulls its vertices from a survey texture. The
    // representative mesh is never a valid source for projected areas.
    if (mesh.metadata?.cityShapes) return
    const override = overrides?.world0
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
    // Grids issue their own native ranges on the preceding draw context.
    // Never sample their representative lattice as the deformed surface.
    globalThis.__flightNativeTile = (tile, start, count, index) => {
      if (!draws || !count || !lumen.targets || engine._currentRenderTarget !== lumen.targets.main) return
      const row = { name: tile.name, id: tile.uniqueId, material: tile.material?.name,
        start, triangles: count / 3, instances: 1, total: count / 3, source: tile.getTotalIndices() / 3, grid: true }
      draws.push(row)
      states.set(row, state(tile, engine, index))
    }
    proto._draw = function () {
      const previous = current
      current = this
      try { return draw.apply(this, arguments) }
      finally { current = previous }
    }
    function record(mesh, start, count, instances, index, overrides, indirect) {
      const target = lumen.targets
      if (!draws || count <= 0 || !mesh || !target || engine._currentRenderTarget !== target.main) return
      const triangles = count / 3, meta = mesh.metadata
      const row = { name: mesh.name, id: mesh.uniqueId, material: mesh.material?.name,
        start, triangles, instances, total: triangles * instances, source: mesh.getTotalIndices() / 3,
        mobile: !!meta?.gravityMobile, city: !!meta?.city, placements: mesh.thinInstanceCount }
      draws.push(row)
      states.set(row, state(mesh, engine, index))
      const buffer = indirect?._externalIndirectDrawBuffer?.underlyingResource
      if (buffer) commands.set(row, { buffer, offset: indirect._externalIndirectDrawByteOffset })
      else if (row.total >= 1000) sample(row, mesh, target, index, overrides)
    }
    globalThis.__flightNativeShell = record
    engine.drawElementsType = function (mode, start, count, instances = 1) {
      if (mode === 0)
        record(current, start, count, instances, this._currentIndexBuffer, this._currentOverrideVertexBuffers, this._currentDrawContext)
      return elements.apply(this, arguments)
    }
  }
  function capture(frame) {
    if (!clip) attach(frame)
    const previous = draws
    draws = ticks++ % 4 === 0 ? [] : null
    if (!previous?.length) return
    const result = { requested: previous.reduce((sum, r) => sum + r.total, 0) }
    const finish = census(frame.scene, previous)
    indirect(frame.scene.getEngine(), previous, () => {
      result.residency = finish()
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
