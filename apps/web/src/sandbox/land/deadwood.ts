import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import { surfaceMaterial } from '../../gpu/surfaces.ts'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture'
import { Buffer } from '@babylonjs/core/Buffers/buffer'
import { air, lighting } from './atmosphere.ts'
import { curve, fall } from './curve.ts'
import { inFrame, misses } from '../genesis/order.ts'
import { cameraEdges } from '../genesis/sight.ts'
import { random, type LandData } from './field.ts'
import { beds, harvest, row, variants, wetSurvey, type Bed, type Harvest } from './driftwood.ts'
import { detailGLSL, detailMask, fading, grain, reach, seen } from '../view/detail.ts'
import { passingGround } from './motionDetail.ts'
import { forms } from '../view/forms.ts'
import { emptySeat, grain as channels, type Seat } from '../simulation/survey.ts'
import { sameChart } from '../simulation/stations.ts'
import { before, finish, splice, surface, surfaceShader } from '../light/splice.ts'

// Dead wood that stands and lies in still water: knees that swamp trees push
// up for air, stumps, broken trunks and sunken logs. Water keeps it from
// rotting, so a swamp is full of it.

type Stick = { foot: Point; r: number; tip: Point; s: number; length: number }
type Body = { at: number[]; uv: number[]; index: number[]; sticks: Stick[] }
type Point = [number, number, number]

/** A stem along `path`, its radius changed by `form` for each angle and ring. */
function stem(
  out: Body,
  path: Point[],
  radii: number[],
  sides: number,
  form: (angle: number, ring: number) => number,
  top = (_angle: number) => 0,
  bendAt = 0,
) {
  const base = out.at.length / 3,
    rings = path.length
  // Keep the same centre line for the flat distant silhouette. A log dips
  // below the water partway along, so keep its bend and both ends.
  const line = (i: number, j: number) => {
    const foot = path[i], tip = path[j]
    const length = Math.hypot(tip[0] - foot[0], tip[1] - foot[1], tip[2] - foot[2])
    out.sticks.push({ foot, r: radii[i], tip, s: radii[j], length })
  }
  if (bendAt) {
    line(0, bendAt)
    line(bendAt, rings - 1)
  } else line(path[0][1] < 0 ? 1 : 0, rings - 1)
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
    out: Body = { at: [], uv: [], index: [], sticks: [] }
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
    stem(out, path.slice().reverse(), path.map((_, i) => R * (0.62 + (0.38 * i) / rings)), 12, (a, r) => form(a + 0.05 * r), (a) => 0.35 * R * (torn(a) + splinter(a)), rings >> 1)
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
  vertexSource: `${lighting}${curve}${detailGLSL}
attribute vec3 position,normal;
attribute vec2 uv;
// Where it stands and its turn, then its size and its place in the exposure map.
attribute vec4 stand,site;
attribute vec2 measure;
attribute vec4 foot,tip;
uniform float woodFrame,woodPixel;
varying vec3 body,facing,ground_,seenFrom;
varying vec2 grainAt;
varying vec3 interval_;
varying float own;
void main(){
  float c=cos(stand.w),s=sin(stand.w);
  mat3 turn=mat3(c,0.,s,0.,1.,0.,-s,0.,c);
  vec3 eye=cameraPosition-(world*vec4(stand.xyz,1.)).xyz;
  float d=max(.0001,length(eye)),extent=abs(measure.x)*site.x;
  float first=holds(extent,d,${forms.wood.forms[0].until}.),last=stays(extent,d);
  if(measure.x<0.)last=min(last,stays(distance(foot.xyz,tip.xyz)*site.x,d));
  float ready=max(1.-smoothstep(48.,96.,d),smoothstep(0.,12.,woodFrame-measure.y));
  bool flat_=foot.w>0.;
  interval_=flat_?vec3(first,last,1.):vec3(0.,first,0.);
  if(interval_.x>=interval_.y){gl_Position=vec4(2.,2.,2.,1.);return;}
  vec3 q;
  if(flat_){
    vec3 v=transpose(mat3(world))*(eye/d);
    vec3 axis=turn*normalize(tip.xyz-foot.xyz),right=cross(v,axis);
    if(dot(right,right)<.00001)right=cross(v,abs(v.y)<.9?vec3(0.,1.,0.):vec3(0.,0.,1.));
    right=normalize(right);
    float t=position.y,r=mix(foot.w,tip.w,t)*site.x,wide=max(r,max(.65*woodPixel,.52*detailGrain)*d);
    q=turn*mix(foot.xyz,tip.xyz,t)*site.x;
    // Seen end-on a trunk is a cap, not a zero-width line.
    q+=wide*(position.x*right+(2.*t-1.)*abs(dot(axis,v))*cross(right,v));
    interval_.y=mix(first,last,r/wide);
    facing=normalize(v+1.4*position.x*right);
    grainAt=vec2(position.x*r,t*distance(foot.xyz,tip.xyz));
  }else{
    q=turn*position*site.x;
    facing=turn*normal;
    grainAt=uv;
  }
  interval_.xy*=ready;
  vec3 p=stand.xyz+q;
  body=q;ground_=p;own=site.w;
  illuminate(p,site.yz);
  p.y-=fall((world*vec4(p,1.)).xyz);
  seenFrom=cameraPosition-(world*vec4(p,1.)).xyz;
  gl_Position=worldViewProjection*vec4(p,1.);
}
`,
  fragmentSource: `${air}${detailMask}
uniform sampler2D grit;
varying vec3 body,facing,ground_,seenFrom;
varying vec2 grainAt;
varying vec3 interval_;
varying float own;
void main(){
  float grain=detailThreshold(gl_FragCoord.xy);
  if(grain<interval_.x||grain>=interval_.y)discard;
  vec3 v=normalize(seenFrom),n=normalize(facing);
  if(!gl_FrontFacing&&interval_.z<.5)n=-n;
  // Fibres run along the stem, and cracks open between them as it dries.
  bool end_=grainAt.x<-.5;
  vec2 q=end_?body.xz*2.:grainAt;
  vec4 spot=texture2D(grit,ground_.xz*.37+ground_.y*.23);
  vec4 fibre=vec4(.5),wide=fibre,fine=fibre;
  if(interval_.z<.5){
    fibre=texture2D(grit,vec2(q.x*2.6,q.y*.31)+own);
    wide=texture2D(grit,vec2(q.x*.7,q.y*.13)+own*3.1);
    fine=texture2D(grit,vec2(q.x*11.,q.y*1.15)+own*5.3);
  }
  // Fine fibres only where they are wider than a pixel.
  float close_=1.-smoothstep(3.,14.,length(seenFrom));
  fibre=mix(fibre,.55*fibre+.45*fine,close_);
  vec3 across=normalize(cross(vec3(0.,1.,.01),n)+1e-4);
  n=normalize(n+across*((fibre.r-.5)*2.6+(wide.r-.5)*1.5)+vec3(0.,1.,0.)*(fibre.g-.5)*.35);
  float crack=(1.-smoothstep(.3,.5,fibre.b))*(1.-smoothstep(.35,.62,wide.b));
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
const lit = surfaceShader('dead wood', ({ vertexSource, fragmentSource }) => ({
  vertexSource,
  fragmentSource: splice(fragmentSource, [
    before('uniform sampler2D grit;', surface),
    [finish, 'gN=n;gTone=natural(tone);gRough=rough;gSun=beam;gAo=sat(ao);grow();gl_FragColor=vec4(0.);'],
  ]),
}))

const step = 18, margin = 24
// Room for a change in any edge normal while reusing an instance list.
const swing = 0.13
type Form = { size: number; sticks: Stick[]; trunks: number }
type Block = { bed: Bed; plants: Float32Array; first: number; y: number; radius: number; size: number; relight?: boolean; seen?: boolean }

// A survey can be building behind the current one for many frames. Publish
// only the active owner's completed beds, including empty ones. A replacement
// can read arrivals up to the actual switch without changing a live row.
const standing = new WeakMap<TransformNode, { data: LandData; blocks: Block[] }>()
function sameBeds(a: LandData, b: LandData) {
  if (!a.seat || !b.seat || a.seat.step !== b.seat.step || a.seat.heights.length !== b.seat.heights.length ||
    a.seed !== b.seed || a.theme !== b.theme || a.sea !== b.sea || !sameChart(a.place, b.place)) return false
  // An eight-cell bed must have exactly the same world bounds in both
  // surveys. A change of roads or a settlement can also change clearance.
  const width = a.seat.step * 8
  return [0, 1].every(i => ((a.at?.[i] ?? 0) - (b.at?.[i] ?? 0)) % width === 0)
}

/** Reuse the instance list and the GPU allocation through a moving flight.
 * The two forms share the root, survey coordinates and first visible frame. */
function drawing(mesh: Mesh) {
  const engine = mesh.getScene().getEngine()
  let stream: Buffer | undefined, room = 0, count = 0, sent = 0
  let list = new Float32Array(step * 16)
  return {
    reset() { count = sent = 0 },
    add(plants: Float32Array, i: number, size: number, first: number, line?: Stick) {
      const k = count++ * step
      if (k === list.length) {
        const larger = new Float32Array(2 * list.length)
        larger.set(list)
        list = larger
      }
      for (let j = 0; j < 8; j++) list[k + j] = plants[i + j]
      list[k + 8] = size
      list[k + 9] = first
      if (!line) return
      list.set(line.foot, k + 10)
      list[k + 13] = line.r
      list.set(line.tip, k + 14)
      list[k + 17] = line.s
    },
    upload() {
      mesh.setEnabled(count > 0)
      if (!count || count === sent) return
      if (!stream || count > room) {
        stream?.dispose()
        stream = new Buffer(engine, list, true, step, false, true)
        room = list.length / step
        for (const [name, start, size] of [
          ['stand', 0, 4], ['site', 4, 4], ['measure', 8, 2], ['foot', 10, 4], ['tip', 14, 4],
        ] as const) mesh.setVerticesBuffer(stream.createVertexBuffer(name, start, size, step, true))
      } else stream.updateDirectly(list.subarray(sent * step, count * step), sent * step, count - sent)
      sent = count
      mesh.forcedInstanceCount = count
    },
    dispose() { stream?.dispose() },
  }
}

function woodSize(at: number[]) {
  let span = 0
  for (let c = 0; c < 3; c++) {
    let low = Infinity, high = -Infinity
    for (let i = c; i < at.length; i += 3) {
      low = Math.min(low, at[i])
      high = Math.max(high, at[i])
    }
    span = Math.max(span, high - low)
  }
  return span
}

// Every survey uses the same sixteen shapes. Keep their immutable CPU data
// independent of the scene, instance lists and GPU buffers.
const templates: { shape: VertexData; form: Form }[] = []
function template(i: number, v: number) {
  const id = i * variants + v
  if (templates[id]) return templates[id]
  const kind = kinds[i]
  const { at, uv, index, sticks } = deadwood(kind, 7919 * (i + 1) + 104729 * v)
  const normals: number[] = []
  VertexData.ComputeNormals(at, index, normals)
  const shape = new VertexData()
  shape.positions = Float32Array.from(at)
  shape.normals = Float32Array.from(normals)
  shape.uvs = Float32Array.from(uv)
  shape.indices = index
  const form = { size: woodSize(at), sticks, trunks: kind === 'log' ? 2 : kind === 'knees' ? sticks.length : 1 }
  return templates[id] = { shape, form }
}

/** Keeps the dead wood around the camera. */
export function* createDeadwood(
  root: TransformNode,
  data: LandData,
  common: { defines: string[]; uniforms: string[]; samplers: string[] },
  grit: BaseTexture,
  coordinate: readonly [(v: number) => number, (v: number) => number],
  traced: boolean,
  terrain?: { owner: TransformNode },
) {
  const threaded = typeof Worker !== 'undefined' && (globalThis.navigator?.hardwareConcurrency ?? 0) >= 6
  let transfer: Seat | undefined
  const areas = yield* beds(data, threaded ? (start, stop) => {
    // The original survey stays under the craft. Copy only wet strips
    // during setup to avoid a blocking 10 MB clone on the first draw.
    const seat = data.seat!
    transfer ??= emptySeat(seat.heights.length)
    transfer.heights.set(seat.heights.subarray(start, stop), start)
    transfer.cover.set(seat.cover!.subarray(start * channels, stop * channels), start * channels)
  } : undefined)
  const rolling = terrain && !data.port && !data.town && !data.districts?.length && !data.roads?.length
  let prior = rolling && terrain.owner !== root ? standing.get(terrain.owner) : undefined
  if (prior && !sameBeds(data, prior.data)) prior = undefined
  if (!areas.length && !prior) return
  const scene = root.getScene()
  const material = new ShaderMaterial('Dead wood', scene, traced ? lit(shader) : shader, {
    ...common,
    attributes: ['position', 'normal', 'uv', 'stand', 'site', 'measure', 'foot', 'tip'],
    uniforms: [...common.uniforms, 'detailGrain', 'woodPixel', 'woodFrame'],
    samplers: [...common.samplers, 'grit'],
  })
  if (traced) surfaceMaterial(material, 'cutout')
  material.backFaceCulling = false
  material.setTexture('grit', grit)
  const build = (mesh: Mesh) => {
    mesh.parent = root
    mesh.isPickable = false
    mesh.material = material
    mesh.alwaysSelectAsActiveMesh = true
    mesh.metadata = { skipRadiance: true }
    mesh.setEnabled(false)
    return drawing(mesh)
  }
  const near: ReturnType<typeof drawing>[] = [], formsAt: Form[] = []
  for (const [i, kind] of kinds.entries()) {
    for (let v = 0; v < variants; v++) {
      yield
      const { shape, form } = template(i, v)
      const mesh = new Mesh('Dead wood ' + kind + ' ' + v, scene)
      shape.applyToMesh(mesh)
      near.push(build(mesh))
      formsAt.push(form)
    }
  }
  yield
  // A single quad, instanced once for each visible length of wood.
  const flat = new Mesh('Distant dead wood', scene)
  flat.setVerticesData('position', [-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0])
  flat.setVerticesData('normal', new Float32Array(12))
  flat.setVerticesData('uv', new Float32Array(8))
  flat.setIndices([0, 1, 2, 2, 3, 0])
  const far = build(flat)
  const grow = harvest(data)
  const passage = passingGround(data, 0)
  // Match the largest possible scaled trunk and its twelve-frame reveal.
  const tallest = 1.35 * Math.max(...formsAt.map(form => form.size))
  const available: Block[] = []
  const completed: Block[] = []
  const planes = new Float64Array(12)
  let edges: Float64Array | undefined
  let siteX = root.position.x, siteZ = root.position.z
  const drawn: (Block | undefined)[] = new Array(areas.length)
  const work: number[] = []
  let worker: Worker | undefined, closed = false, cursor = 0, changed = false
  let atX = Infinity, atZ = Infinity, atY = Infinity, lens = Infinity
  let presented = 0
  const receive = (i: number, plants: Float32Array, first: number) => {
    if (drawn[i]) return
    const bed = areas[i]
    if (!plants.length) {
      const block = drawn[i] = { bed, plants, first, y: 0, radius: 0, size: 0 }
      if (rolling) completed.push(block)
      return
    }
    let low = Infinity, high = -Infinity, size = 0
    for (let j = 0; j < plants.length; j += row) {
      low = Math.min(low, plants[j + 1])
      high = Math.max(high, plants[j + 1])
      size = Math.max(size, plants[j + 4] * formsAt[plants[j + 8]].size)
    }
    const radius = Math.hypot(1.42 * bed.half, (high - low) / 2)
    const block = drawn[i] = { bed, plants, first, y: (low + high) / 2, radius, size }
    if (rolling) completed.push(block)
    available.push(block)
    changed = true
  }
  // Do not keep a chain of retired surveys. Only beds in this survey are
  // published again. Keep the outgoing edge until the next crossing.
  // The true draw pose can be kilometres from the staging pose, so leave
  // both range and frustum tests to the current camera in update().
  const bySite = prior && new Map(areas.map((bed, i) => [bed.x + ':' + bed.z, i]))
  let copied = 0
  function carry() {
    if (prior && bySite) {
      const [east, down] = data.at ?? [0, 0]
      const half = (Math.sqrt(data.seat!.heights.length) - 1) * data.seat!.step / 2
      for (; copied < prior.blocks.length; copied++) {
        const b = prior.blocks[copied]
        const i = bySite.get(b.bed.x + ':' + b.bed.z)
        if (i === undefined) {
          if (!b.plants.length || Math.max(Math.abs(b.bed.x - east), Math.abs(b.bed.z - down)) < half) continue
        } else if (drawn[i]) {
          // Replies for the two windows can cross. The visible bed owns
          // the fade in either order, even if ours was prepared earlier.
          if (b.first !== drawn[i].first) {
            drawn[i].first = b.first
            lens = Infinity
          }
          continue
        }
        const block = { ...b, relight: true }
        if (i !== undefined) {
          drawn[i] = block
          completed.push(block)
        }
        if (b.plants.length) {
          available.push(block)
          changed = true
        }
      }
    }
    if (rolling && terrain.owner === root && !standing.has(root)) {
      standing.set(root, { data, blocks: completed })
      prior = undefined
      bySite?.clear()
    }
  }
  // Only exposure coordinates change. Project privately so even an
  // abandoned replacement leaves its source intact.
  function relight(block: Block) {
    const copy = block.plants.slice()
    for (let i = 0; i < copy.length; i += row) {
      copy[i + 5] = coordinate[0](copy[i])
      copy[i + 6] = coordinate[1](copy[i + 2])
    }
    block.plants = copy
    block.relight = false
  }
  if (prior) {
    // Distribute the visible rows across the existing plant slices.
    // Unseen beds can remain shared until a camera turns toward them.
    carry()
    let count = 0
    for (const block of available) if (block.seen) {
      relight(block)
      block.seen = false
      count += block.plants.length
      if (count >= 2048 * row) { count = 0; yield }
    }
  }
  const stop = () => {
    worker?.terminate()
    worker = undefined
  }
  function nearestFirst(x: number, z: number) {
    const distance = (i: number) => (areas[i].x - x) ** 2 + (areas[i].z - z) ** 2
    let n = 0
    for (let j = cursor; j < work.length; j++) if (!drawn[work[j]]) work[n++] = work[j]
    cursor = 0
    work.length = n
    work.sort((a, b) => distance(a) - distance(b))
  }
  function start(x: number, z: number) {
    const packet = transfer
    transfer = undefined
    for (let i = 0; i < areas.length; i++) if (!drawn[i]) work.push(i)
    if (!packet || !data.seat || work.length < 16) return nearestFirst(x, z)
    try {
      const lane = new Worker(new URL('./driftwood.worker.ts', import.meta.url), { type: 'module' })
      worker = lane
      let received = 0
      lane.onmessage = ({ data: batch }: MessageEvent<Harvest[]>) => {
        if (closed || worker !== lane) return
        const frame = scene.getFrameId()
        for (const { i, plants } of batch) receive(work[i], plants, frame)
        received += batch.length
        if (received === work.length) {
          cursor = work.length
          stop()
        }
      }
      lane.onerror = stop
      lane.onmessageerror = stop
      const habitat = wetSurvey(data)
      habitat.seat = { ...packet, step: data.seat.step }
      // Ship one flat buffer. Thousands of individual beds are expensive to
      // clone on the first frame, and the worker can sort them itself.
      const beds = new Float64Array(3 * work.length)
      for (let i = 0; i < work.length; i++) {
        const bed = areas[work[i]]
        beds[i * 3] = bed.x
        beds[i * 3 + 1] = bed.z
        beds[i * 3 + 2] = bed.half
      }
      lane.postMessage({ data: habitat, beds, x, z }, [beds.buffer, packet.cover.buffer, packet.heights.buffer])
    } catch { stop() }
  }
  let passing = false
  function update(eye: { x: number; y?: number; z: number }, velocity?: { x: number; y: number; z: number }) {
    if (closed) return
    const { x, z, y = 0 } = eye, frame = scene.getFrameId()
    const pixel = seen().pixel
    material.setFloat('detailGrain', grain()).setFloat('woodPixel', pixel).setFloat('woodFrame', frame)
    carry()
    if (!Number.isFinite(atX)) start(x, z)
    const travelling = Math.hypot(x - atX, y - atY, z - atZ) >= margin || grain() !== lens
    const now = cameraEdges(scene.activeCamera, planes)
    passage.course(velocity)
    const forecast = !worker && cursor < work.length && passage.move(x, y, z, now)
    let next = -1
    if (cursor < work.length && travelling) {
      // A fast craft never waits for the survey worker under its feet.
      // Above the beds, leave them to that worker until they're in reach.
      const detail = {
        height: tallest, pixel, fadeFrom: reach(tallest, fading.from), fadeEnd: reach(tallest),
        rampMs: 12 * Math.min(50, scene.getEngine().getDeltaTime()), measured: { low: 0, high: 0 },
      }
      let nearest = detail.fadeEnd ** 2
      for (let i = 0; i < areas.length; i++) {
        const bed = areas[i]
        if (drawn[i]) continue
        const dy = Math.max(0, bed.bottom - y - 0.1, y - bed.top)
        const dx = Math.max(0, Math.abs(bed.x - x) - bed.half)
        const dz = Math.max(0, Math.abs(bed.z - z) - bed.half)
        const distance = dx * dx + dy * dy + dz * dz
        if (distance <= 96 * 96) {
          receive(i, grow(bed), -12)
        } else if (forecast && distance < nearest) {
          const side = 2 * bed.half
          detail.measured.low = bed.bottom
          detail.measured.high = bed.top
          const rank = passage.priority(bed.x / side - .5, bed.z / side - .5, side, tallest, tallest, detail.fadeEnd, detail)
          // A plot entering the view takes precedence over visible work
          // twice as far away. Never replace a completed bed.
          const score = rank === 2 ? distance : 4 * distance
          if (rank && score < nearest) { nearest = score; next = i }
        }
      }
    }
    if (!worker && cursor < work.length) {
      if (forecast) {
        // One new bed per change of the instance list. The contact rim
        // above remains unconditional through a pass or a sudden stop.
        if (next >= 0) receive(next, grow(areas[next]), frame)
      } else {
        // Resume around the camera after a crossing, skipping all the
        // contact beds since launch. Worker replies still use the old
        // indices so only reorder once the main thread owns the list.
        if (passing) nearestFirst(x, z)
        const until = performance.now() + 0.65
        while (cursor < work.length && performance.now() < until) {
          const i = work[cursor++]
          if (!drawn[i]) receive(i, grow(areas[i]), frame)
        }
      }
      passing = !!forecast
    }
    const moved = travelling || !inFrame({ edges }, { edges: now }, swing) ||
      Math.hypot(root.position.x - siteX, root.position.z - siteZ) > margin
    if (!moved && !changed) return
    changed = false
    if (moved) {
      edges = now?.slice()
      siteX = root.position.x
      siteZ = root.position.z
      atX = x
      atY = y
      atZ = z
      for (const draw of near) draw.reset()
      far.reset()
    }
    lens = grain()
    const full = forms.wood.span(0, 1)[1], end = forms.wood.span(1, 1)[1]
    for (let b = moved ? 0 : presented; b < available.length; b++) {
      const block = available[b]
      const { bed, first, radius, size: maximum, y: center } = block
      // A stationary camera appends each arriving block exactly once.
      const dx = bed.x - atX, dy = center - atY, dz = bed.z - atZ
      const distance = dx * dx + dy * dy + dz * dz
      if (distance > (maximum * end + margin + radius) ** 2) continue
      // Include movement, site curvature and the expanded cap of an
      // end-on trunk. Four spans leave room for the body diagonal and
      // the shader's widest end cap at a sharpness of four. For an edge
      // that turns, its distance to a root changes by at most |Δn| * d.
      const pad = radius + 4 * maximum + margin
      const bend = fall(Math.hypot(bed.x + siteX, bed.z + siteZ) + pad)
      if (edges && misses(edges, dx, dy, dz, pad + bend + swing * Math.sqrt(distance))) continue
      const close = distance <= (maximum * full + margin + radius) ** 2
      if (block.relight) relight(block)
      block.seen = true
      const plants = block.plants
      for (let i = 0; i < plants.length; i += row) {
        const variant = plants[i + 8], { size, sticks, trunks } = formsAt[variant]
        const scale = plants[i + 4], extent = size * scale
        const u = plants[i] - atX, v = plants[i + 1] - atY, w = plants[i + 2] - atZ
        const d2 = u * u + v * v + w * w
        if (d2 > (end * extent + margin) ** 2) continue
        if (edges && misses(edges, u, v, w, 4 * extent + bend + margin + swing * Math.sqrt(d2))) continue
        if (close && d2 <= (full * extent + margin) ** 2) near[variant].add(plants, i, size, first)
        for (let j = 0; j < sticks.length; j++) {
          const line = sticks[j]
          if (j < trunks) far.add(plants, i, size, first, line)
          else if (d2 <= (line.length * scale * end + margin) ** 2) far.add(plants, i, -size, first, line)
        }
      }
    }
    presented = available.length
    for (const draw of near) draw.upload()
    far.upload()
  }
  return {
    material,
    update,
    dispose() {
      closed = true
      standing.delete(root)
      prior = undefined
      stop()
      for (const draw of near) draw.dispose()
      far.dispose()
    },
  }
}
