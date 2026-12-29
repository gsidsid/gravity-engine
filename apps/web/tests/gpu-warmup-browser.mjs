import { Mesh } from '@babylonjs/core/Meshes/mesh.js'
import '@babylonjs/core/Meshes/thinInstanceMesh.js'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode.js'
import { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial.js'
import { surfaceMaterial } from '../src/gpu/surfaces.ts'
import { Pipeline } from '../src/sandbox/light/pipeline.ts'
import { launchFence } from '../src/sandbox/view/launch.ts'

function panel(scene, instanced, blended = false) {
  const mesh = new Mesh('panel', scene)
  mesh.alwaysSelectAsActiveMesh = true
  mesh.setVerticesData('position', [-1,-1,0, 0,-1,0, 0,1,0, -1,1,0])
  mesh.setIndices([0,1,2, 0,2,3])
  const material = mesh.material = new ShaderMaterial('shared label', scene, {
    vertexSource: `
      precision highp float;
      attribute vec3 position;
      #ifdef INSTANCES
      attribute vec4 world0;
      attribute vec4 world1;
      attribute vec4 world2;
      attribute vec4 world3;
      attribute float cityDrawing;
      #endif
      void main() {
        vec4 p = vec4(position.xy, ${blended ? '.1' : '.5'}, 1.);
        #ifdef INSTANCES
        p = mat4(world0,world1,world2,world3) * p;
        p.x += cityDrawing;
        #endif
        gl_Position = p;
      }`,
    fragmentSource: blended ? `
      precision highp float;
      layout(location=0) out vec4 light;
      void main() { light = vec4(0.,0.,1.,1.); }` : `
      precision highp float;
      layout(location=0) out vec4 emission;
      layout(location=1) out vec4 normal;
      layout(location=2) out vec4 base;
      layout(location=3) out vec4 meta;
      void main() {
        #ifdef INSTANCES
        emission = vec4(0.,1.,0.,1.);
        #else
        emission = vec4(1.,0.,0.,1.);
        #endif
        normal = vec4(0.,1.,0.,1.);
        base = vec4(1.);
        meta = vec4(0.);
      }`,
  }, { attributes: instanced ? ['position', 'cityDrawing'] : ['position'], uniforms: [], needAlphaBlending: blended })
  material.backFaceCulling = false
  if (blended) material.disableDepthWrite = true
  else surfaceMaterial(material, 'solid')
  return mesh
}

export async function exercise({ scene, engine, canvas, device, FreeCamera, Vector3, Matrix, read }) {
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
  device.createRenderPipelineAsync = function(desc) {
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
    scene.render()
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
    delete canvas.dataset.launch
    const live = await draw(true)
    const untouched = !dormant._thinInstanceDataStorage?.matrixBuffer && !dormant.isVerticesDataPresent('cityDrawing')
    return { first, pending, grouped, complete, ready, published, live, untouched, layouts: held.map(h => h.layout) }
  } finally {
    release.resolve()
    delete device.createRenderPipelineAsync
    pipe.dispose()
  }
}
