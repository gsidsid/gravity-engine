// Compile both stages with the flight compiler and validate the linked
// WebGPU pipelines. No world, simulation worker or art pack is needed.
import assert from 'node:assert/strict'
import { softwareWebGPU } from './gpu-observer.mjs'
import { withGPU } from '../tests/gpu-fixture.mjs'

async function sweep({ first, size, streetsOnly }) {
  const { device, engine, EffectWrapper } = window.fixture
  const phase = name => console.debug('WebGPU phase ' + name)
  const load = path => {
    phase(path)
    return import('/src/sandbox/' + path + '.ts')
  }
  const drifts = await load('light/drifts.wgsl'), snow = await load('light/crystals.wgsl')
  const { settleShader } = await load('light/settle.wgsl')
  const { weatherVertex, soakShader } = await load('light/rain')
  const lighting = await load('light/shade.wgsl')
  const { bend } = await load('land/curve')
  const lawn = await load('genesis/lawn.wgsl')
  const { crowns } = await load('genesis/crowns.wgsl')
  const { limbs } = await load('genesis/limbs.wgsl')
  const { leaves } = await load('genesis/leaves.wgsl')
  const { stockShader: stock, herbs, timber } = await load('genesis/stock.wgsl')
  const { crossed } = await load('land/foliage.wgsl')
  const { plants: flowers, trees: shrubs, floor: ferns } = await load('land/understorey.wgsl')
  const sharedPlants = new Set()
  {
    phase('land plant sources')
    const { species } = await load('genesis/kinds')
    if (species.data.byteLength > device.limits.maxUniformBufferBindingSize) throw Error('Oversized plant table')
    for (const [name, program] of Object.entries({ timber, leaves, herbs, stock })) {
      if (program.vertexSource.split(species.wgsl).length !== 2)
        throw Error('Expected one shared plant table in ' + name)
    }
  }
  const lit = {
    vertexSource: (await load('land/surface.wgsl')).vertexSource,
    fragmentSource: (await load('land/appearance.wgsl')).fragmentSource,
    shaderLanguage: window.fixture.ShaderLanguage.WGSL,
  }
  const { rubbleShader, shadeShader } = await load('land/rubble.wgsl')
  const water = await load('ocean/surface')
  const streets = [], streetSamplers = new Map()
  const { releaseShader } = await load('streetscape/emissions')
  const { pavilionVertex, pavilionFragment } = await load('streetscape/promenade/medium')
  const { kerbVertex, kerbFragment } = await load('streetscape/promenade/finish')
  const road = await load('streetscape/light')
  const { projectionVertex, projectionFragment } = await load('streetscape/projection')
  // Every legal combination of venue, route chart and live reflection.
  // Run the Range 04 approach first so a failing summit is reproducible
  // with just `node scripts/shaders.mjs --streets`.
  const mesh = ['VERTEXCOLOR', 'NUM_BONE_INFLUENCERS 0', 'NUM_MORPH_INFLUENCERS 0', 'FOG']
  const switches = { STREETS: ['guideways'], SUMMIT: ['board', 'instruments'], 'PROBE true': ['probe'], POSTER: ['art'] }
  function street(name, vertexSource, fragmentSource, ...flags) {
    const active = flags.filter(Boolean)
    const label = [name, ...active].join(' ')
    const required = name === 'pavilion' ? ['castPage','mineral','timber']
      : name === 'pavement' ? ['castPage'] : name === 'condensate' ? ['field'] : []
    streetSamplers.set(label, required.concat(active.flatMap(flag => switches[flag] ?? [])))
    const native = name === 'pavilion' || name === 'pavement' ? {} : { shaderLanguage: lit.shaderLanguage, attachments: 1 }
    streets.push([label, { vertexSource, fragmentSource, ...native }, ...active, ...mesh])
  }
  for (const routes of ['STREETS', '']) {
    for (const climate of ['SUMMIT', 'ICE', 'COPPER', ''])
      for (const probe of ['PROBE true', ''])
        street('pavilion', pavilionVertex, pavilionFragment, routes, climate, probe)
    for (const ice of ['ICE', '']) street('pavement', kerbVertex, kerbFragment, routes, ice)
  }
  const instances = ['INSTANCES', 'THIN_INSTANCES']
  for (const poster of ['POSTER', ''])
    for (const probe of ['PROBE true', ''])
      street('interchange', road.vertex, road.fragment, ...instances, poster, probe)
  street('light spill', road.spreadVertex, road.spreadFragment, ...instances, 'POSTER')
  street('tread shadow', road.contactVertex, road.contactFragment, ...instances)
  street('boarding guide', projectionVertex, projectionFragment, ...instances)
  street('condensate', releaseShader.vertexSource, releaseShader.fragmentSource, ...instances)
  for (const environment of ['woodland', 'open']) {
    for (const name of ['litter','crowns','limbs','stock','timber','herbs','leaves']) sharedPlants.add(name + ' ' + environment)
  }
  const jobs = streetsOnly ? streets : [
    ['rain on water', water],
    ['surface weather', { vertexSource: weatherVertex, fragmentSource: soakShader, shaderLanguage: lit.shaderLanguage, attachments: 3 }],
    ['drifts', { ...drifts, shaderLanguage: lit.shaderLanguage }],
    ['ground of mountains', lit, 'TILED', 'GLOBE', 'SURVEY_AXIS', 'WOODLAND', 'FOREST_FLOOR'],
    ['ground of streets', lit, 'TILED', 'GLOBE', 'STREETS', 'GRADED_SITE', 'ROUNDED_APRON', 'SHORE 0.'],
    ['ground of ice', lit, 'TILED', 'GLACIAL', 'GRADED_SITE'],
    ['contact terrain', lit, 'CONTACT_GROUND', 'GLOBE', 'STREETS'],
    ['cut terrain', lit, 'CUT'],
    ['grounded stone', { ...rubbleShader, shaderLanguage: lit.shaderLanguage }, 'DRAWN_GROUND', 'GLOBE', 'WOODLAND'],
    ['grounded stone shade', { ...shadeShader, shaderLanguage: lit.shaderLanguage, attachments: 1 }, 'DRAWN_GROUND'],
    ...['woodland', 'open'].flatMap(environment => Object.entries({ grass: lawn.blades, tufts: lawn.tufts, litter: lawn.debris, flowers, shrubs, ferns, crowns, crossed, limbs, stock, herbs, timber, leaves })
      .map(([name, source]) => [name + ' ' + environment, { ...source, shaderLanguage: lit.shaderLanguage },
        ...(environment === 'woodland' ? ['WOODLAND'] : [])])),
    ['probe lighting', { fragmentSource: lighting.shadeShader(false), shaderLanguage: lit.shaderLanguage, attachments: 1 }],
    ['path lighting', { fragmentSource: lighting.shadeShader(true), shaderLanguage: lit.shaderLanguage, attachments: 1 }],
    ...Object.entries({ ...snow, settleShader })
      .map(([name, fragmentSource]) => [name, { fragmentSource, shaderLanguage: lit.shaderLanguage, attachments: 1 }]),
    ...streets,
  ]

  async function link(name, effect, native, attachments = 4) {
    phase('effect compilation')
    await effect.whenCompiledAsync()
    const { sources, stages, shaderProcessingContext } = effect.getPipelineContext()
    if (sharedPlants.has(name) && !shaderProcessingContext.availableBuffers.PlantKinds) throw Error('Missing PlantKinds binding')
    // A misspelled define can silently compile a different shader. Verify
    // the texture bindings Babylon actually emitted on both sides of each switch.
    const expected = streetSamplers.get(name)
    if (expected) for (const sampler of [...Object.values(switches).flat(),'castPage','mineral','timber','field'])
      if (Object.hasOwn(shaderProcessingContext.availableTextures, sampler) !== expected.includes(sampler))
        throw Error('Unexpected ' + sampler + ' binding in ' + name)
    // Link both entry points in one validation operation. A successful
    // pipeline guarantees both modules are valid. Chromium sometimes
    // leaves getCompilationInfo() pending even on small, valid modules.
    // Use the final expanded declarations. Conditional geometry and merged
    // varyings make the original source an unreliable description of a pass.
    const attributes = []
    let arrayStride = 0
    const locations = (source, type) => source.split('struct ' + type + ' {')[1].split('}')[0]
    const nativeInput = /@location\((\d+)\)\s+\w+\s*:\s*(f32|vec[234])f?,/g
    const input = /layout\s*\(\s*location\s*=\s*(\d+)\s*\)\s*in\s+(float|vec[234])\s+\w+\s*;/g
    for (const [, location, type] of native ? locations(sources.vertex,'VertexInputs').matchAll(nativeInput) : sources.vertex.matchAll(input)) {
      const n = type === 'float' || type === 'f32' ? 1 : Number(type.at(-1))
      attributes.push({ shaderLocation: Number(location), offset: arrayStride, format: n === 1 ? 'float32' : 'float32x' + n })
      arrayStride += 4 * n
    }
    if (attributes.length !== shaderProcessingContext.orderedAttributes.length) throw Error('Unaccounted vertex input')
    const buffers = arrayStride ? [{ arrayStride, attributes }] : []
    const output = /layout\s*\(\s*location\s*=\s*(\d+)\s*\)\s*out\b/g
    const outputs = native ? locations(sources.fragment,'FragmentOutputs').matchAll(/@location\((\d+)\)/g) : sources.fragment.matchAll(output)
    const count = Math.max(0, ...Array.from(outputs, m => Number(m[1]))) + 1
    if (native && count !== attachments) throw Error('Incomplete surface attachments')
    const targets = Array.from({ length: count }, (_, i) => ({ format: native && attachments === 4 && !i ? 'rgba16float' : 'rgba8unorm' }))
    phase('pipeline creation')
    await device.createRenderPipelineAsync({
      label: name, layout: 'auto',
      vertex: { ...stages.vertexStage, buffers }, fragment: { ...stages.fragmentStage, targets },
      depthStencil: sources.fragment.includes('@builtin(frag_depth)')
        ? { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'less-equal' } : undefined,
    })
    return { attributes: attributes.length, targets: count }
  }

  const results = []
  for (const [name, { vertexSource, fragmentSource, shaderLanguage, attachments }, ...flags] of jobs.slice(first, first + size)) {
    let wrapper
    console.debug('WebGPU probe ' + name)
    const result = { name }
    phase('open validation scope')
    device.pushErrorScope('validation')
    try {
      phase('prepare wrapper')
      wrapper = new EffectWrapper({
        name, engine, shaderLanguage, vertexShader: vertexSource, fragmentShader: fragmentSource.replace('in vec2 vUV', 'varying vec2 vUV'),
        defines: [...(shaderLanguage || streetSamplers.has(name) ? [] : [bend()]), ...flags.map(flag => '#define ' + flag)],
      })
      Object.assign(result, await link(name, wrapper.effect, shaderLanguage, attachments))
    } catch (error) {
      result.error = String(error)
    } finally {
      try {
        phase('pop validation scope')
        const validation = await device.popErrorScope()
        if (validation) result.error ??= validation.message
      } finally {
        phase('dispose wrapper')
        wrapper?.dispose()
      }
    }
    results.push(result)
  }
  return { names: jobs.map(([name]) => name), results }
}

// Start a fresh software GPU process, device and pair of compiler heaps
// every six links. Each job runs once, still under one sweep deadline.
const size = softwareWebGPU ? 6 : Number.MAX_SAFE_INTEGER
const streetsOnly = process.argv.includes('--streets')
const deadline = performance.now() + (softwareWebGPU ? 480000 : 180000)
let manifest, first = 0
do {
  const timeout = deadline - performance.now()
  assert.ok(timeout > 0, 'Shader sweep deadline exceeded')
  const { names, results } = await withGPU(sweep, { first, size, streetsOnly }, { timeout, stallMs: 120000 })
  manifest ??= names
  assert.deepEqual(names, manifest, 'Shader list changed between batches')
  assert.ok(names.length >= (streetsOnly ? 28 : 66) && new Set(names).size === names.length, 'Missing or duplicate shader jobs')
  assert.deepEqual(results.map(r => r.name), names.slice(first, first + size), 'Incomplete shader batch')
  for (const { name, attributes, targets, error } of results) {
    if (error) {
      console.error('FAIL', name, error)
      process.exitCode = 1
    } else console.log('ok', name, attributes, 'attributes', targets, 'outputs')
  }
  first += results.length
} while (first < manifest.length)
