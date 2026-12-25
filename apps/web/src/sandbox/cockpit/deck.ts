import {
  Bed,
  Panel,
  X,
  Y,
  add,
  mul,
  normalize,
  cross,
  p,
  sides,
  type V,
  type Corner,
  type Coating,
} from './fabrication'
import { Rim, contour, arch } from './tooling'
import { plot as display, secondaryFace } from './face'

// The plot lies under the pilot's forearms. The outboard avionics toe in
// to face the seat. All three screens have a structural outer flange, a
// shadowed re-entrant throat, a glass edge and a replaceable dust seal.
function instrument(panel: Panel, outline: Corner[], glass: Coating, plot = false) {
  const opening = new Rim(panel, contour(outline, plot ? 0.014 : 0.018, 8))
  opening.face(glass, 0)
  opening.form(
    [0, 0],
    [
      [0.001, 0.001, p.glaze, true],
      [0.002, 0.0012, p.gasket],
      [0.003, 0.003, p.gasket],
      [0.0035, 0.007, p.graphite, true],
      [0.004, 0.009, p.graphite, true],
      [0.006, 0.01, p.keeper],
      [0.007, 0.01, p.gasket],
      [0.007, 0.012, p.seal, true],
      [0.009, 0.014, p.black, true],
      [0.012, 0.0148, p.black, true],
      [0.017, 0.0148, p.black, true],
      [0.021, 0.014, p.black, true],
      [0.024, 0.011, p.graphite, true],
      [0.025, 0.006, p.graphite],
      [0.026, -0.001, p.gasket],
      [0.03, -0.003, p.gasket],
      [0.034, -0.005, p.shell, true],
      [0.039, -0.011, p.shell, true],
      [0.042, -0.019, p.graphite, true],
      [0.044, -0.06, p.graphite],
      [0.044, -0.155, p.seal],
    ],
    plot ? 0 : panel.origin[0] < 0 ? 1 : 2,
  )
}
function center(bed: Bed) {
  const paneUp = normalize([0, display.slope, -1])
  const face = new Panel(bed, display.center, [X, paneUp, cross(X, paneUp)])
  const field: Corner[] = [
    [-0.204, display.upper],
    [0.204, display.upper],
    [display.halfWidth, 0.318],
    [display.halfWidth, -0.229],
    [0.188, display.lower],
    [-0.188, display.lower],
    [-display.halfWidth, -0.229],
    [-display.halfWidth, 0.318],
  ]
  instrument(face, field, p.matte, true)
  for (const side of sides) {
    face.bolt(side * 0.233, 0.297, 0.0143, 0.0032)
    face.bolt(side * 0.233, -0.174, 0.0143, 0.0032)
  }
}
function secondary(bed: Bed, side: number) {
  const { center, normal, across, vertical, toPanel, silhouette } = secondaryFace(side)
  const panel = new Panel(bed, center, [across, vertical, normal])
  instrument(panel, silhouette.map(toPanel), side < 0 ? p.attitude : p.propulsion)
  // Flush heads secure each display at the high side of its reveal.
  const [a, b] = toPanel(silhouette[0]),
    [c, d] = toPanel(silhouette[1])
  const len = Math.hypot(c - a, d - b)
  for (const t of [0.135, 0.885]) {
    const u = (1 - t) * a + t * c - (side * 0.014 * (d - b)) / len,
      v = (1 - t) * b + t * d + (side * 0.014 * (c - a)) / len
    panel.bolt(u, v, 0.0148, 0.0032)
  }
}

// A single rolled glare shield joins the pressure sill and the instrument
// carrier. Its shallow center lets the pilot see the target above the plot.
// The outboard shoulders sweep rearward to shade the angled side displays.
function cowl(bed: Bed) {
  const { g } = bed
  const half: V[] = [
    [0, -0.338, -1.253],
    [0.176, -0.338, -1.251],
    [0.229, -0.336, -1.248],
    [0.247, -0.335, -1.239],
    [0.271, -0.33, -1.211],
    [0.295, -0.322, -1.157],
    [0.334, -0.31, -1.088],
    [0.382, -0.3, -1.019],
    [0.436, -0.291, -0.963],
    [0.512, -0.282, -0.903],
    [0.588, -0.275, -0.838],
    [0.668, -0.281, -0.763],
    [0.741, -0.302, -0.669],
    [0.852, -0.352, -0.53],
    [1.014, -0.414, -0.418],
  ]
  const stations: V[] = [
    ...half
      .slice(1)
      .reverse()
      .map(([x, y, z]): V => [-x, y, z]),
    ...half,
  ]
  arch(new Panel(bed, [0, 0, 0]), stations, [
    [-0.44, -0.161, p.seal],
    [-0.038, -0.154, p.seal, true],
    [-0.003, -0.111, p.seal, true],
    [0.01, -0.076, p.graphite],
    [0.011, -0.066, p.gasket],
    [0.009, -0.062, p.gasket],
    [0.013, -0.057, p.fabric, true],
    [0.019, -0.045, p.fabric, true],
    [0.02, -0.009, p.fabric, true],
    [0.015, 0.021, p.fabric, true],
    [0.01, 0.03, p.fabric, true],
    [0.003, 0.035, p.fabric],
    [-0.001, 0.036, p.stitch],
    [-0.004, 0.036, p.gasket],
    [-0.009, 0.034, p.gasket],
    [-0.01, 0.028, p.graphite],
    [-0.026, 0.028, p.graphite, true],
    [-0.041, 0.023, p.carbon, true],
    [-0.09, 0.02, p.carbon],
    [-0.44, 0.02, p.carbon],
  ])
  // The deeper bridge is hidden except in the gap between display flanges.
  g.box(p.carbon, [0, -0.644, -0.821], [2.14, 0.204, 0.854], 0.032)
}
export function consoleDeck(bed: Bed) {
  cowl(bed)
  center(bed)
  for (const side of sides) {
    secondary(bed, side)
    sillEnd(bed, side)
  }
}

// The pressure shell continues into two padded arm bolsters, much nearer
// the pilot than the panel openings. A supply eyeball to port and a broad
// screened return to starboard share the same removable end casting.
function sillEnd(bed: Bed, side: number) {
  const normal = normalize([-0.64 * side, 0.343, 0.72])
  const tangent = normalize(cross(Y, normal)),
    up = cross(normal, tangent)
  const center: V = [0.542 * side, -0.302, -0.57]
  const panel = new Panel(bed, center, [mul(tangent, side), up, normal])
  const outline: Corner[] = [
    [-0.057, -0.162],
    [-0.058, 0.017],
    [-0.043, 0.048],
    [-0.01, 0.066],
    [0.13, 0.061],
    [0.23, -0.008],
    [0.219, -0.166],
  ]
  const bolster = new Rim(panel, contour(outline, [0.036, 0.027, 0.018, 0.022, 0.066, 0.048, 0.02], 6))
  bolster.face(p.graphite, 0)
  bolster.form(
    [0, 0],
    [
      [0.002, -0.001, p.shell, true],
      [0.003, -0.004, p.keeper],
      [0.004, -0.006, p.gasket],
      [0.006, -0.007, p.seal],
      [0.008, -0.001, p.black, true],
      [0.013, 0.001, p.fabric, true],
      [0.017, 0, p.fabric, true],
      [0.021, -0.004, p.fabric, true],
      [0.024, -0.01, p.fabric, true],
      [0.025, -0.018, p.fabric],
      [0.025, -0.026, p.fabric],
      [0.024, -0.028, p.stitch],
      [0.025, -0.03, p.fabric],
      [0.027, -0.053, p.fabric, true],
      [0.026, -0.105, p.fabric],
      [0.018, -0.157, p.carbon],
      [0.008, -0.221, p.carbon],
    ],
  )
  if (side < 0) {
    // An annular ball seat keeps the vanes below the collision-safe collar.
    // The stepped lip is turned metal. The reddish ring is the inner seal.
    const profile: Corner[] = [
      [0, 0.043],
      [0.001, 0.043],
      [0.003, 0.041],
      [0.005, 0.036],
      [0.011, 0.033],
      [0.013, 0.031],
      [0.013, 0.029],
      [0.009, 0.026],
      [0.006, 0.023],
      [0.002, 0.021],
    ]
    bed.g.turn(p.graphite, center, profile, 40, panel.spindle)
    panel.disc(p.gasket, 0, 0, 0.0001, 0.0435, 0.001, 0.039, 0.0003, 36)
    panel.disc(p.keeper, 0, 0, 0.004, 0.038, 0.0016, 0.0355, 0.00054, 36)
    panel.disc(p.gunmetal, 0, 0, 0.011, 0.033, 0.0015, 0.0312, 0.00049, 36)
    panel.disc(p.alloy, 0, 0, 0.0128, 0.031, 0.0016, 0.028, 0.00057, 36)
    panel.disc(p.oxide, 0, 0, 0.009, 0.026, 0.001, 0.024, 0.0003, 32)
    panel.disc(p.recess, 0, 0, 0.002, 0.021, 0.001, 0, 0, 28)
    panel.disc(p.keeper, 0, 0, 0.004, 0.022, 0.002, 0.019, 0.0005, 32)
    const ang = -0.37
    const across = add(mul(tangent, Math.cos(ang)), mul(up, Math.sin(ang)))
    const blade = new Panel(bed, center, [across, cross(normal, across), normal])
    for (let i = -2; i <= 2; i++) {
      const h = 0.0069 * i
      const width = 2 * Math.sqrt(0.0195 * 0.0195 - h * h)
      blade.box(p.graphite, 0, h, 0.0044, width, 0.0014, 0.003, 0.0004)
      blade.box(p.clamp, 0, h, 0.0059, width, 0.0009, 0.0005, 0.00016)
    }
    blade.box(p.graphite, -0.004, 0, 0.006, 0.003, 0.036, 0.0016, 0.0006)
    blade.box(p.keeper, -0.004, 0.003, 0.007, 0.004, 0.01, 0.0017, 0.00065)
  } else {
    const port = new Rim(
      panel,
      contour(
        [
          [-0.039, -0.031],
          [-0.04, 0.021],
          [-0.021, 0.037],
          [0.05, 0.037],
          [0.048, -0.031],
        ],
        0.009,
      ),
    )
    port.face(p.recess, 0.00045)
    port.form(
      [0, 0.00045],
      [
        [0.002, 0.004, p.black, true],
        [0.003, 0.005, p.gunmetal, true],
        [0.005, 0.005, p.graphite, true],
        [0.007, 0.003, p.graphite],
        [0.008, 0, p.seal],
      ],
    )
    for (let i = 0; i < 7; i++) {
      const y = 0.03 - 0.009 * i
      const a = i === 0 ? -0.029 : -0.038
      panel.box(p.graphite, (a + 0.049) / 2, y, 0.0022, 0.049 - a, 0.0038, 0.003, 0.001)
      panel.box(p.gunmetal, (a + 0.049) / 2, y - 0.0015, 0.0039, 0.049 - a, 0.0008, 0.001, 0.00028)
    }
    panel.box(p.gunmetal, 0.017, 0.003, 0.004, 0.003, 0.067, 0.002, 0.0006)
    panel.box(p.black, -0.016, 0.004, 0.004, 0.002, 0.063, 0.0018, 0.0004)
  }
  for (const [x, y] of [
    [-0.035, 0.032],
    [-0.045, -0.04],
    [0.037, 0.05],
  ]) {
    panel.bolt(x, y, 0, 0.0033)
  }
}
