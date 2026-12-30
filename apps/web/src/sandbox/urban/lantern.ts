import { kerbArm } from '../citykit/roadlights/kerbArm'
import { kerbHousing, kerbChart } from '../citykit/roadlights/kerbHousing'
import { bootWeather } from '../citykit/roadlights/bootWeather'
import type { PortTheme } from '../berths/reserve'
import type { Works } from '../port/kit'
import { label, legend } from '../port/legends'
import { metal, milled, captive } from '../port/metalwork'
import { type V, type Coating, X, Y, Z } from '../vessel/geometry'
import { stock } from './terminal/profiles'

const alloy = metal.satin(0x969e9d),
  nickel = metal.turned(0xbdbfbb)
const graphite = metal.carbon(0x2a3136),
  bronze = metal.turned(0xaa6a3b)
const down: V = [0, -1, 0],
  sides = [-1, 1]
type Head = [x: number, drop: number, z: number, width: number, length: number]
type Street = {
  crown: number
  walk: number
  street: number
  path: number
  lamps: Head[]
}
const schedules: Record<PortTheme, Street> = {
  alpine: {
    crown: 8.46,
    walk: 4.35,
    street: 0xe3fff6,
    path: 0xffdeab,
    lamps: [
      [-0.093, 0.33, 2.44, 0.42, 1.09],
      [0.061, 0.26, 3.83, 0.53, 1.22],
      [0, 0.24, -1.33, 0.45, 0.78],
    ],
  },
  badlands: {
    crown: 8.83,
    walk: 4.84,
    street: 0xffdeae,
    path: 0xffb469,
    lamps: [
      [0, 0.42, 2.27, 0.64, 1.1],
      [0, 0.29, 3.84, 0.71, 1.21],
      [0, 0.33, -1.26, 0.51, 0.92],
    ],
  },
  ice: {
    crown: 7.64,
    walk: 4.19,
    street: 0xffca79,
    path: 0xffdfb2,
    lamps: [
      [0, 0.47, 2.25, 0.58, 1.19],
      [0, 0.34, 3.77, 0.51, 1.13],
      [0, 0.25, -1.22, 0.44, 0.84],
    ],
  },
}

// All three drawings share the same stations and optic centres. The small
// version is also the one that first appears while streaming a new street.
const stem = {
  alpine: metal.enamel(0x365158),
  badlands: metal.grit(0x574038),
  ice: metal.carbon(0x405162),
}
const fillet = {
  alpine: metal.satin(0x8daba5),
  badlands: metal.turned(0xc78a54),
  ice: metal.satin(0x84929f),
}

// In the pedestrian recess the driver can be replaced without exposing
// the power stalk. The ferrules sit on opposite sides of the split boot.
function service(g: Works, dry: boolean, ice: boolean) {
  const t = g.g
  const lead = dry ? bronze : alloy
  const seal = metal.elastic(0x171d1f)
  t.loft(
    seal,
    [
      [0.006, 0.389, 0.371, 0.112],
      [0.053, 0.389, 0.371, 0.112],
      [0.081, 0.374, 0.351, 0.107],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  t.loft(
    lead,
    [
      [0.177, 0.383, 0.364, 0.109],
      [0.195, 0.384, 0.363, 0.109],
      [0.226, 0.35, 0.339, 0.096],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  milled(t, seal, [0, 0.709, -0.262], 0.374, 0.603, 0.062, 0.047, 0.009, 3)
  milled(t, lead, [0, 0.709, -0.291], 0.34, 0.568, 0.032, 0.041, 0.005, 4)
  milled(t, graphite, [0, 0.647, -0.309], 0.286, 0.275, 0.028, 0.029, 0.006, 3)
  // Three circular sockets behind a downturned weather hood.
  t.box(lead, [0, 0.788, -0.332], [0.299, 0.032, 0.097], 0.009)
  for (const j of [-1, 0, 1]) {
    const x = j * 0.084
    t.pipe(nickel, [x, 0.676, -0.313], [x, 0.676, -0.341], 0.035, 16)
    t.pipe(seal, [x, 0.676, -0.337], [x, 0.676, -0.355], 0.028, 16)
    t.box(lead, [x, 0.676, -0.355], [0.032, 0.009, 0.009])
  }
  t.box(seal, [0, 0.895, -0.31], [0.202, 0.105, 0.019], 0.007)
  const status = metal.enamel(ice ? 0xff952d : dry ? 0x7ad9bd : 0xabe297)
  t.box(status, [-0.061, 0.895, -0.32], [0.044, 0.053, 0.017], 0.005)
  t.box(nickel, [0.04, 0.895, -0.319], [0.093, 0.016, 0.012])
  for (const s of sides) {
    t.pipe(lead, [s * 0.137, 0.55, -0.299], [s * 0.137, 0.55, -0.33], 0.014, 8)
    t.pipe(lead, [s * 0.137, 0.94, -0.302], [s * 0.137, 0.94, -0.329], 0.014, 8)
    t.box(lead, [s * 0.122, 0.427, -0.304], [0.028, 0.114, 0.052], 0.008)
    t.pipe(graphite, [s * 0.122, 0.404, -0.269], [s * 0.122, 0.404, -0.341], 0.016, 8)
  }
}

// Fold the bezel back to the actual sign face. The legend fills the
// opening itself; it never floats in front of a second, parallel label.
function wayfinding(g: Works, accent: Coating, y: number, s: number) {
  const t = g.g
  const front: V = [s, 0, 0]
  const ring = (x: number, h: number, w: number): V[] => [
    [x * s, y - h, w],
    [x * s, y + h, w],
    [x * s, y + h, -w],
    [x * s, y - h, -w],
  ]
  const back = ring(0.151, 0.138, 0.391),
    outer = ring(0.25, 0.138, 0.391)
  const edge = ring(0.257, 0.109, 0.378),
    inner = ring(0.244, 0.0905, 0.362)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    const outward = ([Z, Y, [0, 0, -1], down] as V[])[i]
    t.face([back[i], back[j], outer[j], outer[i]], accent, outward)
    t.face([outer[i], outer[j], edge[j], edge[i]], alloy, front)
    t.face([edge[i], edge[j], inner[j], inner[i]], graphite, front)
  }
  legend(t, s > 0 ? label.transit : label.wayOut, [s * 0.244, y, 0], 0.724, 0.181, 0.82, [0, 0, -s], Y)
}

// A service chase is visible in profile from the street. It is on
// the side of the boot, clear of the kerb lock and rear supply door.
function distribution(g: Works, theme: PortTheme, lod: number) {
  const t = g.g, p = stock[theme]
  const dry = theme === 'badlands', ice = theme === 'ice'
  for (const hand of sides) {
    const at = (x: number, y: number, z: number): V => [hand*x,y,z]
    const back = ice ? p.frame : dry ? graphite : p.dark
    t.box(back,at(.252,.686,.009),[.052,.546,.29])
    if (!lod) continue
    if (ice) {
      // Insulated riser with a recessed heat strip behind guard fins.
      t.box(fillet.ice,at(.277,.717,-.056),[.066,.525,.107])
      t.box(p.flank,at(.271,.697,.112),[.049,.482,.047])
      t.box(bronze,at(.282,.704,.049),[.014,.408,.044])
      for (const y of [.504,.884]) {
        t.box(graphite,at(.299,y,.013),[.052,.066,.293])
        if (lod===2) for (const z of [-.076,.098])
          t.pipe(nickel,at(.319,y,z),at(.338,y,z),.014,6)
      }
    } else if (dry) {
      // Removable sediment jar drawer with an overhanging catch.
      t.box(p.rib,at(.292,.601,.01),[.084,.371,.253])
      t.box(bronze,at(.316,.784,.008),[.082,.054,.272])
      t.box(p.dark,at(.339,.642,.018),[.025,.082,.162])
      t.box(alloy,at(.359,.65,.014),[.022,.036,.156])
      if (lod===2) for (const z of [-.089,.101]) {
        t.box(graphite,at(.331,.522,z),[.028,.185,.044])
        t.pipe(nickel,at(.34,.471,z),at(.358,.471,z),.019,8)
      }
    } else {
      // Wet-climate shroud drains over the lower side of the casting.
      // End the shroud inside the drip line of the bottom louvre.
      t.box(stem.alpine,at(.276,.707,.009),[.034,.39,.241])
      const steps=lod===2?6:3
      for (let i=0;i<steps;i++) {
        const y=.574+.292*i/steps
        t.beam(fillet.alpine,at(.293,y,-.092),at(.299,y+.039,.11),lod===2?.027:.042,.055)
      }
      t.box(p.flank,at(.305,.887,.014),[.08,.051,.275])
    }
  }
}

export function lantern(g: Works, theme: PortTheme, lod: number) {
  const t = g.g,
    p = stock[theme],
    ice = theme === 'ice',
    dry = theme === 'badlands'
  const { crown: h, walk: y, lamps, street, path } = schedules[theme]
  const pole = stem[theme],
    edge = fillet[theme]
  const first=t.flats.length
  kerbArm(g,theme,lod,h,y)
  const lens=t.flats.length
  for(const lamp of lamps){
    const rear=lamp[2]<0
    kerbHousing(g,theme,lod,metal.optic(rear?path:street),rear?y:h,lamp)
  }
  kerbChart(g,theme,lod,first,lens)
  // A low, draining base with a continuous side recess for the sockets.
  // Even the distance mesh carries the foundation, collar and marker:
  // those are what read from the opposite kerb behind passing traffic.
  t.loft(
    pole,
    [
      [0, 0.38, 0.36, 0.107],
      [0.19, 0.38, 0.36, 0.107],
      [0.33, 0.27, 0.277, 0.08],
      [1.09, 0.237, 0.258, 0.071],
      [1.24, 0.181, 0.19, 0.05],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  t.loft(
    p.trim,
    [
      [1.052, 0.246, 0.264, lod ? 0.079 : 0],
      [1.128, 0.242, 0.261, lod ? 0.076 : 0],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  distribution(g,theme,lod)
  if(theme==='alpine' && lod) bootWeather(g,lod)
  const sign = ice ? 2.73 : dry ? 2.38 : 2.57
  if (!lod) {
    // Carry the actual wayfinding aperture on the resident model.
    // A bare solid stripe here reads as an unlit hazard beacon.
    t.loft(
      graphite,
      [
        [sign - .238, .153, .188, 0],
        [sign - .146, .203, .409, 0],
        [sign + .151, .203, .409, 0],
        [sign + .214, .152, .181, 0],
      ],
      [0,0,0],
      [Y,X,Z],
    )
    for (const s of sides) wayfinding(g,p.trim,sign,s)
    t.box(p.dark,[0,.672,.262],[.303,.553,.075])
    t.box(graphite,[0,.709,-.262],[.374,.603,.069])
    return
  }
  // A two-sided direction finder hangs in a tapering die casting. The
  // legends are actual insets, with the gasket set behind the nickel edge.
  t.loft(
    graphite,
    [
      [sign - 0.248, 0.159, 0.191, 0.051],
      [sign - 0.172, 0.209, 0.408, 0.049],
      [sign + 0.156, 0.21, 0.413, 0.046],
      [sign + 0.237, 0.152, 0.176, 0.044],
    ],
    [0, 0, 0],
    [Y, X, Z],
  )
  for (const s of sides) wayfinding(g, p.trim, sign, s)
  for (const s of sides) {
    t.loft(
      edge,
      [
        [sign + s * 0.248 - 0.029, 0.19, 0.2, 0.061],
        [sign + s * 0.248 + 0.029, 0.19, 0.2, 0.061],
      ],
      [0, 0, 0],
      [Y, X, Z],
    )
    t.pipe(p.frame, [s * 0.156, 1.16, -0.093], [s * 0.156, sign - 0.151, -0.093], 0.035, lod === 2 ? 12 : 5)
    if (lod === 2) {
      for (const k of [1.34, sign - 0.393]) {
        t.pipe(edge, [s * 0.156, k, -0.093], [s * 0.156, k + 0.054, -0.093], 0.047, 12)
        t.box(graphite, [s * 0.133, k + 0.027, -0.093], [0.046, 0.063, 0.089], 0.007)
      }
    }
  }
  if (lod < 2) {
    // Keep the service module as an inset shadow when the near hardware
    // is unloaded. The hinges stay on the pedestrian side of the pole.
    t.box(graphite, [0, 0.709, -0.262], [0.374, 0.603, 0.069])
    t.box(edge, [0, 0.709, -0.287], [0.333, 0.564, 0.044])
    t.box(p.dark, [0, 0.672, 0.262], [0.303, 0.553, 0.075])
    return
  }
  service(g, dry, ice)
  for (const s of sides) {
    for (const z of [-0.238, 0.238]) {
      t.pipe(graphite, [s * 0.268, 0.218, z], [s * 0.268, 0.278, z], 0.049, 12)
      t.pipe(nickel, [s * 0.268, 0.263, z], [s * 0.268, 0.319, z], 0.038, 6)
    }
  }
  milled(t, graphite, [0, 0.68, 0.265], 0.316, 0.56, 0.076, 0.038, 0.009, 3)
  // A keyed disconnect faces the kerb. Leave clearance for the lock
  // barrel above the five ventilation slots.
  t.pipe(alloy, [0, 0.787, 0.299], [0, 0.787, 0.319], 0.075, 22)
  t.pipe(graphite, [0, 0.787, 0.316], [0, 0.787, 0.335], 0.062, 20)
  t.pipe(bronze, [0, 0.787, 0.333], [0, 0.787, 0.353], 0.036, 16)
  t.box(graphite, [0, 0.787, 0.353], [0.009, 0.044, 0.004])
  for (const x of [-0.122, 0.122])
    for (const d of [-0.221, 0.221]) captive(t, [x, 0.68 + d, 0.303], 0.038, false)
  for (let i = 0; i < 5; i++) t.box(alloy, [0, 0.526 + i * 0.028, 0.303], [0.213, 0.013, 0.022])
}
