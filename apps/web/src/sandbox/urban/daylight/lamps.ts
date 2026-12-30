import type { Shell } from '../../vessel/geometry'
import type { Works } from '../../port/kit'
import { bays, litShare, roomLight } from '../../light/rooms'
import type { Study } from './roofs'
import { n } from './relief'

// Only the glazing over occupied rooms is a source. Pools, photovoltaic
// arrays, rain screens and coolers use the same stock but remain dark.
// Retain local metres across all the folds of a barrel vault, so even a
// pitched pane has one continuous set of rafters and baffles behind it.
export function roofLight(g: Shell, first: number) {
  const { pos, uv } = g.content()
  for (let i = first; i < first + 4; i++) {
    uv[i * 2] = -2 - pos[3 * i] / 128
    uv[i * 2 + 1] = -47.5 - pos[3 * i + 2] / 64
  }
}

// Project the installed lamps onto occupied roofs at assembly time. The
// distribution is metric and linear up to the final shoulder, so cutting a
// fitting into triangles does not multiply its light. The direct, coloured
// local lights take over on approach. The remaining indirect term belongs
// to the shared roof study, never to the number of lamps in a district.
export function roofIrradiance(
  g: Works, { width, depth }: Study, h: Float32Array, top: Int32Array,
) {
  const energy = new Float32Array(n * n)
  const { pos, norm, finish, tint, uv } = g.g.content(), { idx } = g.g
  const dx = width * 2 / n, dz = depth * 2 / n, mid = (n - 1) * .5
  // Glass and light wells keep their own signal. In particular, a raised
  // pool or its coping must not become a second lit terrace datum.
  function landing(k: number) {
    const v = top[k] >> 2
    if (v < 0 || norm[3 * v + 1] < .84) return false
    const material = finish[2 * v + 1]
    return material !== 70 && material !== 71 && material !== 75
  }
  // A ray just grazing a parapet is partially shaded. Skip the cell
  // containing the fixture as it may sit below its projecting eaves.
  function shine(
    x: number, y: number, z: number, nx: number, ny: number, nz: number,
    flux: number, reach: number, deck = 0,
  ) {
    const col = mid + x / dx, row = mid + z / dz
    const x0 = Math.max(0, Math.ceil(col - reach / dx))
    const x1 = Math.min(n - 1, Math.floor(col + reach / dx))
    const z0 = Math.max(0, Math.ceil(row - reach / dz))
    const z1 = Math.min(n - 1, Math.floor(row + reach / dz))
    for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
      const k = j * n + i, above = y - h[k]
      if (top[k] < 0 || above < .025 || above > reach) continue
      if (deck && (Math.abs(h[k] - deck) > .4 || !landing(k))) continue
      const ax = i - col, az = j - row, a = ax * dx, b = az * dz
      const front = nx * a - above * ny + nz * b
      const d2 = a * a + b * b + above * above
      if (front <= 0 || d2 >= reach * reach) continue
      let open = 1
      const steps = Math.ceil(Math.max(Math.abs(ax), Math.abs(az)))
      for (let q = 1; q < steps; q++) {
        const t = q / steps
        const l = Math.round(row + az * t), r = Math.round(col + ax * t)
        if (l < 0 || r < 0 || l >= n || r >= n) continue
        const gap = (y - above * t) - h[l * n + r]
        open = Math.min(open, Math.max(0, .67 + gap * 1.4))
        if (!open) break
      }
      const fall = 1 - d2 / (reach * reach)
      energy[k] += open * fall * fall * flux * above * front / ((d2 + .72) ** 2)
      if (deck) energy[k] = Math.min(.15, energy[k])
    }
  }

  // Only a surveyed room wall has an interior. A glass handrail, pool or
  // solar collector cannot light the deck. Occupancy varies per instance,
  // so integrate the mean through the nearest two rows, in short lengths
  // of the actual bay pitch. Keep this contribution below the local lamps.
  const step = .5 * Math.min(1, dx, dz), throwDistance = 8.5
  for (const { id, at } of g.faces) {
    const span = bays[id]
    if (!span) continue
    const a = 3 * at, s = a + 9
    const sill = pos[s + 1], head = pos[a + 1]
    if (sill < 1.4 || head <= sill || Math.abs(norm[a + 1]) > .04) continue
    const nx = norm[a], nz = norm[a + 2]
    const ux = pos[a + 3] - pos[a], uz = pos[a + 5] - pos[a + 2]
    const length = Math.hypot(ux, uz)
    const columns = Math.max(1, Math.round(length / span[0]))
    const rows = Math.max(1, Math.round((head - sill) / span[1]))
    const pitch = (head - sill) / rows
    const group = Math.max(1, Math.round(4 / span[0]))
    // Loggias can recess the sheet 2.47 m behind its lintel. The top
    // survey sees the lintel until the first visible texel of the terrace.
    // Start there, without jumping an intervening screen or empty court.
    const stop = 2.5 + step + .5 * (Math.abs(nx) * dx + Math.abs(nz) * dz)
    for (let j = 0; j < columns; j += group) {
      const count = Math.min(columns - j, group), along = (j + .5 * count) / columns
      const x = pos[s] + ux * along, z = pos[s + 2] + uz * along
      for (let d = 0; d <= stop; d += step) {
        const col = Math.round(mid + (x + nx * d) / dx), row = Math.round(mid + (z + nz * d) / dz)
        if (col < 0 || col >= n || row < 0 || row >= n) break
        const k = row * n + col, deck = h[k]
        if (top[k] < 0 || deck < 1.4) break
        if (deck >= head - .1) continue
        if (deck > sill + .12 || sill - deck > 2.4 || !landing(k)) break
        // An isolated rail or table against the reveal is not a floor.
        // Keep the mouths that share a level in both directions.
        const across = (col > 0 && Math.abs(h[k - 1] - deck) < .09) ||
          (col < n - 1 && Math.abs(h[k + 1] - deck) < .09)
        const deep = (row > 0 && Math.abs(h[k - n] - deck) < .09) ||
          (row < n - 1 && Math.abs(h[k + n] - deck) < .09)
        if (!across || !deep) break
        const mouth = Math.max(0, d - .5 * step)
        const area = length * count / columns * pitch
        const flux = roomLight * litShare * .48 * area
        for (let i = 0; i < Math.min(2, rows); ++i) {
          const y = sill + (i + .5) * pitch
          if (y - deck >= throwDistance) break
          shine(x + nx * mouth, y, z + nz * mouth, nx, 0, nz, flux, throwDistance, deck)
        }
        break
      }
    }
  }

  for (let i = 0; i < idx.length; i += 3) {
    const v = idx[i]
    if (finish[2 * v + 1] !== 70) continue
    const a = v * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3
    if (norm[a + 1] > .65 || pos[a + 1] < 2.4) continue
    const ux = pos[b] - pos[a], uy = pos[b+1] - pos[a+1], uz = pos[b+2] - pos[a+2]
    const vx = pos[c] - pos[a], vy = pos[c+1] - pos[a+1], vz = pos[c+2] - pos[a+2]
    const area = .5 * Math.hypot(uy*vz-uz*vy, uz*vx-ux*vz, ux*vy-uy*vx)
    const light = .21*tint[v*4]**2 + .72*tint[v*4+1]**2 + .07*tint[v*4+2]**2
    const flux = area * light * (norm[a + 1] < -.5 ? 42 : 9)
    if (flux < .006) continue
    // Long luminaires are sampled along their longest edge. Keep samples
    // inside the actual emitting triangle, including at a mitred end.
    const u = ux*ux + uy*uy + uz*uz, w = vx*vx + vy*vy + vz*vz
    const along = u > w ? b : c, short = u > w ? c : b
    const pieces = Math.min(12, Math.ceil(Math.sqrt(Math.max(u, w)) / 2.8))
    for (let j = 0; j < pieces; j++) {
      const t = 1 - Math.sqrt(1 - (j + .5) / pieces)
      const q = pieces > 1 ? t : 1 / 3
      const r = (1 - q) * .5
      const p = (k: number) => r * (pos[a+k] + pos[short+k]) + q * pos[along+k]
      shine(p(0), p(1), p(2), norm[a], norm[a+1], norm[a+2], flux / pieces, 10.5)
    }
  }
  // The visible area of a clerestory is already clipped by ribs, snow
  // curbs and higher buildings. Give its reveal a much shorter throw.
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * n + i, vertex = top[k] / 4
    if (vertex < 0) continue
    const stock = finish[2 * vertex + 1], v = uv[2 * vertex + 1]
    if (stock === 70 && norm[3 * vertex + 1] > .05) energy[k] += 1.8
    if (stock !== 71 || !(v > -48 && v < -47)) continue
    energy[k] += .82
    shine((i-mid)*dx, h[k]+.31, (j-mid)*dz, 0, -1, 0, Math.min(6, dx*dz)*.53, 5.6)
  }
  return energy
}
