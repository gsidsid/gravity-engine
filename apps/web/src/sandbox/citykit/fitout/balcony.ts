// Fittings for the occupied end of each existing private balcony. Coordinates
// start at its floor and run out from the party wall, even on the west wing.
import { metal } from '../../port/metalwork'
import { sub, type Coating, type Shell, type V } from '../../vessel/geometry'
import type { Finish } from './homestead'

type Porch = {
  m: Finish
  t: Shell
  at: (u: number, y: number, z: number) => V
  box: (paint: Coating, u: number, y: number, z: number, w: number, h: number, d: number) => void
  family: number
  l: number
  r: number
  b: number
  edge: number
  shield: number
  top: number
  use: number
  narrow: boolean
}
const charcoal = metal.carbon(0x323634)
const clay = metal.grit(0x9c583e)
const lime = metal.grit(0xae8b6b)
const slate = metal.satin(0x46534f)
const copper = metal.satin(0x735544)
const oilcloth = metal.grit(0x817350)
const fir = metal.grit(0x785039)
const shellac = metal.grit(0x634935)

// Ribbed formwork from the wall seat to the external drip. Each channel
// has two sloping arrises, open only where it meets the dark bottom arris.
export function soffit(p: Porch) {
  const {t, at, m, box, family, l, r, b, edge, narrow, use} = p
  if (family === 2) return
  const bottom = family === 1 ? -.367 : -.331
  const depth = edge - b
  const near = edge - .176
  const z = b + .034
  const pitch = (r - l) / (narrow ? 3 : 4)
  const end = narrow ? 2 : 3
  for (let i = 0; i < end; i++) {
    const x = l + (i + 1) * pitch
    const strip = (a: number, y: number, c: number, h: number, paint: Coating) =>
      t.face([at(x+a,bottom+y,z), at(x+a,bottom+y,near),
        at(x+c,bottom+h,near), at(x+c,bottom+h,z)], paint, [0,-1,0])
    strip(-.074, .015, -.026, -.032, m.return)
    strip(-.026, -.032, .038, -.031, charcoal)
    strip(.038, -.031, .073, .017, m.zinc)
  }
  box(m.return, 0, bottom + .004, near, r - l + .099, .069, .117)
  // A folded scupper projects past the underside, fed from a single
  // low corner. Group the outlet and flashing at the low end of each floor.
  const a = use === 1 || use === 4 ? l + .393 : r - .368
  box(m.zinc, a, bottom + .101, edge - .029, .341, .237, .565)
  box(charcoal, a, bottom + .113, edge + .252, .242, .131, .027)
  if (family !== 1 && use !== 2) {
    // Counterflashing shelters the return of the outer bearing.
    const u = l + .187
    box(m.roof, u, bottom - .034, b + depth * .437, .244, .104, depth * .924)
    t.beam(m.zinc, at(u, bottom-.648, b-.089), at(u, bottom-.062, b+depth*.592), .131, .122)
  }
}

// A pair of hinged shade arms stand on the floor, just inside the
// balustrade. The reel is above the back pivot and the hem sheds outward.
function canopy(p: Porch, dry: boolean) {
  const {m, t, at, box, r, edge, b, narrow, top} = p
  const w = narrow ? 1.666 : 2.753, u = r - .247 - w / 2
  const rise = Math.min(top - .315, dry ? 2.962 : 2.811)
  const heel = edge - Math.min(1.151, (edge - b) * .672), toe = edge + .058
  for (const s of [-1,1]) {
    const x = u + s * (w / 2 - .072)
    box(m.zinc, x, .104, heel, .189, .228, .211)
    box(dry ? copper : fir, x, rise / 2, heel, .095, rise + .044, .103)
    t.beam(m.roof, at(x,rise-.027,heel), at(x,rise-.388,toe), .081, .071)
    t.beam(m.zinc, at(x,rise-.916,heel), at(x,rise-.366,toe-.087), .066, .051)
  }
  t.beam(dry ? oilcloth : slate, at(u,rise+.031,heel), at(u,rise-.33,toe),
    .057, w+.051)
  box(m.roof, u, rise+.053, heel-.022, w+.133, .193, .18)
  box(dry ? clay : shellac, u, rise-.394, toe+.032, w+.079, .141, .077)
  box(charcoal, u, rise-.466, toe+.035, w+.088, .036, .095)
}

// Leaves are folded around a spine, with four real facets and a shared
// root inside the soil. Their muted undersides face the pedestrian.
const sage = [metal.grit(0x496755),metal.grit(0x718061),metal.grit(0x9a9b70)]
const leaves = [metal.grit(0x3e5534),metal.grit(0x677039),metal.grit(0x708547)]
const soil = metal.grit(0x45362b)
function rosette(p: Porch, x: number, z: number, scale: number, dry: boolean) {
  const {at,t,use} = p
  const m = dry ? sage : leaves
  for (let i = 0; i < (dry ? 11 : 14); i++) {
    const a = 2.39996 * i + scale + use
    const r = scale * (.427 - .0228 * i)
    const h = scale * (.221 + .038 * i + .057 * Math.sin(i * 3.61))
    const dx = Math.cos(a), dz = Math.sin(a), width = scale * (dry ? .079 : .096)
    const base = at(x, 1.216, z), tip = at(x+dx*r,1.234+h,z+dz*r*.71)
    const flank = (d: number) => at(x+dx*r*.401+d*dz*width,
      1.234+h*(dry ? .602 : .677), z+dz*r*.263-d*dx*width)
    const l = flank(-1), r0 = flank(1)
    t.face([base,r0,tip], m[0], sub(tip,l))
    t.face([base,l,tip], m[1], sub(tip,r0))
    t.face([tip,l,r0], i%3 ? m[1] : m[2], sub(tip,base))
    t.face([base,l,r0], m[0], sub(base,tip))
  }
}

function planter(p: Porch, dry: boolean) {
  const {m, box, r, edge, narrow, use} = p
  const half = narrow ? .652 : use === 0 ? .897 : 1.146
  const u = r - half - .391, z = edge - .431
  for (const s of [-1, 1]) {
    box(m.roof, u + s*half*.683, .838, edge-.339, .078, .531, .573)
    box(m.zinc, u + s*half*.683, .999, z, .094, .077, .513)
    box(dry ? m.field : fir, u + s*half, 1.164, z, .086, .317, .467)
  }
  box(soil, u, 1.122, z, 2*half-.019, .244, .425)
  box(dry ? clay : m.fill, u, 1.167, z+.217, 2*half-.023, .33, .062)
  box(dry ? lime : shellac, u, 1.146, z-.208, 2*half-.027, .312, .069)
  rosette(p, u-half*.334, z+.008, narrow ? .873 : 1.124, dry)
  if (!narrow) rosette(p, u+half*.49, z-.034, .725, dry)
}

// Staggered hollow courses close only one of the end bays. A cap
// projects beyond both jambs. The apertures remain open all the way through.
function breeze(p: Porch) {
  const {box, edge, r, narrow} = p
  const w = narrow ? 1.656 : 2.484, x = r - w / 2 - .202
  box(copper, x, .936, edge-.312, w+.14, .181, .491)
  box(clay, x, 1.356, edge-.267, w+.059, .097, .36)
  box(lime, x, 1.728, edge-.282, w+.115, .127, .441)
  for (let row = 0; row < 2; row++) {
    const n = (narrow ? 3 : 4) + row
    for (let j = 0; j < n; j++)
      box(row || j ? clay : lime, x+(j/(n-1)-.5)*(w-.161),
        row ? 1.531 : 1.164, edge-.253, .158, row ? .285 : .319, .298)
  }
}

export function sunnyEnd(p: Porch, dry: boolean) {
  const {use, box, m, edge, r, b, narrow} = p
  if (use === 1) canopy(p,dry)
  else if (use === 0 || (!dry && use === 3)) planter(p,dry)
  else if (use === 3) breeze(p)
  else if (use === 4) {
    // A retractable blind pulled part way down, latched to a pair of
    // slim sockets. The remainder of the rail stays open.
    const w = narrow ? 1.428 : 2.273, x = r - w / 2 - .236
    const fabric = dry ? oilcloth : fir
    for (const s of [-1,1]) {
      box(m.zinc, x+s*(w/2-.037), 1.207, edge-.326, .07, 2.465, .086)
      box(m.roof, x+s*(w/2-.037), .077, edge-.331, .152, .177, .164)
    }
    box(m.roof, x, 2.419, edge-.344, w+.11, .156, .244)
    box(fabric, x, 1.943, edge-.341, w-.044, .931, .042)
    box(m.return, x, 1.487, edge-.345, w+.022, .076, .112)
  } else if (dry && !narrow) {
    box(m.zinc, r-.167, .913, (edge+b)*.5, .131, .182, edge-b+.022)
  }
}

export function insulatedEnd(p: Porch) {
  const {box,m,l,shield,top,edge,use} = p
  const x = l + shield * .518, w = Math.min(shield-.154,1.783)
  const door = use === 0 || use === 2 || use === 4
  const h = door ? 1.949 : 1.537
  // The lower doors open toward the private deck. Service risers carry
  // only an inspection panel; family drying lockers have two narrow leaves.
  box(charcoal, x, h*.5+.256, edge-.018, w, h, .091)
  if (door) {
    const fill = use === 2 ? m.field : m.fill
    for (const s of [-1,1]) {
      box(fill, x+s*w*.236, h*.506+.259, edge+.029, w*.447, h-.081, .058)
      box(m.zinc, x+s*.068, 1.145, edge+.071, .028, .238, .081)
    }
  } else {
    box(m.field, x, .924, edge+.018, w-.076, 1.242, .082)
    box(m.zinc, x, 1.598, edge+.036, w-.115, .095, .157)
  }
  const cap = Math.min(top-.597,2.564)
  box(m.roof, x, cap, edge-.011, w+.029, .437, .151)
  if (use !== 1) for (let i=0;i<3;i++)
    box(m.zinc, x, cap-.126+i*.125, edge+.093, w-.097, .051, .127)
  else box(m.accent, x, cap, edge+.062, w-.151, .313, .149)
  box(m.zinc, l+shield-.046, top*.502, edge-.014, .081, top-.038, .143)
}
