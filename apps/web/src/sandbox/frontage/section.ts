import { formedTube, metal } from '../port/metalwork'
import { type Works, tile, coat } from '../port/kit'
import { type V, Z, Y } from '../vessel/geometry'
import { stock, finish, clad, plate, sides } from './stock'
import { coveUV } from './guides'
import { threshold, mooring } from './fixtures'

export const bed = { width: 16, depth: 6.3, gutter: 4.9, lamp: 2.29, tie: 3.81, lip: 0.92 }

/** The membrane stops at the actual change of section. Local d is distance
 * inward from the outside survey plane, y=0 is the landing surface. */
export type Section = [number, number]
function fold(
  g: Works,
  color: number,
  a: Section,
  b: Section,
  left: number,
  right: number,
  out: V = Z,
) {
  g.g.face(
    [
      [left, a[1], -a[0]],
      [right, a[1], -a[0]],
      [right, b[1], -b[0]],
      [left, b[1], -b[0]],
    ],
    coat(color),
    out,
  )
}
function fill(g: Works, color: number, x1: number, x2: number, d1: number, d2: number) {
  plate(g, color, 0, (x1 + x2) / 2, -(d1 + d2) / 2, (x2 - x1) / 2, (d2 - d1) / 2)
}
function insert(g: Works, x: number, d: number, draw: () => void) {
  const start = g.g.pos.length
  draw()
  for (let i = start; i < g.g.pos.length; i += 3) {
    g.g.pos[i] += x
    g.g.pos[i + 2] -= d
  }
}

// The removable linear drain has a trough below grade, canted side lips,
// load-transfer webs and a snap-in basket of slanted grating.
function drain(g: Works, l: number, r: number, fine: boolean) {
  const d = bed.gutter
  const a = d - 0.32,
    b = d + 0.32
  clad(g, finish.extrusion, () => {
    for (const s of sides) {
      const k = d + 0.32 * s
      fold(g, stock.satin, [k, 0], [k - 0.071 * s, -0.007], l, r, Y)
      fold(g, stock.alloy, [k - 0.071 * s, -0.007], [k - 0.104 * s, -0.043], l, r, Y)
      fold(g, stock.ebonite, [k - 0.104 * s, -0.043], [k - 0.104 * s, -0.118], l, r, [0, 0, s])
    }
    fold(g, stock.gap, [a + 0.104, -0.118], [b - 0.104, -0.118], l, r, Y)
  })
  grate(g, l, r, d, fine)
}

export function grate(g: Works, l: number, r: number, d: number, fine: boolean) {
  if (!fine) {
    g.roof(tile.grating, (l + r) * 0.5, -0.014, -d, r - l, 0.408, stock.satin)
    return
  }
  const bays = Math.round((r - l) / 4),
    step = (r - l) / bays
  clad(g, finish.drainage, () => {
    for (let j = 0; j < bays; j++) {
      const offset = l + j * step
      const width = step * 0.5
      for (const s of sides) {
        const z = -d + s * 0.189
        g.box(stock.satin, [offset + width, -0.032, z], [step - 0.012, 0.037, 0.03])
        g.box(stock.alloy, [offset + width, -0.053, z - s * 0.103], [step - 0.012, 0.056, 0.025])
      }
      const n = Math.round(step / 0.083)
      for (let i = 1; i < n; i++) {
        const x = offset + (i * step) / n
        g.g.beam(
          coat(stock.satin),
          [x - 0.029, -0.0355, -d - 0.184],
          [x + 0.029, -0.0355, -d + 0.184],
          0.045,
          0.021,
        )
      }
      g.box(stock.alloy, [offset + 0.018, -0.026, -d], [0.036, 0.044, 0.42])
      g.box(stock.satin, [offset + step - 0.02, -0.026, -d], [0.037, 0.045, 0.42])
    }
  })
}

// Cold-bent perimeter flashing. Light channels sit behind the leading edge.
// A hit at the extremity meets the thicker sacrificial rub strip.
export function folds(step: (m: number, q: Section, n?: V) => void) {
  step(stock.deep, [1.32, -1.86], [0, -1, 0])
  step(stock.alloy, [0.73, -1.65])
  step(stock.alloy, [0.47, -1.41])
  step(stock.ebonite, [0.47, -1.2])
  step(stock.deep, [0.286, -1.2], [0, -1, 0])
  step(stock.ebonite, [0.286, -0.93])
  step(stock.shell, [0.088, -0.861], [0, -1, 0])
  step(stock.satin, [0.062, -0.835])
  step(stock.alloy, [0.062, -0.783])
  step(stock.casing, [0.022, -0.754])
  step(stock.casing, [0.022, -0.34])
  step(stock.casing, [0.104, -0.252])
  step(stock.casing, [0.501, -0.119])
  step(stock.alloy, [0.608, -0.094])
  step(stock.satin, [bed.lip, 0])
}

function fascia(g: Works, l: number, r: number, fine: boolean) {
  let p: Section = [6.3, -1.86]
  clad(g, finish.extrusion, () => {
    folds((m, q, n = Z) => {
      fold(g, m, p, q, l, r, n)
      p = q
    })
  })
  const middle = (r + l) * 0.5
  if (!fine) {
    for (const s of sides) {
      const x = middle + s * 4.35
      g.sheet(
        tile.orange,
        0xffd589,
        [
          [x - 1.806, -1.036, -0.075],
          [x + 1.806, -1.036, -0.075],
          [x + 1.806, -1.097, -0.075],
          [x - 1.806, -1.097, -0.075],
        ],
        Z,
      )
    }
    return
  }
  clad(g, finish.machined, () => {
    for (const s of sides) {
      const x = middle + s * 4.35
      g.box(stock.ebonite, [x, -1.067, -0.207], [4.97, 0.204, 0.166], 0.023)
      g.box(stock.alloy, [x, -1.064, -0.132], [4.67, 0.156, 0.093], 0.016)
      g.box(stock.bronze, [x, -1.062, -0.094], [4.58, 0.093, 0.029])
      for (let j = 0; j < 7; j++) {
        g.box(stock.satin, [x + (j - 3) * 0.729, -1.068, -0.077], [0.021, 0.182, 0.036])
      }
    }
    g.box(stock.ebonite, [middle, -1.071, -0.174], [2.96, 0.204, 0.132], 0.041)
  })
  for (const s of sides) {
    const x = middle + s * 4.35
    for (let j = -2; j <= 2; j++) {
      const a = x + j * 0.729
      g.sheet(
        tile.orange,
        0xffe1ab,
        [
          [a - 0.33, -1.036, -0.075],
          [a + 0.33, -1.036, -0.075],
          [a + 0.33, -1.097, -0.075],
          [a - 0.33, -1.097, -0.075],
        ],
        Z,
      )
    }
  }
  // The radius of the scuff rail terminates in a machined crimp collar.
  formedTube(
    g.g,
    metal.satin(),
    [
      [l + 0.151, -1.337, -0.629],
      [l + 0.151, -1.337, -0.379],
      [r - 0.151, -1.337, -0.379],
      [r - 0.151, -1.337, -0.629],
    ],
    0.092,
    0.169,
    14,
  )
  for (const x of [l + 0.561, middle, r - 0.561]) {
    g.pipe(stock.ebonite, [x - 0.11, -1.337, -0.379], [x + 0.11, -1.337, -0.379], 0.119, 14)
    g.pipe(stock.satin, [x - 0.077, -1.337, -0.379], [x + 0.077, -1.337, -0.379], 0.134, 14)
    g.box(stock.alloy, [x, -1.312, -0.491], [0.269, 0.347, 0.296], 0.027)
  }
}

/** One serviceable edge span. Relief contacts, cove and machined components
 * share a single draw. The larger signal itself belongs to the guidance pass. */
export function gallery(g: Works, fine: boolean) {
  const l = -bed.width / 2,
    r = -l
  const cu = bed.lamp,
    cv = bed.tie
  fascia(g, l, r, fine)
  // A 380 mm track inset leads the eye past the lights and between drains.
  clad(
    g,
    finish.plate,
    () => {
      fill(g, stock.alloy, l, r, bed.lip, cu - 0.45)
      for (const s of sides) {
        const a = s * 0.76,
          b = s * r
        fill(g, stock.alloy, Math.min(a, b), Math.max(a, b), cu - 0.45, cu + 0.45)
      }
      fill(g, stock.alloy, l, r, cu + 0.45, cu + 0.61)
      fill(g, stock.ceramic, l, -0.49, cv - 0.49, cv + 0.49)
      fill(g, stock.ceramic, 0.49, r, cv - 0.49, cv + 0.49)
      fill(g, stock.ceramic, l, r, cv + 0.49, bed.gutter - 0.32)
      fill(g, stock.ceramic, l, r, bed.gutter + 0.32, bed.depth)
    },
    coveUV,
  )
  clad(
    g,
    finish.paint,
    () => {
      fill(g, stock.quartz, l, r, cu + 0.61, cv - 0.49)
    },
    coveUV,
  )
  if (fine) {
    insert(g, 0, cu, () => threshold(g, 'edge', true, 1.52, 0.9, true))
    insert(g, 0, cv, () => mooring(g, true, 0.98, 0.98))
  } else {
    clad(
      g,
      finish.plate,
      () => {
        fill(g, stock.alloy, -0.76, 0.76, cu - 0.45, cu + 0.45)
        fill(g, stock.ceramic, -0.49, 0.49, cv - 0.49, cv + 0.49)
      },
      coveUV,
    )
    g.roof(tile.ice, 0, 0.012, -cu, 0.627, 0.139)
  }
  drain(g, l, r, fine)
}
