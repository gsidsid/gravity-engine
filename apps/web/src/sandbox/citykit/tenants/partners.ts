import type { Works } from '../../port/kit'
import type { PortTheme } from '../../berths/reserve'
import type { Piece } from '../../urban/fittings'
import { X, Z, type Coating } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { facade, type Plane, plate, rect } from '../transfer/folds'
import { corporateFace } from '../companies/face'

const steel = metal.satin(0x706c64)
const cut = metal.turned(0xa8a396)
const yellow = metal.enamel(0xbb8031)
const burnt = metal.grit(0x835333)
const dirt = metal.grit(0x46403a)
const black = metal.carbon(0x282824)
const seal = metal.elastic(0x171b1c)
const sides = [-1, 1]

function face(g: Works) {
  return { ...facade(g), slab: 0.00001 }
}

// Millimetre-scale brake folds, backing plates, and contact faces on
// measured stock. Nothing extends into the customer's access clearance.
function panel(f: Plane, x: number, y: number, back: number, z: number,
  w: number, h: number, paint: Coating, corner: number, lip = 0, web = black) {
  plate(f, rect(x - w / 2, x + w / 2, y - h / 2, y + h / 2, corner),
    back, z, paint, web, lip, steel, web)
}

function screw(f: Plane, x: number, y: number, z: number, r: number) {
  f.t.pipe(cut, [x, y, z - 0.002], [x, y, z + 0.43 * r], r, 9)
  f.t.pipe(black, [x, y, z + 0.27 * r], [x, y, z + 0.9 * r], r * 0.65, 6)
}

// Use the same master die as the office. The pressed return on a small
// equipment plate projects two millimetres, not a full-size light box.
function plateMark(f: Plane, x: number, y: number, z: number, w: number, h: number, close: boolean) {
  const t = f.t, start = t.pos.length
  corporateFace(f.g, 1, [0, 0, 0], X, Z, w * 20, h * 20, close ? 1 : 0)
  for (let i = start; i < t.pos.length; i += 3) {
    t.pos[i] = x + t.pos[i] / 20
    t.pos[i + 1] = y + t.pos[i + 1] / 20
    t.pos[i + 2] = z + t.pos[i + 2] / 20
  }
}

// This is the maker of the rigging, never the name of the independent
// shop. Each machine has a different seat on its existing service panel.
function plateOnly(f: Plane, x: number, y: number, wall: number, w: number,
  h: number, close: boolean, sink: number, dull: boolean) {
  const z = wall + 0.133 * h
  const tip = z + h * 0.097
  panel(f, x, y, wall - sink, z, w, h, dull ? burnt : yellow, 0.124 * h, 0.041 * h)
  panel(f, x, y, z - 0.021 * h, tip, w - h * 0.554, h * 0.844, black, 0.107 * h, 0.022 * h)
  plateMark(f, x, y, tip, w - h * 0.903, h * 0.675, close)
  if (!close) return
  for (const s of sides) {
    const u = x + s * (w * 0.5 - h * 0.144)
    for (const q of sides) screw(f, u, y + q * h * 0.226, z, h * 0.059)
  }
  for (const [offset, length] of [[-0.29, 0.17], [-0.167, 0.041], [0.274, 0.104]]) {
    const u = x + w * offset
    panel(f, u, y - h * 0.4635, z - 0.001, z + 0.0012, w * length, h * 0.029, dirt, 0)
  }
}

function lifting(f: Plane, theme: PortTheme, close: boolean) {
  if (theme === 'ice') {
    // Nameplate on the heated sheave case above its existing air slots.
    plateOnly(f, -1.238, 0.615, 1.6845, 0.874, 0.2, close, 0.023, false)
  } else if (theme === 'badlands') {
    // A dirt apron separates a recovered nameplate from the arch flashing.
    panel(f, 1.282, 3.171, 1.944, 2.018, 0.962, 0.233, dirt, 0.041, 0.014)
    plateOnly(f, 1.282, 3.171, 2.018, 0.907, 0.207, close, 0.018, true)
  } else {
    // Two clips pick up both chords of the truss beside the TACKLE sign.
    for (const s of sides) {
      const u = 1.661 + s * 0.328
      panel(f, u, 3.052, 1.812, 1.901, 0.118, 0.419, steel, 0.019, 0.008)
      if (close) for (const q of sides) screw(f, u, 3.052 + q * 0.165, 1.901, 0.022)
    }
    plateOnly(f, 1.661, 3.056, 1.901, 0.861, 0.241, close, 0.021, false)
  }
}

// A returnable die chest underneath the TOOL HIRE trestle. Keep both
// fork pockets open, the cassette latches below its existing 702mm rail,
// and the full conduit feed beyond the end of the trestle unobstructed.
function freight(f: Plane, theme: PortTheme, lod: number) {
  const x = -2.552, back = -0.134, z = 0.654
  const shell = theme === 'badlands' ? burnt : theme === 'ice' ? steel : dirt
  const detailed = lod > 0, close = lod > 1
  const b = detailed ? 0.027 : 0
  panel(f, x, 0.354, back, z, 1.366, 0.48, shell, 0.084, b)
  panel(f, x, 0.593, back - 0.021, z + 0.019, 1.393, 0.127, black, 0.041, b * 0.5)
  for (const q of [-1, 0, 1]) {
    const u = x + q * 0.529
    panel(f, u, 0.0745, back + 0.033, z - 0.011, 0.217, 0.149, seal, 0, b * 0.4)
  }
  if (!detailed) return
  if (theme === 'ice') {
    panel(f, x, 0.351, z - 0.016, z + 0.031, 0.718, 0.289, cut, 0.036, 0.008)
    for (let i = 0; i < 4; i++) {
      const q = x - 0.231 + i * 0.154
      panel(f, q, 0.351, z + 0.025, z + 0.059, 0.104, 0.233,
        i < 2 ? metal.ceramic(0xd1cdbc) : steel, 0.019)
    }
  } else if (theme === 'badlands') {
    for (let i = 0; i < 3; i++)
      panel(f, x, 0.251 + i * 0.092, z - 0.02, z + 0.051, 0.684, 0.047, black, 0.016)
  } else {
    panel(f, x, 0.347, z - 0.019, z + 0.045, 0.691, 0.246, black, 0.049, 0.011)
    panel(f, x, 0.365, z + 0.029, z + 0.061, 0.493, 0.143, seal, 0.027)
    panel(f, x, 0.386, z + 0.059, z + 0.1, 0.383, 0.049, steel, 0.017, 0.009)
  }
  for (const s of sides) {
    const u = x + 0.464 * s
    panel(f, u, 0.396, back - 0.026, z + 0.037, 0.116, 0.529, burnt, 0.029, 0.011)
    panel(f, u, 0.527, z + 0.024, z + 0.074, 0.151, 0.172, steel, 0.029, 0.011)
    panel(f, u, 0.511, z + 0.053, z + 0.088, 0.084, 0.099, yellow, 0.017, 0.006)
    if (!close) continue
    screw(f, u, 0.491, z + 0.088, 0.013)
    screw(f, u, 0.176, z + 0.037, 0.015)
    f.t.pipe(cut, [u - 0.07, 0.568, z + 0.068], [u + 0.07, 0.568, z + 0.068], 0.016, 10)
    for (let j = 0; j < 3; j++)
      panel(f, u, 0.242 + j * 0.026, z + 0.034, z + 0.042, 0.064, 0.009, black, 0)
  }
}

function cartridges(f: Plane, theme: PortTheme, lod: number) {
  const x = 3.394, back = -1.259, z = -1.119
  const deep = z + 0.271
  const hot = theme === 'badlands', cold = theme === 'ice', close = lod > 1
  // The two top shoes take the rail load directly into the existing
  // rear wall. A black outline persists under the eaves at first arrival.
  panel(f, x, 3.191, back, z, 1.116, 1.828, black, 0.089, lod ? 0.019 : 0)
  panel(f, x, 3.914, z - 0.025, deep, 1.071, 0.343, dirt, 0.064, lod ? 0.022 : 0)
  if (lod) plateOnly(f, x, 3.908, deep, 0.923, 0.235, close, 0.017, hot)
  else panel(f, x, 3.911, deep - 0.018, deep + 0.021, 0.852, 0.144, yellow, 0)
  for (const s of sides) {
    const u = x + s * 0.218
    const y = hot ? 2.877 + s * 0.093 : 2.969
    const d = cold ? deep - 0.089 : hot ? deep + 0.039 : deep - 0.173
    panel(f, u, y, z - 0.017, d, 0.401, hot ? 1.017 : 1.113, cold ? steel : hot ? burnt : dirt,
      0.066, lod ? 0.019 : 0)
    if (!lod) continue
    const rail = x + s * 0.498
    panel(f, rail, 3.057, z - 0.027, deep - 0.042, 0.078, 1.476, steel, 0.019)
    panel(f, rail, 3.592, deep - 0.048, deep + 0.023, 0.118, 0.169, yellow, 0.024, 0.011)
    if (close) {
      screw(f, rail, 3.592, deep + 0.023, 0.026)
      screw(f, rail, 2.427, deep - 0.042, 0.021)
    }
    if (hot) {
      // Coarse inlet pleats with a replaceable dust trap below.
      panel(f, u, y - 0.31, d - 0.023, d + 0.076, 0.328, 0.328, black, 0.047, 0.018)
      panel(f, u, y - 0.357, d + 0.071, d + 0.124, 0.206, 0.071, yellow, 0.013, 0.008)
      for (let i = 0; i < 5; i++) {
        const h = y - 0.037 + 0.102 * i
        panel(f, u, h, d - 0.014, d + 0.053, 0.323, 0.049, i % 2 ? dirt : steel, 0.013)
      }
      if (close) for (const q of sides) screw(f, u + q * 0.098, y - 0.239, d + 0.076, 0.02)
    } else if (cold) {
      // Frost-jacketed regulator bottles. Recessed valves are behind
      // narrow wire guards, the bleed key faces the working side.
      const a = d + 0.113
      f.t.pipe(cut, [u, y - 0.432, a], [u, y + 0.273, a], 0.151, close ? 24 : 12)
      f.t.pipe(steel, [u, y + 0.271, a], [u, y + 0.371, a], 0.149, close ? 24 : 12, 0.073)
      f.t.pipe(dirt, [u, y + 0.317, a], [u, y + 0.467, a], 0.067, 12)
      for (const k of [-0.339, 0.171]) {
        panel(f, u, y + k, d - 0.023, a + 0.015, 0.368, 0.079, seal, 0.023)
        f.t.pipe(black, [u, y + k - 0.032, a], [u, y + k + 0.032, a], 0.171, close ? 24 : 12)
      }
      f.t.pipe(yellow, [u, y + 0.418, a + 0.01], [u, y + 0.418, a + 0.126], 0.069, 10)
      if (close) {
        screw(f, u, y + 0.418, a + 0.126, 0.028)
        panel(f, u, y - 0.062, a + 0.098, a + 0.166, 0.178, 0.207, steel, 0.021)
        plateMark(f, u, y - 0.062, a + 0.166, 0.138, 0.138, false)
      }
    } else {
      // Service-ready puller spindle, boot, cheek and loose retaining
      // pin parked in a folded tray above the spray line.
      const a = d + 0.157
      const lower = y - 0.115 * s
      f.t.pipe(cut, [u, y - 0.507, a], [u, y + 0.528, a], 0.051, close ? 18 : 8)
      for (const k of [-0.367, 0.367]) {
        panel(f, u, y + k, d - 0.033, a + 0.083, 0.289, 0.124, steel, 0.024, 0.011)
        if (close) for (const q of sides) screw(f, u + q * 0.089, y + k, a + 0.083, 0.019)
      }
      panel(f, u, lower, d - 0.017, a + 0.112, 0.347, 0.256, yellow, 0.061, 0.017)
      f.t.pipe(black, [u, lower, a + 0.1], [u, lower, a + 0.164], 0.082, 8)
      if (close) {
        screw(f, u, lower, a + 0.164, 0.035)
        for (let i = 0; i < 5; i++) {
          const h = lower - s * (0.157 + i * 0.031)
          f.t.pipe(seal, [u, h, a], [u, h + 0.02, a], 0.071, 14)
        }
      }
    }
  }
}

// Fit two of the independent counter designs in each climate plus the
// municipal tool-hire pavilion. Leave catalog entries and shared source
// meshes untouched so roof kits and pre-assembled markets stay identical.
export function partners(theme: PortTheme, entries: Map<string, Piece>, repair: string) {
  function attach(id: string, body: (f: Plane, level: number) => void) {
    const piece = entries.get(id)
    if (!piece) return
    const { build, far } = piece
    piece.build = (g, near) => {
      build(g, near)
      body(face(g), near ? 2 : 1)
    }
    if (far && id === 'pavilion TOOL HIRE') piece.far = g => {
      far(g)
      body(face(g), 0)
    }
  }
  attach('pavilion TOOL HIRE', (f, level) => {
    cartridges(f, theme, level)
    freight(f, theme, level)
  })
  attach('shopfront-chain-house', (f, level) => lifting(f, theme, level === 2))
  attach(repair, (f, level) => {
    const close = level === 2
    if (theme === 'ice') plateOnly(f, 0.684, 0.254, 0.36, 0.463, 0.096, close, 0.012, false)
    else if (theme === 'badlands') plateOnly(f, -1.083, 0.505, 0.3605, 0.391, 0.118, close, 0.014, true)
    else plateOnly(f, 0.02, 0.572, -0.0065, 0.477, 0.159, close, 0.017, false)
  })
}
