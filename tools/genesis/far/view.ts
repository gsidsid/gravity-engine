import { falls } from '../../../apps/web/src/sandbox/genesis/fall'
import { startGPU } from '../../../apps/web/src/gpu/device.ts'
import { Scene } from '@babylonjs/core/scene'
import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera'
import { Constants } from '@babylonjs/core/Engines/constants'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector2, Vector3, Vector4 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { RawTexture } from '@babylonjs/core/Materials/Textures/rawTexture'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import '@babylonjs/core/Materials/Textures/Loaders'
import { Airflow } from '../../../apps/web/src/sandbox/particles/airflow'
import { child, draw, fractal, root } from '../../../apps/web/src/sandbox/genesis/exact'
import { gardener, grove, type Near } from '../../../apps/web/src/sandbox/genesis/grove'
import { natives } from '../../../apps/web/src/sandbox/genesis/natives'
import { draw as drawn } from '../../../apps/web/src/sandbox/genesis/sprigmap'
import { woods } from '../../../apps/web/src/sandbox/genesis/woods'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage'
import { crownMaterial } from '../../../apps/web/src/sandbox/genesis/crownMaterial'
import { canopyGPU, canopyReady } from '../../../apps/web/src/sandbox/genesis/canopyGPU'
import { encodeNormal } from '../../../apps/web/src/sandbox/light/normal.wgsl'
import { studio } from './studio'
import { fall } from '../../../apps/web/src/sandbox/land/curve'
import { castCrowns, coverExtent } from '../../../apps/web/src/sandbox/land/scatter'
import { scarLimit } from '../../../apps/web/src/sandbox/light/wash'
import { grain, look, seen } from '../../../apps/web/src/sandbox/view/detail'
import { plantFrames } from '../../../apps/web/src/sandbox/genesis/kinds'
import { settling } from '../../../apps/web/src/sandbox/land/standing'

const query = new URLSearchParams(location.search)
const canvas = document.querySelector('canvas')!
const engine = await startGPU(canvas, { flight: true })
const device = engine._device
device.pushErrorScope('validation')
const scene = new Scene(engine)
scene.useRightHandedSystem = true
scene.clearColor = new Color4(0, 0, 0, 0)
const camera = new TargetCamera('eye', new Vector3(0, 2, 0), scene)
camera.minZ = 0.5
camera.maxZ = 9000
const sun = new Vector3(-0.62, 0.55, 0.36).normalize()
const key = root(5)

// Ground: ridges around a valley, or a plain for rows of trees.
const plain = query.get('scene') === 'row'
const slope = Number(query.get('slope') ?? 0)
const land = (x: number, z: number) => {
  if (plain) return slope * x + 0.25 * Math.sin(1.1 * x) * Math.sin(0.9 * z) * Math.min(1, 4 * slope)
  const r = Math.hypot(x, z)
  const rise = Math.min(1, Math.max(0, (r - 60) / 900))
  return 2.5 * fractal(key, x / 90, 0, z / 90, 3) + 330 * rise * rise * (0.55 + 0.9 * fractal(child(key, 3), x / 520, 0, z / 520, 4)) - 0.035 * z
}
function ground() {
  const n = 340,
    at = (i: number) => {
      const u = (i / (n - 1)) * 2 - 1
      return Math.sign(u) * (0.06 * Math.abs(u) + 0.94 * Math.abs(u) ** 2.6) * 3600
    }
  const position: number[] = [],
    index: number[] = []
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      position.push(at(i), land(at(i), at(j)), at(j))
      if (i && j) {
        const a = j * n + i
        index.push(a - n - 1, a - n, a, a - n - 1, a, a - 1)
      }
    }
  const mesh = new Mesh('Ground', scene)
  mesh.setVerticesData('position', position)
  mesh.setIndices(index)
  const normal: number[] = []
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = at(i),
        z = at(j),
        e = 0.5 + Math.hypot(x, z) * 0.01
      const v = new Vector3((land(x - e, z) - land(x + e, z)) / (2 * e), 1, (land(x, z - e) - land(x, z + e)) / (2 * e)).normalize()
      normal.push(v.x, v.y, v.z)
    }
  mesh.setVerticesData('normal', normal)
  mesh.alwaysSelectAsActiveMesh = true
  return mesh
}
function plant() {
  const patches = new Map<string, { x: number; z: number; yMin: number; yMax: number; trees: number[] }>()
  const add = (x: number, z: number, h: number, kind: number, seed: number) => {
    const a = Math.floor(x / 384),
      b = Math.floor(z / 384),
      y = land(x, z)
    let p = patches.get(a + ' ' + b)
    if (!p) patches.set(a + ' ' + b, (p = { x: (a + 0.5) * 384, z: (b + 0.5) * 384, yMin: y, yMax: y, trees: [] }))
    p.yMin = Math.min(p.yMin, y)
    p.yMax = Math.max(p.yMax, y)
    p.trees.push(x, y, z, h, 0.5, 0.5, seed, kind)
  }
  if (plain) {
    const kinds = (query.get('kinds') ?? '0,1,2,3').split(',').map(Number),
      gap = Number(query.get('gap') ?? 9)
    const n = Number(query.get('n') ?? 8)
    for (let i = 0; i < n; i++) {
      // Every kind at the height it grows to, up to 16 m.
      const kind = kinds[Math.floor((i * kinds.length) / n)]
      add((i - (n - 1) / 2) * gap, 0, kind < 4 ? 12 + 4 * draw(key, i + 50) : Math.min(16, natives[kind].genome.height_m * (0.85 + 0.3 * draw(key, i + 50))), kind, draw(key, i))
    }
  } else {
    // One tree tried for each cell, denser and by species in groves.
    const reach = Number(query.get('reach') ?? 1500),
      cell = Number(query.get('cell') ?? 6.5)
    for (let j = -reach / cell; j < reach / cell; j++)
      for (let i = -reach / cell; i < reach / cell; i++) {
        const k = child(child(key, Math.round(i) + 9000), Math.round(j) + 9000)
        const x = (i + draw(k, 0)) * cell,
          z = (j + draw(k, 1)) * cell
        const grove_ = fractal(child(key, 9), x / 150, 0, z / 150, 3)
        if (draw(k, 2) > 0.75 + 0.8 * grove_ || Math.hypot(x, z) < 16) continue
        if (query.has('kinds')) {
          // The kinds asked for, in groves of their own.
          const kinds = query.get('kinds')!.split(',').map(Number)
          const pick = fractal(child(key, 12), x / 120, 0, z / 120, 2) + 0.5 + 0.25 * (draw(k, 3) - 0.5)
          const kind = kinds[Math.min(kinds.length - 1, Math.max(0, Math.floor(pick * kinds.length)))]
          add(x, z, Math.max(4.6, natives[kind].genome.height_m * (0.55 + 0.5 * draw(k, 4))), kind, draw(k, 5))
          continue
        }
        const s = 0.5 + 0.8 * fractal(child(key, 12), x / 260, 0, z / 260, 2) + 0.35 * (draw(k, 3) - 0.5)
        const kind = s < 0.238 ? 2 : s > 0.704 ? 3 : s > 0.43 ? 0 : 1
        add(x, z, (4.6 + 12 * draw(k, 4) ** 0.8 + 3) * (kind === 3 ? 0.8 : 1), kind, draw(k, 5))
      }
  }
  return [...patches.values()].map((p) => ({ ...p, stones: [], trees: new Float32Array(p.trees) }))
}
const patches = plant()

// Heights on a lattice of half a metre, for what stands on a slope.
const lattice = 129
const heights = new RawTexture(
  Float32Array.from({ length: lattice * lattice }, (_, k) => land(((k % lattice) - 64) / 2, (Math.floor(k / lattice) - 64) / 2)),
  lattice, lattice, Constants.TEXTUREFORMAT_R, scene, false, false, 1, Constants.TEXTURETYPE_FLOAT,
)
const pixel = (data: number[]) => RawTexture.CreateRGBATexture(new Uint8Array(data), 1, 1, scene, false)
const size = 2048,
  shade = new Uint8Array(size * size * 4)
castCrowns(patches as never, shade, size, sun.x, sun.y, sun.z)
if (plain) shade.fill(0)
const cover = new RawTexture(shade, size, size, Constants.TEXTUREFORMAT_RGBA, scene, true, false, 3)
const materials: ShaderMaterial[] = []
const wind = new Vector4(), direction = new Vector2(1,.3).normalize()
const climate = new Vector3(0,0,60)
const air = new Airflow()
const white = pixel([255,255,255,255]), black = pixel([0,0,0,0])
const plates = await studio(scene, engine, sun)
if (!await drawn()) throw Error('Missing leaf and needle sheets')

// The ordinary run uses the unmodified flight programs. For a study of one
// form, hold just the transition. Keep the camera, grain, light and geometry.
function hold(material: ShaderMaterial, kind: string) {
  const source = material.shaderPath
  if (typeof source === 'string' || !source.vertexSource) throw Error('Missing native ' + kind)
  let code = source.vertexSource
  function insert(before: string, instruction: string) {
    if (code.split(before).length !== 2) throw Error('Missing transition in ' + kind)
    code = code.replace(before, instruction + '\n  ' + before)
  }
  if (kind === 'crowns') insert('let start = select(select(branchStart,', 'if (uniforms.isolate > .5) { plot.y = 0.; }')
  else if (kind === 'limbs') insert('if (turns.x >= 1.', 'if (uniforms.isolate > .5) { turns = vec2f(0.,1.); }')
  else insert('if (root.form.w > 0.) { return 1.; }', 'if (uniforms.isolate > .5) { return 1.; }')
  material.shaderPath = { ...source, vertexSource: 'uniform isolate: f32;\n' + code }
}

function material(kind: 'crowns' | 'limbs' | 'timber' | 'herbs' | 'leaves') {
  const m = crownMaterial(scene, ['#define WOODLAND'], kind, kind)
  if (query.has('study')) hold(m,kind)
  m.setTexture('heightfield', heights).setTexture('terrain', heights)
  m.setTexture('exposure', white).setTexture('crownLight', black)
  if (kind === 'crowns') m.setTexture('atlas', black)
  m.setTexture('cover', cover).setVector3('extent', new Vector3(0, 0, coverExtent))
  m.setVector4('bounds', slope ? new Vector4(-32, -32, 32, 32) : new Vector4())
  m.setFloat('curvature',fall(1)).setVector2('planting', new Vector2(1, settling))
  m.setFloat('treeDensity', 1.2).setFloat('sprigCover', 0)
  m.setVector4('crownFrame', new Vector4()).setVector4('moisture', new Vector4())
  materials.push(m)
  return m
}

const canopy = new Mesh('Canopy', scene)
canopy.setVerticesData('position', [-.5,0,0, .5,0,0, .5,1,0, -.5,1,0])
canopy.setIndices([0,1,2,0,2,3])
canopy.alwaysSelectAsActiveMesh = true
const total = patches.reduce((n, p) => n + p.trees.length / 8, 0)
const painted = material('crowns')
canopy.material = painted
const world = 4101
const dry = (species: number) => {
  const tree = species < 4 || natives[species].tree
  const stage = Number(query.get(tree ? 'fall' : 'dry'))
  return .4 * stage * (tree ? +falls[species] : 1)
}
let picker: ReturnType<typeof canopyGPU>
const far = woods(scene, patches, canopy, painted, () => material('limbs'), world, dry, undefined, undefined,
  (...args) => picker = canopyGPU(...args))

// The candidate count is deliberately an upper bound. Read the actual
// indirect command after measurement, just once, for the reported work.
async function triangles() {
  const direct = (mesh: Mesh) => mesh.isVisible && mesh.isEnabled()
    ? mesh.subMeshes.reduce((total, part) => total + part.indexCount,0) * (mesh.forcedInstanceCount || 1) / 3 : 0
  let bodies = 0
  if (canopy.isVisible && canopy.isEnabled()) {
    const args = device.createBuffer({ size:20, usage:GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ })
    const encoder = device.createCommandEncoder()
    encoder.copyBufferToBuffer(picker.args.underlyingResource,0,args,0,20)
    device.queue.submit([encoder.finish()])
    await args.mapAsync(GPUMapMode.READ)
    const [count, instances] = new Uint32Array(args.getMappedRange())
    bodies = instances * count / 3
    args.unmap()
    args.destroy()
  }
  const branches = far.meshes.reduce((total,m) => total + direct(m),0)
  const wood = direct(nearMesh), leaves = direct(leafMesh)
  return { bodies, branches, wood, leaves, trees: bodies + branches + wood + leaves, ground: direct(floor) }
}
const hire = gardener()
const nearMesh = new Mesh('Near', scene)
nearMesh.alwaysSelectAsActiveMesh = true
const small = query.has('small')
const nearMaterial = material(small ? 'herbs' : 'timber')
const fine = query.has('fine')
const slots = Number(query.get('slots') ?? (fine ? 14 : 110))
const leafRoom = fine ? 32768 : 8192
const leafMesh = new Mesh('Leaves', scene)
leafMesh.alwaysSelectAsActiveMesh = true
const leafMaterial = small ? undefined : material('leaves')
const leaves = leafMaterial && { mesh: leafMesh, material: leafMaterial, room: leafRoom, most: Number(query.get('most') ?? 200000) }
const close = grove(scene, nearMesh, nearMaterial, slots, Number(query.get('room') ?? (fine ? 6144 : 1200)), fine, world, hire, dry, leaves)
if (leafMaterial) leafMesh.material = leafMaterial
else leafMesh.setEnabled(false)
nearMesh.material = nearMaterial

const floor = ground()
const earth = new ShaderMaterial('Earth', scene, {
  vertexSource: `
attribute position: vec3f;
attribute normal: vec3f;
uniform worldViewProjection: mat4x4f;
varying site: vec3f;
varying axis: vec3f;
@vertex fn main(input: VertexInputs) -> FragmentInputs {
  vertexOutputs.site = vertexInputs.position;
  vertexOutputs.axis = vertexInputs.normal;
  vertexOutputs.position = uniforms.worldViewProjection*vec4f(vertexInputs.position,1.);
}`,
  fragmentSource: `
varying site: vec3f;
varying axis: vec3f;
var cover: texture_2d<f32>;
var coverSampler: sampler;
${encodeNormal}
fn noise(p: vec2f) -> f32 { return fract(sin(dot(floor(p),vec2f(12.99,78.23)))*43758.55); }
@fragment fn main(input: FragmentInputs) -> FragmentOutputs {
  let q = fragmentInputs.site.xz;
  let shade = textureSample(cover,coverSampler,q/${coverExtent}. + .5).rg;
  let weight = .5*noise(q*1.7) + .5*noise(q*.37);
  let tone = mix(vec3f(.05,.062,.022),vec3f(.095,.088,.04),weight);
  fragmentOutputs.fragData0 = vec4f(0.);
  fragmentOutputs.fragData1 = encodeNormal(normalize(fragmentInputs.axis));
  fragmentOutputs.fragData2 = vec4f(sqrt(tone),.9);
  fragmentOutputs.fragData3 = vec4f(0.,1. - .86*saturate(shade.r + .37*shade.g),1. - .42*shade.g,1./255.);
}`,
}, { shaderLanguage: ShaderLanguage.WGSL, attributes: ['position', 'normal'], uniforms: ['worldViewProjection'], samplers: ['cover'] })
earth.setTexture('cover', cover)
earth.backFaceCulling = false
floor.material = earth
far.last()

export type Shot = { eye: [number, number, number]; at: [number, number, number]; fov?: number; frames?: number; only?: number; wind?: number; time?: number; bare?: boolean; jet?: [number, number, number]; laden?: number; cost?: boolean }
const startupError = await device.popErrorScope()
if (startupError) throw Error(startupError.message)

async function shoot(s: Shot) {
  device.pushErrorScope('validation')
  try {
    return await render(s)
  } finally {
    const error = await device.popErrorScope()
    if (error) throw Error(error.message)
  }
}

async function render(s: Shot) {
  camera.unfreezeProjectionMatrix()
  const eye = Vector3.FromArray(s.eye),
    at = Vector3.FromArray(s.at)
  camera.position.copyFrom(eye)
  camera.setTarget(at)
  camera.fov = s.fov ?? 0.8
  // Keep CPU selection and GPU handovers on the same output lens as flight.
  look(camera.fov, canvas.height)
  camera.computeWorldMatrix()
  scene.updateTransformMatrix(true)
  floor.setEnabled(!s.bare)
  const gaze = at.subtract(eye).normalize()
  const ratio = engine.getAspectRatio(camera)
  const cone = Math.atan(Math.tan(camera.fov / 2) * Math.hypot(1, ratio))
  // -1: as in the game. 0, 1, 2: near trees, branches or bodies alone.
  const form = s.only ?? -1
  if (form >= 0 && !query.has('study')) throw Error('Request the study variant to isolate a tree form')
  canopy.isVisible = form === -1 || form === 2
  for (const mesh of far.meshes) mesh.isVisible = form === -1 || form === 1
  nearMesh.isVisible = leafMesh.isVisible = form === -1 || form === 0
  const near: Near[] = []
  if (nearMesh.isVisible) patches.forEach((p, i) => {
    if (Math.abs(p.x - eye.x) > 260 || Math.abs(p.z - eye.z) > 260) return
    for (let k = 0; k < p.trees.length; k += 8) {
      const d = (p.trees[k] - eye.x) ** 2 + (p.trees[k + 1] - eye.y) ** 2 + (p.trees[k + 2] - eye.z) ** 2
      if ((p.trees[k] - eye.x) * gaze.x + (p.trees[k + 2] - eye.z) * gaze.z < -12) continue
      if (form === 0 ? d < 200 ** 2 : d < 55 ** 2) near.push({ id: i * 65536 + k / 8, record: p.trees, at: k, far: d })
    }
  })
  near.sort((a, b) => a.far - b.far)
  const ready = () => canopyReady(engine) && near.slice(0, slots).every((n) => close.has(n.id)) && !far.stats.waiting && !far.stats.sorting
  const t = performance.now()
  while (true) {
    far.update(eye.x, eye.y, eye.z, gaze, cone)
    close.want(near)
    if (ready()) break
    if (performance.now() - t > 40000) throw Error('Incomplete forest selection: ' + JSON.stringify(far.stats))
    await new Promise((r) => setTimeout(r, 15))
  }
  const live = near.filter(n => close.has(n.id)).map(n => n.id)
  close.show(live)
  far.close(live)
  far.update(eye.x, eye.y, eye.z, gaze, cone)
  const w = engine.getRenderWidth(),
    h = engine.getRenderHeight()
  const frames = s.frames ?? 12
  const waited = performance.now() - t
  // These shots compare settled forms. Let newly loaded branches finish
  // their transition before integrating the first visibility sample.
  const settled = scene.getFrameId() + plantFrames
  for (const m of [...materials,earth]) {
    if (query.has('study') && m !== earth) m.setFloat('isolate', form >= 0 ? 1 : 0)
    if (m !== earth) m.setFloat('detailGrain', grain()).setFloat('plantFrame', settled)
    const mesh = m === painted ? canopy : m === earth ? floor : m === nearMaterial ? nearMesh : m === leafMaterial ? leafMesh : far.meshes[0]
    if (mesh.isEnabled() && mesh.isVisible && !m.isReady(mesh, mesh.hasThinInstances)) await m.forceCompilationAsync(mesh, { useInstances: mesh.hasThinInstances })
  }
  const project = camera.getProjectionMatrix(true).clone()
  for (let f = 0; f < frames; f++) {
    const m = project.clone()
    m.addAtIndex(8, ((((f + 0.5) * 0.7548776662) % 1) - 0.5) * (2 / w))
    m.addAtIndex(9, ((((f + 0.5) * 0.569840291) % 1) - 0.5) * (2 / h))
    camera.freezeProjectionMatrix(m)
    scene.updateTransformMatrix(true)
    wind.set(0, 0, s.time ?? 0, s.wind ?? 0)
    air.update({ time_s: s.time ?? 0, origin_m: [0, 0, 0], wind_m_s: [s.wind ?? 0, 0, 0.3 * (s.wind ?? 0)], gust_m_s: 0, density_kg_m3: 1.2, movers: [], jets: s.jet ? [{ at: s.jet, along: [0, -1, 0], thrust_n: 900000, speed_m_s: 2800, radius_m: 0.8, ground_m: land(s.jet[0], s.jet[2]) }] : [] })
    for (const m of materials) {
      m.setVector3('sun', sun).setVector4('prevailing', wind).setFloat('tick', f % 64).setVector2('direction', direction).setVector3('climateAir', climate)
      air.bind(m as never)
      m.setVector4('laden', new Vector4(s.laden ?? 0, 0, 0.2, 0)).setVector4('ladenPlace', new Vector4()).setVector4('ladenTone', new Vector4(0.86, 0.885, 0.92, 0.82)).setArray4('ladenScars', new Array(4 * scarLimit).fill(0))
    }
    engine.beginFrame()
    scene.render()
    engine.endFrame()
    plates.sample(f === 0, !!s.bare)
  }
  const sum = await plates.read()
  if (!sum.every(Number.isFinite)) throw Error('Non-finite forest sample')
  // Milliseconds that each form adds to the ground on this processor. Only the
  // ratio between two versions of a shader means anything.
  const cost: Record<string, number> = {}
  if (s.cost) {
    const parts: [string, Mesh[]][] = [['wood', [nearMesh]], ['leaves', [leafMesh]], ['branches', far.meshes], ['bodies', [canopy]]]
    const on = new Map(parts.flatMap(([, m]) => m).map((m) => [m, m.isVisible]))
    const time = async () => {
      const all: number[] = []
      for (let k = 0; k < 4; k++) {
        const t0 = performance.now()
        engine.beginFrame()
        scene.render()
        engine.endFrame()
        await device.queue.onSubmittedWorkDone()
        all.push(performance.now() - t0)
      }
      return all.sort((a, b) => a - b)[1]
    }
    for (const m of on.keys()) m.isVisible = false
    const bare = await time()
    for (const [label, meshes] of parts) {
      for (const m of meshes) m.isVisible = on.get(m)!
      cost[label] = Math.round((await time()) - bare)
      for (const m of meshes) m.isVisible = false
    }
    for (const [m, was] of on) m.isVisible = was
    cost.all = Math.round((await time()) - bare)
  }
  const image = new ImageData(w, h)
  const film = (x: number) => {
    x *= 0.95
    x = (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14)
    return Math.min(1, x) ** (1 / 2.2) * 255
  }
  let area = 0
  const tone = [0, 0, 0]
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4,
        o = i
      area += sum[i + 3] / frames
      for (let c = 0; c < 3; c++) {
        image.data[o + c] = film(sum[i + c] / frames)
        tone[c] += sum[i + c] / frames
      }
      image.data[o + 3] = 255
    }
  if (!area && form >= 0) throw Error('No pixels from form ' + form + ' in this view')
  const submitted = await triangles()
  const flat = document.createElement('canvas')
  flat.width = w
  flat.height = h
  flat.getContext('2d')!.putImageData(image, 0, 0)
  return { png: flat.toDataURL('image/png'), info: { lens: seen(), output: [w, h], frames, area: Math.round(area), tone: tone.map((v) => +(v / Math.max(1, area)).toFixed(4)), trees: total, waited: Math.round(waited), total: Math.round(performance.now() - t), cost, ...far.stats, near: live.length, leaves: close.leaves(), triangles: submitted.trees, submitted } }
}
Object.assign(window, { shoot, far })
