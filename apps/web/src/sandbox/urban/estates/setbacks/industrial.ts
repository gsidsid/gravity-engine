import { metal } from '../../../port/metalwork'
import { tile } from '../../../port/kit'
import { Y } from '../../../vessel/geometry'
import { type Deck, ends, copper, stainless, ferrule, seal } from './deck'

// A light scoop is a void with a folded upstand at one edge. The glass
// sits down in the well. Daylight baffles have square ends on low floors.
export function lightCourt(d: Deck) {
  const { s, P, t, panel, edge, block, a, b, h } = d
  const high = Math.min(2.143, h - 0.12)
  const length = 2 * a - 0.77,
    x = -0.012 * a
  const n = Math.max(1, Math.floor(b / 2.77)),
    step = (b * 1.776) / n,
    v = step * 0.41
  const glass = metal.glass(s.hot ? 0x34403f : s.cold ? 0x596866 : 0x33535e)
  for (let i = 0; i < n; i++) {
    const z = (i + 0.5 - n / 2) * step
    const l = x - length / 2,
      r = x + length / 2
    block(s.p.frame, x, 0.154, z, length, 0.311, v * 2)
    panel(glass, x, 0.327, z, length - 0.22, 2 * v - 0.14)
    const lip = z - v
    // A bright inner face reflects light into deep floors. The outer
    // skin returns over the pitched side to the maintenance channel.
    const tip = lip + 0.3 * v
    d.press(
      l,
      r,
      [
        [lip - 0.105, 0],
        [lip - 0.153, high * 0.79],
        [tip - 0.201, high],
        [tip, high],
        [lip + 0.116, 0.271],
        [lip + 0.116, 0],
      ],
      [s.p.frame, s.p.flank, s.p.trim, s.p.rib, s.p.frame],
      s.p.frame,
    )
    if (!s.lod) continue
    edge(s.concrete, x, length + 0.061, z + v, 0.361, 0.171)
    edge(s.p.shell, x, length, tip - 0.086, high, 0.115)
    const bays = Math.max(3, Math.ceil(length / (s.near ? 2.66 : 5.11)))
    for (let k = 0; k <= bays; k++) {
      const q = l + 0.116 + ((length - 0.232) * k) / bays
      block(stainless, q, 0.383, z + 0.083, 0.176, 0.213, v * 2 - 0.016)
      if (s.near || k % 2 === 0)
        t.beam(stainless, P(q, high - 0.093, tip), P(q, 0.448, z - 0.35 * v), 0.121, 0.135)
      if (s.near) {
        block(s.p.light, q, 0.494, z + 0.588 * v, 0.114, 0.023, 0.291)
        block(ferrule, q, 0.512, z + v, 0.202, 0.063, 0.184)
      }
    }
    if (s.near) {
      edge(seal, x, length - 0.083, z + 0.218 * v, 0.354, 0.086)
      edge(stainless, x, length, lip - 0.232, 0.117, 0.184)
    }
  }
}

// Air source heat pumps face a common return manifold. Each cassette
// has a fixed fan diameter, a folded grille lip and two pipe connections.
export function airStation(d: Deck, coil: boolean) {
  const { a, b, h, s, t, pipe, P, block, edge } = d
  const pitch = coil ? 3.42 : 4.609
  const count = Math.max(1, Math.min(7, Math.floor((a * 2 - 2.31) / pitch)))
  const l = count * pitch * 0.5
  const double = b > 4.73
  const run = double ? ends : [1]
  const v = double ? Math.min(4.11, b - 2.19) : 0
  const cy = coil ? 0.817 : 1.303,
    r = coil ? 0.716 : 1.162
  const deck = Math.min(h - 0.56, cy + 0.394)
  const lead = double ? 0 : -Math.min(b - 0.273, r + 0.911)
  for (const j of run) {
    const z = v * j
    const span = Math.min(b - 0.183, 1.57 * r)
    const m = coil ? copper : s.p.rib
    const side = z + j * span
    d.press(
      -l,
      l,
      [
        [z - span, 0.083],
        [z - span, deck * 0.802],
        [z - 0.807 * span, deck],
        [z + 0.811 * span, deck],
        [z + span, 0.749 * deck],
        [z + span, 0.096],
      ],
      [s.core, m, s.p.frame, m, s.core],
      s.p.frame,
    )
    for (const i of ends) block(s.p.dark, 0, 0.113, z + span * i * 0.77, 2 * l + 0.135, 0.241, 0.212)
    if (!s.lod) continue
    edge(ferrule, 0, l * 2 + 0.08, side - 0.059 * j, deck * 0.756, 0.111)
    for (let k = 0; k < count; k++) {
      const x = pitch * (k + 0.5 - count * 0.5)
      // A dark recessed intake, never a scaled turbine filling the roof.
      pipe(m, x, 0, z, deck - 0.013, deck + 0.21, r * 1.058, r)
      pipe(seal, x, 0, z, deck + 0.206, deck + 0.236, r * 0.891)
      const q = r * 0.623,
        pad = (u: number, v: number) => P(x + u, deck + 0.241, z + v)
      s.g.sheet(tile.turbine, 0xb1b5ad, [pad(-q, -q), pad(q, -q), pad(q, q), pad(-q, q)], Y)
      if (s.near || k % 2 === 0) {
        const bars = s.near ? 7 : 3
        for (let n = 0; n < bars; n++)
          block(
            stainless,
            x,
            ((n + 1) * deck * 0.558) / (bars + 1) + 0.139,
            side + 0.041 * j,
            pitch - 0.379,
            0.058,
            0.099,
          )
      }
      if (s.near) {
        pipe(ferrule, x, 0, z, deck + 0.184, deck + 0.361, r * 0.143)
        for (const i of ends) {
          // One continuous crosspipe on paired pumps, with a shared
          // return. Closing two separate branches at the tee doubles
          // their end faces in the same plane.
          if (j === 1) {
            const end = z - span
            t.pipe(
              stainless,
              P(x + i * 0.28, 0.568, end),
              P(x + i * 0.28, 0.568, double ? -end : lead),
              0.092,
              7,
            )
            t.pipe(copper, P(x + i * 0.28, 0.568, lead), P(x + i * 0.28, 0.37, lead), 0.096, 7)
          }
          block(s.lining, x + i * 0.371 * pitch, deck + 0.083, z + span * 0.747, 0.197, 0.182, 0.149)
        }
      }
    }
  }
  if (!s.lod) return
  t.pipe(copper, P(-l, 0.377, lead), P(l, 0.377, lead), 0.191, s.near ? 12 : 6)
  for (const sign of ends) {
    t.pipe(stainless, P(l * sign, 0.384, lead), P(l * sign, -0.041, lead), 0.243, 7)
    block(s.p.rib, l * sign, 0.071, lead, 0.818, 0.148, 0.522)
  }
}

// An insulated flue battery with shared scrubber. The grouped stacks use
// a single service size throughout, with a short return under the riser.
export function stacks(d: Deck, mill: boolean) {
  const { s, a, b, h, P, t, pipe, block } = d
  const reach = Math.min(2 * a - 1.2, mill ? 23.4 : 13.3),
    x = -0.414 * a
  const n = mill ? Math.max(2, Math.floor(reach / 4.41)) : 2
  const r = mill ? 1.193 : 0.723
  const start = Math.max(-a + 1.74, x - reach * 0.49 + 2.26)
  const z = Math.min(b - 1.52, b * 0.296)
  const top = h - 0.18
  const pitch = mill ? 4.203 : 2.815
  const tail = start + (n - 1) * pitch
  const l = tail - start + r * 2.449
  block(s.p.frame, (start + tail) * 0.5, 0.329, z, l, 0.673, r * 2.427)
  for (let i = 0; i < n; i++) {
    const u = start + i * pitch
    pipe(s.p.rib, u, 0, z, 0.613, top - 0.21, r, r * 0.695)
    pipe(s.p.frame, u, 0, z, top - 0.21, top, r * 0.743, r * 0.828)
    if (!s.lod) continue
    pipe(seal, u, 0, z, top - 0.007, top + 0.034, r * 0.621)
    pipe(s.p.trim, u, 0, z, top - 0.271, top - 0.19, 0.757 * r)
    if (s.near) {
      const k = mill ? 12 : 8
      for (let j = 0; j < k; j++) {
        const f = (2 * Math.PI * j) / k
        const at = (q: number, y: number) => P(u + q * Math.cos(f), y, z + q * Math.sin(f))
        t.beam(stainless, at(0.965 * r, 0.761), at(0.711 * r, top - 0.282), 0.128, 0.116)
      }
    }
  }
  const end = a - 0.636
  const begin = tail + r * 1.61
  if (end - begin > 2.683) {
    const span = (end - begin) * 0.5,
      mid = begin + span
    d.press(
      begin,
      end,
      [
        [z - r, 0],
        [z - r, top * 0.459],
        [z - 0.524 * r, 0.718 * top],
        [z + r, 0.718 * top],
        [z + r, 0],
      ],
      [s.p.dark, s.p.trim, s.p.flank, s.p.frame],
      s.p.frame,
    )
    t.pipe(copper, P(tail, top * 0.404, z), P(mid, top * 0.404, z), 0.339, 7)
    if (s.lod) {
      d.panel(seal, mid, top * 0.718 + 0.013, z + 0.154 * r, span * 1.74, r * 1.214)
      const bars = Math.min(13, Math.ceil(span * 1.928))
      for (let j = 0; j < bars; j++) {
        const u = mid + span * 1.706 * ((j + 0.5) / bars - 0.5)
        block(
          stainless,
          u,
          top * 0.718 + 0.061,
          z + 0.154 * r,
          Math.min(0.191, (span * 0.896) / bars),
          0.137,
          r * 1.313,
        )
      }
    }
  }
  if (s.near)
    for (const m of ends) {
      const x = m === 1 ? tail : start
      const drain = z - r * 1.343
      t.pipe(stainless, P(x, top * 0.32, z - r * 0.89), P(x, 0.227, drain), 0.147, 9)
      pipe(seal, x, 0, drain, -0.02, 0.097, 0.273)
      pipe(ferrule, x, 0, drain, 0.073, 0.282, 0.199, 0.171)
    }
}

export function collectors(d: Deck) {
  const { t, s, a, b, h, P, block } = d
  const blue = metal.glass(s.hot ? 0x23383a : 0x203c49)
  // Each rack carries three standard 1.17 x 2.16 m panels. Reduce the
  // pitch under a low ceiling, preserving the manufactured panel length.
  const n = Math.min(9, Math.max(1, Math.floor((2 * a - 0.636) / 3.847)))
  const rows = Math.min(5, Math.max(1, Math.floor((2 * b - 0.411) / 3.082)))
  const slope = s.cold ? 0.622 : s.hot ? 0.327 : 0.487
  const y = Math.min(h - 0.146, 0.473 + 2.16 * Math.sin(slope)),
    w = Math.sqrt(2.16 ** 2 - (y - 0.473) ** 2)
  for (let j = 0; j < rows; j++) {
    const z = 3.082 * (j - rows * 0.5 + 0.5)
    const start = z - w * 0.5
    const q = (x: number, k: number, dy = 0) => P(x, y - (y - 0.473) * k + dy, start + w * k)
    const end = 1.913 * n
    if (!s.lod) {
      d.press(
        -end + 0.098,
        end - 0.098,
        [
          [start + w * 0.173, 0],
          [start, y],
          [start + w, 0.473],
          [start + w * 0.829, 0],
        ],
        [s.p.frame, blue, s.p.frame],
        s.p.frame,
      )
      continue
    }
    const rail = 0.027 + (0.102 * 2.16) / w
    for (const v of [0.173, 0.829]) t.beam(s.p.frame, q(-end, v, -rail), q(end, v, -rail), 0.204, 0.123)
    for (let i = 0; i < n; i++) {
      const x = 3.824 * (i + 0.5 - n / 2)
      for (let k = -1; k <= 1; k++) {
        const u = x + 1.211 * k,
          hw = 0.584
        const l = u - hw,
          r = u + hw
        t.face([q(l, 0), q(l, 1), q(r, 1), q(r, 0)], blue, Y)
        t.face(
          [q(l, 0, -0.047), q(l, 1, -0.047), q(r, 1, -0.047), q(r, 0, -0.047)],
          s.p.dark,
          [0, -1, 0],
        )
        for (const side of [l, r]) t.beam(ferrule, q(side, 0, -0.015), q(side, 1, -0.015), 0.083, 0.049)
        if (s.near) {
          for (let b = 1; b < 5; b++)
            t.beam(stainless, q(l, b / 5, 0.01), q(r, b / 5, 0.01), 0.023, 0.013)
          for (const v of [0, 1]) t.beam(ferrule, q(l, v, -0.028), q(r, v, -0.028), 0.097, 0.055)
        }
      }
      for (const k of [0.173, 0.829]) {
        const h1 = y - (y - 0.473) * k - rail
        block(s.p.frame, x, h1 * 0.5, start + w * k, 0.153, h1, 0.143)
        block(s.concrete, x, 0.094, start + w * k, 0.569, 0.194, 0.481)
      }
      // The low rail carries its own bracket for the cable tray. Route
      // the array down to a weatherproof isolator at the end of each row.
      const foot = start + w * 0.829,
        tray = start + w + 0.133
      block(stainless, x, 0.167, (foot + tray) / 2, 0.136, 0.092, tray - foot + 0.19)
      if (s.near && i === 0) {
        block(s.p.frame, x - 1.32, 0.193, tray, 0.578, 0.41, 0.31)
        block(s.p.rib, x - 1.32, 0.207, tray + 0.153, 0.491, 0.303, 0.061)
        block(s.p.trim, x - 1.17, 0.231, tray + 0.189, 0.084, 0.111, 0.038)
      }
    }
    d.edge(copper, 0, 2 * end, start + w + 0.133, 0.223, 0.116)
  }
}
