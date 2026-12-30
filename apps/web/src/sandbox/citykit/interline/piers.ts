import type { PortTheme } from '../../berths/reserve'
import type { Works } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Axes, Y, Z, X } from '../../vessel/geometry'
import { stock } from '../../urban/terminal/profiles'
import { boot, hands, ochre, rim, steel, tie } from './section'
import { trestle } from './trestle'

const upright: Axes = [Y, Z, X]
const cement = metal.grit(0x686e6c)
const frost = metal.grit(0x7b878e)
const ocherite = metal.grit(0x756055)
const mill = metal.enamel(0x714633)

// Each top plate lies entirely within a flat soffit. Keep the head
// geometry independent from the length of the cast shafts below it.
export function pierSeat(mode: number) {
  return mode === 1 ? -7.584 : mode === 2 ? -17.773 : mode === 3 ? -5.706 : -3.773
}

function frame(g: Works, theme: PortTheme, detail: number, mode: number, height: number) {
  const narrow = mode === 3, ice = theme === 'ice' && !narrow
  const dry = theme === 'badlands' || narrow
  const h = pierSeat(mode)
  const x = narrow ? 4.394 : ice ? 7.218 : dry ? 6.218 : 6.876
  const half = narrow ? 1.559 : ice ? 3.279 : dry ? 2.728 : 2.994
  const center = narrow ? 2.46 : ice ? 5.403 : dry ? 5.895 : 5.706
  const edge = center + half
  const gap = center - half
  const seat = narrow ? 1.849 : mode === 1 ? 7.528 : 8
  const pad = narrow ? 1.284 : mode === 1 ? 1.398 : 2.069
  return {
    t: g.g, p: stock[theme], h, x, gap, center, edge, half, seat, pad,
    narrow, ice, dry, bottom: -height, top: h - 3.403,
    mid: detail > 0, fine: detail > 1,
    body: dry ? ocherite : ice ? frost : cement,
  }
}
type Pier = ReturnType<typeof frame>

function cap(d: Pier) {
  const { t, p, x, h, body, seat, pad, edge, mid, fine } = d
  const width = Math.max(edge + .689, seat + pad + 1.316)
  const radius = x + .889
  // Single transverse cap with full shoulder corners and a continuous
  // sloping drip edge, topped by two isolated laminated bearing packs.
  t.loft(body, [
    [h - 3.561, width - .619, radius - .619, .709],
    [h - 2.942, width, radius, 1.328],
    [h - .599, width, radius, 1.328],
  ], [0, 0, 0], upright)
  const bearing = x * .853
  for (const s of hands) {
    const z = seat * s
    t.loft(boot, [[h - .697, pad, bearing, .249], [h, pad, bearing, .249]], [0, 0, z], upright)
    if (!mid) continue
    t.box(steel, [0, h - .529, z], [2 * bearing + 1.03, .258, 2 * pad + .602], fine ? .091 : 0)
    t.box(p.frame, [0, h - .122, z], [2 * bearing + .468, .171, 2 * pad + .248])
    const u = s * radius
    t.box(tie, [u, h - 1.524, 0], [.484, 1.143, width * 2 - 2.217], fine ? .155 : 0)
    if (!fine) continue
    for (const sign of hands) {
      t.box(steel, [s * (radius + .235), h - 1.426, seat * sign], [.368, .856, pad * 1.878], .083)
      t.box(ochre, [s * (radius + .392), h - 1.402, seat * sign], [.121, .179, pad * 1.489])
      for (const a of hands) {
        const v = z + a * pad * .811
        t.pipe(rim, [sign * (bearing + .34), h - .488, v],
          [sign * (bearing + .34), h - .26, v], .121, 6)
      }
    }
  }
}

function foot(d: Pier) {
  const { t, p, x, edge, bottom: y, mid, fine, narrow } = d
  const length = x + (narrow ? 2.763 : 3.617), radius = edge + (narrow ? 2.455 : 3.237)
  t.loft(d.body, [
    [y, radius, length, 1.608], [y + 1.262, radius, length, 1.608],
    [y + 1.991, radius - .729, length - .729, .879],
  ], [0, 0, 0], upright)
  if (!mid) return
  // Recessed jacking pads and grout witness strips. The wide chamfer
  // stays clear of the rails even on the shortest combined pier.
  for (const s of hands) {
    t.box(p.frame, [s * length, y + .749, 0], [.344, .642, radius * 2 - 3.61])
    for (const k of hands) {
      const a = s * (length - 1.452), b = k * d.center
      t.box(tie, [a, y + 1.994, b], [1.045, .39, 1.813], fine ? .119 : 0)
      if (!fine) continue
      t.box(steel, [a, y + 2.174, b], [.933, .167, 1.642], .044)
      for (const q of hands) {
        t.pipe(boot, [a, y + 2.236, b + q * .431], [a, y + 2.327, b + q * .431], .285, 12)
        t.pipe(rim, [a, y + 2.303, b + q * .431], [a, y + 2.502, b + q * .431], .195, 6)
      }
    }
  }
}

function shafts(d: Pier) {
  const { t, p, x, half, center, gap, top, body, dry, ice, mid, fine, edge } = d
  const y = d.bottom + 1.812
  const length = top - y
  const middle = (y + top) * .5
  const bevel = d.narrow ? .566 : ice ? 1.117 : dry ? .813 : .956
  for (const s of hands) {
    const z = s * center
    t.loft(body, [[y, half, x, bevel], [top, half, x, bevel]], [0, 0, z], upright)
    if (!mid || length < 2.8) continue
    // External longitudinal tendon sheath, buried into both shoes.
    t.box(p.frame, [0, middle, edge * s], [x * .992, length - .37, .677])
    if (dry) {
      for (const k of hands)
        t.box(mill, [x * .365 * k, middle, (edge + .336) * s], [.596, length - .783, .473])
    } else if (ice) {
      t.box(p.flank, [0, middle, (edge + .28) * s], [x * .798, length - .667, .442])
    } else {
      t.pipe(steel, [0, y + .428, (edge + .416) * s], [0, top - .43, (edge + .416) * s],
        .384, fine ? 12 : 6)
    }
    if (fine) for (const k of hands) {
      t.box(tie, [k * x, middle, z], [.367, length - .362, .852])
      t.box(steel, [k * (x + .171), middle, z], [.178, length - .699, .278])
    }
  }
  // The polar central web encloses the heated access chase. The other
  // two climates leave a daylight slot between the twin columns.
  if (ice) t.box(p.frame, [0, middle, 0], [x * 1.21, length + .138, gap * 2 + .441])
  if (length < 12) return
  const n = Math.max(1, Math.round(length / (dry ? 44 : ice ? 59 : 52)))
  for (let j = 0; j < n; j++) {
    const v = y + length * (j + .5) / n
    if (!ice && (mid || !(j % 2)))
      t.box(dry ? mill : p.frame, [0, v, 0], [x * 1.604, 2.448, gap * 2 + .842])
    if (!mid) continue
    for (const s of hands) {
      const z = s * center
      t.loft(ribMaterial(d), [[v - .611, half + .49, x + .438, bevel + .189],
        [v + .611, half + .49, x + .438, bevel + .189]], [0, 0, z], upright)
      if (!fine) continue
      t.box(p.trim, [0, v, (edge + .494) * s], [x * .651, .38, .129])
      if (!ice && length / n > 14) {
        // Paired 45 degree knuckles keep the centre of each cell clear.
        const foot = gap * .78
        for (const k of hands)
          t.beam(steel, [k * x * .54, v + foot + 1.027, s * (gap + .217)],
            [k * x * .54, v + 1.027, s * (gap + .217 - foot)], .615, .562)
      }
    }
  }
}

function ribMaterial(d: Pier) {
  return d.dry ? tie : d.ice ? d.p.rib : d.p.frame
}

/** Road / outer rail datum is zero, ground is at minus height. The
 * contact seats match the four interline soffits without any Y scale.
 * Intended for 24–650 m of rise. Local +X is the direction of travel. */
export function interlinePier(g: Works, theme: PortTheme, detail: number, mode: number, height: number) {
  const d = frame(g, theme, detail, mode, height)
  cap(d)
  if (mode === 1) trestle(g, theme, detail, d.bottom + 1.812, d.top)
  else shafts(d)
  foot(d)
}
