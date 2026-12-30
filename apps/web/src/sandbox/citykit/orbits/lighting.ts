import { entrance, radialCut, sill, type Gate } from '../mobility/interlock.ts'
import type { Notice } from './advance'
import type { Lamp, Orbit } from './survey'

// Interpolate along the continuous outside parapet, including where a
// slip road takes the *opposite* wall away. An expanse of straight road
// and a bend made of many short chords must share the same lamp pitch.
export function ringLights(route: Orbit, signs: Notice[], links: Gate[], index: number) {
  const { spans, length } = route
  const gates = links.filter(g => g.loop === index && g.arms.some(a => a.hand > 0))
  const bins = new Map<number, Notice[]>()
  const key = (x: number, z: number) => Math.floor(x / 32) * 100000 + Math.floor(z / 32)
  for (const sign of signs) {
    if (sign.hand < 0) continue
    const k = key(sign.x, sign.z)
    const row = bins.get(k) ?? []
    row.push(sign)
    bins.set(k, row)
  }
  function footing(station: number) {
    let a = 0, b = spans.length
    while (a + 1 < b) {
      const i = (a + b) >> 1
      if (spans[i].a.station <= station) a = i
      else b = i
    }
    const { a: left, b: right } = spans[a]
    const at = station - left.station
    // Keep both bolts on the same casting.
    if (at < .74 || left.length - at < .74) return
    const cut = radialCut(left, 1), t = at / left.length
    if (cut && t >= cut.from && t <= cut.to) return
    const u = left.x - 6.483 * Math.sin(left.tangent)
    const v = left.z + 6.483 * Math.cos(left.tangent)
    const rx = right.x - 6.483 * Math.sin(right.tangent) - u
    const rz = right.z + 6.483 * Math.cos(right.tangent) - v
    const x = u + rx * t, z = v + rz * t, k = key(x, z)
    for (const g of gates) {
      const a = x - g.x, b = z - g.z
      if (Math.abs(a*g.dx + b*g.dz) < sill - 30 && Math.abs(b*g.dx - a*g.dz) < entrance + 3.17) return
    }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const row = bins.get(k + i * 100000 + j)
      if (row?.some(s => (s.x - x) ** 2 + (s.z - z) ** 2 < 70)) return
    }
    const scale = 1 / Math.hypot(rx, rz)
    return { x, z, y: left.y + (right.y - left.y) * t, dx: rx * scale, dz: rz * scale, station }
  }
  const n = Math.ceil(length / 31.6), pitch = length / n
  const lamps: (Lamp & { station: number })[] = []
  for (let i = 0; i < n; i++) {
    const ideal = pitch * (i + .5)
    const lo = lamps.length ? lamps[lamps.length - 1].station + 16.7 : 0
    const hi = lamps.length ? length + lamps[0].station - 16.7 : length
    for (let j = 0; j < 37; j++) {
      const station = ideal + (j % 2 ? j + 1 : -j) * .345
      if (station < lo || station > hi) continue
      const pole = footing(station)
      if (!pole) continue
      lamps.push(pole)
      break
    }
  }
  // Slide towards each crossing lip. There is no parapet to drill in
  // the centre of the carriageway. Leave the opening to the transfer.
  const filled: Lamp[] = []
  for (let i = 0; i < lamps.length; i++) {
    const l = lamps[i], a = l.station, b = lamps[i + 1]?.station ?? lamps[0].station + length
    filled.push(l)
    if (b - a < 39.8) continue
    let last = a
    const count = Math.ceil((b - a) / pitch)
    for (let j = 1; j < count; j++) {
      const ideal = a + (b - a) * j / count
      for (let k = 0; k < 53; k++) {
        const pos = ideal + (k % 2 ? k + 1 : -k) * .395
        if (pos - last < 16 || b - pos < 16) continue
        const l = footing(pos % length)
        if (!l) continue
        last = pos
        filled.push(l)
        break
      }
    }
  }
  return filled
}
