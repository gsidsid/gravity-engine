import { tile } from '../../port/kit'
import { metal } from '../../port/metalwork'
import { type V, X, Z } from '../../vessel/geometry'
import { type Site, back, both, left } from './frame'
import { lettering } from './rigging'
import { ash, bare, bezel, casting, mica, scale, shutter, soot, walk, wash } from './retortPlates'

export { kiln } from './retort'

const floatGlass = metal.glass(0x243e41)
const edge = metal.enamel(0x719b90)

// A northlight is a raised clerestory over a production line. Light comes
// in through a recessed vertical strip. The opaque cap supports emergency
// extraction, allowing an entire bank of panes to stay shut in a storm.
function monitor(b: Site, x: number, z: number, w: number, d: number, roof: number, top: number) {
  const { p, t, mid, fine, ice, dry } = b
  const u = w / 2, v = d / 2, lo = roof + 1.31, hi = top - 1.577
  const front = z + v, rear = z - v
  const l = x - u, r = x + u
  const rail = ice ? p.shell : dry ? b.retaining : bare
  casting(b, soot, l, r, roof - 0.28, lo, rear, front, 1.007)
  casting(b, rail, l - 0.371, r + 0.371, hi, top, rear - 0.486, front + 0.813, 1.302)
  const reveal = dry ? 3.972 : ice ? 1.08 : 2.251
  const q = front - reveal
  const jamb = ice ? 2.167 : 1.584
  const line = (a: number, y: number, c: number): V => [a, y, c]
  // Close the two blind returns of the opening, including its outer
  // weather reveal. The caps are supplied by the header and sill above.
  for (const s of both) {
    const a = x + s * (u - 1.186), f = a - s * jamb
    const outward = s > 0 ? X : left
    t.face([[a, lo, rear + 1.18], [a, hi, rear + 1.18], [a, hi, front], [a, lo, front]], rail, outward)
    t.face([[a, lo, front], [a, hi, front], [f, hi, front], [f, lo, front]], p.frame, Z)
    t.face([[f, lo, q], [f, hi, q], [f, hi, front], [f, lo, front]], soot, s > 0 ? left : X)
    if (mid) bezel(b, a, (lo + hi) * 0.5, z, d - 4.847, hi - lo - 1.079, tile.vent, 0.741, outward)
  }
  const start = l + 1.186 + jamb, end = r - 1.186 - jamb
  t.face([[l + 1.186, lo, rear + 1.18], [r - 1.186, lo, rear + 1.18],
    [r - 1.186, hi, rear + 1.18], [l + 1.186, hi, rear + 1.18]], p.frame, back)
  const n = mid ? Math.ceil((end - start) / (ice ? 8.917 : 11.436)) : 1
  for (let j = 0; j < n; j++) {
    const a = start + (end - start) * j / n, c = start + (end - start) * (j + 1) / n
    const field = [line(a, hi, q), line(c, hi, q), line(c, lo, q), line(a, lo, q)]
    if (dry && j % 2 === 1) b.g.sheet(tile.vent, 0xb4a79b, field, Z)
    else t.face(field, floatGlass, Z)
    if (!mid) continue
    if (j) t.box(rail, [a, (lo + hi) / 2, q + 0.437], [ice ? 0.704 : 0.442, hi - lo + 0.287, 1.239])
    if (fine)
      for (let i = 1; i < 4; i++)
        t.box(b.rail, [a + i * (c - a) / 4, (lo + hi) / 2, q + 0.072], [0.123, hi - lo + 0.104, 0.227])
  }
  // Water, drifting snow and silica dust dictate different roof sections.
  // The return on the front side of the bank always fits behind the
  // outside line of the maintenance walk.
  if (ice) {
    // Crossways snow stops on paired cassettes. The jacket ties back to
    // both top rails behind a gasket, clear of the heated viewing slit.
    for (const s of both) {
      const a = x + s * (u - 2.971)
      t.box(p.shell, [a, (lo + hi) / 2, front + 0.331], [2.248, hi - lo + 0.461, 1.763])
    }
  } else if (dry) {
    // A deep concrete visor above the cooler. Its centre brace bears
    // on the weather sill, leaving both intake passages unblocked.
    casting(b, b.retaining, l + 0.857, r - 0.857, hi - 0.623, hi + 0.847,
      front + 0.382, front + 3.721, 0.637)
    t.box(soot, [x, (lo + hi) / 2, front - 0.149], [1.109, hi - lo + 0.345, 1.864])
  } else {
    // Split gutter blocks at the two ends of the rain collector.
    for (const s of both) {
      const a = x + s * (u - 1.31)
      t.box(p.frame, [a, (lo + hi) / 2, front - 0.05], [1.113, hi - lo + 0.48, 1.072])
    }
  }
  if (!mid) return
  if (dry) {
    // Closely spaced blades return into the end plates. They shade the
    // glass while leaving the dust intake below each blade unobstructed.
    const count = fine ? 5 : 3
    for (let i = 1; i <= count; i++) {
      const h = lo + i * (hi - lo) / (count + 1)
      t.box(i === count ? scale : ash, [x, h, front - 1.492], [end - start + 0.462, 0.245, 2.637])
    }
  } else if (ice) {
    const h = lo + 0.491
    t.box(bare, [x, h, q + 0.371], [end - start + 0.42, 0.831, 0.82])
    t.box(b.signal, [x, h + 0.024, q + 0.802], [end - start - 1.751, 0.074, 0.117])
  } else {
    t.box(wash, [x, lo + 0.267, front - 0.33], [end - start + 0.271, 0.609, 0.761])
  }
  if (!fine) return
  const rails = Math.ceil(w / 5.213)
  for (let i = 0; i < rails; i++) {
    const a = l + w * (i + 0.5) / rails
    t.box(soot, [a, top - 0.411, front + 0.813], [0.233, 0.721, 0.437])
    t.box(bare, [a, hi + 0.062, front - 1.248], [0.114, 0.291, 3.51])
  }
}

// A frost shed has fewer joints to seal. The dry chambers double the
// number of shaded banks. Tall solid walls hold the return ducts,
// interrupted only at the measurement booths and the carriage slots.
function shed(b: Site, index: number, l: number, r: number, rear: number, front: number, top: number) {
  const { mid, fine, p, t, ice, dry } = b
  const roof = top - (index === 1 ? 11.465 : 8.276)
  const x = (l + r) / 2
  const count = ice ? 2 : (index === 1 ? 3 : 2) + (dry ? 1 : 0)
  const width = r - l, pitch = (front - rear - 6.552) / count
  const steel = ice ? p.rib : dry ? ash : p.frame
  casting(b, steel, l, r, 0, roof, rear, front, 2.478)
  for (let j = 0; j < count; j++) {
    const z = rear + 3.276 + (j + 0.5) * pitch
    const cap = ice ? top : dry && j % 2 === 0 ? top - 2.61 : j ? top : top - 1.071
    monitor(b, x, z, width - 6.031, pitch - 6.313, roof, cap)
    if (!mid) continue
    for (const s of both) {
      const u = x + s * (width / 2 - 1.718)
      t.box(bare, [u, roof + 0.215, z], [1.244, 0.683, pitch - 0.627])
      if (ice || !fine) continue
      t.pipe(dry ? scale : wash, [u, roof + 0.601, z - pitch * 0.445],
        [u, roof + 0.601, z + pitch * 0.445], 0.352, 10)
    }
  }
  const sign = index === 1 ? b.retaining : p.rib
  const high = roof - 2.456, low = high - (index === 1 ? 11.877 : 6.341)
  t.box(soot, [x, (high + low) / 2, front + 0.413], [width - 6.284, high - low, 1.463])
  const bays = index === 1 ? 5 : 3
  const span = (width - 7.441) / bays
  for (let j = 0; j < bays; j++) {
    const u = x + span * (j - (bays - 1) * 0.5)
    const vent = index === 0 || (index === 1 && (j === 0 || j === 4))
    bezel(b, u, (high + low) / 2, front + 1.1445, span - 0.753, high - low - 1.2,
      vent ? tile.vent : tile.ribbon, 1.248)
    if (mid && j) {
      t.box(sign, [u - span / 2, (high + low) / 2, front + 1.733], [0.713, high - low + 0.62, 4.115])
    }
  }
  if (index === 1) {
    walk(b, l + 3.869, r - 3.861, low - 0.316, front + 3.683, true)
    for (let i = 0; i <= 5; i++) {
      const u = x + span * (i - 2.5)
      t.box(p.frame, [u, low - 0.981, front + 2.144], [1.172, 1.151, 6.232])
      if (!mid) continue
      t.beam(p.rib, [u, low - 5.459, front - 0.524], [u, low - 1.038, front + 3.897], 0.821, 0.714)
      t.box(b.lamp, [u, low - 1.462, front + 4.399], [0.642, 0.376, 1.226])
    }
  }
  if (!mid) return
  for (const s of both)
    bezel(b, x + s * width * 0.21, roof / 2, rear, width * 0.327, roof * 0.65, tile.cladding, 0.953, back)
  if (index === 0) return
  for (const s of both) {
    const u = x + s * (width * 0.5 - 2.736)
    t.box(b.retaining, [u, roof / 2, front + 0.079], [2.007, roof - 0.431, 2.772])
    if (fine) {
      t.box(soot, [u, roof * 0.517, front + 1.464], [0.871, roof * 0.798, 0.26])
      for (const a of both) {
        const xx = u + a * 0.337
        t.pipe(bare, [xx, 1.138, front + 1.371], [xx, roof - 1.529, front + 1.371], 0.203, 12)
      }
    }
  }
}

// Low-pressure transfer piping over the mixing compound. The two pipes
// enter the side wall, then turn down independently into the catch boxes.
function batchHouse(b: Site) {
  const { t, p, mid, fine, ice, dry } = b
  casting(b, b.retaining, -96.41, -51.729, 0, 16.987, 26, 53.638, 1.831)
  shutter(b, -63.641, 53.638, 16.481, 10.368)
  bezel(b, -84.731, 7.274, 53.638, 15.19, 10.381, tile.vent, 1.378)
  casting(b, p.frame, -97.36, -51.257, 16.431, 18.249, 25.417, 54.172, 1.462)
  for (const z of [-25, 6]) {
    bezel(b, -100.929, 14.697, z, 26.271, 18.709, tile.cladding, 1.071, left)
    if (mid) {
      for (const s of both)
        t.box(bare, [-101.36, 16.109, z + s * 14.101], [1.143, 29.411, 1.215])
    }
  }
  for (const x of [-88.467, -76.403, -64.339]) {
    casting(b, ice ? mica : dry ? scale : wash, x - 4.867, x + 4.867,
      17.811, 21.141, 38.272, 52.215, 0.693)
    t.box(soot, [x, 21.23, 45.066], [7.652, 0.741, 11.151])
    if (!mid) continue
    t.pipe(ash, [x, 24.418, 25.821], [x, 24.418, 39.264], 1.483, fine ? 18 : 10)
    t.pipe(p.rib, [x, 20.671, 39.088], [x, 24.606, 39.088], 1.541, fine ? 18 : 10)
    for (const z of [28.717, 36.791])
      t.pipe(bare, [x, 24.418, z - 0.387], [x, 24.418, z + 0.387], 1.817, fine ? 18 : 10)
    if (ice) {
      t.box(p.shell, [x, 21.578, 46.174], [8.872, 0.946, 11.744])
      if (fine) bezel(b, x, 19.879, 52.215, 7.481, 1.584, tile.vent, 0.419)
    } else {
      const n = dry ? 7 : 4
      for (let i = 0; i < n; i++) {
        const z = 42.091 + i * 7.448 / (n - 1)
        t.box(dry ? bare : p.rib, [x, 21.624, z], [7.938, 0.738, dry ? 0.549 : 1.826])
      }
    }
  }
}

// The finished sheets are stacked on two roller cradles. Their dark
// laminated edges sit behind the brake shoes, below the traversing beam.
function stockLine(b: Site) {
  const { t, p, mid, fine, dry, ice } = b
  casting(b, p.frame, 32.47, 101.972, 0, 17.418, 36, 52.729, 1.867)
  shutter(b, 46.151, 52.729, 17.83, 11.27)
  for (const x of [65.612, 86.274])
    bezel(b, x, 9.274, 52.729, 16.518, 10.647, tile.shutter, 0.987)
  casting(b, ash, 31.851, 102, 16.49, 18.862, 35.649, 55.261, 1.926)
  casting(b, b.retaining, 59.672, 99.573, 0, 0.642, 52.729, 66.346, 1.011)
  for (const x of [69, 90.186]) {
    const y = x === 69 ? 2.337 : 3.641
    t.box(p.frame, [x, 0.994, 60.131], [15.645, 0.867, 9.41])
    t.box(floatGlass, [x, 1.397 + y / 2, 60.131], [14.782, y, 8.79])
    if (!mid) continue
    for (let i = 0; i < 8; i++) {
      const h = 1.47 + y * i / 8
      t.box(edge, [x, h, 64.543], [14.691, 0.062, 0.077])
    }
    for (const s of both) {
      const a = x + s * 5.364
      t.box(bare, [a, 1.352 + y / 2, 64.699], [0.299, y + 0.536, 0.319])
      t.box(p.frame, [a, 1.462 + y, 60.209], [0.307, 0.263, 9.171])
      t.box(ice ? mica : dry ? scale : wash, [a, 1.749, 64.873], [0.881, 1.429, 0.197])
    }
  }
  for (const x of [60.794, 98.617]) {
    casting(b, p.rib, x - 0.864, x + 0.864, 0.516, 13.427, 61.87, 64.142, 0.305)
    t.box(p.frame, [x, 12.481, 58.496], [1.328, 1.522, 13.096])
    if (fine) {
      t.box(soot, [x, 3.226, 64.008], [1.352, 5.35, 0.637])
      t.box(p.trim, [x, 3.443, 64.318], [0.678, 4.376, 0.237])
    }
  }
  t.box(bare, [79.859, 13.584, 58.881], [40.391, 1.718, 2.418])
  t.box(dry ? scale : ice ? mica : wash, [74.826, 12.47, 58.881], [6.837, 1.534, 3.612])
  t.box(soot, [74.826, 8.417, 58.881], [12.637, 0.919, 2.831])
  for (const s of both)
    t.pipe(b.rail, [74.826 + s * 2.184, 8.708, 58.881], [74.826 + s * 2.184, 11.886, 58.881], 0.127, fine ? 10 : 8)
  if (!mid) return
  for (const s of both) {
    const x = 74.826 + s * 4.033
    t.box(p.rib, [x, 7.983, 58.881], [1.131, 0.694, 5.621])
    if (fine)
      for (const j of both) {
        const z = 58.881 + 2.03 * j
        t.pipe(bare, [x, 7.111, z], [x, 7.821, z], 0.339, 10)
        t.pipe(soot, [x, 6.996, z], [x, 7.22, z], 0.817, 12)
      }
  }
  t.box(p.frame, [80.275, 14.416, 59.542], [38.461, 0.427, 0.514])
  bezel(b, 74.826, 12.442, 60.687, 4.221, 1.266, 'isolate', 0.171)
}

// Inspection counter for the cold end. The long canopy terminates on
// two concrete blades, leaving the centre clear for sheet delivery.
function assay(b: Site) {
  const { t, p, mid, fine, ice, dry } = b
  casting(b, ice ? p.shell : dry ? b.retaining : p.rib, -44.631, 18.78, 0, 15.874, 39, 60.487, 1.137)
  casting(b, p.frame, -45.218, 19.119, 15.341, 16.331, 38.519, 61.414, 1.315)
  for (const x of [-35.932, 10.741])
    bezel(b, x, 6.139, 60.487, 12.861, 9.384, tile.vent, 1.269)
  for (const x of [-22.358, -3.531])
    bezel(b, x, 2.769, 60.487, 10.933, 4.557, tile.glazing, 0.751)
  bezel(b, -12.945, 2.733, 60.487, 6.877, 4.773, tile.door, 0.693)
  casting(b, soot, -29.732, 3.835, 5.233, 6.133, 60.286, 68, 0.772)
  for (const x of [-28.532, 2.631]) {
    casting(b, ash, x - 0.624, x + 0.624, 0, 5.562, 64.39, 67.436, 0.296)
    if (mid) t.box(mica, [x, 2.615, 67.447], [0.367, 3.832, 0.171])
  }
  t.box(wash, [-12.945, 10.193, 60.728], [28.915, 6.419, 0.994])
  if (fine) lettering(b, 'OPAL', -12.945, 10.227, 61.225, 14.891, 4.611)
  else bezel(b, -12.945, 10.227, 61.225, 23.417, 4.278, tile.rib, 0.39)
  if (!mid) return
  for (let i = 0; i < 4; i++) {
    const x = -24.948 + i * 7.988
    t.box(b.rail, [x, 5.239, 64.668], [6.108, 0.234, 0.859])
    t.box(b.lamp, [x, 5.106, 64.668], [5.817, 0.096, 0.469])
  }
  walk(b, -41.127, 15.145, 16.55, 60.21, true)
  t.box(p.frame, [-12.994, 16.276, 60.831], [56.652, 0.608, 1.223])
  if (!fine) return
  for (const x of [-34.571, 8.617]) {
    t.box(soot, [x, 13.339, 60.927], [9.871, 2.184, 1.174])
    bezel(b, x, 13.339, 61.514, 8.76, 1.925, 'pressure', 0.381)
  }
}

// OPAL glass line. Heavy batch house to the west, high central float
// chamber and a cooler eastern annealing line above the transfer crane.
export function glass(b: Site) {
  shed(b, 0, -100.929, -51.417, -48.56, 26, b.ice ? 49.47 : b.dry ? 42.73 : 45)
  shed(b, 1, -51.417, 21.658, b.mid ? -67.047 : -68, 39, 55)
  shed(b, 2, 21.658, 84.213, -53.481, 36, b.dry ? 44.173 : 39)
  batchHouse(b)
  stockLine(b)
  assay(b)
  if (b.mid) {
    for (const z of [-37.688, -12.413, 12.862])
      bezel(b, 84.213, 12.592, z, 22.398, 18.471, tile.vent, 0.864, X)
  }
}
