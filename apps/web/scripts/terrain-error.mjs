// Visual fixture only. Compare the submitted surface with the requested
// lattice at the same chart coordinates. Do all extra generation after
// flight, even when the target family never made it into the work queue.
export function terrainError(load) {
  const totals = () => ({ sampled: 0, unknown: 0, over1: 0, over4: 0, over16: 0, peak: 0 })
  const summary = { ...totals(), metres: {}, omitted: {}, tiles: 0 }
  const pending = new Map()
  const meshes = new Map()

  // Subtract the per-triangle curvature sag. The common drop at x,z
  // cancels in the difference, but still affects the projection below.
  function height(x, z, step, radius, at, stride = 1) {
    const s = step * stride
    const i = Math.floor(x/s), j = Math.floor(z/s)
    const a = x/s - i, b = z/s - j, u = i*stride & 63, v = j*stride & 63
    // A thinned boundary fan does not follow the regular diagonal.
    if (stride > 1 && (!u || !v || u+stride === 64 || v+stride === 64)) return
    const k = u + 65*v, r = k+stride, t = k+65*stride
    const y = a+b <= 1 ? at(k)*(1-a-b)+at(r)*a+at(t)*b :
      at(t+stride)*(a+b-1)+at(r)*(1-b)+at(t)*(1-a)
    return y - s*s*(a*(1-a)+b*(1-b))/(2*radius)
  }

  // Pixel distance between the projections of two points. Use the full
  // view direction, including the depth change from raising the point.
  function displacement(f, x, z, y, delta, radius) {
    const v = f.view, p = f.projection
    const dx = x-f.depthEye[0], dz = z-f.depthEye[2]
    const dy = y-f.depthEye[1]-((dx+f.eye[0])**2+(dz+f.eye[2])**2)/(2*radius)
    const depth = -(dx*v[2]+dy*v[6]+dz*v[10]), next = depth-delta*v[6]
    if (!(depth > 0 && next > 0)) return
    const u = (dx*v[0]+dy*v[4]+dz*v[8])/depth
    const d = (dx*v[1]+dy*v[5]+dz*v[9])/depth
    return .5*Math.abs(delta)/next*Math.hypot(
      f.outputWidth*p[0]*(v[4]+u*v[6]), f.output*p[5]*(v[5]+d*v[6]))
  }

  function score(point, pixels, reason) {
    const { f, x, z, step, required } = point
    const row = summary.metres[required] ??= totals()
    const frame = f.grid.displacement ??= totals()
    if (reason) summary.omitted[reason] = (summary.omitted[reason] ?? 0)+1
    else if (pixels > summary.peak)
      summary.worst = { at: f.at, x, z, step, required }
    for (const tally of [summary, row, frame]) {
      if (reason) { tally.unknown++; continue }
      tally.sampled++
      if (pixels > 1) tally.over1++
      if (pixels > 4) tally.over4++
      if (pixels > 16) tally.over16++
      tally.peak = Math.max(tally.peak, pixels)
    }
  }

  return {
    stride(mesh, stride) {
      const tile = meshes.get(mesh)
      if (tile) tile.stride = stride
    },
    frame(chart, radius) {
      if (!chart) throw Error('Missing terrain reference chart')
      const world = JSON.stringify(chart)
      meshes.clear()
      return {
        tile(mesh, patch) { meshes.set(mesh, patch) },
        sample(f, tile, x, z, step, required) {
          if (!(f.at >= 0)) return
          const s = 64*required
          const key = { level: Math.log2(required/8), x: Math.floor(x/s), z: Math.floor(z/s) }
          const name = world+':'+required+':'+key.x+':'+key.z
          const y = height(x,z,step,radius,tile.y,tile.stride)
          if (!pending.has(name)) pending.set(name,{world,key,points:[]})
          pending.get(name).points.push({ f, x, z, y, radius, step, required })
        },
      }
    },
    async finish() {
      meshes.clear()
      const tile = pending.size && await load()
      for (const {world,key,points} of pending.values()) {
        const h = tile(world,key)
        summary.tiles++
        for (const p of points) {
          if (p.y === undefined) { score(p,undefined,'boundary fan'); continue }
          const goal = height(p.x,p.z,p.required,p.radius,k=>h[k])
          const pixels = displacement(p.f,p.x,p.z,p.y,goal-p.y,p.radius)
          score(p,pixels,Number.isFinite(pixels) ? undefined : 'invalid projection')
        }
      }
      pending.clear()
      return summary
    },
  }
}
