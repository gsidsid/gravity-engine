import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { MaterialPluginBase } from '@babylonjs/core/Materials/materialPluginBase.js'
import { ShaderLanguage } from '@babylonjs/core/Materials/shaderLanguage.js'
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder.js'
import { attach } from './gpu-fixture-browser.mjs'

const shell = 'Terminal • shell and glazing'

// Keep an isolated procedural host in this cross-device regression test.
// Actual flight runways are native WGSL and covered by gpu-apron.
class TestAttribute extends MaterialPluginBase {
  constructor(m){super(m,'TestAttribute',128,{},true,true)}
  getClassName(){return 'TestAttribute'}
  getAttributes(names){names.push('testPaint')}
  getCustomCode(stage){
    return stage==='vertex'?{
      CUSTOM_VERTEX_DEFINITIONS:'attribute vec3 testPaint; varying vec3 testTint;',
      CUSTOM_VERTEX_MAIN_END:'testTint=testPaint;'
    }:{
      CUSTOM_FRAGMENT_DEFINITIONS:'varying vec3 testTint;',
      CUSTOM_FRAGMENT_BEFORE_FOG:'color.rgb=testTint;'
    }
  }
}

function check(material, language, plugin) {
  if (!material || material.shaderLanguage !== language ||
      (plugin && !material.pluginManager?.getPlugin(plugin)))
    throw Error('Unexpected material language or plugins on ' + (material?.name ?? plugin))
}

// Construct the actual plugin hosts. The fleet's one-part frame needs no skin.
async function checkFlight(scene) {
  const { FleetView } = await import('../src/fleet/view.ts')
  const { TerminalMaterial } = await import('../src/sandbox/port/exterior/material.ts')
  const terminal = new TerminalMaterial(scene, {time:0,climate:0}, {}, {})
  check(terminal, ShaderLanguage.WGSL)
  if(terminal.pluginManager) throw Error('Unexpected terminal material plugin')
  terminal.dispose()
  new FleetView(scene, { 1: {
    center: [0, 0, 0], parts: [{ at: [0, 0, 0], half: [1, 1, 1], turn: [0, 0, 0, 1] }],
    skin: { panels: [] },
  } })
  check(scene.getMaterialByName('hull 1'), ShaderLanguage.GLSL, 'Wear')
  for (const name of ['shards', 'sparks']) check(scene.getMaterialByName(name), ShaderLanguage.WGSL)
}

async function open(flight) {
  const canvas = document.body.appendChild(document.createElement('canvas'))
  canvas.width = canvas.height = 32
  const backend = flight
    ? { canvas, engine: await (await import('../src/sandbox/view/scene.ts')).flightEngine(canvas) }
    : await (await import('../src/presentation/babylon.ts')).displayBackend(canvas)
  const { engine, scene, device, FreeCamera, Vector3, finish } = attach(backend)
  scene.useRightHandedSystem = true
  scene.activeCamera = new FreeCamera('observer', new Vector3(0, 0, 3), scene)
  scene.activeCamera.setTarget(Vector3.Zero())
  scene.clearColor.set(0, 0, 0, 1)
  const box = CreateBox('sample', { size: 1 }, scene)
  if (flight) box.setVerticesData('testPaint', Float32Array.from({length:3*box.getTotalVertices()},(_,i)=>+(i%3===1)),false,3)

  async function sample() {
    // Create fresh materials after every lifetime change. Reusing old ones
    // would hide a language override leaking from the other engine.
    const plain = new StandardMaterial(shell, scene)
    check(plain, ShaderLanguage.WGSL)
    check(new PBRMaterial('native', scene), ShaderLanguage.WGSL)
    if (plain.pluginManager?.getPlugin('Glazing')) throw Error('Unexpected global terminal plugin')
    const material = flight ? new StandardMaterial('Fixture',scene,true) : plain
    if (flight) {
      new TestAttribute(material)
      check(material, ShaderLanguage.GLSL, 'TestAttribute')
    }
    material.disableLighting = true
    material.diffuseColor.setAll(0)
    material.emissiveColor.set(1, 0, 1)
    box.material = material
    await scene.whenReadyAsync()
    engine.beginFrame()
    scene.render()
    const pixels = engine.readPixels(16, 16, 1, 1)
    engine.endFrame()
    if (box.subMeshes[0].effect?.shaderLanguage !== material.shaderLanguage)
      throw Error('Wrong effect language for ' + material.name)
    return Array.from(await pixels).slice(0, 3)
  }
  return { sample, device, async close() {
    try { if (flight) await checkFlight(scene) }
    finally { await finish(); canvas.remove() }
  } }
}

export async function compare(flightFirst) {
  const first = await open(flightFirst)
  try {
    const pixels = [await first.sample()]
    const second = await open(!flightFirst)
    try {
      if (first.device === second.device) throw Error('Both engines share a device')
      pixels.push(await second.sample(), await first.sample())
    } finally { await second.close() }
    pixels.push(await first.sample())
    return pixels
  } finally { await first.close() }
}
