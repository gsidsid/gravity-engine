// Serialized into a fresh fixture page. Count at WebGL, including direct
// draws and the extra draw inside a mesh's onBeforeDrawObservable. No
// getParameter, readback, fence or extra pass on the frame path.
export function flightWorkload(engine, Mesh, countOnly) {
  const gl = engine._gl
  let frame, groups, stage, material, target
  const cubes = new WeakMap()
  const draw = Mesh.prototype._draw
  Mesh.prototype._draw = function (...args) {
    const outer = material
    material = this.material?.name || this.name
    try { return draw.apply(this, args) }
    finally { material = outer }
  }

  // Track COLOR_ATTACHMENT0 of the draw framebuffer. A face counts only
  // when it receives a draw, even if Babylon bound all six for a pair.
  const bind = gl.bindFramebuffer
  gl.bindFramebuffer = function (point, buffer) {
    if (point !== gl.READ_FRAMEBUFFER) target = buffer
    return bind.apply(this, arguments)
  }
  const attach = gl.framebufferTexture2D
  gl.framebufferTexture2D = function (point, slot, face, texture) {
    if (target && point !== gl.READ_FRAMEBUFFER && slot === gl.COLOR_ATTACHMENT0) {
      if (texture && face >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && face <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z)
        cubes.set(target, face - gl.TEXTURE_CUBE_MAP_POSITIVE_X)
      else cubes.delete(target)
    }
    return attach.apply(this, arguments)
  }

  function count(mode, size, copies) {
    const face = cubes.get(target)
    const cube = face !== undefined
    if (cube) frame.faceMask |= 1 << face
    const name = material || '(no mesh)'
    const key = stage + (cube ? '/cube/' : '/view/') + name
    let row = groups.get(key)
    if (!row) {
      row = { stage, cube, name, draws: 0, instances: 0, triangles: 0 }
      groups.set(key, row)
      frame.groups.push(row)
    }
    const triangles = mode === gl.TRIANGLES ? Math.floor(size / 3)
      : mode === gl.TRIANGLE_STRIP || mode === gl.TRIANGLE_FAN ? Math.max(0, size - 2) : 0
    row.draws++
    row.instances += copies
    row.triangles += triangles * copies
    frame.draws++
    frame.triangles += triangles * copies
  }
  for (const [name, size, copies] of [
    ['drawArrays', 2], ['drawElements', 1], ['drawRangeElements', 3],
    ['drawArraysInstanced', 2, 3], ['drawElementsInstanced', 1, 4],
  ]) {
    const submit = gl[name]
    gl[name] = function () {
      if (frame) count(arguments[0], arguments[size], copies ? arguments[copies] : 1)
      if (!countOnly) return submit.apply(this, arguments)
    }
  }
  return {
    begin() {
      frame = { draws: 0, triangles: 0, faceMask: 0, groups: [] }
      groups = new Map()
      stage = 'update'
    },
    mark(name) { stage = name },
    end(result) {
      if (result && frame) {
        if (stage !== 'finish') throw Error('Rebuild renderer-fixture.mjs with --timings')
        result.work = frame
      }
      frame = groups = undefined
    },
  }
}

export function workloadSummary(frames, countOnly) {
  const route = frames.filter(f => f.at >= 0)
  const samples = route.filter(f => f.work)
  const groups = new Map()
  const byFaces = {}
  for (const { work } of samples) {
    const n = work.faceMask.toString(2).replaceAll('0', '').length
    const bin = byFaces[n] ??= { frames: 0, draws: 0, triangles: 0, cubeDraws: 0, cubeTriangles: 0 }
    bin.frames++
    bin.draws += work.draws
    bin.triangles += work.triangles
    for (const row of work.groups) {
      if (row.cube) {
        bin.cubeDraws += row.draws
        bin.cubeTriangles += row.triangles
      }
      const key = row.stage + (row.cube ? '/cube/' : '/view/') + row.name
      const total = groups.get(key) ?? { draws: 0, instances: 0, triangles: 0 }
      for (const field of Object.keys(total)) total[field] += row[field]
      groups.set(key, total)
    }
  }
  for (const bin of Object.values(byFaces)) {
    for (const key of ['draws','triangles','cubeDraws','cubeTriangles'])
      bin[key] = Math.round(bin[key] / bin.frames)
  }
  // Preserve sparse work such as a single contact patch across the route.
  const sorted = Array.from(groups, ([name, row]) => [name, {
    draws: row.draws / samples.length, instances: row.instances / samples.length,
    triangles: row.triangles / samples.length,
  }]).sort((a,b) => b[1].triangles - a[1].triangles)
  const stats = key => {
    const values = samples.map(f => f.work[key]).sort((a,b) => a-b)
    const at = q => values[Math.ceil(q * values.length) - 1] ?? null
    return { p50: at(.5), p95: at(.95), max: at(1) }
  }
  return {
    countOnly, samples: samples.length, missing: route.length - samples.length,
    draws: stats('draws'), triangles: stats('triangles'), byFaces,
    flagged: samples.filter(f => f.issues?.length).length,
    output: [...new Set(samples.map(f => f.outputWidth + 'x' + f.output))],
    internal: [...new Set(samples.map(f => f.width + 'x' + f.internalHeight))],
    perFrame: Object.fromEntries(sorted),
  }
}
