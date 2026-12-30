import { type Axes, type V, type Coating, Y } from '../../vessel/geometry'
import { type Car, iron, seal, steel, alloy, pane, sides } from '../../urban/fleet/schedule'

// The bumper is referenced from the legal end plane. Depth is positive
// inboard. The lamps end at 5 mm and the fixed bulkhead is 163 mm back.
// Holes below the lamp line have dark, deeply recessed return walls.
export function cartridge(b: Car, s: number) {
  const { t, mid, fine, nose } = b
  const axis: Axes = [[0, 0, s], [s, 0, 0], Y]
  const on = (x: number, y: number, d: number): V => [x, y, s * (nose - d)]

  function die(stock: Coating, x: number, y: number, w: number, h: number, cut: number,
               d: number, back = 0.173, bevel = 0.011) {
    if (!mid) {
      t.box(stock, on(x, y, (back + d) / 2), [w, h, back - d])
      return
    }
    const a = Math.min(bevel, h * 0.19, w * 0.19, (back - d) * 0.45)
    const k = Math.min(cut, w * 0.4, h * 0.4)
    t.loft(stock, [
      [-back, w / 2, h / 2, k],
      [-d - a, w / 2, h / 2, k],
      [-d, w / 2 - a, h / 2 - a, Math.max(k - a * 0.55, 0.002)],
    ], on(x, y, 0), axis)
  }

  function inlet(x: number, y: number, w: number, h: number, cut: number, stock: Coating,
                 rowCount = 0, vertical = false, d = 0.021) {
    if (!mid) {
      die(seal, x, y, w, h, cut, d)
      return
    }
    const bead = Math.min(0.021, h * 0.15, w * 0.125)
    const floor = 0.124
    const ring = (offset: number, depth: number): V[] => {
      const u = w * 0.5 - offset, v = h * 0.5 - offset
      const k = Math.max(0.004, Math.min(cut - offset * 0.54, u * 0.86, v * 0.86))
      const p = (a: number, z: number) => on(x + a, y + z, depth)
      return [
        p(-u + k, -v), p(u - k, -v), p(u, -v + k), p(u, v - k),
        p(u - k, v), p(-u + k, v), p(-u, v - k), p(-u, -v + k),
      ]
    }
    let prev = ring(0, 0.178)
    function returnTo(offset: number, depth: number, m: Coating) {
      const next = ring(offset, depth)
      for (let i = 0; i < prev.length; i++) {
        const k = (i + 1) % prev.length
        const a = prev[i], c = prev[k]
        const dir = Math.sign(s * (next[i][2] - a[2]))
        const n: V = dir ? [dir * (c[1] - a[1]), dir * (a[0] - c[0]), 0] : [0, 0, s]
        t.face([a, c, next[k], next[i]], m, n)
      }
      prev = next
    }
    returnTo(0, d + 0.008, iron)
    returnTo(bead * 0.33, d, stock)
    returnTo(bead, d, stock)
    if (fine) returnTo(bead * 1.31, d + 0.007, steel)
    returnTo(bead * 1.53, floor, iron)
    t.face(prev, seal, [0, 0, s])
    if (!rowCount) return
    const count = fine ? rowCount : Math.ceil(rowCount * 0.5)
    const across = vertical ? w : h, span = vertical ? h : w
    const part = (across - 3.7 * bead) / count
    const thick = Math.min(0.021, 0.41 * part)
    for (let j = 0; j < count; j++) {
      const distance = (j + 0.5 - count / 2) * part
      const length = span - 3.2 * bead -
        2 * Math.max(0, Math.abs(distance) + thick * 0.5 - (across / 2 - cut))
      const u = x + (vertical ? distance : 0)
      const v = y + (vertical ? 0 : distance)
      // A hem on each pressed vane catches a narrow highlight. The
      // return extends into the common mounting plate behind the holes.
      const lip = d + (vertical ? 0.023 : 0.019)
      const depth = floor - lip + 0.007
      t.box(iron, on(u, v, lip + depth * 0.5),
        [vertical ? thick : length, vertical ? length : thick, depth])
      if (fine) t.box(steel, on(u, v, lip + 0.001),
        [vertical ? thick * 0.59 : length - 0.011, vertical ? length - 0.011 : thick * 0.59, 0.009])
    }
  }

  function optic(x: number, y: number, scale: number, back = 0.132) {
    if (!mid) return
    const at = (d: number) => on(x, y, d)
    t.pipe(iron, at(back), at(0.031), scale, fine ? 16 : 8)
    t.pipe(steel, at(0.033), at(0.024), scale * 0.86, fine ? 16 : 8)
    if (fine) {
      t.pipe(seal, at(0.027), at(0.018), scale * 0.72, 16)
      t.pipe(pane, at(0.022), at(0.014), scale * 0.50, 16, scale * 0.44)
      t.pipe(alloy, on(x - scale * 0.18, y + scale * 0.19, 0.016),
        on(x - scale * 0.18, y + scale * 0.19, 0.012), scale * 0.096, 7)
    }
  }

  function rivets(x: number, y: number, w: number, depth: number) {
    if (!fine) return
    for (const q of sides) {
      const u = x + q * w * 0.5
      t.pipe(seal, on(u, y, depth + 0.005), on(u, y, depth - 0.003), 0.013, 10)
      t.pipe(alloy, on(u, y, depth + 0.001), on(u, y, depth - 0.006), 0.009, 6)
    }
  }

  function identity(y: number) {
    // A rear registration insert sits in the stamped pocket. Civil
    // numbers are resolved per moving instance by the paint material.
    die(iron, 0, y, 0.507, 0.184, 0.034, 0.036)
    die(b.ink, 0, y, 0.458, 0.138, 0.014, 0.023, 0.046, 0.004)
    rivets(0, y + 0.016, 0.385, 0.023)
    if (fine) t.box(alloy, on(0, y + 0.079, 0.031), [0.172, 0.008, 0.018])
  }
  return { on, die, inlet, optic, rivets, identity }
}

export type Cartridge = ReturnType<typeof cartridge>
