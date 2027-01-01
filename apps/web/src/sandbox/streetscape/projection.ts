import { streetInstance, yaw } from './instance.wgsl.ts'
import type { District } from '../simulation/sites'
import {
  Shell,
  X,
  Y,
  Z,
  type Coating,
  type V,
  add,
  sub,
  mul,
  cross,
  unit,
  dot,
} from '../vessel/geometry'
import { ticket } from './placement'

const wall: Coating = [0x3baec3, 0, 1],
  edge: Coating = [0x72dfe1, 0, 2]
const pad: Coating = [0xff9d47, 0, 3],
  ray: Coating = [0x679bff, 0, 4]
const skin: Coating = [0x4a9df5, 0, 5],
  rim: Coating = [0x4fefff, 0, 6]
const cabin: Coating = [0xffc277, 0, 7],
  turbine: Coating = [0x50cfff, 0, 8]

// Handful of analytic radiance splats around the lens and individual
// turbine apertures. Their solid-angle falloff is evaluated per view.
function gleam(g: Shell, point: V, span: number, rgb: number, tag: number) {
  const h = span * 0.5
  g.face(
    [add(point, [-h, -h, 0]), add(point, [h, -h, 0]), add(point, [h, h, 0]), add(point, [-h, h, 0])],
    [rgb, span, tag],
    Z,
    undefined,
    0,
  )
}

// A desk-scale district model. Preserve horizontal survey proportions
// and compress only elevation to fit below the projected shuttle.
function district(g: Shell, d: District) {
  const fit = 0.947 / Math.max(d.halfX, d.halfZ)
  const rise = Math.min(0.468 / Math.max(...d.blocks.map((b) => b[4])), fit * 1.64)
  const narrow = d.halfZ > d.halfX
  const point = (x: number, z: number, h: number): V =>
    narrow
      ? [fit * (z - d.z), 0.216 + h * rise, -fit * (x - d.x)]
      : [fit * (x - d.x), 0.216 + h * rise, fit * (z - d.z)]
  for (const [x, z, w, l, h] of d.blocks) {
    // Split each silhouette at a service podium and chamfer the corners.
    const r = Math.min(w, l) * 0.21
    const corners = [
      [-w, -l + r],
      [-w + r, -l],
      [w - r, -l],
      [w, -l + r],
      [w, l - r],
      [w - r, l],
      [-w + r, l],
      [-w, l - r],
    ]
    let lower: V[] = []
    for (const [e, v] of [
      [0, 1],
      [0.23, 1],
      [0.33, 0.714],
      [0.895, 0.714],
      [1, 0.572],
    ]) {
      const upper = corners.map(([a, b]) => point(x + a * v, z + b * v, h * e))
      if (lower.length) {
        for (let i = 0; i < 8; i++) {
          const j = (i + 1) % 8
          g.face([lower[i], lower[j], upper[j], upper[i]], wall, sub(upper[i], point(x, z, h * e)))
          if (e === 1 || e === 0.23) g.beam(edge, upper[i], upper[j], 0.0035)
        }
      }
      lower = upper
    }
    g.face(lower, wall, Y)
  }
  for (const [x, z, w, l, h] of d.spans ?? [])
    g.box(edge, point(x, z, h), [fit * 2 * (narrow ? l : w), 0.011, fit * 2 * (narrow ? w : l)])
  if (d.hub && d.pad) {
    const hub = point(...d.hub, 0)
    const radius = d.pad * fit
    g.turn(
      pad,
      hub,
      [
        [0.012, radius],
        [0.028, radius],
        [0.029, radius * 0.79],
      ],
      8,
      [Y, X, Z],
      Math.PI / 8,
      (Math.PI * 17) / 8,
    )
    g.turn(
      pad,
      hub,
      [
        [0.012, radius * 0.52],
        [0.014, radius * 0.42],
        [0.015, 0],
      ],
      8,
      [Y, X, Z],
    )
    if (d.stop) g.beam(pad, hub, point(...d.stop, 0), 0.018)
  }
  for (const s of [-1, 0, 1]) gleam(g, [s * 0.312, 0.031, 0], 0.947, 0x43dbfc, 10)
  gleam(g, [0, 0.273, 0], 1.31, 0x2894f1, 11)
  // Elliptic projection fans, expanded from the optical rail below.
  for (const s of [-1, 1]) {
    g.face(
      [
        [-0.431, 0.01, s * 0.136],
        [0.431, 0.01, s * 0.136],
        [1.1, 0.49, s * 0.598],
        [-1.1, 0.49, s * 0.598],
      ],
      ray,
      [0, 0, s],
      undefined,
      0,
    )
    g.face(
      [
        [0.43 * s, 0.01, -0.14],
        [0.43 * s, 0.01, 0.14],
        [0.819 * s, 1.37, 0.189],
        [0.819 * s, 1.37, -0.189],
      ],
      ray,
      [s, 0, 0],
      undefined,
      0,
    )
  }
}

// The projection is real geometry, with smooth hull stations, swept
// lifting surfaces, engine nacelles and a raised observation cabin.
function shuttle(g: Shell) {
  const ribs = [
    [-0.898, 0.048, 0.077, 0.098],
    [-0.816, 0.084, 0.141, 0.054],
    [-0.617, 0.12, 0.188, 0.027],
    [-0.337, 0.152, 0.212, 0.01],
    [0.134, 0.159, 0.223, 0.009],
    [0.408, 0.151, 0.197, 0.006],
    [0.627, 0.136, 0.161, 0.003],
    [0.776, 0.103, 0.124, -0.026],
    [0.916, 0.061, 0.084, -0.067],
    [0.98, 0.025, 0.033, -0.088],
    [0.992, 0.003, 0.004, -0.09],
  ]
  gleam(g, [0, 1.089, 0], 2.14, 0x398cd4, 12)
  const n = 24
  const rings = ribs.map(([x, h, w, dy]) =>
    Array.from({ length: n }, (_, j): V => {
      const t = (j * 2 * Math.PI) / n
      return [x, 1.119 + dy + h * Math.sin(t), w * Math.cos(t)]
    }),
  )
  const strip = (a: V[], b: V[], paint: Coating) => {
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n
      const out = unit([0, a[j][1] + b[j][1] - 2.24, a[j][2] + b[j][2]])
      const axis = sub(b[j], a[j])
      const normal = (i: number) => {
        const N = unit(cross(axis, sub(a[(i + 1) % n], a[(i + n - 1) % n])))
        return dot(N, out) < 0 ? mul(N, -1) : N
      }
      const m = normal(j),
        v = normal(k)
      g.face([a[j], b[j], b[k], a[k]], paint, out, [m, m, v, v])
    }
  }
  for (let i = 1; i < rings.length; i++) {
    const a = rings[i - 1],
      b = rings[i]
    strip(a, b, skin)
    if (i === 2 || i === 5 || i === 7)
      strip(
        a,
        a.map((p, j) => add(p, mul(sub(b[j], p), 0.054))),
        rim,
      )
  }
  g.face(rings[0], skin, [-1, 0, 0])
  g.loft(
    rim,
    [
      [-0.479, 0.023, 0.064, 0.019],
      [-0.327, 0.069, 0.121, 0.032],
      [0.369, 0.073, 0.105, 0.024],
      [0.498, 0.054, 0.108, 0.03],
      [0.591, 0.016, 0.073, 0.012],
    ],
    [0, 1.25, 0],
  )
  for (const side of [-1, 1]) {
    const wing: [V, V, V] = [[0, 0, side], Y, X]
    g.loft(
      skin,
      [
        [0.139, 0.046, 0.486, 0.037],
        [0.293, 0.056, 0.404, 0.053, 0, -0.088],
        [0.54, 0.021, 0.249, 0.017, 0.047, -0.403],
        [0.779, 0.012, 0.133, 0.01, 0.091, -0.701],
        [0.793, 0.011, 0.119, 0.01, 0.095, -0.716],
      ],
      [0, 1.079, 0],
      wing,
    )
    // The fin and the wing tip meet at the end of the swept spar.
    const fin = mul(wing[0], 0.794)
    g.loft(
      rim,
      [
        [-0.115, 0.007, 0.132, 0.006],
        [0.034, 0.013, 0.127, 0.012],
        [0.17, 0.008, 0.048, 0.006, -0.107],
      ],
      add(fin, [-0.708, 1.187, 0]),
      [Y, X, Z],
    )
    g.beam(rim, [0.437, 1.075, 0.19 * side], [-0.591, 1.164, 0.781 * side], 0.009)
    for (const [offset, factor] of [
      [0.309, 1],
      [0.55, 0.66],
    ]) {
      const centre: V = [-0.407 - (offset - 0.309), 1.058, offset * side]
      g.turn(
        skin,
        centre,
        [
          [-0.296, 0.048],
          [-0.187, 0.103],
          [0.146, 0.091],
          [0.241, 0.079],
          [0.332, 0.024],
        ].map(([u, r]) => [u * factor, r * factor]),
        16,
      )
      for (const v of [-0.223, 0.117])
        g.turn(
          rim,
          centre,
          [
            [v * factor, 0.092 * factor],
            [(v + 0.023) * factor, 0.093 * factor],
          ],
          16,
        )
      gleam(g, add(centre, [-0.298 * factor, 0, 0]), 0.61 * factor, 0x2edcff, 9)
      g.turn(
        turbine,
        centre,
        [
          [-0.298 * factor, 0.058 * factor],
          [-0.291 * factor, 0],
        ],
        16,
      )
    }
    for (let j = 0; j < 12; j++)
      g.box(cabin, [0.342 - j * 0.055, 1.282, 0.111 * side], [0.029, 0.026, 0.011])
    g.loft(
      cabin,
      [
        [0.49, 0.026, 0.012, 0.007],
        [0.544, 0.019, 0.009, 0.004, -0.013, -0.009],
      ],
      [0, 1.264, 0.101 * side],
      [X, Y, [0, 0, side]],
    )
    g.loft(
      skin,
      [
        [-0.046, 0.12, 0.024, 0.015],
        [0.064, 0.108, 0.018, 0.01, -0.063],
        [0.311, 0.039, 0.013, 0.01, -0.157],
      ],
      [-0.619, 1.238, 0.119 * side],
      [Y, X, [0, 0, side]],
    )
  }
}

export function model(d: District) {
  const g = new Shell(true)
  district(g, d)
  shuttle(g)
  for (let i = 0; i < g.pos.length; i += 3) {
    g.pos[i] += ticket[0]
    g.pos[i + 1] += ticket[1] + 0.316
    g.pos[i + 2] += ticket[2]
  }
  return g
}

const guide = /* wgsl */ `
varying eye: vec3f;
varying n: vec3f;
varying p: vec3f;
varying ink: vec3f;
varying part: f32;
varying lens: vec2f;
uniform seconds: f32;
`

export const projectionVertex = /* wgsl */ `
${streetInstance}
${guide}
${yaw}
attribute normal: vec3f;
attribute color: vec4f;
attribute uv: vec2f;
attribute uv2: vec2f;
@vertex
fn main(input: VertexInputs) -> FragmentInputs {
  let world = streetWorld(input);
  let f = streetAxes(world);
  let centre = vec3f(4.5195,2.1555,-.796);
  var p = input.position-centre;
  let part = input.uv2.y;
  let t = uniforms.seconds+input.duty.x*10.;
  var rot = 0.;
  if ((part>4.5 && part<9.5) || part>11.5) {
    rot = .41+.973*sin(.206*t)+.223*sin(.376*t);
    p.y += .041*sin(.83*t);
  } else if (part<3.5) {
    rot = .126*sin(.089*t);
  }
  let m = yaw(rot);
  let lens = (input.uv*vec2f(1.,8.)-vec2f(.005,.01))/vec2f(.99,.98);
  if (part>8.5) { p -= vec3f((lens-.5)*input.uv2.x,0.); }
  var eye = (uniforms.cameraPosition-world[3].xyz)-f*(centre+m*p);
  if (part>8.5) {
    let axis = normalize(eye);
    let right = normalize(cross(vec3f(0.,1.,.00001),axis));
    eye -= (right*(lens.x-.5)+cross(axis,right)*(lens.y-.5))*input.uv2.x;
  }
  vertexOutputs.position = streetClip(eye);
  vertexOutputs.eye = eye;
  vertexOutputs.n = f*(m*input.normal);
  vertexOutputs.p = p;
  vertexOutputs.part = part;
  vertexOutputs.lens = lens;
  vertexOutputs.ink = input.color.rgb;
}
`

export const projectionFragment = /* wgsl */ `
${guide}
uniform sun: vec3f;
uniform density: f32;
@fragment
fn main(input: FragmentInputs) -> FragmentOutputs {
  let t = uniforms.seconds;
  let part = input.part;
  let lens = input.lens;
  let dist = length(input.eye);
  let rim = pow(max(0.,1.-abs(dot(normalize(input.eye),normalize(input.n)))),2.);
  let pulse = abs(fract(.473*input.p.y-.164*t)-.5);
  let sweep = exp(-32.*pulse);
  let scale = 1.-smoothstep(.003,.008,fwidth(input.p.y));
  var raster = 1.+.263*scale*cos(input.p.y*478.-t*1.62);
  var opacity = .074+.31*rim;
  if (part<1.5) { opacity = .058+.122*rim; }
  else if (part<2.5) { opacity = .224; }
  else if (part<3.5) { opacity = .327+.111*sin(t*2.41); }
  else if (part<4.5) {
    let spread = sin(3.14159*lens.x);
    opacity = .35*spread*pow(max(0.,1.-lens.y),3.)*(.77+.23*sin(107.*lens.x+t));
  } else if (part>8.5) {
    let q = lens-.5;
    let d = length(select(q,q*vec2f(1.,1.91),part>11.5));
    if (part<9.5) { opacity = .66*exp(-9.*d)+.213*exp(-71.*abs(q.y)); }
    else if (part<10.5) { opacity = .72*exp(-10.*d)+.319*exp(-58.*abs(q.y)); }
    else { opacity = .173*exp(-3.8*d); }
    opacity *= 1.-smoothstep(.361,.49,d);
    raster = 1.;
  } else if (part>7.5) { opacity = .675; }
  else if (part>6.5) { opacity = .41; }
  else if (part>5.5) { opacity = .135+.08*rim; }
  opacity *= raster*(1.+.831*sweep);
  opacity *= .79+.184*smoothstep(-.16,.26,uniforms.sun.y);
  opacity *= exp(-dist*uniforms.density)*(1.-smoothstep(52.,81.,dist));
  fragmentOutputs.color = vec4f(input.ink*opacity*(1.+.263*saturate(uniforms.density*1157.)),1.);
}
`
