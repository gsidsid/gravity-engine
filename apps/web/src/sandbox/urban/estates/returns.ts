import type { PortTheme } from '../../berths/reserve'
import { tile, type Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { legend, label } from '../../port/legends'
import { type Coating, type V, Y, X, Z } from '../../vessel/geometry'
import { stock } from '../terminal/profiles'
import type { Business } from './tenants'

export const sides = [-1, 1]
export const down: V = [0, -1, 0],
  left: V = [-1, 0, 0]
export const seal = metal.elastic(0x131e22)
export const pewter = metal.satin(0x8c9794)
export const latch = metal.turned(0xc4c8c0)
export const ivory = metal.ceramic(0xdedbc7)
export const brass = metal.turned(0xad7648)
export const wood = metal.grit(0xb48155)
export const bark = metal.grit(0x74472c)
export const warm = metal.optic(0xffc280)
export const pale = metal.optic(0xe8f0df)
export const mist = metal.optic(0x9cdedb)
export const green = metal.enamel(0x315a55)
export const oxide = metal.enamel(0xb24731)
export const saffron = metal.amber(0xe49c42)
export const indigo = metal.enamel(0x2c5063)
export const pane = (a: number, c: number, y: number, k: number, z: number): V[] => [
  [a, k, z],
  [c, k, z],
  [c, y, z],
  [a, y, z],
]
export const level = (a: number, c: number, y: number, z: number, v: number): V[] => [
  [a, y, z],
  [c, y, z],
  [c, y, v],
  [a, y, v],
]
export function district(g: Works, theme: PortTheme, lod: number, h: number, side: number) {
  const p = stock[theme],
    t = g.g
  const dry = theme === 'badlands',
    ice = theme === 'ice'
  const stone = metal.grit(ice ? 0xb0bcc4 : dry ? 0xb48e67 : 0xb0b4a9)
  const deep = metal.carbon(ice ? 0x394552 : dry ? 0x47353a : 0x304045)
  const floor = metal.grit(ice ? 0x66737e : dry ? 0x795b4e : 0x626860)
  const cladding = ice ? p.shell : dry ? p.rib : p.flank
  const liner = ice ? indigo : dry ? oxide : green
  const box = (
    m: Coating,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    r = 0,
  ) => t.box(m, [x, y, z], [w, h, d], r)
  const flat = (m: Coating, x: number, y: number, z: number, w: number, h: number) =>
    t.face(pane(x - w * 0.5, x + w * 0.5, y - h * 0.5, y + h * 0.5, z), m, Z)
  const lens = (m: Coating, x: number, y: number, z: number, w: number, h: number) => {
    g.sheet(
      m === mist ? tile.ice : tile.light,
      m[0],
      pane(x - w * 0.5, x + w * 0.5, y - h * 0.5, y + h * 0.5, z),
      Z,
    )
    g.lamp([x, y, z + 0.052], m[0], Math.min(2.6, 1.133 + w * 0.26), -1)
  }
  return {
    g,
    t,
    p,
    h,
    theme,
    side,
    fine: lod === 2,
    dry,
    ice,
    stone,
    deep,
    floor,
    liner,
    cladding,
    box,
    flat,
    lens,
  }
}
export type District = ReturnType<typeof district>

export function room(
  d: District,
  a: number,
  c: number,
  role: Business,
  words: string,
  s: number,
  host = '',
) {
  const { ice, dry, p, liner, h } = d
  const hot = role === 'dock' || role === 'plant'
  const service = role === 'plant'
  const publicHall = role === 'gallery' || role === 'hall'
  const stair = role === 'steps'
  const garden = role === 'garden'
  const market = role === 'market'
  const tall = h > 6.7
  const cap = tall
    ? hot
      ? 6.285
      : publicHall
        ? 5.832
        : 5.212
    : stair
      ? 4.974
      : market
        ? 4.372
        : 4.616
  const recess = stair
    ? 4.681
    : market
      ? dry
        ? 4.016
        : 3.154
      : hot
        ? 2.467
        : garden
          ? 3.423
          : publicHall
            ? 3.787
            : 3.167
  const bevel = hot ? 0.282 : garden ? 0.655 : stair ? 0.384 : 0.531
  const z = -recess,
    l = a + bevel,
    r = c - bevel
  const w = r - l,
    x = (l + r) * 0.5
  const ink = service
    ? mist
    : hot
      ? warm
      : market
        ? ivory
        : garden
          ? mist
          : ice
            ? warm
            : dry
              ? pale
              : mist
  const stockBand = service
    ? ice
      ? indigo
      : green
    : hot
      ? dry
        ? saffron
        : oxide
      : garden
        ? green
        : market
          ? ice
            ? oxide
            : dry
              ? indigo
              : oxide
          : stair
            ? p.trim
            : liner
  // Public entrances on a given block can have separate proprietors.
  const key =
    (Math.round(w * 5) + words.length + (words.charCodeAt(0) || 11) + (d.side > 0 ? 1 : 0)) % 5
  const band =
    words === 'ASSEMBLY'
      ? brass
      : words === 'UPPER BASIN'
        ? green
        : market
          ? [stockBand, green, oxide, bark, indigo][key]
          : publicHall
            ? [indigo, green, bark, stockBand, p.frame][key]
            : stockBand
  const sill = 0.044
  // Anchor workshops receive deliveries along the cross street. The
  // secondary goods doors remain shut while the main slot is in use.
  const opening = role === 'dock' && words && w > 7.5 ? Math.min(9.831, w - 2.124) : 0
  return {
    d,
    a,
    c,
    l,
    r,
    z,
    h,
    cap,
    role,
    words,
    host,
    s,
    w,
    x,
    sill,
    opening,
    hot,
    service,
    publicHall,
    stair,
    garden,
    market,
    ink,
    band,
  }
}
export type Room = ReturnType<typeof room>

// Fit a shielded directory to the return facing the approach. Measure in
// the plane of the splayed wall so neither end disappears into the stone.
function directory(u: Room, s: number, end: number, inner: number) {
  const { d, z, hot, stair, ink } = u
  const { g, t, p } = d
  const dx = inner - end,
    w = Math.hypot(z, dx)
  const normal: V = [(s * z) / w, 0, Math.abs(dx) / w]
  const along: V = [normal[2], 0, -normal[0]]
  const h = hot ? 1.922 : u.market ? 1.591 : u.garden ? 2.146 : 2.417
  const a = (x: number, y: number, k: number): V => [
    end + dx * 0.426 + normal[0] * k + along[0] * x,
    y,
    z * 0.426 + normal[2] * k + along[2] * x,
  ]
  const panel = (x: number, y: number, k: number, w: number, h: number) => [
    a(x - w * 0.5, y + h * 0.5, k),
    a(x + w * 0.5, y + h * 0.5, k),
    a(x + w * 0.5, y - h * 0.5, k),
    a(x - w * 0.5, y - h * 0.5, k),
  ]
  const width = Math.min(u.garden ? 0.788 : u.role === 'hall' ? 1.173 : 1.737, w * 0.482)
  t.box(p.frame, a(0, 1.531, 0.055), [width, h, 0.138], 0, [along, Y, normal])
  if (u.market) {
    // A chalk menu with a brass header and a separate column of prices.
    t.face(panel(0, 1.548, 0.131, width - 0.13, h - 0.171), seal, normal)
    t.face(panel(0, 2.15, 0.139, width - 0.32, 0.131), brass, normal)
    for (let j = 0; j < 6; j++) {
      const y = 1.963 - j * 0.174
      const w = width * [0.41, 0.313, 0.47][j % 3]
      t.face(panel(0.15 - width * 0.5 + w * 0.5, y, 0.14, w, 0.046), j === 0 ? warm : ivory, normal)
      t.face(panel(width * 0.334, y, 0.14, width * 0.129, 0.048), ivory, normal)
    }
    return
  }
  if (u.garden || u.role === 'gallery') {
    // The two halves of the mark describe a growing leaf or a swept wing.
    const garden = u.garden
    t.face(panel(0, 1.536, 0.131, width - 0.103, h - 0.172), garden ? green : indigo, normal)
    for (const sign of sides) {
      const tip = sign * (width * 0.5 - 0.108)
      const root = sign * 0.027
      for (let i = 0; i < (garden ? 3 : 1); i++) {
        const y = garden ? 0.812 + 0.441 * i : 1.243
        const k = garden ? 0.287 : 0.737
        t.face(
          [
            a(root, y, 0.139),
            a(tip, y + k, 0.139),
            a(0.73 * tip, y + 1.31 * k, 0.139),
            a(root, y + k * 0.71, 0.139),
          ],
          sign === s ? ink : ivory,
          normal,
        )
      }
    }
    if (!garden) t.face(panel(0, 0.811, 0.138, width - 0.4, 0.086), pewter, normal)
    return
  }
  const n = hot ? tile.vent : stair ? tile.ribbon : tile.transit
  g.sheet(n, 0xcbdfdd, panel(0, 1.574, 0.131, width - 0.196, h - 0.787), normal)
  t.face(panel(0, 1.683 - h * 0.5, 0.132, width - 0.137, 0.129), u.band, normal)
  t.face(panel(0, 1.41 + h * 0.5, 0.133, width - 0.271, 0.071), ink, normal)
  const plate = stair ? label.stairs : hot ? label.warning : label.transit
  legend(
    t,
    plate,
    a(0, 1.21 + h * 0.5, 0.136),
    width - 0.29,
    (width - 0.29) * 0.211,
    0.193,
    along,
    Y,
  )
}

// Each sill, splayed reveal and ceiling meets the back wall.
export function reveal(u: Room) {
  const { d, a, c, l, r, z, h, cap, sill, x, hot, band, role, publicHall, market } = u
  const { t, g, p, cladding, deep, stone, box, lens, fine, ice, floor } = d
  const sheet = hot
    ? role === 'plant'
      ? tile.vent
      : tile.shutter
    : market
      ? tile.transit
      : tile.glazing
  if (u.opening) {
    const a = x - u.opening / 2,
      c = x + u.opening / 2
    g.sheet(tile.rib, 0xb7b4a7, pane(l, a, sill, cap, z), Z)
    g.sheet(tile.rib, 0xb7b4a7, pane(c, r, sill, cap, z), Z)
    t.face(pane(a, c, cap - 1.186, cap, z), p.frame, Z)
  } else g.sheet(sheet, hot ? 0xb7b4a7 : 0xf0ede5, pane(l, r, sill, cap, z), Z)
  const sa = a + ((l - a) * 0.28) / -z,
    sc = c + ((r - c) * 0.28) / -z
  t.face(
    [
      [a, sill, 0],
      [c, sill, 0],
      [sc, sill, -0.28],
      [sa, sill, -0.28],
    ],
    p.rib,
    Y,
  )
  t.face(
    [
      [sa, sill, -0.28],
      [sc, sill, -0.28],
      [r, sill, z],
      [l, sill, z],
    ],
    floor,
    Y,
  )
  t.face(pane(a, c, 0, sill, 0), deep, Z)
  t.face(
    [
      [a, cap, 0],
      [c, cap, 0],
      [r, cap, z],
      [l, cap, z],
    ],
    hot ? p.frame : deep,
    down,
  )
  for (const s of sides) {
    const end = s > 0 ? c : a,
      inner = s > 0 ? r : l
    const out = s > 0 ? left : X
    t.face(
      [
        [end, cap, 0],
        [inner, cap, z],
        [inner, sill, z],
        [end, sill, 0],
      ],
      hot ? p.flank : stone,
      out,
    )
    if (fine && s !== d.side) directory(u, s, end, inner)
  }
  if (fine && u.words) {
    const q = u.x + (u.hot ? 0 : u.s * 0.134 * u.w)
    d.lens(u.ink === ivory ? warm : u.ink, q, 0.022, 0.007, Math.min(u.w * 0.476, 5.322), 0.032)
  }
  const glass = h - cap > 1.776
  const head = glass ? cap + 0.391 : h
  t.face(pane(a, c, cap, head, 0), hot ? p.rib : cladding, Z)
  if (glass && !fine) {
    g.sheet(
      hot ? tile.vent : publicHall ? tile.windows : tile.ribbon,
      0xffedce,
      pane(a, c, head, h, 0),
      Z,
    )
  } else if (glass) {
    const crown = h - 0.369
    const depth = ice ? -0.181 : -0.668
    t.face(level(a, c, head, depth, 0), p.frame, Y)
    t.face(level(a, c, crown, depth, 0), deep, down)
    t.face(pane(a, c, crown, h, 0), stone, Z)
    g.sheet(
      hot ? tile.vent : publicHall ? tile.windows : tile.ribbon,
      0xffedce,
      pane(a, c, head, crown, depth),
      Z,
    )
    for (const m of [a, c])
      t.face(
        [
          [m, head, 0],
          [m, crown, 0],
          [m, crown, depth],
          [m, head, depth],
        ],
        deep,
        m === a ? X : left,
      )
    {
      const n = Math.max(2, Math.ceil((c - a) / (hot ? 3.64 : 2.654)))
      for (let j = 1; j < n; j++) {
        const q = a + ((c - a) * j) / n
        if (j % 2 === 0)
          box(p.frame, q, (head + crown) * 0.5, depth * 0.503, 0.187, crown - head, -depth + 0.034)
        else d.flat(p.frame, q, (head + crown) * 0.5, depth + 0.008, 0.172, crown - head)
      }
      if (hot)
        for (let k = 1; k < 6; k++)
          box(
            p.flank,
            x,
            head + ((crown - head) * k) / 6,
            depth * 0.61,
            c - a - 0.311,
            0.137,
            -depth * 0.877,
          )
      else box(p.rib, x, head + 0.481, depth * 0.68, c - a - 0.177, 0.187, -depth * 0.917)
    }
  }
  if (!fine) return
  const length = c - a
  box(p.frame, x, cap - 0.109, z * 0.534, length - 1.312, 0.278, 0.377)
  box(band, x, cap - 0.247, z * 0.534, length - 1.855, 0.109, 0.311)
  t.face(
    level(a + 0.997, c - 0.997, cap - 0.308, z * 0.534 - 0.072, z * 0.534 + 0.072),
    ice ? warm : pale,
    down,
  )
  lens(ice ? warm : pale, x, cap - 0.245, z * 0.534 + 0.163, length - 2.186, 0.064)
  for (const s of sides) {
    const q = s < 0 ? a : c
    t.beam(
      p.dark,
      [q - 0.184 * s, cap + 0.083, -0.082],
      [q - 0.184 * s, cap - 0.231, z + 0.121],
      0.266,
      0.367,
    )
    if (s === u.s)
      t.beam(
        cladding,
        [q - s * 0.288, cap - 0.042, z + 0.636],
        [q - s * 0.288, cap - 0.643, -0.206],
        0.136,
        0.153,
      )
  }
}

export function jamb(d: District, a: number, c: number, corner: boolean) {
  const { t, h, stone, deep, liner, cladding, p, box, fine } = d
  const w = c - a,
    x = (c + a) * 0.5
  t.face(pane(a, c, 0, h, 0), corner ? stone : deep, Z)
  const b = w * (corner ? 0.283 : 0.362)
  const q = h * 0.673
  if (!fine) {
    t.face(
      [
        [x - b, 0, 0.008],
        [x + b, 0, 0.008],
        [x + 0.681 * b, q, 0.008],
        [x - 0.681 * b, q, 0.008],
      ],
      cladding,
      Z,
    )
    return
  }
  t.face(
    [
      [x - b, 0, 0.105],
      [x + b, 0, 0.105],
      [x + 0.681 * b, q, 0.042],
      [x - 0.681 * b, q, 0.042],
    ],
    cladding,
    Z,
  )
  t.face(
    [
      [x - 0.681 * b, q, 0.042],
      [x + 0.681 * b, q, 0.042],
      [c, h, 0],
      [a, h, 0],
    ],
    p.flank,
    Z,
  )
  for (const s of sides) {
    t.face(
      [
        [x + s * b, 0, 0.105],
        [x + s * 0.681 * b, q, 0.042],
        [x + s * 0.681 * b, q, 0],
        [x + s * b, 0, 0],
      ],
      deep,
      [s, 0, 0],
    )
    t.face(
      [
        [x + s * 0.681 * b, q, 0.042],
        [s < 0 ? a : c, h, 0],
        [x + s * 0.681 * b, q, 0],
      ],
      deep,
      [s, 0, 0],
    )
  }
  box(deep, x, 0.29, 0.048, w * 0.832, 0.566, 0.214)
  if (corner) d.lens(d.ice ? warm : mist, x, 0.343, 0.163, w * 0.491, 0.073)
  box(p.rib, x, 0.559, 0.151, w * 0.849, 0.179, 0.117)
  box(liner, x, 1.681, 0.099, w * 0.377, 1.683, 0.129)
  d.flat(p.dark, x, 1.931, 0.171, w * 0.302, 0.881)
  d.flat(corner ? warm : mist, x, 2.114, 0.18, w * 0.162, 0.287)
}
