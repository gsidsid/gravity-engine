import {
  Bed,
  Panel,
  X,
  Y,
  add,
  mul,
  sub,
  cross,
  normalize,
  p,
  sides,
  type Corner,
  type V,
} from './fabrication'
import { Rim, contour, arch } from './tooling'

// The windshield and its flange occupy one raked plane. The retaining
// hoop is continuous across the corners: no joints across the glass seal.
const slope = 0.831
const rise = normalize([0, 1, slope])
const inward = cross(X, rise)
const point = (x: number, y: number): V => [x, y, -0.995 + slope * y]
const along = (y: number) => y / rise[1]

function windscreen(bed: Bed) {
  const pane = new Panel(bed, point(0, 0), [X, rise, inward])
  const shape: Corner[] = [
    [-0.5, along(0.385)],
    [0.5, along(0.385)],
    [0.407, along(-0.319)],
    [-0.407, along(-0.319)],
  ]
  const rim = new Rim(pane, contour(shape, [0.119, 0.119, 0.076, 0.076], 14))
  // Laminated pane edge, two compression seals, captive metal insert,
  // broad satin pressure casting and a return onto the side window.
  rim.form(
    [0, -0.031],
    [
      [0, -0.013, p.seal],
      [0.001, -0.01, p.steelBlue, true],
      [0.003, -0.006, p.glaze, true],
      [0.003, -0.001, p.gasket],
      [0.006, 0.003, p.gasket, true],
      [0.009, 0.004, p.gasket],
      [0.01, 0.001, p.seal],
      [0.014, 0.001, p.seal],
      [0.014, 0.006, p.clamp, true],
      [0.016, 0.009, p.alloy, true],
      [0.021, 0.012, p.nickel, true],
      [0.023, 0.0125, p.gunmetal],
      [0.024, 0.0105, p.gasket],
      [0.026, 0.0105, p.gasket],
      [0.027, 0.013, p.graphite, true],
      [0.032, 0.017, p.shell, true],
      [0.039, 0.019, p.shell, true],
      [0.056, 0.019, p.shell],
      [0.058, 0.016, p.seal],
      [0.059, 0.016, p.seal],
      [0.061, 0.018, p.keeper, true],
      [0.063, 0.018, p.retainer, true],
      [0.064, 0.014, p.retainer],
      [0.066, 0.013, p.seal],
      [0.067, 0.014, p.seal],
      [0.069, 0.014, p.gasket, true],
      [0.07, 0.002, p.graphite],
      [0.074, 0.001, p.gasket],
      [0.077, -0.003, p.seal, true],
      [0.078, -0.018, p.keeper],
      [0.084, -0.024, p.graphite],
      [0.084, -0.036, p.seal],
    ],
  )
  for (const side of sides) stanchion(bed, side)
  bed.panes.push([
    point(-0.503, 0.387),
    point(0.503, 0.387),
    point(0.412, -0.321),
    point(-0.412, -0.321),
  ])
}

// The two shear splices continue across the glazing channels. The head of
// each M6 retaining screw sits below a 19 mm machined counterbore. A small
// irregular stripe of witness paint crosses the tightened fastener.
function splice(b: Panel, station: number, upper: boolean, side: number) {
  const anchor = new Panel(b.bed, b.at(0, station, 0), b.axes)
  const half = upper ? 0.069 : 0.055
  const blank: Corner[] = [
    [-0.013, -half],
    [-0.02, -half + 0.025],
    [-0.02, half - 0.034],
    [-0.009, half],
    [0.009, half],
    [0.015, half - 0.012],
    [0.015, -half + 0.018],
    [0.008, -half],
  ]
  const shape = new Rim(anchor, contour(blank, 0.004, 4))
  shape.face(p.retainer, 0.003)
  shape.form(
    [0, 0.003],
    [
      [0.001, 0.002, p.keeper, true],
      [0.002, 0, p.black],
      [0.003, -0.003, p.gasket],
    ],
  )
  const start = upper ? -0.039 : -0.029,
    end = upper ? 0.03 : 0.024
  for (const y of [start, end]) {
    anchor.disc(p.recess, -0.002, y, 0.003, 0.0097, 0.0005, 0, 0.0001, 20)
    anchor.disc(p.graphite, -0.002, y, 0.0033, 0.0096, 0.0013, 0.0077, 0.0004, 20)
    anchor.disc(p.alloy, -0.002, y, 0.0037, 0.0069, 0.0008, 0.0031, 0.0003, 24)
    anchor.disc(p.gunmetal, -0.002, y, 0.0037, 0.0056, 0.00085, 0.0031, 0.0001, 6)
    anchor.disc(p.seal, -0.002, y, 0.0036, 0.003, 0.0003, 0, 0, 6)
    if (y === start && upper === side > 0) {
      anchor.box(p.witness, 0.0044, y + 0.0004, 0.0048, 0.0088, 0.0015, 0.00034, 0.0001)
      anchor.box(p.witness, 0.0095, y + 0.0006, 0.0032, 0.0034, 0.0011, 0.0002)
    }
  }
  // Low counter-form in the middle of the keeper stiffens the plate.
  const groove = new Rim(
    anchor,
    contour(
      [
        [-0.006, -0.012],
        [-0.006, 0.009],
        [0.002, 0.009],
        [0.002, -0.012],
      ],
      0.0035,
      4,
    ),
  )
  groove.face(p.graphite, 0.0031)
  groove.form(
    [0, 0.0031],
    [
      [0.001, 0.004, p.shell, true],
      [0.003, 0.0043, p.retainer, true],
      [0.004, 0.002, p.retainer],
    ],
  )
}
function stanchion(bed: Bed, s: number) {
  const bottom = point(0.407 * s, -0.319),
    top = point(0.5 * s, 0.385)
  const tangent = normalize(sub(top, bottom)),
    out = mul(normalize(cross(tangent, inward)), s)
  const rail = new Panel(bed, add(add(bottom, mul(out, 0.047)), mul(inward, 0.019)), [
    out,
    tangent,
    inward,
  ])
  splice(rail, 0.201, false, s)
  splice(rail, 0.72, true, s)
  // One staked locator in the middle of the span.
  rail.bolt(0.001, 0.44, 0, 0.0045)
  rail.box(p.seal, -0.013, 0.456, 0.0001, 0.003, 0.316, 0.0018, 0.0006)
  rail.box(p.ridge, -0.012, 0.456, 0.001, 0.001, 0.316, 0.0009, 0.00034)
}

// Form a narrow arch between canopy and roof. Its overhang shades the
// upper edge of the laminate. The interior line recedes above the pilot.
function crown(bed: Bed) {
  const stations: V[] = [
    [-1.06, 0.189, -0.526],
    [-0.842, 0.284, -0.6],
    [-0.715, 0.335, -0.635],
    [-0.623, 0.361, -0.649],
    [-0.535, 0.373, -0.654],
    [-0.415, 0.384, -0.652],
    [-0.21, 0.391, -0.644],
    [0, 0.393, -0.643],
    [0.21, 0.391, -0.644],
    [0.415, 0.384, -0.652],
    [0.535, 0.373, -0.654],
    [0.623, 0.361, -0.649],
    [0.715, 0.335, -0.635],
    [0.842, 0.284, -0.6],
    [1.06, 0.189, -0.526],
  ]
  arch(
    new Panel(bed, [0, 0, 0]),
    stations,
    [
      [0.161, -0.13, p.carbon],
      [-0.024, -0.13, p.carbon, true],
      [-0.046, -0.094, p.shell, true],
      [-0.052, -0.05, p.gasket],
      [-0.062, -0.045, p.gasket, true],
      [-0.068, -0.039, p.keeper, true],
      [-0.069, -0.031, p.alloy],
      [-0.067, -0.024, p.graphite],
      [-0.06, -0.022, p.graphite],
      [-0.058, -0.017, p.seal],
      [-0.059, -0.013, p.seal],
      [-0.069, -0.009, p.graphite, true],
      [-0.072, -0.003, p.graphite, true],
      [-0.071, 0.016, p.graphite, true],
      [-0.065, 0.025, p.graphite, true],
      [-0.057, 0.029, p.clamp],
      [-0.055, 0.031, p.black],
      [-0.054, 0.036, p.gasket],
      [-0.055, 0.041, p.gasket],
      [-0.06, 0.044, p.fabric, true],
      [-0.061, 0.052, p.fabric, true],
      [-0.059, 0.06, p.fabric, true],
      [-0.05, 0.067, p.fabric, true],
      [-0.035, 0.07, p.fabric],
      [0.029, 0.07, p.fabric],
      [0.14, 0.019, p.carbon],
    ],
    true,
  )
  // Two shielded reading lights illuminate the upper frame, kept behind
  // its return so the pilot sees the wash but not a bare lamp.
  for (const s of sides) {
    const corner = [s * 0.296, 0.319, -0.588] as V
    const unit = new Panel(bed, corner, [X, [0, 0.8, 0.6], [0, -0.6, 0.8]])
    const edge: Corner[] = [
      [-0.053, -0.009],
      [-0.053, 0.009],
      [0.053, 0.009],
      [0.053, -0.009],
    ]
    const seat = new Rim(unit, contour(edge, 0.008, 7))
    seat.face(p.recess, 0.0005)
    seat.form(
      [0, 0.0005],
      [
        [0.003, 0.004, p.graphite, true],
        [0.006, 0.005, p.shell, true],
        [0.008, 0.004, p.shell, true],
        [0.009, -0.009, p.gasket],
      ],
    )
    const optic = new Rim(
      unit,
      contour(
        [
          [-0.036, -0.0006],
          [0.036, -0.0006],
          [0.036, 0.0034],
          [-0.036, 0.0034],
        ],
        0.002,
        4,
      ),
    )
    optic.face(p.lamp, 0.001)
    optic.form(
      [0, 0.001],
      [
        [0.0008, 0.0014, p.glaze, true],
        [0.0018, 0.0013, p.steelBlue],
        [0.0025, 0.0005, p.seal],
      ],
    )
    bed.lamps.push({ at: unit.at(0, -0.002, 0.009), size: 0.071, coat: p.lamp })
  }
}
function shoulder(bed: Bed, side: number) {
  const glass: V[] = [
    point(0.5 * side, 0.385),
    [1.12 * side, 0.29, -0.49],
    [1.17 * side, -0.387, -0.422],
    point(0.403 * side, -0.32),
  ]
  bed.panes.push([glass[0], glass[1], glass[2], glass[3]])
  const heel = point(0.443 * side, -0.32)
  const end: V = [side * 0.895, -0.294, -0.472]
  const length = Math.hypot(...sub(end, heel))
  const travel = normalize(sub(end, heel))
  const normal = normalize(cross(travel, Y))
  const up = normalize(cross(mul(normal, -1), travel))
  const width = mul(normal, side)
  const axes: [V, V, V] = [travel, width, up]
  const stations = [
    [-0.08, 0.095, 0.044, 0.011],
    [-0.018, 0.077, 0.04, 0.007],
    [0.14, 0.054, 0.036, 0.004],
    [0.39, 0.047, 0.034, 0.006],
    [0.67, 0.051, 0.036, 0.001],
    [0.89, 0.065, 0.042, -0.02],
    [1.1, 0.069, 0.049, -0.032],
  ]
  bed.g.loft(
    p.shell,
    stations.map(([t, w, d, y]) => [length * t, w, d, 0.017, 0, y]),
    heel,
    axes,
  )
  bed.g.loft(
    p.gasket,
    stations.map(([t, w, , y]) => [length * t, 0.009, 0.016, 0.005, -0.8 * w, y - 0.029]),
    heel,
    axes,
  )
  bed.g.loft(
    p.steelBlue,
    stations.map(([t, w, , y]) => [length * t, 0.003, 0.006, 0.001, -0.67 * w, y - 0.038]),
    heel,
    axes,
  )
  // The weather strip continues inside the wing of the glare shield.
  const fillet = add(heel, mul(width, 0.013))
  bed.g.loft(
    p.graphite,
    stations.map(([t, w, , y]) => [length * t, 0.61 * w, 0.029, 0.012, 0, y - 0.014]),
    fillet,
    axes,
  )
}

export function pressureFrame(bed: Bed) {
  windscreen(bed)
  crown(bed)
  for (const s of sides) shoulder(bed, s)
}
