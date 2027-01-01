import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { canopyGPU } from '../src/sandbox/genesis/canopyGPU.ts'
import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { surfaceMaterial, surfacesPending } from '../src/gpu/surfaces.ts'
import { Pipeline } from '../src/sandbox/light/pipeline.ts'
import { launchFence } from '../src/sandbox/view/launch.ts'
import { reveal } from '../src/sandbox/view/reveal.ts'
import { cameraStream } from '../src/sandbox/visibility/stream.ts'
import { createRadiance } from '../src/sandbox/view/radiance.ts'
import { landingPending, prepareLanding, prepareSeedHeads } from '../src/sandbox/renderer/landing.ts'
import { canopyTriangle } from '../src/sandbox/renderer/shore.ts'
import { canopyLayers, canopyName, emptyCanopy } from '../src/sandbox/genesis/crownMaterial.ts'
import { contactAttributes, contactStride } from '../src/sandbox/renderer/contactStreams.ts'
import { installGpuProfile } from '../scripts/flight-gpu-profile.mjs'

export function panel(scene, instanced, blended = false) {
  const stamped = instanced === 'stamp'
  const mesh = new Mesh('panel', scene)
  mesh.alwaysSelectAsActiveMesh = true
  mesh.setVerticesData('position', [-1,-1,0, 0,-1,0, 0,1,0, -1,1,0])
  mesh.setIndices([0,1,2, 0,2,3])
  const material = mesh.material = new ShaderMaterial('shared label', scene, {
    vertexSource: `
      attribute position: vec3f;
      #ifdef INSTANCES
      attribute world0: vec4f;
      attribute world1: vec4f;
      attribute world2: vec4f;
      attribute world3: vec4f;
      attribute ${stamped ? 'stamp: vec4f' : 'cityDrawing: f32'};
      #endif
      @vertex
      fn main(input: VertexInputs) -> FragmentInputs {
        var p = vec4f(input.position.xy, ${blended ? '.1' : '.5'}, 1.);
        #ifdef INSTANCES
        p = mat4x4f(input.world0,input.world1,input.world2,input.world3) * p;
        p.x += input.${stamped ? 'stamp.x' : 'cityDrawing'};
        #endif
        vertexOutputs.position = p;
      }`,
    fragmentSource: blended ? `
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        fragmentOutputs.color = vec4f(0.,0.,1.,1.);
      }` : `
      @fragment
      fn main(input: FragmentInputs) -> FragmentOutputs {
        #ifdef INSTANCES
        fragmentOutputs.fragData0 = vec4f(0.,1.,0.,1.);
        #else
        fragmentOutputs.fragData0 = vec4f(1.,0.,0.,1.);
        #endif
        fragmentOutputs.fragData1 = vec4f(0.,1.,0.,1.);
        fragmentOutputs.fragData2 = vec4f(1.);
        fragmentOutputs.fragData3 = vec4f(0.);
      }`,
  }, { shaderLanguage: ShaderLanguage.WGSL, attributes: instanced ? ['position', stamped ? 'stamp' : 'cityDrawing'] : ['position'], uniforms: [], needAlphaBlending: blended })
  material.backFaceCulling = false
  if (blended) material.disableDepthWrite = true
  else surfaceMaterial(material, 'solid')
  return mesh
}

export async function exercise({ scene, engine, canvas, device, FreeCamera, Vector3, Matrix, RawTexture, Constants, read }) {
  scene.activeCamera = new FreeCamera('observer', new Vector3(0, 0, -2), scene)
  scene.clearColor.set(0, 0, 0, 1)
  canvas.dataset.launch = 'preparing'
  const pipe = new Pipeline(scene, new TransformNode('hull', scene))
  const gate = launchFence(device.queue, done => engine.onEndFrameObservable.addOnce(done))
  panel(scene, false)
  const right = panel(scene, true)
  right.thinInstanceSetBuffer('matrix', Float32Array.from(Matrix.Identity().m), 16)
  right.thinInstanceSetBuffer('cityDrawing', Float32Array.of(1), 1)
  panel(scene, false, true)
  const dormant = panel(scene, true)
  dormant.metadata = { streetInstances: true }
  dormant.setEnabled(false)

  await scene.whenReadyAsync()
  while (!pipe.ready()) await new Promise(done => setTimeout(done, 10))

  // Keep the driver compiling real descriptors. Only delivery to Babylon is
  // delayed so even a machine with a warm driver cache exercises a late link.
  const { createRenderPipelineAsync: compile } = device
  const held = []
  const release = Promise.withResolvers()
  // The optional camera alternatives can have an empty display target.
  // Keep them pending even through publication to exercise the general
  // resolve while the *surface* pipeline gate is opening.
  const alternatives = []
  const finish = Promise.withResolvers()
  device.createRenderPipelineAsync = function(desc) {
    if (desc.fragment?.entryPoint === 'psResolve' && desc.fragment.constants?.flightGrid) {
      const compiling = compile.call(this, desc)
      alternatives.push(compiling)
      return Promise.all([compiling, finish.promise]).then(([p]) => p)
    }
    const pipeline = Promise.all([compile.call(this, desc), release.promise]).then(([p]) => p)
    const targets = desc.fragment.targets
    held.push({ pipeline, layout: {
      formats: targets.map(t => t.format), blended: !!targets[0].blend,
      instances: desc.vertex.buffers.some(b => b.stepMode === 'instance'), depth: desc.depthStencil?.format,
    } })
    return pipeline
  }

  async function draw(live = false) {
    if (gate.pending()) throw Error('Previous frame still pending')
    engine.beginFrame()
    pipe.render()
    const film = pipe.filmSubmissions
    const publish = !live && gate.submitted(pipe.presented)
    engine.endFrame()
    await device.queue.onSubmittedWorkDone()
    const t = pipe.targets
    async function rgb(image, fraction) {
      const data = await read(image, { x: Math.floor(t.w * fraction), y: t.h / 2, width: 1, height: 1 })
      return [...data.slice(0, 3)]
    }
    return { film, publish, ready: pipe.presented,
      left: await rgb(t.main.textures[0], .25), right: await rgb(t.main.textures[0], .75),
      sign: await rgb(t.lit.texture, .25) }
  }

  try {
    const first = await draw(), pending = await draw()
    release.resolve()
    await Promise.all(held.map(h => h.pipeline))
    delete device.createRenderPipelineAsync
    const grouped = await draw()
    const complete = await draw(), ready = await draw(), published = await draw()
    await Promise.all(alternatives)
    finish.resolve()
    delete canvas.dataset.launch
    // Reproduce a flight into the first patch of trees. Start the actual
    // async kernels and enter the camera draw before their first microtask.
    const stand = new Mesh('late stand', scene)
    stand.setEnabled(false)
    stand.setVerticesData('position', [0,0,0, 0,1,0, 1,0,0])
    stand.setIndices([0,1,2])
    const records = new RawTexture(new Float32Array(8), 2, 1, Constants.TEXTUREFORMAT_RGBA,
      scene, false, false, 1, Constants.TEXTURETYPE_FLOAT)
    const list = canopyGPU(stand, records, new Uint8Array(), [])
    const cold = [pipe.ready(true), pipe.ready()]
    const live = await draw(true)
    await list.prepared
    cold.push(pipe.ready(true))
    list.dispose()
    records.dispose()
    stand.dispose()
    const untouched = !dormant._thinInstanceDataStorage?.matrixBuffer && !dormant.isVerticesDataPresent('cityDrawing')
    return { first, pending, grouped, complete, ready, published, live, cold, untouched,
      alternatives: alternatives.length, layouts: held.map(h => h.layout) }
  } finally {
    finish.resolve()
    release.resolve()
    delete device.createRenderPipelineAsync
    pipe.dispose()
  }
}

// Exercise the real cube and primary target, then bring in the first live
// patch after the disposable trial's submeshes have released their effects.
export async function exerciseLanding({ scene, engine, canvas, device, FreeCamera, Vector3, RawTexture }) {
  installGpuProfile(true)
  const trace = window.__commandTrace
  Object.assign(canvas.dataset, { launch: 'preparing', scenery: 'whole', shadows: 'ready' })
  scene.activeCamera = new FreeCamera('observer', new Vector3(0, 0, -2), scene)
  const hull = new TransformNode('hull', scene), ground = new TransformNode('ground', scene)
  const pipe = window.__light = new Pipeline(scene, hull)
  new Mesh('sky', scene).setEnabled(false)
  const cube = createRadiance(scene, hull)
  const patch = panel(scene, false)
  patch.parent = ground
  patch.setEnabled(false)
  patch.material.name = 'Contact ecology'
  contactAttributes(patch, new Float32Array(4 * contactStride), 4)
  // This isolated scene has no landscape shadow worker.
  scene.onAfterRenderObservable.add(() => { canvas.dataset.shadows = 'ready' })
  prepareLanding(ground, patch.material)
  const cover = RawTexture.CreateRGBATexture(new Uint8Array(4),1,1,scene,false,false,1)
  const stands = canopyLayers.map(layer => {
    const stand = new Mesh(canopyName(layer),scene)
    stand.parent = ground
    stand.setEnabled(false)
    stand.metadata = { skipRadiance: true }
    stand.material = emptyCanopy(ground, ['#define BADLANDS','#define GRADED_SITE','#define SHORE 100.'], cover, layer)
    return stand
  })
  prepareSeedHeads(ground, stands[1], canopyTriangle, [{ material: stands[0].material, triangle: canopyTriangle }])
  const fence = launchFence(device.queue, done => engine.onEndFrameObservable.addOnce(done))
  const records = () => trace.pipelines.filter(p => p.material === patch.material.name)
  async function draw(live = false) {
    engine.beginFrame()
    cube.update(engine.frameId / 30, true, patch.isEnabled() ? 'descent' : 'launch', ground)
    pipe.render()
    const publish = !live && fence.submitted(!landingPending(ground) && pipe.presented && !cube.staging)
    engine.endFrame()
    await device.queue.onSubmittedWorkDone()
    await new Promise(done => setTimeout(done, 5))
    return publish
  }
  try {
    while (!pipe.ready()) await new Promise(done => setTimeout(done, 10))
    let published = false
    // Each variant links asynchronously on its own submission. The 64 px
    // fixture can draw hundreds of frames during one cold Metal compile.
    const deadline = performance.now() + 10_000
    while (!published && performance.now() < deadline) published = await draw()
    const covered = records().map(({ id, kind, first }) => ({ id, kind, first }))
    const names = canopyLayers.map(canopyName)
    const canopy = trace.pipelines.filter(p => names.includes(p.material)).map(({id,first,material}) => ({id,first,material}))
    delete canvas.dataset.launch
    await draw(true)
    await draw(true)
    patch.setEnabled(true)
    for (const [i,stand] of stands.entries()) {
      canopyTriangle(stand)
      stand.material = emptyCanopy(ground, ['#define BADLANDS','#define SHORE 41.'], cover, canopyLayers[i])
      stand.setEnabled(true)
    }
    await scene.whenReadyAsync()
    const before = trace.submitted
    await draw(true)
    const used = trace.recent.filter(item => item.id > before)
      .flatMap(item => item.buffers.flatMap(b => b.passes ?? []))
      .flatMap(pass => Object.entries(pass.materials ?? {}))
    const live = prefix => [...new Set(used.filter(([name]) => name.startsWith(prefix)).flatMap(([, row]) => row.pipelines ?? []))]
    return { published, covered, live: live('Contact ecology / '), canopy, stands: names.map(name => live(name + ' / ')) }
  } finally {
    cube.dispose()
    pipe.dispose()
  }
}

export async function exerciseHidden({ scene, engine, canvas, device, FreeCamera, Vector3, Matrix, read }) {
  installGpuProfile('timeline')
  const trace = window.__commandTrace
  Object.assign(canvas.dataset, { launch: 'preparing', state: 'loading' })
  scene.activeCamera = new FreeCamera('observer', new Vector3(0, 0, -2), scene)
  const pipe = window.__light = new Pipeline(scene, new TransformNode('hull', scene))
  const root = new TransformNode('district', scene)
  root.setEnabled(false)
  const shell = panel(scene, false), copies = panel(scene, 'stamp'), street = panel(scene, true)
  const glass = panel(scene, false, true)
  surfaceMaterial(glass.material, 'cutout')
  glass.material.name = 'hidden glass'
  shell.parent = copies.parent = street.parent = glass.parent = root
  shell.material.name = 'hidden shell'
  copies.material.name = 'hidden copies'
  street.material.name = 'hidden street'
  street.metadata = { streetInstances: true, cityShapes: true }
  copies.thinInstanceSetBuffer('matrix', Float32Array.from(Matrix.Identity().m), 16)
  copies.thinInstanceSetBuffer('stamp', Float32Array.of(0,0,0,0), 4)
  copies.thinInstanceCount = 0
  const stream = cameraStream(copies, engine, ['world0','world1','world2','world3'], ['stamp'])
  let shown = false, failure, padded
  const stop = reveal(scene, () => true, () => false, [{
    *work() {}, meshes: () => [shell, copies, street, glass], *trial() { throw Error('Visible trial during launch') },
    show() {},
  }, {
    // A second library arrives after the first snapshot, sharing the
    // original shader but using a padded position stream.
    preflight: true,
    *work() {
      padded = new Mesh('padded', scene)
      padded.parent = root
      padded.material = shell.material
      padded.alwaysSelectAsActiveMesh = true
      padded.setVerticesBuffer(new VertexBuffer(engine, Float32Array.of(
        -1,-1,0,1, 0,-1,0,1, 0,1,0,1, -1,1,0,1,
      ), 'position', false, false, 4, false, 0, 3))
      padded.setIndices([0,1,2, 0,2,3])
    },
    show() { shown = true },
  }], error => { failure = error })
  const records = () => trace.pipelines.filter(p => p.material?.startsWith('hidden '))
    .map(p => [p.material, p.id, p.first?.pass, p.kind, !!p.layout.blend, p.layout.depth.depthWriteEnabled])
  async function draw() {
    engine.beginFrame()
    pipe.render()
    engine.endFrame()
    await device.queue.onSubmittedWorkDone()
    await new Promise(done => setTimeout(done, 5))
    if (failure) throw failure
  }
  try {
    while (!pipe.ready()) await new Promise(done => setTimeout(done, 10))
    for (let i = 0; i < 120 && (!shown || surfacesPending(scene)); i++) await draw()
    await draw()
    await draw()
    const covered = records()
    const untouched = !root.isEnabled() && copies.thinInstanceCount === 0 && copies.forcedInstanceCount === 0 &&
      !street.hasThinInstances && !street._thinInstanceDataStorage?.matrixBuffer &&
      !street.isVerticesDataPresent('world0') && !street.isVerticesDataPresent('cityDrawing') &&
      copies.subMeshes[0].indexCount === 6 && shell.subMeshes[0].indexCount === 6 &&
      padded.subMeshes[0].indexCount === 6 && !surfacesPending(scene)
    delete canvas.dataset.launch
    root.setEnabled(true)
    copies.thinInstanceCount = 1
    street.thinInstanceSetBuffer('matrix', Float32Array.from(Matrix.Identity().m), 16)
    street.thinInstanceSetBuffer('cityDrawing', Float32Array.of(0), 1)
    await scene.whenReadyAsync()
    await draw()
    // Move the panel into the right half via a camera-only stamp. Verify
    // both the resulting pixels and reuse of the permanent pipeline.
    const data = stream.reserve(4)
    data.set(Matrix.Identity().m)
    data[16] = 1
    stream.bind(1, true)
    await draw()
    const t = pipe.targets
    const pixel = await read(t.main.textures[0], { x: t.w * .75, y: t.h / 2, width: 1, height: 1 })
    const pane = await read(t.lit.texture, { x: t.w * .25, y: t.h / 2, width: 1, height: 1 })
    return { shown, covered, untouched, live: records(), compacted: [...pixel.slice(0,3)], glass: [...pane.slice(0,3)] }
  } finally {
    stream.dispose()
    stop()
    pipe.dispose()
  }
}
