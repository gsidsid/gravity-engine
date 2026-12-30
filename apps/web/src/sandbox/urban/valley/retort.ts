import { outlet } from '../../citykit/effluent/ports.ts'
import { tile } from '../../port/kit'
import { type V, X, Y, Z, mul } from '../../vessel/geometry'
import { metal } from '../../port/metalwork'
import { type Site, back, both, left } from './frame'
import { lettering } from './rigging'
import { ash, bare, bezel, casting, mica, scale, shutter, soot, walk, wash } from './retortPlates'

const lining = metal.grit(0x423931)
const hot = metal.optic(0xef772c)
const heatShield = metal.ceramic(0x998678)

// Four hollow walls, an inset firebrick throat and the return at the lip.
// Stack clearances include the hood on the valley works, the thaw rails on
// the polar works, and the inertial separators at the desert plant.
function chimney(b: Site, x: number, top: number) {
  const { t, p, mid, fine, ice, dry } = b
  const lip = top - (ice ? 0.42 : dry ? 0 : 5.13), base = 80.12
  // The Range kiln has a solid rain hood. Only the two open versions
  // discharge upwards. Each tap lies between the splitter and cheek,
  // above the louvres, with the shrouded headers clear on both sides.
  if(ice||dry)for(const side of both)outlet(t.pos,[x+5.441*side,lip,-11],2.154,2)
  const ring = (h: number, u: number, v: number, cut: number): V[] => [
    [x - u + cut, h, v - 11], [x + u - cut, h, v - 11], [x + u, h, v - 11 - cut],
    [x + u, h, -v - 11 + cut], [x + u - cut, h, -v - 11], [x - u + cut, h, -v - 11],
    [x - u, h, -v - 11 + cut], [x - u, h, v - 11 - cut],
  ]
  const out: V[] = [Z, [1, 0, 1], X, [1, 0, -1], back, [-1, 0, -1], left, [-1, 0, 1]]
  const lower = ring(base, 14.8, 23, 2.14)
  const rim = ring(lip - 0.53, 14.8, 23, 2.14)
  const upper = ring(lip, 14.27, 22.47, 1.834)
  const inner = ring(lip, 10.13, 18.48, 1.711)
  const recess = ring(81.97, 10.13, 18.48, 1.711)
  const jacket = ice ? p.shell : dry ? ash : p.rib
  for (let i = 0; i < 8; i++) {
    const j = (i + 1) % 8
    t.face([lower[i], lower[j], rim[j], rim[i]], i % 2 ? p.frame : jacket, out[i])
    t.face([rim[i], rim[j], upper[j], upper[i]], bare, Y)
    t.face([upper[i], upper[j], inner[j], inner[i]], p.frame, Y)
    t.face([inner[i], inner[j], recess[j], recess[i]], lining, mul(out[i], -1))
  }
  t.face(recess, soot, Y)
  // A central splitter survives at long range. The line of sight down
  // the stack terminates below the damper banks, above the combustion box.
  t.box(p.frame, [x, (82 + lip) / 2 - 1.3, -11], [1.624, lip - 84.31, 37.79])
  if (dry) {
    for (const s of both)
      for (let k = 0; k < (mid ? 6 : 3); k++) {
        const z = -26.52 + k * (mid ? 6.14 : 15.35)
        t.box(k % 2 ? heatShield : scale, [x + s * 5.441, lip - 3.81, z], [9.674, 4.68, 0.912])
        if (fine) t.box(bare, [x + s * 5.468, lip - 1.44, z], [9.418, 0.237, 1.135])
      }
  } else if (ice) {
    for (const s of both) {
      t.box(p.rib, [x, top - 0.427, -11 + s * 20.44], [21.47, 0.854, 1.433])
      if (mid) {
        t.box(b.signal, [x, top - 0.36, -11 + s * 21.189], [19.33, 0.115, 0.136])
        t.pipe(b.zinc, [x + s * 11.69, lip + 0.078, -31.11], [x + s * 11.69, lip + 0.078, 9.109], 0.262, 10)
      }
    }
  } else {
    for (const u of both)
      for (const v of both)
        t.box(p.frame, [x + u * 11.78, top - 3.68, -11 + v * 18.04], [1.37, 4.369, 1.932])
    casting(b, wash, x - 14.983, x + 14.983, top - 1.8, top - 0.403, -35.06, 13.06, 2.419)
    casting(b, p.flank, x - 14.609, x + 14.609, top - 0.49, top, -34.52, 12.52, 2.161)
  }
  if (!mid) return
  for (const s of both) {
    // Independent blast plates over a recessed longitudinal spine.
    const h = lip - 83.166
    for (const z of [-25.3, -11, 3.3]) {
      const u = x + s * 14.901
      t.box(p.frame, [u, 81.499 + h / 2, z], [0.71, h, 12.841])
      bezel(b, x + s * 15.256, lip - 5.46, z, 10.41, 4.571, tile.vent, 0.691, s > 0 ? X : left)
      if (!fine) continue
      for (const v of both) {
        const shoe = z + 5.788 * v
        t.box(b.rail, [x + s * 15.37, 81.734 + h / 2, shoe], [0.491, h - 0.02, 0.588])
        t.box(bare, [x + s * 15.627, lip - 2.844, shoe], [0.272, 1.701, 0.368])
      }
    }
  }
  bezel(b, x, lip - 5.243, 12, 21.476, 5.738, tile.vent, 1.218)
  if (fine) {
    walk(b, x - 11.95, x + 11.95, lip - 8.998, 13.319)
    for (const s of both)
      t.box(b.fire, [x + s * 10.739, lip - 2.172, 12.15], [1.412, 0.247, 0.398])
  }
}

// The hot face drains to the refractory hearth. There is one inspection
// slot per burner, behind a clamped ceramic door with a removable liner.
function burners(b: Site, x: number) {
  const { t, p, mid, fine, ice, dry } = b
  t.box(soot, [x, 45.16, 19.11], [9.841, 45.73, 1.236])
  for (let i = 0; i < 5; i++) {
    const y = 27.776 + i * 8.402
    const door = dry ? heatShield : ice ? p.flank : b.retaining
    t.box(door, [x, y, 20.041], [8.78, 7.744, 1.26])
    t.box(soot, [x, y - 1.496, 20.874], [6.713, 2.021, 0.642])
    t.box(hot, [x, y - 1.313, 21.233], [5.468, 0.314, 0.279])
    if (!mid) continue
    bezel(b, x, y + 1.363, 20.671, 5.221, 1.844, tile.grating, 0.471)
    if (!fine) continue
    for (const s of both) {
      t.box(bare, [x + s * 3.814, y, 20.681], [0.503, 6.505, 0.793], 0.101)
      for (const k of both) {
        const u = x + s * 3.832, h = y + k * 2.472
        t.pipe(lining, [u, h, 21], [u, h, 21.211], 0.191, 8)
        t.pipe(b.zinc, [u, h, 21.173], [u, h, 21.337], 0.129, 8)
      }
      t.box(p.frame, [x + 1.291 * s, y - 1.302, 21.368], [0.189, 0.901, 0.22])
    }
  }
}

// Twin vertical returns, with no steam lines crossing the hot ports.
// Frost jackets encase the straight runs. Dry works have relief collars
// above separate dust traps. Valley maintenance gets a second drain leg.
function returns(b: Site, x: number) {
  const { t, p, ice, dry, mid, fine } = b
  const z = 25.78
  for (const y of [25.31, 70.48])
    casting(b, p.frame, x - 3.791, x + 3.791, y - 3.561, y + 3.561, 17.68, 29.6, 0.92)
  if (ice) {
    casting(b, p.shell, x - 2.48, x + 2.48, 28.186, 67.671, z - 2.614, z + 2.614, 0.605)
    if (mid)
      for (let k = 0; k < 5; k++) {
        const y = 32.276 + 7.819 * k
        t.box(p.rib, [x, y, 28.379], [3.654, 7.523, 0.37], fine ? 0.134 : 0)
        t.box(p.frame, [x - 1.383, y + 0.476, 28.582], [0.24, 5.923, 0.138])
      }
  } else {
    const r = dry ? 2.352 : 1.853
    t.pipe(dry ? scale : bare, [x, 28.319, z], [x, 67.407, z], r, fine ? 20 : mid ? 12 : 8)
    if (mid && !dry) {
      t.pipe(wash, [x + 2.274, 28.257, z], [x + 2.274, 67.333, z], 0.409, 10)
    }
  }
  if (!mid) return
  for (const y of [34.922, 49.324, 64.55]) {
    t.box(p.frame, [x, y, z - 4.272], [3.173, 1.258, 7.183])
    if (ice) casting(b, p.frame, x - 2.873, x + 2.873, y - 0.663, y + 0.663, 22.883, 28.869, 0.568)
    else t.pipe(dry ? b.rail : soot, [x, y - 0.803, z], [x, y + 0.803, z], dry ? 2.711 : 2.549, fine ? 20 : 12)
    if (!fine) continue
    const stop = ice ? 28.869 : dry ? 28.491 : 28.329
    t.box(bare, [x, y - 0.137, stop], [1.497, 0.723, 0.514], 0.107)
    for (const s of both)
      t.pipe(soot, [x + s * 0.488, y - 0.157, stop + 0.198], [x + s * 0.488, y - 0.157, stop + 0.413], 0.138, 8)
  }
  bezel(b, x, 70.647, 29.6, 5.133, 1.386, 'pressure', 0.347)
  bezel(b, x, 24.577, 29.6, 4.933, 4.426, tile.equipment, 0.587)
}

// Each firebox fits between a pair of composite piers. The outer side
// exposes a service riser and four floor-high shield panels. The inner
// side faces the slot under the connecting manifold.
function furnace(b: Site, x: number, top: number, outer: number) {
  const { t, p, mid, fine, ice, dry } = b
  const edge = x + 18 * outer, n = outer > 0 ? X : left
  casting(b, soot, x - 18, x + 18, 19.49, 81.27, -41.5, 18.68, 1.813)
  for (const s of both) {
    const u = x + s * 15.082
    casting(b, ice ? p.rib : b.retaining, u - 2.209, u + 2.209, 20.07, 80.41, 15.681, 24.122, 0.796)
    returns(b, x + s * 8.88)
    if (mid)
      t.box(p.frame, [u, 50.453, 24.21], [1.691, 55.343, 0.841])
  }
  burners(b, x)
  chimney(b, x, top)
  const jacket = ice ? p.shell : dry ? b.retaining : ash
  for (const z of [-29.92, 5.77]) {
    for (let j = 0; j < 4; j++) {
      const h = 28.443 + j * 14.802
      t.box(j === 3 ? p.frame : jacket, [edge + outer * 0.412, h, z], [1.92, 13.623, 16.694])
      if (!mid) continue
      if (j === 1 || j === 3)
        bezel(b, edge + outer * 1.372, h + 0.657, z, 13.431, 6.843, tile.vent, 0.799, n)
      if (!fine) continue
      for (const s of both) {
        t.box(bare, [edge + outer * 1.394, h + s * 5.433, z], [0.244, 0.493, 14.74])
        for (let k = -1; k <= 1; k++) {
          const pz = z + k * 6.49
          t.pipe(soot, [edge + outer * 1.487, h + s * 5.433, pz],
            [edge + outer * 1.73, h + s * 5.433, pz], 0.193, 8)
        }
      }
    }
  }
  if (!mid) return
  for (const z of [-16.427, -8.827]) {
    t.pipe(bare, [edge + outer * 0.1, 21.19, z], [edge + outer * 0.1, 78.711, z], 1.838, fine ? 16 : 10)
    for (const y of [24.81, 43.382, 62.184, 76.713])
      t.box(p.rib, [edge + outer * 0.929, y, z], [3.821, 1.28, 5.416])
  }
  bezel(b, x, 76.833, 18.68, 20.713, 3.973, tile.vent, 1.462)
  if (fine) {
    for (let j = 0; j < 4; j++) {
      const u = x - 12.18 + j * 8.12
      t.box(p.rib, [u, 49.311, -41.51], [7.74, 54.68, 1.142])
      bezel(b, u, 58.946, -42.081, 5.913, 17.822, tile.rib, 0.817, back)
    }
  }
}

// Preheated gas crosses over the control roof. Cross-braces connect at
// the flange lines on a 6.5 m module. The passage is open below the truss.
function gasBridge(b: Site) {
  const { p, t, ice, dry, mid, fine } = b
  const lower = 58.717, upper = lower + 6.5, z = 22.36
  const pipe = ice ? p.shell : dry ? scale : wash
  // Land the diagonal inside the flange. The full-depth ends would
  // otherwise overlap their neighbours on the two vertical faces.
  const arm = (i: number, hand: number): V => [
    -1.224 + i * 6.5 + hand * 0.371, i % 2 ? upper - 0.371 : lower + 0.371, z + 2.438,
  ]
  for (const h of [lower, upper])
    t.box(p.frame, [24.68, h, z], [53.663, 1.153, 6.472])
  t.box(pipe, [24.457, 62.36, z - 0.686], [54.12, 3.754, 3.837], mid ? 0.371 : 0)
  for (let j = 0; j < 8; j++) {
    const a = arm(j, 1), c = arm(j + 1, -1), u = -1.224 + j * 6.5
    t.beam(p.rib, a, c, 0.807, 0.771)
    if (mid) {
      t.beam(bare, [a[0], a[1], z - 2.698], [c[0], c[1], z - 2.698], 0.721, 0.677)
      if (j % 2 === 0) t.box(b.rail, [u, lower, z + 2.962], [2.482, 1.684, 0.677])
      if (fine) {
        t.box(bare, [u, 62.372, z - 0.689], [0.428, 4.221, 4.631], 0.139)
        t.box(p.frame, [u, lower + 3.258, z + 2.708], [0.343, 6.721, 0.537])
      }
    }
  }
  if (!mid) return
  t.pipe(bare, [-1.725, 59.891, 22.952], [51.339, 59.891, 22.952], 0.578, fine ? 14 : 8)
  const end = [0, 50.131]
  for (const x of end) t.box(soot, [x, 61.743, z], [3.791, 7.248, 7.382])
  if (!fine) return
  walk(b, 0.41, 48.96, 59.23, 26.827, true)
  for (let j = 0; j < 8; j++) {
    const x = 2.026 + 6.5 * j
    t.box(bare, [x, 58.548, 25.08], [0.377, 0.796, 5.863])
    t.beam(p.frame, [x, 58.74, 23.592], [x, 58.74, 27.398], 0.23, 0.571)
  }
}

function controlHouse(b: Site) {
  const { p, t, mid, fine, ice, dry } = b
  const stock = ice ? p.shell : dry ? heatShield : p.rib
  casting(b, p.frame, 8, 58.3, 0, 36.87, -46.49, 30.198, 1.627)
  casting(b, b.retaining, 2.772, 11.941, 19.88, 51.934, -6.816, 31.08, 0.791)
  casting(b, soot, 11.384, 49.857, 36.35, 47.183, 3.22, 32.245, 0.813)
  casting(b, p.rib, 10.91, 50.392, 46.878, 48.412, 2.93, 33.548, 0.659)
  casting(b, p.frame, 47.55, 57.587, 36.674, 66.764, 8.171, 29.353, 0.989)
  casting(b, stock, 46.873, 57.984, 65.843, 67.576, 7.742, 30.109, 1.066)
  // Raised, deeply recessed control booth. The east riser carries the
  // temperature rack and the stack of hinged high-pressure dampers.
  for (let i = 0; i < 3; i++) {
    const x = 18.35 + i * 11.295
    bezel(b, x, 43.446, 32.245, 10.987, 4.582, tile.ribbon, dry ? 1.24 : 0.841)
    if (mid) {
      bezel(b, x, 40.367, 32.245, 10.823, 1.236, ice ? tile.rib : tile.vent, 0.721)
      t.box(bare, [x, 45.982, 32.801], [11.145, 0.538, dry ? 4.865 : 2.124])
    }
  }
  for (let j = 0; j < 3; j++) {
    const h = 42.487 + j * 8.984
    bezel(b, 52.471, h, 29.353, 7.388, 7.956, tile.vent, 1.631)
    if (mid) {
      bezel(b, 57.587, h, 18.269, 13.72, 6.86, tile.cladding, 0.673, X)
      if (fine)
        for (let k = -2; k <= 2; k++)
          t.box(bare, [52.471, h + k * 1.146, 30.638], [6.932, 0.158, 1.818])
    }
  }
  walk(b, 10.755, 49.347, 39.577, 33.53)
  shutter(b, 21.65, 30.198, 15.49, 11.82)
  shutter(b, 43.51, 30.198, 14.97, 11.82)
  for (const x of [22.014, 43.43])
    bezel(b, x, 21.497, 30.198, 18.395, 10.736, tile.grating, 1.187)
  if (!mid) return
  // A concrete stair spine carries the emergency departure lights. The
  // landings line up with the room, the main run and the roof service walk.
  for (const h of [23.67, 33.595, 41.22, 48.537]) {
    bezel(b, 7.411, h, 31.08, 6.564, 4.41, tile.vent, 0.917)
    t.box(b.lamp, [6.098, h + 2.461, 31.177], [3.222, 0.144, 0.38])
  }
  for (const u of [12.399, 32.697, 53.735]) {
    t.box(stock, [u, 17.376, 30.449], [1.786, 34.263, 3.752])
    if (fine) {
      t.box(p.frame, [u, 18.887, 32.282], [1.194, 27.312, 0.327])
      for (const s of both)
        t.pipe(ice ? mica : b.rail, [u + s * 0.32, 5.322, 32.474],
          [u + s * 0.32, 32.497, 32.474], 0.206, 10)
      for (let i = 0; i < 5; i++)
        t.box(bare, [u, 5.747 + 6.475 * i, 32.555], [1.378, 0.349, 0.685])
    }
  }
  t.box(p.rib, [32.615, 31.662, 30.658], [45.167, 4.231, 1.332])
  bezel(b, 19.75, 31.664, 31.324, 12.426, 3.174, 'isolate', 0.344)
  bezel(b, 40.061, 31.664, 31.324, 17.26, 3.147, tile.vent, 0.442)
  if (dry) {
    // A staggered shield of individual refractory fins shades the office.
    for (let i = 0; i < 13; i++) {
      const x = 12.659 + i * 2.82375
      t.box(i % 4 ? bare : heatShield, [x, 43.41, 33.773], [0.241, 4.924, i % 4 ? 1.529 : 2.412])
    }
  } else if (ice) {
    for (let i = 0; i < 4; i++) {
      const x = 12.692 + 11.298 * i
      t.box(p.shell, [x, 43.173, 33.067], [0.886, 5.843, 2.019])
      if (fine) t.box(b.signal, [x, 44.296, 34.107], [0.1, 1.971, 0.155])
    }
  } else {
    // The roof gutter discharges each side of the two sliding leaves.
    t.box(wash, [29.809, 47.044, 33.538], [35.602, 0.769, 1.013])
    for (const x of [12.566, 46.743]) {
      t.pipe(b.rail, [x, 39.44, 33.856], [x, 47.15, 33.856], 0.303, fine ? 12 : 8)
      t.box(p.frame, [x, 39.974, 33.978], [0.982, 1.16, 0.944])
    }
  }
}

// The reject lane ends under an enclosed motor house. Behind it, tall
// parallel intakes and service panels are visible from the orbital road.
function separation(b: Site) {
  const { t, p, ice, dry, mid, fine } = b
  casting(b, b.retaining, 58.3, mid ? 90.267 : 91, 0, 21.69, -37.24, 24.913, 2.281)
  casting(b, p.frame, 59.167, 89.628, 21.424, 23.371, -36.15, 23.599, 1.744)
  shutter(b, 75.466, 24.913, 16.267, 12.697)
  for (const z of [-23.58, -4.18, 15.22]) {
    const x = 74.189
    casting(b, ice ? p.shell : dry ? ash : wash, 62.539, 85.839, 23.28, 34.871,
      z - 7.617, z + 7.617, 1.213)
    bezel(b, 85.839, 29.273, z, 11.884, 7.719, tile.vent, 0.912, X)
    if (mid) {
      t.box(soot, [x, 34.883, z], [19.413, 0.551, 11.866])
      for (let i = 0; i < (fine ? 9 : 4); i++)
        t.box(bare, [x - 8.125 + i * (fine ? 2.03125 : 5.4167), 35.192, z],
          [fine ? 1.056 : 2.458, 0.611, 11.709])
      bezel(b, 90.267, 12.417, z, 13.061, 11.694, tile.rib, 0.733, X)
    }
  }
  // The eastern wall stops before the plot line by the vent depth.
  if (mid) {
    bezel(b, 74.477, 27.69, 22.837, 16.114, 5.812, tile.vent, 1.141)
    walk(b, 61.738, 86.144, 23.86, 24.663)
    t.box(b.rail, [74.162, 17.326, 25.217], [26.318, 1.128, 0.793])
  }
}

function galleries(b: Site) {
  const { p, t, mid, fine } = b
  for (const x of [-76.12, -45.88, -32.12, -1.88]) {
    t.box(p.frame, [x, 44.12, 31.68], [2.229, 48.78, 2.176])
    for (const h of [33.176, 66.416]) {
      t.box(ash, [x, h, 27.899], [2.86, 1.576, 11.846])
      t.beam(p.rib, [x, h - 8.86, 23.023], [x, h - 0.48, 31.403], 1.039, 1.212)
      if (!mid) continue
      t.box(bare, [x, h - 0.157, 33.853], [3.059, 1.378, 0.349])
      t.box(b.lamp, [x, h - 0.333, 34.048], [1.912, 0.161, 0.153])
    }
    if (mid) t.box(b.rail, [x, 49.791, 32.74], [0.948, 30.27, 0.447])
  }
  for (const h of [34.129, 67.369])
    walk(b, -78.991, 3.85, h, 32.984, true)
  if (!mid) return
  // A return main, its lagging and an inspection ladder occupy the slot
  // between banks. The lower ladder climbs the back of the dispatch roof.
  t.box(p.frame, [-39, 43.556, 14.605], [10.52, 47.451, 13.548])
  for (const x of [-41.067, -37.413]) {
    t.pipe(bare, [x, 20.316, 22.411], [x, 67.44, 22.411], 1.659, fine ? 14 : 8)
    for (const h of [25.734, 38.141, 50.548, 62.955])
      t.box(soot, [x, h, 22.464], [3.568, 1.639, 4.513])
  }
  t.box(ash, [-39, 67.1, 23.446], [9.965, 1.703, 8.807])
  if (!fine) return
  for (const u of [-39.519, -38.481])
    t.pipe(bare, [u, 20.259, 33.627], [u, 68.655, 33.627], 0.085, 8)
  for (let i = 0; i < 152; i++) {
    const h = 20.675 + i * 0.3146
    if (Math.abs(h - 34.048) < 0.667 || Math.abs(h - 67.16) < 0.596) continue
    t.box(b.rail, [-39, h, 33.688], [1.07, 0.068, 0.104])
  }
  for (const h of [29, 38.83, 51.34, 62.26]) {
    t.box(p.frame, [-39, h, 28.809], [1.316, 0.349, 9.747])
    t.box(bare, [-39, h, 33.631], [1.398, 0.292, 0.368])
  }
}

function yard(b: Site) {
  const { t, p, mid, fine, ice, dry } = b
  casting(b, b.retaining, mid ? -90.189 : -91, 8, 0, 20.42, mid ? -53.367 : -54, 37.33, 2.317)
  casting(b, p.frame, -82.93, 4.217, 0, 16.81, 37.33, 50.882, 1.617)
  casting(b, ash, -83.259, 4.512, 15.919, 17.795, 36.958, 54, 1.512)
  for (const x of [-69.493, -9.163]) shutter(b, x, 50.882, 15.681, 11.745)
  t.box(soot, [-39, 9.416, 51.677], [40.799, 11.143, 2.026], mid ? 0.497 : 0)
  if (fine) lettering(b, 'VULCAN', -39, 9.916, 52.69, 29.671, 5.032)
  else bezel(b, -39, 9.916, 52.69, 33.492, 5.257, tile.vent, 0.417)
  // A separate dry feed behind the combustion shafts runs into the mill
  // roof. From an inbound aircraft the roof is a working elevation too.
  casting(b, p.frame, -85.37, 56.81, 20.12, 30.161, -51.529, -36.886, 1.761)
  for (const x of [-75.811, -38.213, 2.636, 39.606]) {
    const loom = ice ? p.rib : dry ? scale : wash
    t.box(loom, [x, 30.61, -46.495], [15.94, 1.573, 8.184])
    if (!mid) continue
    t.box(soot, [x, 31.532, -46.495], [14.552, 0.51, 7.136])
    for (let j = 0; j < 5; j++)
      t.box(bare, [x + (j - 2) * 2.862, 31.864, -46.495], [1.534, 0.498, 6.841])
    bezel(b, x, 25.933, -51.529, 14.655, 5.058, tile.vent, 0.744, back)
  }
  if (!mid) return
  for (const x of [-76.887, -53.188, -29.489, -5.79])
    bezel(b, x, 9.216, -53.367, 20.474, 14.446, tile.armour, 0.633, back)
  for (const z of [-37.351, -11.367, 14.616])
    bezel(b, -90.189, 9.822, z, 21.604, 13.767, tile.cladding, 0.811, left)
  t.box(bare, [-39, 5.701, 52.787], [36.281, 0.471, 0.454])
  if (!fine) return
  for (const x of [-53.739, -39, -24.261]) {
    t.box(p.frame, [x, 14.661, 52.81], [4.916, 0.986, 1.176], 0.139)
    t.box(b.lamp, [x, 14.187, 53.002], [4.274, 0.151, 0.588])
  }
}

// VULCAN refractory plant. Separate exhausts above the firing chambers
// leave an open slot visible from the freight elevators. The eastern
// gas bridge transfers heat across the tracks to the intake damper.
export function kiln(b: Site) {
  yard(b)
  furnace(b, -61, 106, -1)
  furnace(b, -17, b.ice ? 100.37 : b.dry ? 98.11 : 103.42, 1)
  galleries(b)
  controlHouse(b)
  gasBridge(b)
  separation(b)
}
