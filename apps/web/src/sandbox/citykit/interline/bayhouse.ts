import { type Bay, alloy, glow, guide, liftX, pearl } from './bayframe'
import { hands, boot, steel, tie, ochre } from './section'
import { label, legend } from '../../port/legends'

function guides(d: Bay) {
  const { ground, roof, narrow, block, p, post, t, mid, fine } = d
  const half = narrow ? 6.567 : 13.072
  // Each rail is common to the two adjacent cars. Nothing crosses
  // the shaft opening between the lower sill and the motor floor.
  for (const s of hands) for (const rail of d.uprights) {
    const z = rail * s
    for (const a of hands) {
      const x = liftX + a * 4.083
      post(p.frame, x, z, ground, roof + .121, .651, .348, .072)
      if (mid) post(steel, x, z, ground + .067, roof - .165, .34, .397, .041)
      if (fine) post(boot, x - a * .368, z, ground + .119, roof - .721, .239, .236, .048)
    }
    block(p.frame, liftX, ground + .697, z, 11.379, 1.394, .319)
    block(d.trim, liftX, 5.839, z, 11.648, .561, .337)
    if (!mid) continue
    // The structural ties flank the entire 4.99 m carrier envelope.
    const count = Math.max(2, Math.ceil(-ground / 28))
    for (let j = 0; j < count; j++) {
      const y = ground * (j + .5) / count
      block(alloy, liftX, y, z, 9.378, .473, .303)
      if (fine && (j === 0 || j === count - 1)) for (const a of hands)
        t.beam(p.rib, [liftX + a * 4.062, y - 2.211, z], [liftX + a * 1.837, y + .014, z],
          .299, .288)
    }
  }
  block(p.frame, liftX, 5.854, 0, 9.88, .569, half * 2)
  for (const s of hands)
    block(steel, -19.191, 5.571, s * (narrow ? 3.35 : 9.9), .665, 1.384, 2.812, .112)
  block(d.body, liftX, 6.464, 0, 11.37, .933, half * 2 + 1.314, .162)
  if (!narrow) {
    block(p.rib, liftX, 7.451, 0, 11.798, 1.271, half * 2 + 1.406, .219)
    for (const z of d.lanes) block(p.frame, liftX, 8.132, z, 9.825, .824, 4.687)
  }
}

function support(d: Bay) {
  const { t, block, post, ground, edge, body, narrow, rail, p, roof, mid, fine } = d
  const base = rail ? -17.465 : narrow ? -5.494 : -6.279
  const width = narrow ? 9.714 : 20.327
  // An open slot behind the lifts exposes the full rise from grade.
  // The core sits directly under the incoming truss, including the
  // metro's deep box, and meets the lower stop at the two heel blocks.
  post(body, 4.661, 0, ground, base, 24.528, width, narrow ? .945 : 1.863)
  block(p.frame, 4.382, base - 1.104, 0, 26.287, 1.741, width + 3.267, .461)
  block(body, 4.939, ground + 2.646, 0, 26.868, 5.292, width + 3.817, .667)
  for (const s of hands) {
    const z = edge * s
    for (const x of [-19.32, -7.237, 14.714]) {
      post(body, x, z, ground, roof + .457, 2.966, 3.383, .519)
      if (!mid) continue
      post(p.frame, x, z + s * 1.654, ground + .584, roof + .184, 1.174, .508, .127)
      post(steel, x, z + s * 1.919, ground + .897, roof - .334, .314, .159, .038)
    }
    block(p.frame, -.89, ground + .904, z, 39.985, 1.808, 3.774, .329)
    block(body, -1.675, ground + 2.684, s * (width / 2 + 1.983),
      12.711, 5.368, narrow ? 4.79 : 8.78, .463)
    block(p.frame, -1.099, roof - .67, z, 38.946, 1.654, 2.996, .197)
    const count = Math.max(1, Math.floor((base - ground) / 44))
    for (let i = 0; i < count; i++) {
      const y = ground + (base - ground) * (i + .5) / count
      block(p.frame, -1.746, y, z, 37.934, 1.133, 3.653)
      if (!mid) continue
      block(p.rib, 4.467, y + .483, (edge + width * .5) * s * .5,
        23.477, .982, edge - width * .5 + 1.561)
      t.beam(d.trim, [-19.204, y - 6.162, z], [-13.034, y + .008, z], 1.071, 1.393)
      t.beam(p.rib, [-7.274, y + 5.681, z], [-12.999, y - .044, z], 1.041, 1.596)
      if (!fine) continue
      block(steel, -1.789, y + .728, z + s * 1.776, 37.277, .453, .672)
      block(ochre, -13.42, y + .812, z + s * 2.093, 4.707, .196, .121)
    }
    if (!mid) continue
    const chase = s * (width * .5 + .26)
    post(d.trim, 3.685, chase, ground + 3.355, base - .364, 6.014, .923, .246)
    for (const k of hands)
      t.pipe(d.cold ? pearl : steel, [4.191 + k * 1.389, ground + 3.49, chase + s * .648],
        [4.191 + k * 1.389, base - .857, chase + s * .648], .473, fine ? 12 : 6)
  }
}

function engines(d: Bay) {
  const { t, p, cold, dry, narrow, roof, trim, block, fine, mid } = d
  const h = narrow ? 10.143 : cold ? 15.071 : dry ? 14.768 : 14.339
  const half = narrow ? 7.82 : 14.957
  // The lift engines occupy the landward building. A lower, open
  // inspection canopy continues over the roll-on lanes.
  block(p.frame, -1.432, roof, 0, 38.594, .994, 2 * d.edge + 1.167, .179)
  block(d.body, liftX, (roof + h) * .5, 0, 11.883, h - roof, 2 * half, .382)
  block(trim, liftX, h - .169, 0, 12.411, .659, 2 * half + .591, .18)
  for (const s of hands) {
    const z = s * half
    if (cold) {
      block(pearl, -1.925, roof + 1.337, z, 33.924, 2.832, 1.927, .354)
      block(p.frame, -1.839, roof + 2.659, z, 34.411, .459, 2.215, .158)
    } else if (dry) {
      block(p.frame, -1.26, roof + 1.087, z, 33.798, 2.217, .917, .316)
      block(trim, -1.35, roof + 2.026, z, 34.237, .499, 1.393)
    } else {
      block(p.rib, -1.665, roof + .533, z, 35.827, .468, 1.873, .151)
      block(p.frame, -1.978, roof + 2.223, z, 34.912, .531, 1.101)
      for (const x of [-7, 1, 9]) {
        block(steel, x, roof + 1.483, z, .515, 2.047, .499)
        t.beam(steel, [x, roof + .634, z], [x + 1.735, roof + 2.369, z], .366, .433)
      }
    }
    if (!mid) continue
    const y = h - (narrow ? 1.481 : 1.914)
    block(boot, -7.836, y, z * .481, .442, narrow ? 1.513 : 2.691, half * .885, .157)
    for (let i = 0; i < (narrow ? 3 : 6); i++) {
      block(i === 0 ? trim : alloy, -7.543, y + (i - (narrow ? 1 : 2.5)) * .396,
        z * .481, .568, .173, half * .84)
    }
    for (const x of [-6, 3, 12]) {
      block(tie, x, roof - .605, z * .53, .927, .494, half * .842)
      block(guide, x, roof - .859, z * .53, .203, .095, half * .597)
    }
    if (!fine) continue
    // A set of covered roof drives with a retained bearing at both ends.
    for (const x of [-17.719, -14.179, -10.639]) {
      block(steel, x, h + .136, z * .617, 2.027, .497, half * .585, .101)
      t.pipe(tie, [x, h + .394, z * .397], [x, h + .394, z * .814], .272, 12)
      for (const e of [.409, .8]) block(p.frame, x, h + .428, z * e, .944, .692, .427, .073)
    }
  }
  if (!mid) return
  for (const z of d.lanes) {
    const incoming = z < 0
    const at = incoming ? label.lift : label.wayOut
    block(tie, -8.186, 5.864, z, .523, 1.112, 4.384, .123)
    // The face returns into the backing on all four edges.
    legend(t, at, [-7.853, 5.873, z], 3.45, .763, .78, [0, 0, -1])
    for (const s of hands) {
      block(steel, -7.93, 5.873 + s * .394, z, .189, .062, 3.573)
      block(incoming ? guide : glow, -7.945, 5.874, z + s * 1.943, .302, .696, .116)
    }
  }
}

export function shaftHouse(d: Bay) {
  guides(d)
  support(d)
  engines(d)
}
