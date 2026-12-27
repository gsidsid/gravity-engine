import { type Coating, type V, Z } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { inscription } from '../estates/front'
import { type Drawing, sides, seal, zinc, light, chalk } from './drawing'

const events = new Map([
  [1, 'PRINT ROOM'],
  [2, 'PLATFORMS'],
  [6, 'LA TRAVIATA'],
  [10, 'FIRST FLIGHT'],
])
const blue = metal.optic(0x92d6e1)
const vermilion = metal.enamel(0xc44929)
const scarlet = metal.optic(0xfb8765)

// Four public venues carry enamel playbills above the entrance. The
// graphic occupies the left field so the letters can be read from the
// opposite pavement without crossing any line work.
function bill(d: Drawing, z: number) {
  const text = events.get(d.id)
  if (!text) return
  const { g, t, p, fine, box, ice, id } = d
  const y = 8.781,
    depth = z + 1.586
  const w = id === 2 ? 27.114 : 22.712
  const mask = id === 6 ? vermilion : id === 10 ? d.accent : p.frame
  box(mask, 0, y, depth - 0.634, w + 0.862, 3.972, 1.342, fine ? 0.13 : 0)
  box(seal, 0, y, depth, w + 0.245, 3.578, 0.317)
  for (const s of sides) {
    box(d.rib, s * w * 0.443, y, z + 0.146, 0.316, 3.42, 0.391)
    if (!fine) continue
    box(zinc, 0, y + s * 1.861, depth + 0.033, w + 0.234, 0.092, 0.103)
    box(p.dark, s * (w * 0.5 + 0.273), y, depth + 0.047, 0.174, 3.331, 0.211)
  }
  inscription(
    g,
    text,
    [3.936, y, depth + 0.167],
    w - 9.212,
    1.925,
    id === 6 ? light : ice ? d.signal : chalk,
    false,
    true,
  )
  const x = -w / 2 + 4.068,
    n = fine ? 34 : 14
  function ribbon(
    m: Coating,
    layer: number,
    width: number,
    f: (s: number) => number,
    start = -3.68,
    end = 3.68,
  ) {
    const line = (k: number, top: number): V => {
      const s = k / n
      return [x + start + (end - start) * s, y + f(s) + top, depth + 0.164 + layer * 0.0009]
    }
    for (let k = 0; k < n; k++)
      t.face([line(k, width), line(k + 1, width), line(k + 1, 0), line(k, 0)], m, Z)
  }
  if (id === 6) {
    // Two opposed curtains seen from the circle.
    for (let i = 0; i < 6; i++) {
      const m = i === 5 ? light : i % 2 === 0 ? vermilion : scarlet
      ribbon(m, i, i === 5 ? 0.067 : 0.144, (s) => 0.46 * Math.cos(Math.PI * 3 * s) + 0.992 - i * 0.425)
    }
  } else if (id === 2) {
    ribbon(blue, 0, 0.129, (s) => 0.46 * Math.cos(Math.PI * s) + 0.35)
    ribbon(d.signal, 1, 0.114, (s) => -0.793 + 0.874 * s)
    for (let j = 1; j < 5; j++) {
      const f = j / 5
      box(
        light,
        x - 3.68 + 7.36 * f,
        y + 0.42 + 0.46 * Math.cos(Math.PI * f),
        depth + 0.161,
        0.274,
        0.361,
        0.073,
      )
    }
  } else if (id === 10) {
    // Paths over the limb of a planet, printed in four screens.
    for (let i = 0; i < 4; i++)
      ribbon(
        i === 3 ? light : i === 2 ? scarlet : d.rib,
        i,
        0.131 + i * 0.012,
        (s) => -0.962 + 0.339 * i + (2.76 - i * 0.451) * s - 2.104 * s * s + i * 0.32 * s,
      )
  } else {
    for (let i = 0; i < 5; i++)
      ribbon(
        i % 2 ? d.signal : vermilion,
        i,
        0.209,
        (s) => -0.274 - i * 0.211 + 0.44 * Math.sin(7 * s + i * 0.473) + 1.262 * s,
      )
  }
}

// An exhibition case on the pedestrian side of the arcade. Its enamel
// panel is detailed at arm’s length and sits below the side canopy.
export function frieze(d: Drawing, z: number) {
  if (!events.has(d.id) || !d.fine) return
  const { t, box } = d
  const x = d.id === 2 ? -14.92 : -13.874
  const scale = d.id === 2 ? 0.218 : 0.207
  const y = 2.194
  const start = t.pos.length
  bill(d, 0)
  for (let i = start; i < t.pos.length; i += 3) {
    t.pos[i] = x + t.pos[i] * scale
    t.pos[i + 1] = y + (t.pos[i + 1] - 8.781) * scale
    t.pos[i + 2] = z + 0.427 + t.pos[i + 2] * scale
  }
  box(d.p.dark, x, y, z + 0.249, 5.002, 0.761, 0.62)
}
