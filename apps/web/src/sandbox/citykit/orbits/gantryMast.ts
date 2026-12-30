import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { stock } from '../../urban/terminal/profiles'
import { X, Y, Z } from '../../vessel/geometry'
import { isolator } from './isolator'

const resin = metal.elastic(0x1d2225)
const bronze = metal.turned(0xa58052)
const plate = metal.satin(0x727f83)
const washer = metal.turned(0x98a1a0)
const duct = metal.carbon(0x33393c)
const pair = [-1, 1] as const

/** Wrap the crash beam and return below the deck. The splice and
 * the key switch stay at a height accessible from the service ledge. */
function shoe(g: Works, theme: PortTheme, lod: number) {
  const b = g.g, p = stock[theme]
  b.box(p.frame, [0, .211, .011], [.934, 2.572, .817], lod ? .046 : 0)
  if (!lod) return
  b.box(duct, [0, 2.116, -.226], [.79, 1.432, .351], .053)
  b.box(theme === 'badlands' ? bronze : p.flank, [0, 2.156, -.396], [.613, .781, .095])
  b.box(resin, [0, 1.432, .008], [1.003, .185, .893])
  b.box(plate, [0, 1.536, .019], [.987, .083, .861])
  for (const s of pair) {
    b.box(p.dark, [s*.43, .109, -.218], [.123, 2.394, .423])
    b.box(theme === 'ice' ? p.trim : plate, [s*.476, 1.189, .048], [.054, .152, .609])
  }
  if (lod !== 2) return
  for (const x of [-.321, .321]) for (const y of [-.663, .638, 1.617])
    b.pipe(plate, [x, y, -.446], [x, y, -.354], .059, 6)
  for (let i = 0; i < 6; i++) b.box(p.rib, [0, 1.883 + i*.103, -.44], [.462, .042, .046])
  for (const s of pair) for (const v of pair) {
    const x = s*.409, z = .04 + v*.291
    b.pipe(resin, [x, 1.565, z], [x, 1.592, z], .059, 12)
    b.pipe(washer, [x, 1.585, z], [x, 1.641, z], .043, 6)
  }
}

// Range. Open back-to-back channels with an inspection gap. A pair
// of transverse rails run along the yoke. Water drains between them.
function saddle(g: Works, lod: number) {
  const b = g.g, p = stock.alpine
  for (const s of pair) {
    const x = s*.204
    b.box(p.frame, [x, 6.65, -.018], [.143, 10.794, .436])
    if (lod) {
      for (const z of [-.228, .193]) b.box(p.flank, [x, 6.562, z], [.234, 10.012, .063])
      b.box(duct, [s*.329, 7.185, -.022], [.067, .573, .447])
      b.box(p.trim, [s*.347, 7.208, -.012], [.061, .327, .338])
    }
  }
  b.box(p.frame, [0, 11.862, .754], [.822, .583, 1.823], lod ? .041 : 0)
  for (const z of [.518, 1.531]) {
    b.box(p.flank, [0, 11.788, z], [4.507, .59, lod ? .104 : .285])
    if (lod) for (const s of pair)
      b.box(s < 0 ? p.frame : plate, [0, 11.788 + s*.307, z], [4.542, .071, .382])
  }
  for (const x of [-1.539, 0, 1.539]) {
    b.box(p.frame, [x, 12.192, 1.324], [.28, .303, 1.712], lod ? .026 : 0)
    if (!lod) continue
    b.box(p.trim, [x, 11.725, 1.079], [.173, .231, 1.179])
    b.box(resin, [x, 11.403, 1.427], [.258, .137, .463])
    if (lod !== 2) continue
    b.box(plate, [x, 11.345, 1.427], [.199, .081, .375], .022)
    for (const u of pair) for (const v of pair)
      b.pipe(washer, [x+u*.054, 11.271, 1.429+v*.119], [x+u*.054, 11.348, 1.429+v*.119], .027, 6)
  }
  if (!lod) return
  for (const s of pair) {
    b.beam(p.frame, [s*.289, 11.304, .335], [s*1.406, 11.846, .538], .139, .125)
    b.box(p.flank, [s*.271, 11.355, .218], [.232, .242, .417])
    b.box(plate, [s*2.189, 11.781, .997], [.134, .594, 1.113])
    if (lod !== 2) continue
    b.pipe(duct, [s*.301, 11.612, .405], [s*2.075, 11.612, .405], .033, 10)
    for (const a of [.736, 1.949])
      b.box(plate, [s*a, 11.618, .414], [.076, .193, .162], .012)
    for (const dy of [-.166, .147])
      b.pipe(washer, [s*.366, 7.185+dy, -.097], [s*.395, 7.185+dy, -.097], .041, 6)
  }
}

// Frost. The outdoor electrical bus sits entirely in a jacket. Its
// reduced neck enters a weather hood over the back of the optics.
// Drainage is outboard, well away from the heated hatch on the face.
function shroud(g: Works, lod: number) {
  const b = g.g, p = stock.ice
  b.loft(p.shell, [[1.184, .394, .355, .068], [2.533, .398, .36, .053],
    [3.193, .313, .274, .048], [10.826, .308, .262, .041],
    [11.467, .442, .308, .046], [12.158, .444, .303, .046]], [0, 0, -.043], [Y, X, Z])
  b.box(p.dark, [0, 11.94, .827], [.917, .558, 2.124])
  for (const s of pair) {
    b.box(p.rib, [s*1.077, 11.965, 1.206], [2.096, .684, 1.226], lod ? .079 : 0)
    if (!lod) continue
    b.box(p.frame, [s*1.109, 11.631, 1.277], [2.207, .154, 1.192])
    b.box(resin, [s*1.109, 11.846, .603], [1.581, .276, .096])
    b.box(p.shell, [s*1.109, 11.872, .542], [1.416, .197, .106])
    b.box(p.flank, [s*2.103, 11.909, 1.199], [.206, .725, 1.173], .045)
    b.box(p.trim, [s*2.114, 11.686, .599], [.144, .219, .089])
    b.box(p.frame, [s*.299, 6.984, -.067], [.082, 8.736, .16])
    for (const y of [4.418, 8.419]) {
      b.box(resin, [s*.351, y-.037, -.049], [.048, .173, .442])
    }
    if (lod !== 2) continue
    for (let j = 0; j < 5; j++)
      b.box(plate, [s*(.591+j*.249), 11.547, 1.154], [.081, .097, .756], .021)
    for (const x of [.493, 1.734]) for (const u of pair)
      b.pipe(washer, [s*x, 11.883+u*.049, .459], [s*x, 11.883+u*.049, .524], .025, 6)
    b.pipe(plate, [s*2.015, 11.498, .915], [s*2.015, 11.875, .915], .094, 12)
    b.pipe(duct, [s*2.015, 11.416, .915], [s*2.015, 11.536, .915], .058, 12)
  }
  for (const y of [4.418, 8.419]) b.box(plate, [0, y, -.047], [.711, .17, .666])
  b.box(p.shell, [0, 12.328, 1.132], [4.335, .241, 1.587], lod ? .051 : 0)
  if (lod) b.box(p.dark, [0, 11.614, 1.133], [.349, .327, 1.627], .048)
}

// Copper. A replaceable dust screen runs between two headstocks.
// Bronze-bushed stays leave the entire core open, so salt and grit
// blow straight through the frame.
function trestle(g: Works, lod: number) {
  const b = g.g, p = stock.badlands
  for (const s of pair) {
    const x = s*.277
    b.pipe(p.flank, [x, 1.298, -.007], [x, 11.929, -.007], .157, lod === 2 ? 16 : lod ? 10 : 6, .127)
    if (lod) for (const y of [3.364, 5.652, 7.919, 10.409, 11.491])
      b.pipe(y === 11.491 ? bronze : p.frame, [x, y-.099, -.007], [x, y+.19, -.007], .181, lod === 2 ? 12 : 7)
    b.box(p.frame, [x, 11.762, .907], [.209, .446, 2.066])
    b.box(p.rib, [s*1.184, 11.458, 1.569], [2.168, .214, .545])
    b.box(p.frame, [s*1.095, 12.132, 1.443], [2.18, .197, .992])
    if (!lod) continue
    b.box(duct, [s*2.145, 11.814, 1.366], [.177, .83, .696])
    b.box(p.trim, [s*2.146, 11.697, 1.012], [.117, .438, .067])
    b.box(p.frame, [s*.876, 11.776, 1.438], [.148, .639, .595])
    b.beam(plate, [x, 11.657, .315], [s*2.151, 11.739, 1.218], .202, .132)
    b.box(p.rib, [s*1.461, 11.829, 1.057], [1.224, .362, .132])
    if (lod !== 2) continue
    for (let j = 0; j < 4; j++)
      b.box(plate, [s*1.502, 11.672+j*.091, .959], [.72, .052, .085])
    b.pipe(duct, [x, 11.417, .256], [x, 11.417, 1.483], .061, 10)
    b.pipe(bronze, [x, 11.417, .271], [x, 11.417, .449], .091, 10)
    b.box(p.frame, [x, 11.536, .359], [.207, .266, .205])
    for (const k of [3.372, 5.668, 7.945, 10.438])
      b.pipe(washer, [s*.415, k, -.026], [s*.488, k, -.026], .051, 6)
  }
  b.box(p.flank, [0, 12.117, 1.649], [4.408, .352, .668], lod ? .023 : 0)
  if (!lod) return
  for (const y of [3.491, 5.747, 8.062, 10.493])
    b.box(p.frame, [0, y, .045], [.662, .14, .485])
  if (lod === 2)
    b.pipe(duct, [-2.103, 11.92, 1.694], [2.103, 11.92, 1.694], .064, 12)
}

/** The mounting seat, the electrical isolator and all three downward
 * sources share a common datum even when their meshes switch separately.
 * +Z points towards the moving traffic. Keep the return inside the two
 * surveyed collision volumes in survey.ts. */
export function shoulder(g: Works, theme: PortTheme, lod: number) {
  shoe(g, theme, lod)
  if (theme === 'ice') shroud(g, lod)
  else if (theme === 'badlands') trestle(g, lod)
  else saddle(g, lod)
  if (lod) isolator(g, theme, lod)
}
