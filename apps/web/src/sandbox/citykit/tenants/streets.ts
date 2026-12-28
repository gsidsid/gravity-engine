import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Coating, type V, X, Y, Z } from '../../vessel/geometry'
import { clients } from '../companies/spectrum'
import { house } from '../companies/houses'
import { adPane } from '../companies/aperture'
import { loading, platform } from './receiving'
import { serviceBay } from './repairs'
import { counter } from './counters'

// Drawing origin is the host wall, prior to the quarter turn of the whole
// installation. The two dimensions are clear image area, in metres.
// Campaign order is Alpine, Ice, Badlands. It stays fixed across detail.
type Side = 'rear' | 'front' | 'right'
type Mount = [
  side: Side, centre: V, width: number, height: number,
  alpine: number, ice: number, badlands: number,
]
const rear: V = [0, 0, -1], left: V = [-1, 0, 0]
const axes: Record<Side, [V, V]> = { rear: [left, rear], front: [X, Z], right: [rear, X] }
const shelters: Mount[][] = [
  [['rear', [1.59, 1.519, -0.979], 2.58, 1.42, 0, 11, 3]],
  [['rear', [-4.02, 1.39, -1.0165], 4.44, 1.99, 6, 7, 10]],
  [
    ['rear', [2.833, 1.367, -0.947], 3.14, 1.55, 2, 9, 1],
    ['front', [3.821, 1.379, -0.879], 1.135, 1.54, 10, 0, 5],
  ],
  [['rear', [-0.39, 1.437, -1.067], 4.74, 2.02, 7, 4, 8]],
]
const pavilions: Record<string, Mount[]> = {
  BROTH: [['rear', [0, 4.177, -1.369], 3.78, 0.817, 7, 6, 9]],
  BATHS: [
    ['right', [2.07, 1.82, -0.803], 1.38, 2.02, 11, 10, 3],
    ['rear', [0, 4.177, -2.004], 3.531, 0.817, 10, 11, 0],
  ],
  'STEAM PRESS': [
    ['right', [4.886, 1.952, 0.152], 1.81, 2.59, 3, 5, 4],
    ['rear', [0, 3.703, -1.579], 6.723, 0.693, 1, 4, 2],
  ],
}
const shops: Record<string, Mount> = {
  'shopfront-leaf-press': ['rear', [0.739, 1.47, -1.8905], 2.951, 1.631, 3, 10, 6],
  'shopfront-ember-flatbread': ['rear', [-0.739, 1.47, -1.7155], 2.524, 1.639, 9, 11, 0],
  'shopfront-grain-mill': ['rear', [-0.683, 1.47, -1.7755], 2.823, 1.742, 6, 7, 9],
  'shopfront-stitch-loft': ['rear', [0.711, 1.47, -1.9625], 2.628, 1.681, 11, 0, 5],
  'shopfront-survey-yard': ['rear', [0.749, 1.47, -2.1045], 2.964, 1.844, 8, 6, 8],
  'shopfront-shard-kiln': ['rear', [0.757, 1.47, -2.2105], 2.942, 1.765, 4, 1, 2],
}
const plate = metal.carbon(0x14191d), gasket = metal.elastic(0x202529)
const shroud = metal.satin(0x424a4d), bright = metal.satin(0x858e8e)
const lip = {
  alpine: metal.enamel(0x51605b),
  ice: metal.ceramic(0x88969e),
  badlands: metal.grit(0x755d4b),
}
const diode = metal.optic(0xdba363)
const pair = [-1, 1]

// Each ring is a closed machined section. The backing tray bridges the
// dispatch cabin wall (12 mm change of depth) and the tram windscreen's
// 37.5 mm proud crossbar. The image and its dark border are uninterrupted.
function display(
  g: Works, theme: PortTheme, lod: number, mount: Mount, bezel: number, counter = false,
) {
  const [side, c, width, height, alpine, ice, badlands] = mount
  const [u, n] = axes[side]
  const t = g.g, shop = bezel < 0.05, cold = theme === 'ice', dry = theme === 'badlands'
  const row = cold ? ice : dry ? badlands : alpine
  const client = clients[row]
  const clinical = client===0 || client===7
  const works = client===1 || client===4
  const stock = house(client)
  const casing=clinical ? metal.ceramic(parseInt(stock.far.slice(1),16)) :
    works ? metal.satin(dry?0x67533e:0x4a4c4a) : lip[theme]
  const filament = metal.optic(parseInt(stock.accent.slice(1),16))
  const w = width / 2, h = height / 2
  const engage = shop ? -0.014 : -0.019
  const glass = shop ? 0.055 : 0.08
  const land = glass + (shop ? 0.013 : 0.019)
  const edge = shop ? 0.009 : 0.013
  const at = (x: number, y: number, z: number): V =>
    [c[0] + x * u[0] + z * n[0], c[1] + y, c[2] + x * u[2] + z * n[2]]
  const contour = (margin: number, depth: number): V[] => {
    const a = w + margin, b = h + margin
    // Quiet ceramic edges, relieved lower service rail on the works
    // cabinet, a small paired tab above precision optical prints.
    // Each perimeter is a nested convex loop with the same clear bore.
    const bottom=margin*(clinical?.173:works?1.568:.342)
    const upper=margin*(clinical?.173:works?.247:1.166)
    return [
      at(-a + bottom, -b, depth), at(a - bottom, -b, depth),
      at(a, -b + bottom, depth), at(a, b - upper, depth),
      at(a - upper, b, depth), at(-a + upper, b, depth),
      at(-a, b - upper, depth), at(-a, -b + bottom, depth),
    ]
  }
  // Horizontal and vertical changes use the same setback for a 45°
  // break. Machined lands and the rubber return meet along shared edges.
  let ring = contour(bezel, engage)
  t.face(ring, shroud, [-n[0], 0, -n[2]])
  const run = (material: Coating, margin: number, depth: number, wall = 0) => {
    const next = contour(margin, depth)
    for (let i = 0; i < ring.length; i++) {
      const j = (i + 1) % ring.length
      const a = ring[i], b = ring[j]
      const x = b[1] - a[1], y = (a[0] - b[0]) * u[0] + (a[2] - b[2]) * u[2]
      const normal: V = wall ? [wall * x * u[0], wall * y, wall * x * u[2]] : n
      t.face([a, b, next[j], next[i]], material, normal)
    }
    ring = next
  }
  run(shroud, bezel, land - edge, 1)
  run(lod ? bright : lip[theme], bezel - edge, land)
  run(casing, edge * 1.83, land)
  if (lod) run(shroud, edge * 1.52, land - edge * 0.31)
  run(gasket, edge * 1.21, glass - 0.006)
  t.face(ring, plate, n)
  // Blackened glass edge, 6 mm deep. Keep the optical face separate so
  // both halves of the long banner share a continuous, unbroken edge.
  for (const s of pair) {
    const front = glass, back = glass - 0.006
    t.face([at(s*w,-h,back), at(s*w,-h,front), at(s*w,h,front), at(s*w,h,back)],
      gasket, [s*u[0],0,s*u[2]])
    t.face([at(-w,s*h,back), at(w,s*h,back), at(w,s*h,front), at(-w,s*h,front)],
      gasket, [0,s,0])
  }
  adPane(g, row, at(0, 0, glass), u, n, width, height, counter)
  if (!lod) return

  const box = (m: Coating, x: number, y: number, z: number, a: number, b: number, d: number) =>
    t.box(m, at(x, y, z), [a, b, d], 0, [u, Y, n])
  const line = bezel * 0.585
  const half = Math.min(w - 0.113, w * 0.831)
  if (dry) {
    // Recessed intake and a projecting dust deflector under the top lip.
    box(shroud, 0, h + line, land + 0.006, width - 0.19, 0.016, 0.019)
    box(bright, 0, h + line - 0.005, land + 0.014, width - 0.223, 0.005, 0.004)
  } else if (cold) {
    // Two heated edge rails and ceramic insulating blocks at each feed.
    box(bright, 0, h + line, land + 0.001, half * 2, 0.006, 0.006)
    for (const s of pair) {
      const end = s * half
      box(bright, s * (half + 0.065) / 2, -h - line, land + 0.001, half - 0.065, 0.006, 0.006)
      for (const q of pair) box(shroud, end, q * (h + line), land + 0.003, 0.04, 0.014, 0.012)
    }
  } else {
    // Short compression catches on a hinged, drained weather seal.
    for (const s of pair)
      box(shroud, s * (w + line), h * 0.47, land + 0.002, 0.014, 0.118, 0.011)
  }
  // The power end sits between the rain catches and within the metal
  // face. A replaceable tube on medical cabinets, protected segments
  // for cargo and the smaller two-channel strip for optical houses.
  const x=-w-line, rail=h*.283
  box(plate,x,0,land+.001,.014,rail*2,.004)
  if(clinical){
    t.pipe(filament,at(x,-rail+.015,land+.004),at(x,rail-.015,land+.004),.0028,lod>1?10:6)
    for(const end of pair)box(bright,x,end*(rail-.014),land+.0034,.009,.011,.0074)
  }else if(works){
    const step=rail*.4
    for(let j=-2;j<=2;j++)
      box(j===2?bright:filament,x,j*step,land+.003,.009,step*.77,.005)
  }else{
    for(const sign of pair){
      const lit=sign===1
      box(lit?filament:bright,x+sign*.0034,lit?0:-.035*rail,land+.003,
          .0032,rail*(lit?1.84:1.67),.004)
    }
  }
  box(gasket, 0, -h - line, land + 0.002, 0.126, 0.014, 0.007)
  box(diode, 0.038, -h - line, land + 0.006, 0.022, 0.006, 0.004)
  if (lod < 2) return

  for (const s of pair) {
    const q = s * (w + line)
    for (const d of pair) {
      const y = d * (h - 0.081)
      t.pipe(bright, at(q, y, land - 0.002), at(q, y, land + 0.005), 0.0074, 6)
      box(plate, q, y, land + 0.0053, 0.009, 0.002, 0.001)
    }
    if (!cold) for (let j = 0; j < (dry ? 6 : 3); j++)
      box(gasket, s * (w * 0.472 + j * 0.039), -h - line, land + 0.001, 0.021, 0.007, 0.004)
    if (cold) {
      // Feed braid on the outside of the laminated windscreen.
      box(gasket, q, 0, land + 0.001, 0.006, height - 0.314, 0.005)
      box(bright, q, -h + 0.174, land + 0.003, 0.014, 0.079, 0.007)
    }
  }
}

// The glass survey is independent of the task lighting, apertures and
// machinery. Collect it once per host, before any of the service fittings.
export function streetPosters(g: Works, theme: PortTheme, id: string, lod: number) {
  if (id.startsWith('shelter ')) {
    for (const mount of shelters[Number(id.slice(8))] ?? []) display(g, theme, lod, mount, 0.059)
  } else if (id.startsWith('pavilion ')) {
    // Rear carriers are over the actual collection windows. Reserve
    // the freestanding return wall for the commercial campaign.
    for (const mount of pavilions[id.slice(9)] ?? [])
      display(g, theme, lod, mount, 0.054, mount[0] === 'rear')
  } else if (shops[id]) display(g, theme, lod, shops[id], 0.044)
}

export function shelterSigns(g: Works, theme: PortTheme, type: number, lod: number) {
  streetPosters(g, theme, 'shelter ' + type, lod)
  platform(g, theme, type, lod)
}

export function pavilionSigns(g: Works, theme: PortTheme, name: string, lod: number) {
  streetPosters(g, theme, 'pavilion ' + name, lod)
  serviceBay(g, theme, name, lod)
  counter(g, theme, name, lod)
}

export function shopSign(g: Works, theme: PortTheme, id: string, close: boolean) {
  const lod = close ? 2 : 1
  streetPosters(g, theme, id, lod)
  loading(g, theme, id, lod)
}
