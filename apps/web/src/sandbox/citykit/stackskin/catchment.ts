import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type Bay, type Workface, graphite, gasket, zinc } from './workface'

const moss = metal.grit(0x495849)
const pewter = metal.enamel(0x617684)
const clay = metal.ceramic(0x986047)
const slate = metal.enamel(0x303f43)

// High Bank. The service trunk crosses the change of footprint at 205 m
// on one constant grid. Keep it on the same side looking at either face.
// Capture rain, discharge snowmelt or separate grit before admitting air
// to the growing floor. The upper testing rooms overlook the service bay.
export function catchment(w: Workface) {
  const { site, f, face, pocket, pad, sheet, surround, extent } = w
  const { lod, fine, ice, copper, chalk, rock, cheek, paper } = site
  const garden = f.b.garden
  const h = extent[3]
  const x = (f.front ? 1 : -1) * (copper ? 10.63 : ice ? 11.21 : 12.18)
  const half = copper ? 5.84 : ice ? 5.02 : 4.49
  const a = x - half, b = x + half
  const spine = ice ? pewter : copper ? clay : moss
  const station = 3.62
  const start = 1.84, end = h - 1.84
  const main: Bay = [x > 0 ? extent[0] : b, x > 0 ? a : extent[1], 0, h]
  const far: Bay = [x > 0 ? b : extent[0], x > 0 ? extent[1] : a, 0, h]
  face(far, 0, rock)

  // Opposite each landing is an independent bank of separators. A cold
  // bank has two narrow insulated strips. A dust bank gets a broad pack
  // of removable vanes. The rain stack retains a single zinc leader.
  const shaft: Bay = [a + 1.02, b - 1.02, start, end]
  pocket([a, b, 0, h], shaft, 0, station, .31, .83, graphite, zinc)
  sheet(shaft, station, tile.rib, 0x666966)
  const runs = copper ? (garden ? 3 : 5) : ice ? 2 : 1
  for (let k = 0; k < runs; k++) {
    const L = shaft[0] + .39, R = shaft[1] - .39
    const step = (R - L) / runs
    const rise = (end - start - 1.94) / runs
    const l = copper ? L : L + (k + .07) * step
    const r = copper ? R : l + step * (ice ? .86 : .592)
    const y = copper ? start + .97 + k * rise : start + 1.37
    const top = copper ? y + rise * .78 : end - 1.37
    pad([l, r, y, top], .85, station, copper || ice ? spine : zinc, .51)
    if (lod) {
      if (copper)
        pad([l + .71, r - .71, top - 1.473, top - .72], .56, .85, graphite, .22)
      else for (const v of [y + 2.11, top - 3.43])
        pad([l + .081, r - .081, v, v + .83], .542, .85, ice ? chalk : slate, .17)
    }
  }
  if (fine && !copper && !ice) {
    const p = x + half * .529
    pad([p - .246, p + .246, start + 1.21, end - 1.21], 1.86, station, graphite, .17)
    for (const y of [start + 3.53, end - 6.43])
      pad([p - .172, p + .172, y, y + 2.09], 1.53, 1.86, paper)
  }

  const l = x > 0 ? -17.12 : b + 1.28
  const r = x > 0 ? a - 1.28 : 17.12
  const d = garden ? 4.73 : 5.91
  const clear: Bay = [l, r, start, end]
  pocket(main, clear, 0, d, .567, garden ? 2.23 : 3.11, cheek, chalk, graphite)
  const u = l + 1.46, v = r - 1.46
  if (garden) {
    const foot = ice ? 5.46 : copper ? 6.31 : 6.52
    const high = foot + (ice ? 14.4 : copper ? 7.2 : 10.8)
    const glass: Bay = [u, v, foot, high]
    surround(clear, glass, d, slate, graphite)
    sheet(glass, d, tile.glazing, ice ? 0x95a7a1 : copper ? 0x938374 : 0x758678)
    if (ice) {
      // Insulation hood, held down at each end by the steel roof shoes.
      pad([l + .53, r - .53, high + .37, end - 1.41], .94, d, pewter, .87, zinc)
      if (lod) for (const p of [u + .97, v - .97])
        pad([p - .41, p + .41, high + .71, end - 1.91], .51, .94, chalk, .163)
    } else if (copper) {
      // Deep, individually removable shade cassettes over the beds.
      for (let i = 0; i < 3; i++) {
        const y = 14.41 + i * 3.49
        pad([l + .863, r - .863, y, y + 2.24], 1.137, d, clay, .48, graphite)
        if (fine) pad([u + .52, v - .52, y + 1.31, y + 1.874], .974, 1.137, zinc)
      }
    } else {
      pad([l + .92, r - .92, 18.14, 22.32], .755, d, moss, .73, graphite)
      if (lod) {
        // A divided runoff trough under the conservatory windows.
        for (let i = 0; i < 3; i++) {
          const dx = (v - u) / 3
          const p = u + i * dx
          pad([p + .16, p + dx - .16, 3.84, 6.03], 1.11, d, slate, .39)
          if (fine) pad([p + .54, p + dx - .54, 5.47, 5.831], .85, 1.11, zinc)
        }
      }
    }
    if (lod) {
      const lamp = ice ? high + .75 : copper ? 18.48 : 20.25
      const seat = ice ? .94 : copper ? 1.137 : .755
      pad([u + 2.35, v - 2.35, lamp, lamp + .18], seat - .18, seat, paper)
    }
    return
  }

  const y = ice ? 6.23 : copper ? 6.51 : 8.26
  const stop = y + (copper ? 3.6 : 7.2)
  const floor = copper ? 31.37 : ice ? 28.24 : 32.23
  const top = floor + (copper ? 7.2 : ice ? 10.8 : 7.2)
  const base: Bay = [u, v, y, stop], upper: Bay = [u, v, floor, top]
  surround([l, r, start, stop], base, d, slate, graphite)
  surround([l, r, floor, end], upper, d, slate, graphite)
  sheet(base, d, tile.glazing, site.style.shadow)
  sheet(upper, d, tile.glazing, site.style.frame)
  // Split the central screen on a weather-dependent pitch. The panel
  // itself is opaque, right back to the bearing of each blade.
  sheet([l, r, stop, floor], d, tile.rib, 0x565951)
  if (ice) {
    pad([u, v, stop + .97, floor - .97], 1.42, d, chalk, 1.63, pewter)
    if (lod) {
      const belt: Bay = [u + 1.03, v - 1.03, stop + 3.11, floor - 3.11]
      pad(belt, 1.18, 1.42, graphite, .87)
      const n = fine ? 7 : 4, step = (belt[1] - belt[0] - 1.67) / n
      for (let i = 0; i < n; i++) {
        const p = belt[0] + .923 + i * step
        pad([p, p + step * .76, belt[2] + .57, belt[3] - .57], .74, 1.18, pewter, .38)
      }
    }
  } else {
    const count = copper ? 4 : 3
    const step = (floor - stop - 1.4) / count
    for (let i = 0; i < count; i++) {
      const y0 = stop + .7 + i * step, y1 = y0 + step * (copper ? .57 : .77)
      const out = copper ? .74 : 1.29
      pad([u - .47, v + .47, y0, y1], out, d, copper ? rock : moss, .764, graphite)
      if (lod) {
        pad([u + .57, v - .57, y0 + .469, y1 - .473], out - .227, out, gasket, .37)
        if (fine) for (const j of [.31, .68]) {
          const y2 = y0 + .53 + j * (y1 - y0 - 1.2)
          pad([u + 1.36, v - 1.36, y2, y2 + .207], out - .387, out - .227, zinc)
        }
      }
    }
  }
}
