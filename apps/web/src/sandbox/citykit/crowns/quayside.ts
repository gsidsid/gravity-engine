import { X, Y, Z } from '../../vessel/geometry'
import { type District, edge, gasket } from '../../urban/citadels/shop'
import { sides, iron, steel, zinc, copper, charcoal, seal, caution } from '../crown/shop'
import { bench, type Yard, guard, slot, traverse, lock } from './bench'

export type Fairing = [number, number, number, number, number]

// The fireproof pads are compressed into the dorsal cover by 95 mm.
// Sample each edge of each saddle. Four clamps are on the descending
// nose, one on the rising stern. Anchoring at the centre misses the taper.
export function clamp(b: District, x: number, skin: Fairing[]) {
  const j = skin.findIndex(([u]) => u > x)
  const [l, h, w, c, d] = skin[j - 1], [r, H, W, C, D] = skin[j]
  function station(u: number, rise: number, depth: number, lip: number): Fairing {
    const a = (u - l) / (r - l)
    const half = (w - c) * (1 - a) + (W - C) * a
    return [u, depth, half + lip, 0, h + d + a * (H + D - h - d) + rise]
  }
  b.t.loft(gasket, sides.map(s => station(x + s * .4785, .26, .355, .76)), [0, 194, 49])
  b.t.loft(edge, sides.map(s => station(x + s * .308, .68, .0765, .542)), [0, 194, 49])
}

// Shutter faces are served by the existing folded sheet and survey ribs.
// Keep the sweep and the inspection latch behind the shoe of the portal.
// Toe strips park below the rubber channel, clear of the dock approach.
function leaves(a: Yard, x: number, z: number, tall: number) {
  const { site:b, block, near } = a
  block(seal, x, tall * .5, z + .223, .568, tall - .519, .667)
  for (const s of sides) {
    const u = x + s * 7.578
    block(b.frame, u, 1.014, z + .173, 14.42, 1.617, .516)
    block(steel, u, .358, z + .455, 14.27, .253, .119)
    block(b.flank, x + s * .261, tall * .5, z + .533, .196, tall - .837, .206)
    if (!near) continue
    for (const h of [1.447, tall * .45, tall * .809]) {
      block(iron, x + s * .689, h, z + .258, .872, .88, .59)
      block(zinc, x + s * .494, h, z + .631, .517, .432, .172)
    }
    // Stamped inserts protect the leading corners from pallet strikes.
    for (let j = 0; j < 3; ++j) {
      const v = x + s * (12.213 + j * .902)
      block(j === 1 ? charcoal : caution, v, 1.145, z + .438, .813, .721, .08)
    }
  }
}

// Two stages of rubber snubber and a sacrificial steel nose. The original
// jamb has the interlock, optical strip and return tube inboard at 16.366.
function buffer(a: Yard, x: number, z: number, s: number) {
  const { site:b, block, near } = a
  const u = x + s * 17.686
  block(b.frame, u, 3.812, z + .843, 1.967, 7.443, 1.936)
  block(b.trim, u, 2.183, z + 2.293, 1.802, 4.113, 1.691, .14)
  block(seal, u, 1.861, z + 3.281, 1.562, 3.103, .948)
  block(zinc, u, 5.831, z + 1.847, 1.589, 2.859, .401)
  if (!near) return
  for (const y of [.776, 1.756, 2.736]) block(charcoal, u, y, z + 3.789, 1.467, .516, .303)
  block(b.trim, u, 4.265, z + 2.233, 1.683, .203, 1.067)
  block(b.dark, u, 5.702, z + 2.071, 1.129, 1.798, .189)
  block(a.light, u, 6.264, z + 2.168, .783, .25, .095)
  for (const k of sides) block(iron, u + k * .267, 5.396, z + 2.201, .391, .862, .173)
}

// The under-brow equipment changes with the weather exposure. The ice
// dock recirculates air through a perforated return over the threshold.
// Dust shutters close into paired armoured pockets. Rain runs off the
// Range header into a deep trap outside the door guides.
function weather(a: Yard, x: number, z: number, tall: number) {
  const { site:b, hot, cold, near, block } = a
  if (cold) {
    b.g.heatedFloor(() => {
      block(steel, x, .098, z + 2.197, 29.811, .133, 4.592)
      block(charcoal, x, .159, z + 4.023, 29.388, .03, .468)
      if (near) for (const p of [-11,-6,0,6,11]) block(zinc, x + p, .168, z + 4.023, .168, .019, .531)
    })
    // Leave the existing brow lettering and signal band unobstructed.
    for (const s of sides) {
      const u = x + s * 18.13
      block(b.rib, u, (tall+7.354)*.5, z + .887, 3.048, tall-7.26, 1.966)
      slot(a, u, (tall+7.414)*.5, z + 1.871, 2.351, tall-9.12)
    }
    return
  }
  for (const s of sides) {
    const u = x + s * (hot ? 17.868 : 17.436)
    if (hot) {
      block(b.line, u, tall - 6.173, z + 1.177, 2.64, 12.46, 2.707)
      for (const k of [.281, .747]) {
        block(iron, u, tall - k * 12, z + 2.539, 2.347, 2.51, .403)
        if (near) for(const h of [-.782, 0, .782])
          block(zinc, u, tall - k * 12 + h, z + 2.778, 2.079, .424, .186)
      }
    } else {
      block(iron, u, (tall + 7.4) * .5, z + .274, .773, tall - 6.96, .681)
      block(zinc, u, (tall + 7.27) * .5, z + .711, .58, tall - 6.89, .491)
      if (near) for (const y of [8.31,tall - 1.31]) block(copper, u, y, z + .647, 1.169, .471, 1.016)
    }
  }
}

// Large dry-break hose reel in a square cradle, with a pair of thrust
// bearings and a stop pawl. The idle hose turns back into the housing.
function reel(a: Yard, x: number, z: number) {
  const { block, site:b, near, g } = a
  block(iron, x, 4.962, z + .642, 9.218, 9.161, 1.521)
  block(b.line, x, 9.222, z + 1.613, 9.871, 1.343, 3.479)
  for (const s of sides) block(b.flank, x + s * 4.239, 4.138, z + 1.463, .87, 8.166, 2.31)
  g.turn(seal, [x,4.921,z], [[1.224,3.494],[2.781,3.494],[2.781,0]], near ? 28 : 14, [Z,X,Y])
  g.turn(zinc, [x,4.921,z], [[2.692,2.981],[2.924,3.071],[3.189,2.821],[3.189,2.184],[2.736,2.119]],
    near ? 28 : 14, [Z,X,Y])
  g.pipe(b.trim, [x,4.921,z + 2.578], [x,4.921,z + 3.397], .837, near ? 18 : 10)
  if (!near) return
  for (const s of sides) {
    block(iron, x + s * 1.579, 4.921, z + 2.908, 1.727, .408, .41)
    block(iron, x, 4.921 + s * 1.542, z + 2.909, .457, 1.746, .453)
  }
  g.pipe(steel, [x,4.921,z + 3.346], [x,4.921,z + 3.615], .444, 8)
  block(caution, x + 3.341, 4.468, z + 3.021, 1.233, .871, 1.081)
  block(charcoal, x + 3.901, 4.486, z + 2.594, .678, 1.681, .656)
}

// Supply bus on the heavy fitting bay. One isolated pair of conductors
// per trunk. A bolted shroud runs to the main brow above the disconnect.
function bus(a: Yard, x: number, z: number, tall: number) {
  const { block, site:b, near } = a
  block(charcoal, x, tall * .5, z + .334, 8.412, tall - .537, .827)
  for (const s of sides) {
    const u = x + s * 1.981
    block(b.flank, u, 4.233, z + 1.282, 3.687, 8.169, 1.799)
    block(b.line, u, 7.365, z + 2.248, 3.379, 1.336, .397)
    block(iron, u, 3.428, z + 2.192, 3.161, 5.12, .232)
    for (const q of sides) {
      const v = u + q * .541
      block(copper, v, tall * .5 + 4.133, z + .888, .663, tall - 8.347, .714)
      if (near) for (let k=0;k<3;k++) block(zinc,v,9.881+k*3.67,z+1.117,.983,.729,.838)
    }
    if (near) {
      block(steel, u + s * 1.043, 3.792, z + 2.381, .193, 1.049, .263)
      for (let j=0;j<4;j++) block(zinc,u,1.43+j*.295,z+2.33,2.792,.124,.126)
    }
  }
}

export function loading(b: District, x: number, z: number, tall: number) {
  const a = bench(b)
  leaves(a, x, z, tall)
  weather(a, x, z, tall)
  for (const s of sides) buffer(a, x, z, s)
  const support = x + 25.701
  if (b.id === 0) {
    // Incoming freight passes the air scrubbers on the left before returning
    // from the air exchange to the public receiving side on the right.
    const u = x - 25.633
    a.block(b.line, u, 9.847, z + .871, 9.171, 19.217, 1.958)
    slot(a,u,13.211,z + 1.884,8.235,10.555)
    slot(a,u,4.41,z + 1.878,8.231,6.029)
    lock(a,support,.089,z + .091)
  } else if (x < -110) {
    reel(a, x - 25.272, z)
    lock(a, support, .089, z + .091)
  } else if (x > 0) {
    bus(a, support, z, tall)
    lock(a, x - 24.961, .089, z + .091)
  } else {
    // Clearance testing bay. A long light trap above the man door,
    // a shorter undercut floor exhaust on the opposite side.
    lock(a, x - 24.467, .089, z + .091)
    slot(a, x - 24.467, 11.151, z + .134, 9.247, 10.259)
    slot(a, support, 4.938, z + .191, 9.427, 8.591)
  }
}

// Copper barrage. Paired flush and return headers hug the wall below
// the louvres. The inner bank is directly geared, the outer is driven
// through a lock-out enclosure. Different hardware on the same union.
export function cutoff(b: District, x: number, z: number) {
  const manual = x < 120
  const { block, g, near } = bench(b)
  const u = x + (manual ? 8.671 : -13.549)
  for (const s of sides) {
    const y = 1.981 + s * .594
    g.pipe(s < 0 ? iron : copper, [x - 34.91, y, z + .736], [x + 34.91, y, z + .736], .347, near ? 14 : 8)
    block(b.frame, x + s * 34.911, 2.004, z + .564, 2.669, 2.374, 1.339)
    if (near) block(zinc, x + s * 34.911, 1.879, z + 1.278, 1.92, 1.443, .189)
  }
  for (const k of [-29,-17,-4,16,26]) {
    const v = x + k
    block(charcoal, v, 1.952, z + .309, 1.656, 2.19, .861)
    block(b.flank, v, 1.949, z + 1.11, .671, 2.404, .349)
    block(zinc, v, 1.958, z + .811, .467, 2.372, .487)
    if (!near) continue
    for (const s of sides) g.pipe(steel, [v,1.956 + s * .841,z + 1.231], [v,1.956 + s * .841,z + 1.387], .151, 6)
  }
  block(b.dark, u, 2.051, z + .837, 4.972, 2.293, 1.869)
  block(b.line, u, 3.117, z + 1.229, 5.139, .367, 2.58)
  if (manual) {
    g.pipe(zinc, [u,1.913,z + 1.659], [u,1.913,z + 2.671], .288, near ? 16 : 9)
    g.turn(b.trim, [u,1.913,z], [[2.348,.646],[2.348,.837],[2.568,.837],[2.568,.646],[2.348,.646]],
      near ? 24 : 13, [Z,X,Y])
    block(iron,u,1.913,z + 2.446,1.462,.141,.103)
    block(iron,u,1.913,z + 2.437,.119,1.476,.137)
    if (near) for (const s of sides) {
      const v = u + s * 1.636
      block(b.flank,v,1.899,z + 1.771,1.008,1.577,.165)
      block(seal,v,2.157,z + 1.883,.718,.496,.107)
      block(s < 0 ? b.glow : caution,v,2.191,z + 1.937,.433,.112,.038)
    }
  } else {
    for (const s of sides) {
      const v = u + s * 1.17
      block(b.shell,v,1.906,z + 1.892,2.158,1.862,.591)
      block(charcoal,v,1.923,z + 2.23,1.713,1.358,.163)
      block(b.trim,v,2.409,z + 2.315,1.259,.153,.114)
      if (near) {
        block(zinc,v,1.789,z + 2.431,.219,.876,.344)
        block(caution,v,1.426,z + 2.599,.811,.22,.193)
      }
    }
  }
}

// CA switching gallery. The wall datum is z = -1. Its floor lands on
// the existing ticket hall at y = 77. Mount the walk on deep transoms
// below the original sloping bridge. Personnel enter via the middle door
// and can get to either bank without crossing a pipe or jumping a curb.
export function distribution(b: District) {
  const a = bench(b)
  const { block, near, cold, hot, g } = a
  const y = 105.52
  block(b.frame, 0, y - 1.431, 6.18, 132.86, 2.862, 14.998)
  block(iron, 0, y - 2.046, 13.443, 132.628, 1.462, 1.129)
  traverse(a, 0, y, 9.745, 130.84, 5.279)
  guard(a, 0, y, 13.19, 131.418)
  for (const s of sides) {
    guard(a, 65.722 * s, y, 6.298, 13.418, true)
    // Square return post caps both rail ends without coincident
    // flanges. The far end lands against a pressure bulkhead.
    block(b.trim,65.69*s,y+.617,13.13,.503,1.392,.761)
    block(iron,65.71*s,y+.639,-.667,.571,1.428,1.227)
  }
  block(b.line, 0, y + 5.19, .237, 15.372, 10.514, 3.261)
  lock(a, 0, y + .093, 1.889)
  block(zinc, 0, y + 7.162, 1.919, 13.05, 1.662, .368)
  for (const s of sides) {
    const x = s * 30.71
    const header = cold ? b.shell : hot ? b.flank : b.line
    block(b.dark,x,111.081,.229,37.112,68.051,3.913)
    block(header,x,141.368,2.374,37.701,7.115,4.871)
    block(b.frame,x,135.382,2.68,36.808,3.984,2.998)
    slot(a,x,122.17,2.264,32.265,19.967)
    slot(a,x,89.859,2.273,31.386,19.713)
    // Wind baffles on the dry side, a short ice apron over the louvres
    // or a slim self-draining hood in the wetter basin.
    if (hot) {
      for (const q of [-12,-6,0,6,12])
        block(b.trim,x+q,122.804,4.142,.813,20.744,3.917)
    } else if (cold) {
      block(b.trim,x,110.904,3.934,34.114,1.81,4.927)
      block(iron,x,109.897,5.972,33.412,.403,.742)
    } else {
      block(b.flank,x,132.631,3.387,35.69,.915,4.585)
      if(near)block(zinc,x,132.327,5.619,35.819,.836,.343)
    }
    for (const d of [-1,1]) {
      const u = x + d * 18.497
      block(b.rib,u,111.509,1.913,2.956,69.438,6.402)
      block(b.frame,u,90.168,5.739,2.637,26.819,6.862)
      block(zinc,u,101.518,9.82,2.133,3.174,6.731)
      if(near) {
        for (const h of [86.817,98.201,115.087,131.177])
          block(b.frame,u,h,5.089,3.403,1.911,1.347)
        block(steel,u,111.976,5.228,.517,68.759,.551)
      }
    }
    const trunk = s * 58.873
    block(iron,trunk,110.417,-.133,11.832,67.08,2.753)
    block(header,trunk,135.06,1.779,12.931,17.107,5.741)
    block(b.frame,trunk,83.527,3.81,12.685,13.121,10.08)
    const count = cold ? 1 : hot ? 3 : 2
    for (let j = 0; j < count; ++j) {
      const u = trunk + (j - (count - 1) * .5) * (hot ? 3.11 : 4.791)
      const r = cold ? 2.597 : hot ? 1.212 : 1.617
      g.pipe(cold ? b.rib : hot ? iron : copper,[u,89.87,3.019],[u,127.05,3.019],r,near?18:10)
      if(near)for (const h of [92.977,100.129,112.477,124.492])
        g.pipe(zinc,[u,h-.532,3.019],[u,h+.532,3.019],r*1.141,14)
    }
    if(near) {
      slot(a,trunk,135.481,4.677,9.514,12.394)
      block(iron,trunk,87.118,8.931,9.738,3.314,.713)
      block(zinc,trunk,86.649,9.304,8.717,.437,.177)
    }
    block(charcoal,x,102.802,13.174,18.136,.759,1.072)
    block(a.light,x,102.433,13.302,16.719,.222,.553)
  }
}
