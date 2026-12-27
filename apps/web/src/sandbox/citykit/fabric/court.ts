import type { Drawing } from '../../urban/estates/drawing'
import { type Plot, type Rig, rig, pair, iron, copper, sill, boot, chalk } from './service.ts'

// Everything is dimensioned from the lobby roof. No suspended sill or
// inclined sheet is needed to bring the cladding down to a post head.
type Span = { a: number; d: number; end: number; row: number; bays: number; underside: number }

function colonnade(r: Rig, bay: Span) {
  const { block, casework, shell, near, cold, hot, shop } = r
  const { end, row, bays, d, underside: y } = bay
  const web = cold ? .334 : hot ? .186 : .243
  const depth = cold ? .349 : hot ? .427 : .257
  for (let i = 0; i <= bays; i++) {
    const terminal = i === 0 || i === bays
    const x = end * (2 * i / bays - 1)
    for (const side of pair) {
      const z = row * side
      // Boot, mullion and transverse bearer overlap by a short tenon.
      block(hot ? r.s.concrete : shell, x, y / 2, z, web, y + .054, depth)
      if (terminal || near)
        casework(iron, x, z, web + .147, depth + .12, -.014, cold ? .39 : .221, .058, near ? .023 : 0)
      if (hot) {
        // A shaded chase on the outboard edge of each concrete fin.
        block(iron, x, y * .523, z + side * .212, .104, y * .881, .082)
      }
      if (near && terminal) {
        block(shop.band, x, y - .186, z, web + .046, .128, depth + .04)
        block(sill, x, .154, z + side * (depth / 2 + .061), web * .61, .076, .032)
      }
    }
    block(iron, x, y + .13, 0, web + .109, .26, 2 * d - .132)
    // Crosshead strip lights are recessed, away from the perimeter walk.
    if (terminal || (near && i % 2 === 0))
      block(shop.light, x, y - .017, 0, .094, .048, Math.min(2.54, row * 1.11))
  }
}

// Two equal flat rain trays drain to a protected seam. A boxed outlet at
// the end bearer takes the collector across to the rear downpipe.
function catchment(r: Rig, bay: Span) {
  const { block, casework, roof, near, h } = r
  const { a, d, end, row, bays, underside: y } = bay
  const gap = Math.min(.215, d * .103)
  block(copper, 0, h - .207, 0, 2 * a - .084, .108, 2 * gap + .136)
  for (const side of pair) {
    const z = side * (d + gap) / 2
    casework(roof, 0, z, 2 * a, d - gap, h - .276, h - .052, .215, .037)
    block(r.shop.paint, 0, h - .038, side * (d - .152), 2 * a - .57, .076, .107)
    if (near) for (let i = 1; i < bays; i++) {
      block(sill, end * (2 * i / bays - 1), h - .05, z, .048, .046, d - gap - .428)
    }
  }
  const outlet = .314 - end
  block(iron, outlet, y + .124, -row / 2, .215, .279, row + .178)
  block(copper, outlet, y / 2, -row, .161, y + .071, .17)
  casework(r.s.back, outlet, -row, .234, .34, -.018, .308, .042)
  if (near) for (const level of [.612, y - .467])
    block(sill, outlet - .09, level, -row, .387, .072, .207)
}

// A snow-bearing warm roof. The two rooflights have separate raised curbs
// and a central maintenance strip. The rear glass wall stops at the posts.
function snowHall(r: Rig, bay: Span) {
  const { block, casework, h, shop, near } = r
  const { a, end, d, row, underside: y } = bay
  casework(iron, 0, 0, 2 * a, 2 * d, h - .278, h - .161, .277)
  casework(shop.paint, 0, 0, 2 * a - .073, 2 * d - .073, h - .174, h - .087, .23, .034)
  const light = Math.min(end * .794, 7.4)
  const width = Math.min(d * .985, 2.516)
  for (const side of pair) {
    const x = side * (end - light / 2 - .258)
    casework(boot, x, 0, light, width, h - .101, h - .029, .183)
    casework(shop.pane, x, 0, light - .153, width - .161, h - .041, near ? h - .016 : h, .132)
    if (near) {
      const lites = Math.ceil(light / 1.48)
      for (let j = 1; j < lites; j++)
        block(sill, x + light * (j / lites - .5), h - .021, 0, .054, .042, width - .035)
    }
  }
  block(r.s.p.frame, 0, .238, -row, 2 * end, .244, .232)
  block(shop.pane, 0, (y + .328) / 2, -row, 2 * end - .055, y - .315, .081)
  block(shop.band, 0, 1.065, -row + .044, 2 * end - .121, .054, .035)
  if (near) block(r.pipe, 0, .441, -row + .078, 2 * end - .139, .114, .128)
}

// Suspended dust shades with a continuous exhaust slot between blades.
// The leading edges get replaceable sacrificial strips in the near model.
function shadeBank(r: Rig, bay: Span) {
  const { d, a, end, row, underside: y } = bay
  const { block, casework, h, near } = r
  const n = Math.min(9, Math.max(4, Math.ceil(2 * d / .947)))
  const pitch = 2 * d / n
  const width = pitch * .816
  for (let i = 0; i < n; i++) {
    const z = pitch * (i + .5) - d
    casework(i === 0 || i === n - 1 ? r.shell : r.roof, 0, z, 2 * a, width, h - .279, h, .129, .034)
    if (near) block(chalk, 0, h - .121, z + width / 2, 2 * a - .379, .064, .037)
  }
  // A filter trunk and louvred intake occupy just the leeward corner.
  block(r.s.p.flank, 0, y - .121, -row, 2 * end + .025, .272, .323)
  const x = end - .745
  casework(iron, x, -row, 1.147, .474, -.022, y - .175, .081)
  block(r.s.p.rib, x, y * .532, .244 - row, .913, y * .559, .061)
  if (near) for (let i = 0; i < 5; i++)
    block(sill, x, y * (.342 + i * .096), .279 - row, .769, .057, .079)
}

// Two discrete fittings leave a break in the walk. The spine of the
// colonnade remains open all the way through, even on 4.32 m strips.
function serviceEdge(r: Rig, bay: Span) {
  const { block, casework, shop, near, width, s } = r
  const { d, end } = bay
  const z = (d + width / 2) / 2
  const w = Math.min(width * .121, .781)
  const x = end * .506, length = Math.min(end * .736, 3.44)
  const industrial = s.lease.use === 3
  const deck = industrial ? .829 : .44
  // Dispatch scale or a cantilevered waiting bench with a recessed toe.
  casework(iron, -x, z, length - .317, w * .726, -.021, deck - .081, .092)
  casework(industrial ? sill : shop.insulator, -x, z, length, w, deck - .1, deck, .088, .023)
  if (!industrial) {
    block(shop.paint, -x, deck + .156, z + w * .365, length - .222, .357, .091)
    if (near) for (const side of pair)
      block(sill, -x + side * (length * .5 - .226), deck + .085, z, .064, .19, w * .817)
  } else {
    block(boot, -x, deck + .016, z, length - .194, .063, w * .818)
    if (near) for (const side of pair)
      block(r.caution, -x + side * (length * .5 - .146), deck + .046, z, .067, .031, w * .719)
  }

  // Exchange lockers on service plots, short heated charging pedestal on
  // domestic ones. Readers face inward so they can be used under cover.
  const service = industrial || s.lease.use === 1
  const l = service ? length : Math.min(length, 1.387)
  const h = service ? 1.646 : 1.051
  casework(r.shell, x, z, l, w, -.019, h, .106, .041)
  const face = z - w / 2
  block(iron, x, h * .489, face, l - .274, h - .335, .047)
  const num = service ? 3 : 1
  for (let j = 0; j < num; j++) {
    const pitch = (l - .331) / num
    const px = x + pitch * (j - (num - 1) * .5)
    block(service ? s.ceramic : shop.pane, px, h * .494, face - .031, pitch - .031, h - .401, .042)
    if (near) block(sill, px, h * .472, face - .064, pitch * .309, .062, .054)
  }
  block(shop.light, x - l * .179, h - .111, face - .013, l * .387, .049, .042)
}

export function publicCourt(s: Drawing, f: Plot) {
  if (f.width < 4.32 || f.length < 8.17) return
  const h = s.cold ? 3.933 : s.lease.use === 3 ? 3.164 : 3.495
  const a = Math.min(f.length * .456, 23.1), d = Math.min(f.width * .348, 6.792)
  const end = a - .427
  const bays = Math.max(2, Math.min(9, Math.ceil(2 * end / (s.cold ? 5.12 : s.hot ? 6.67 : 5.83))))
  const bay = { a, d, end, row: d - .36, bays, underside: h - .52 }
  const r = rig(s, f, h)
  colonnade(r, bay)
  if (s.cold) snowHall(r, bay)
  else if (s.hot) shadeBank(r, bay)
  else catchment(r, bay)
  serviceEdge(r, bay)
}
