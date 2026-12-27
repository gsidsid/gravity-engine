import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { Buffer } from '@babylonjs/core/Buffers/buffer'
import { air, lighting } from './atmosphere.ts'
import { curve } from './curve.ts'
import { elevation, clearance, random, smooth, type LandData } from './field.ts'
import { reading } from './reading.ts'
import { plots } from '../simulation/stations.ts'
import { before, finish, splice, spliced, surface } from '../light/splice.ts'

// Dead wood that stands and lies in still water: knees that swamp trees push
// up for air, stumps, broken trunks and sunken logs. Water keeps it from
// rotting, so a swamp is full of it.

type Body = { at: number[]; uv: number[]; index: number[] }
type Point = [number, number, number]

/** A stem along `path`, its radius changed by `form` for each angle and ring. */
function stem(
  out: Body,
  path: Point[],
  radii: number[],
  sides: number,
  form: (angle: number, ring: number) => number,
  top = (_angle: number) => 0,
) {
  const base = out.at.length / 3,
    rings = path.length
  let along = 0
  for (let r = 0; r < rings; r++) {
    const a = path[Math.max(0, r - 1)],
      b = path[Math.min(rings - 1, r + 1)]
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
      long = Math.hypot(d[0], d[1], d[2])
    const t = d.map((v) => v / long)
    // Two directions across the stem.
    const ref = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]
    let u = [t[1] * ref[2] - t[2] * ref[1], t[2] * ref[0] - t[0] * ref[2], t[0] * ref[1] - t[1] * ref[0]]
    const l = Math.hypot(u[0], u[1], u[2])
    u = u.map((v) => v / l)
    const v = [u[1] * t[2] - u[2] * t[1], u[2] * t[0] - u[0] * t[2], u[0] * t[1] - u[1] * t[0]]
    if (r) along += Math.hypot(...([0, 1, 2].map((k) => path[r][k] - path[r - 1][k]) as Point))
    for (let k = 0; k <= sides; k++) {
      const angle = ((k % sides) / sides) * Math.PI * 2
      const R = radii[r] * form(angle, r),
        c = Math.cos(angle) * R,
        s = Math.sin(angle) * R,
        high = r === rings - 1 ? top(angle) : 0
      for (let q = 0; q < 3; q++) out.at.push(path[r][q] + u[q] * c + v[q] * s + t[q] * high)
      out.uv.push((k / sides) * Math.PI * 2 * radii[0], along)
    }
  }
  const row = sides + 1
  for (let r = 0; r + 1 < rings; r++)
    for (let k = 0; k < sides; k++) {
      const a = base + r * row + k
      out.index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
    }
  // Rotten wood sinks in the middle of a broken end.
  const middle = out.at.length / 3,
    end = path[rings - 1],
    way = path[rings - 2]
  const back = 0.6 * radii[rings - 1],
    span = Math.hypot(end[0] - way[0], end[1] - way[1], end[2] - way[2])
  for (let q = 0; q < 3; q++) out.at.push(end[q] - ((end[q] - way[q]) / span) * back)
  out.uv.push(-9, along)
  const last = base + (rings - 1) * row
  for (let k = 0; k < sides; k++) out.index.push(last + k, last + k + 1, middle)
}
/** A sum of waves around a stem, with whole numbers of them. */
function lumps(rand: () => number, ribs: number, deep: number) {
  const parts = [ribs, ribs + 2, 2 * ribs + 1].map((n, i) => [n, rand() * 6.283, deep / (i + 1)])
  return (angle: number) => parts.reduce((s, [n, p, d]) => s + d * Math.cos(n * angle + p), 1)
}
const kinds = ['knees', 'stump', 'snag', 'log'] as const
type Kind = (typeof kinds)[number]
export function deadwood(kind: Kind, seed: number): Body {
  const rand = random(seed),
    out: Body = { at: [], uv: [], index: [] }
  if (kind === 'knees') {
    const many = 3 + Math.floor(rand() * 5)
    for (let n = 0; n < many; n++) {
      const way = rand() * 6.283,
        off = 0.15 + rand() * 1.1,
        tall = 0.18 + 0.75 * rand() ** 1.7,
        wide = 0.06 + 0.13 * tall + 0.03 * rand()
      const x = Math.cos(way) * off,
        z = Math.sin(way) * off,
        lean = [0.25 * (rand() - 0.5), 0.25 * (rand() - 0.5)]
      const form = lumps(rand, 3, 0.14)
      const at = [-0.35, 0, 0.3, 0.62, 0.85, 0.97, 1.02]
      stem(
        out,
        at.map((t) => [x + lean[0] * tall * t * t, t * tall, z + lean[1] * tall * t * t]),
        [2.1, 1.55, 1, 0.72, 0.52, 0.3, 0.06].map((r) => r * wide),
        10,
        (a, r) => form(a + 0.12 * r) * (1 + (r < 2 ? 0.25 * Math.cos(4 * a + n) : 0)),
      )
    }
    return out
  }
  const ribs = 4 + Math.floor(rand() * 3),
    form = lumps(rand, ribs, 0.05),
    phase = rand() * 6.283
  const torn = lumps(rand, 5, 0.35),
    splinter = lumps(rand, 9, 0.5)
  if (kind === 'log') {
    // Along the x axis, one end under water.
    const long = 3 + 4.5 * rand(),
      R = 0.13 + 0.17 * rand(),
      bend = 0.5 * (rand() - 0.5),
      dip = 0.35 * R + 0.12 * long * rand()
    const rings = 12
    const path = Array.from({ length: rings }, (_, i): Point => {
      const t = i / (rings - 1)
      return [(t - 0.5) * long, 0.35 * R + 0.35 * R * Math.sin(5 * t + phase) - dip * t * t, bend * Math.sin(3.14 * t)]
    })
    stem(out, path.slice().reverse(), path.map((_, i) => R * (0.62 + (0.38 * i) / rings)), 12, (a, r) => form(a + 0.05 * r), (a) => 0.35 * R * (torn(a) + splinter(a)))
    for (let n = 0; n < 4; n++) {
      const t = 0.15 + 0.7 * rand(),
        i = Math.round(t * (rings - 1)),
        way = -0.3 + 3.7 * rand(),
        reach = 0.15 + 0.9 * rand() ** 2,
        r = R * (0.16 + 0.2 * rand())
      const p = path[i],
        d: Point = [0.4 * (rand() - 0.5), Math.sin(way), Math.cos(way)]
      const step = (s: number): Point => [p[0] + d[0] * s + 0.1 * s * s, p[1] + d[1] * s, p[2] + d[2] * s]
      stem(out, [0, 0.4, 0.7, 1].map((s) => step(R * 0.6 + s * reach)), [1.3, 0.9, 0.7, 0.45].map((q) => q * r), 7, () => 1, (a) => r * splinter(a))
    }
    return out
  }
  // Swamp trees swell at the foot into deep ribs.
  const tall = kind === 'stump' ? 0.45 + 0.9 * rand() : 3 + 6.5 * rand(),
    R = kind === 'stump' ? 0.2 + 0.3 * rand() : 0.13 + 0.14 * rand(),
    lean = [0.16 * (rand() - 0.5), 0.16 * (rand() - 0.5)]
  const heights = [-0.4, 0, 0.12, 0.28, 0.5, ...(kind === 'stump' ? [0.8] : [0.85, 1.4, 2.2, 3.2, 4.4, 5.8, 7.4])].filter((h) => h < tall * 0.93)
  heights.push(tall)
  const wander = (h: number, q: number) => lean[q] * h + (0.02 * h * Math.sin(1.3 * h + phase + 2 * q))
  stem(
    out,
    heights.map((h) => [wander(h, 0), h, wander(h, 1)]),
    heights.map((h) => R * (1 + 1.15 * Math.exp(-Math.max(0, h) / (2.2 * R))) * (1 - 0.055 * Math.max(0, h) * (1 / Math.max(1, tall * 0.12)))),
    22,
    (a, r) => {
      const low = Math.exp(-Math.max(0, heights[r]) / (2.6 * R))
      return form(a) * (1 + 0.42 * low * Math.cos(ribs * a + phase))
    },
    (a) => R * (kind === 'stump' ? 0.55 : 1.4) * (torn(a) + 0.7 * splinter(a) - 1),
  )
  if (kind === 'snag')
    for (let n = 0; n < 5; n++) {
      const h = tall * (0.35 + 0.58 * rand()),
        way = rand() * 6.283,
        reach = 0.12 + 1.3 * rand() ** 2.5,
        r = R * (0.2 + 0.16 * rand()),
        up = 0.2 + 0.5 * rand()
      const step = (s: number): Point => [wander(h, 0) + Math.cos(way) * s, h + up * s - 0.12 * s * s, wander(h, 1) + Math.sin(way) * s]
      stem(out, [0, 0.35, 0.7, 1].map((s) => step(R * 0.5 + s * reach)), [1.4, 0.9, 0.7, 0.4].map((q) => q * r), 7, () => 1, (a) => r * splinter(a))
    }
  return out
}

const shader = {
  vertexSource: `${lighting}${curve}
attribute vec3 position,normal;
attribute vec2 uv;
// Where it stands and its turn, then its size and its place in the exposure map.
attribute vec4 stand,site;
varying vec3 body,facing,ground_,seenFrom;
varying vec2 grainAt;
varying float own;
void main(){
  float c=cos(stand.w),s=sin(stand.w);
  vec3 q=position*site.x;
  q=vec3(c*q.x-s*q.z,q.y,s*q.x+c*q.z);
  facing=vec3(c*normal.x-s*normal.z,normal.y,s*normal.x+c*normal.z);
  float shown=1.-smoothstep(120.,170.,length(cameraPosition-(world*vec4(stand.xyz,1.)).xyz));
  vec3 p=stand.xyz+q*shown;
  body=q;ground_=p;grainAt=uv;own=site.w;
  illuminate(p,site.yz);
  p.y-=fall((world*vec4(p,1.)).xyz);
  seenFrom=cameraPosition-(world*vec4(p,1.)).xyz;
  gl_Position=shown<=0.?vec4(2.,2.,2.,1.):worldViewProjection*vec4(p,1.);
}
`,
  fragmentSource: `${air}
uniform sampler2D grit;
varying vec3 body,facing,ground_,seenFrom;
varying vec2 grainAt;
varying float own;
void main(){
  vec3 v=normalize(seenFrom),n=normalize(facing);
  if(!gl_FrontFacing)n=-n;
  // Fibres run along the stem, and cracks open between them as it dries.
  bool end_=grainAt.x<-.5;
  vec2 q=end_?body.xz*2.:grainAt;
  vec4 fibre=texture2D(grit,vec2(q.x*2.6,q.y*.31)+own),wide=texture2D(grit,vec2(q.x*.7,q.y*.13)+own*3.1),spot=texture2D(grit,ground_.xz*.37+ground_.y*.23),fine=texture2D(grit,vec2(q.x*11.,q.y*1.15)+own*5.3);
  // Fine fibres only where they are wider than a pixel.
  float close_=1.-smoothstep(3.,14.,length(seenFrom));
  fibre=mix(fibre,.55*fibre+.45*fine,close_);
  vec3 across=normalize(cross(vec3(0.,1.,.01),n)+1e-4);
  n=normalize(n+across*((fibre.r-.5)*2.6+(wide.r-.5)*1.5)+vec3(0.,1.,0.)*(fibre.g-.5)*.35);
  float crack=smoothstep(.5,.3,fibre.b)*smoothstep(.62,.35,wide.b);
  vec3 tone=mix(vec3(.3,.27,.235),vec3(.52,.49,.45),sat(.5+1.3*(fibre.b-.5)+.8*(wide.b-.5)+.4*(own-.5)));
  tone=mix(tone,vec3(.27,.2,.13),.6*smoothstep(.45,.65,spot.b));
  tone*=(1.-.6*crack)*(1.+.9*close_*(fine.b-.5));
  // Water has stood at different heights: black and wet at the foot, then a
  // belt of algae, then grey dry wood. Moss takes what faces up.
  float high=body.y+.12*(spot.b-.5)+.05*(fibre.b-.5);
  float soaked=1.-smoothstep(.03,.11,high),belt=(1.-smoothstep(.16,.42,high))*(1.-soaked);
  tone=mix(tone,vec3(.16,.17,.085)*(.7+.6*fibre.b),.7*belt);
  float moss=smoothstep(.35,.8,facing.y+.9*(spot.b-.5))*(1.-soaked)*(1.-smoothstep(1.2,3.,high));
  tone=mix(tone,mix(vec3(.17,.22,.07),vec3(.3,.36,.12),fibre.b),.85*moss);
  tone*=1.-.55*soaked;
  // Soaked fibres are dark and only a little smoother: no mirror.
  float rough=mix(mix(.86,.95,moss),.68,soaked);
  float beam=illumination.r,ao=illumination.g*(1.-.55*crack)*mix(.55,1.,smoothstep(-.1,.5,body.y));
  vec3 color=tone*(vec3(.367,.429,.5)*ao*(.55+.45*n.y)+beamTint()*beam*1.36*max(0.,dot(n,sun)));
  gl_FragColor=vec4(haze(color),1.);
}
`,
}
const lit = spliced(({ vertexSource, fragmentSource }) => ({
  vertexSource,
  fragmentSource: splice(fragmentSource, [
    before('uniform sampler2D grit;', surface),
    [finish, 'gN=n;gTone=natural(tone);gRough=rough;gSun=beam;gAo=sat(ao);grow();gl_FragColor=vec4(0.);'],
  ]),
}))

const reach = 170,
  cell = 7,
  variants = 4,
  row = 8

/** Keeps the dead wood around the camera. */
export function* createDeadwood(
  root: TransformNode,
  data: LandData,
  common: { defines: string[]; uniforms: string[]; samplers: string[] },
  grit: BaseTexture,
  coordinate: readonly [(v: number) => number, (v: number) => number],
  traced: boolean,
) {
  const scene = root.getScene(),
    read = reading(data)
  const material = new ShaderMaterial('Dead wood', scene, traced ? lit(shader) : shader, {
    ...common,
    attributes: ['position', 'normal', 'uv', 'stand', 'site'],
    samplers: [...common.samplers, 'grit'],
  })
  material.backFaceCulling = false
  material.setTexture('grit', grit)
  const meshes: Mesh[] = []
  for (const [i, kind] of kinds.entries()) {
    for (let v = 0; v < variants; v++) {
      yield
      const mesh = new Mesh('Dead wood ' + kind + ' ' + v, scene),
        shape = new VertexData(),
        { at, uv, index } = deadwood(kind, 7919 * (i + 1) + 104729 * v)
      const normals: number[] = []
      VertexData.ComputeNormals(at, index, normals)
      Object.assign(shape, { positions: at, normals, uvs: uv, indices: index })
      shape.applyToMesh(mesh)
      mesh.parent = root
      mesh.isPickable = false
      mesh.material = material
      mesh.alwaysSelectAsActiveMesh = true
      mesh.metadata = { skipRadiance: true }
      mesh.setEnabled(false)
      meshes.push(mesh)
    }
  }
  const streams: (Buffer | undefined)[] = []
  let atX = Infinity,
    atZ = Infinity
  function update(eye: { x: number; z: number }) {
    if (Math.hypot(eye.x - atX, eye.z - atZ) < 25) return
    atX = eye.x
    atZ = eye.z
    const lists: number[][] = meshes.map(() => [])
    for (const plot of plots(data.place, [atX, atZ], reach)) {
      const [X, Z] = plot.from(atX, atZ)
      for (let j = Math.floor((Z - reach) / cell); j <= (Z + reach) / cell; j++)
        for (let i = Math.floor((X - reach) / cell); i <= (X + reach) / cell; i++) {
          const rand = random(data.seed ^ Math.imul(i, 0x2c1b3c6d) ^ Math.imul(j, 0x297a2d39))
          rand()
          const pick = rand(),
            east = (i + rand()) * cell,
            south = (j + rand()) * cell
          const [x, z] = plot.to(east, south)
          if (Math.hypot(x - atX, z - atZ) > reach || !read.go(x, z)) continue
          const pool = read.pool()
          if (pool < -0.3 || pool > 0.95 || !plot.owns(east, south)) continue
          const wood = Math.min(1, read.cover(1) + 0.3 * read.cover(2)) * smooth((read.kelvin() - 276) / 6)
          const warm = smooth((read.kelvin() - 284) / 6)
          const odds = [0.34 * warm * read.cover(1), 0.1 * wood, 0.075 * wood, 0.1 * wood]
          let kind = 0,
            sum = 0
          while (kind < 4 && pick >= (sum += odds[kind])) kind++
          if (kind === 4 || clearance(data, x, z) <= 2) continue
          lists[kind * variants + Math.floor(rand() * variants)].push(
            x,
            elevation(data, x, z) - (kind === 3 ? 0.5 * Math.max(0, 0.2 - pool) * 0.3 : 0.02),
            z,
            rand() * 6.283,
            0.75 + 0.6 * rand(),
            coordinate[0](x),
            coordinate[1](z),
            rand(),
          )
        }
    }
    meshes.forEach((mesh, k) => {
      const list = lists[k]
      streams[k]?.dispose()
      streams[k] = undefined
      mesh.setEnabled(list.length > 0)
      if (!list.length) return
      const stream = (streams[k] = new Buffer(scene.getEngine(), Float32Array.from(list), false, row, false, true))
      mesh.setVerticesBuffer(stream.createVertexBuffer('stand', 0, 4, row, true))
      mesh.setVerticesBuffer(stream.createVertexBuffer('site', 4, 4, row, true))
      mesh.forcedInstanceCount = list.length / row
    })
  }
  return {
    material,
    update,
    dispose() {
      for (const stream of streams) stream?.dispose()
    },
  }
}
